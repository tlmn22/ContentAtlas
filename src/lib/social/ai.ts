import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const MODEL = "claude-opus-5-5";

export const hasAiKey = () => !!process.env.ANTHROPIC_API_KEY?.trim();

let client: Anthropic | null = null;
function ai(): Anthropic {
  if (!hasAiKey()) throw new Error("ANTHROPIC_API_KEY тохируулагдаагүй байна.");
  client ??= new Anthropic();
  return client;
}

export class AiRefusalError extends Error {}

const SocialPost = z.object({ text: z.string() });

const SOCIAL_SYSTEM = `You write Facebook posts for KinoTailbar (kinotailbar.com), a Mongolian site that collects Mongolian-language movie recap videos ("кино тайлбар") from YouTube channels in one place.

You get FACTS (JSON) and a TEMPLATE post. Write one better post in natural, friendly Mongolian (Cyrillic) for Mongolian movie fans.

Rules:
- Use only the facts given. Never invent plot details, ratings, view counts, rankings or channel names. If an overview is in English, you may summarise it in Mongolian in 1–2 sentences without adding anything, and without spoilers about the ending.
- Keep movie titles and channel names exactly as written in the facts.
- Short: about 4–9 lines. A hook in the first line, a few emojis (not on every line), one clear call to action (e.g. ask a question to invite comments).
- Keep the link from the template exactly as it is, on its own line.
- End with 3–5 hashtags, always including #KinoTailbar.
- No markdown (no **bold**, no headings); Facebook shows plain text.`;

/** Rewrites a template post with Claude. Returns the post text. */
export async function writeSocialPost(facts: unknown, template: string): Promise<string> {
  const response = await ai().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    // If a safety classifier declines, the API re-runs the request on a fallback model it picks.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(SocialPost) },
    system: SOCIAL_SYSTEM,
    messages: [
      {
        role: "user",
        content: `<facts>\n${JSON.stringify(facts, null, 2)}\n</facts>\n\n<template>\n${template}\n</template>`,
      },
    ],
  });
  if (response.stop_reason === "refusal") throw new AiRefusalError("Claude declined to write this post");
  const text = response.parsed_output?.text.trim();
  if (!text) throw new Error("Claude returned no post");
  return text.slice(0, 5000);
}
