import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

/**
 * Fills movies.overview_mn / tv_shows.overview_mn by translating TMDB's English
 * overview with Claude. TMDB has almost no Mongolian overviews, so without
 * this every detail page shows English text.
 */

const MODEL = "claude-opus-5-5";
const CHUNK = 20; // overviews per request

const Translations = z.object({
  items: z.array(z.object({ id: z.number(), text: z.string() })),
});

const SYSTEM = `You translate movie and TV show overviews from English into natural, fluent Mongolian (Cyrillic) for a Mongolian movie website.

Rules:
- Translate meaning, not word by word; it should read like it was written in Mongolian.
- Keep it about as long as the original. Do not add facts, opinions, or spoilers that are not in the original.
- Keep person names in a common Mongolian transliteration (e.g. "Harry" -> "Харри"); keep well-known brand or film titles as they are commonly written in Mongolian, otherwise transliterate.
- Plain text only, no markdown, no quotes around the text.
- Return every id you were given exactly once.`;

type Table = "movies" | "tv_shows";

export interface TranslateResult {
  table: Table;
  translated: number;
  failed: number;
}

/** Translates up to `limit` missing overviews in `table`, most-voted first. */
export async function translateMissingOverviews(
  db: SupabaseClient,
  table: Table,
  { limit = Infinity, log = console.log }: { limit?: number; log?: (msg: string) => void } = {}
): Promise<TranslateResult> {
  const client = new Anthropic();
  const result: TranslateResult = { table, translated: 0, failed: 0 };
  const skipped = new Set<number>(); // ids that failed this run, so the loop doesn't refetch them forever

  while (result.translated + result.failed < limit) {
    const want = Math.min(CHUNK, limit - result.translated - result.failed);
    const { data, error } = await db
      .from(table)
      .select("id, title, overview")
      .is("overview_mn", null)
      .not("overview", "is", null)
      .neq("overview", "")
      .not("id", "in", `(${[0, ...skipped].join(",")})`) // 0 = no real id; keeps the list non-empty
      .order("vote_count", { ascending: false, nullsFirst: false })
      .limit(want);
    if (error) throw error;
    const rows = (data ?? []) as { id: number; title: string; overview: string }[];
    if (rows.length === 0) break;

    let items: { id: number; text: string }[] = [];
    try {
      const response = await client.beta.messages.parse({
        model: MODEL,
        max_tokens: 16000,
        // If a safety classifier declines, the API re-runs the request on a fallback model it picks.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(Translations) },
        system: SYSTEM,
        messages: [
          {
            role: "user",
            content: JSON.stringify(rows.map((r) => ({ id: r.id, title: r.title, overview: r.overview }))),
          },
        ],
      });
      if (response.stop_reason === "refusal") log(`  ${table}: Claude declined a chunk, skipping it`);
      else items = response.parsed_output?.items ?? [];
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) throw e; // let the caller stop; retrying in a loop just burns quota
      log(`  ${table}: request failed: ${e instanceof Error ? e.message : String(e)}`);
    }

    const byId = new Map(items.map((i) => [i.id, i.text.trim()]));
    for (const row of rows) {
      const text = byId.get(row.id);
      if (!text) {
        skipped.add(row.id);
        result.failed++;
        continue;
      }
      const { error: upErr } = await db.from(table).update({ overview_mn: text.slice(0, 2000) }).eq("id", row.id);
      if (upErr) {
        skipped.add(row.id);
        result.failed++;
      } else {
        result.translated++;
      }
    }
    log(`  ${table}: ${result.translated} орчуулсан, ${result.failed} алгассан`);
  }
  return result;
}
