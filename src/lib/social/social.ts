import { getDb } from "@/lib/supabase";
import { backdropUrl, posterUrl } from "@/lib/tmdb";
import { AiRefusalError, hasAiKey, writeSocialPost } from "./ai";
import {
  templateText,
  titleFor,
  type MultiFacts,
  type NewFacts,
  type SocialFacts,
  type SocialKind,
  type WeeklyFacts,
} from "./templates";

/** Links in posts always point at the public site, also when drafting on a dev machine. */
export function publicUrl(): string {
  const url = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
  return !url || /localhost|127\.0\.0\.1/.test(url) ? "https://kinotailbar.com" : url;
}

export type SocialStatus = "draft" | "posted" | "dismissed";

export type SocialPost = {
  id: number;
  kind: SocialKind;
  title: string;
  facts: SocialFacts;
  body: string;
  linkUrl: string | null;
  aiWritten: boolean;
  status: SocialStatus;
  createdAt: string;
  postedAt: string | null;
};

type Row = {
  id: number;
  kind: SocialKind;
  title: string;
  facts: SocialFacts;
  body: string;
  link_url: string | null;
  ai_written: boolean;
  status: SocialStatus;
  created_at: string;
  posted_at: string | null;
};

const toPost = (r: Row): SocialPost => ({
  id: r.id,
  kind: r.kind,
  title: r.title,
  facts: r.facts,
  body: r.body,
  linkUrl: r.link_url,
  aiWritten: r.ai_written,
  status: r.status,
  createdAt: r.created_at,
  postedAt: r.posted_at,
});

export async function listSocialPosts(status: SocialStatus, limit = 50): Promise<SocialPost[]> {
  const { data, error } = await getDb()
    .from("social_posts")
    .select("*")
    .eq("status", status)
    .order(status === "posted" ? "posted_at" : "created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as Row[]).map(toPost);
}

export async function getSocialPost(id: number): Promise<SocialPost | null> {
  const { data, error } = await getDb().from("social_posts").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toPost(data as Row) : null;
}

export async function updateSocialBody(id: number, body: string): Promise<void> {
  const { error } = await getDb()
    .from("social_posts")
    .update({ body, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function setSocialStatus(id: number, status: SocialStatus): Promise<void> {
  const now = new Date().toISOString();
  const { error } = await getDb()
    .from("social_posts")
    .update({ status, updated_at: now, posted_at: status === "posted" ? now : null })
    .eq("id", id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Writing the text
// ---------------------------------------------------------------------------

/** Claude's version of the post, or the template when Claude isn't available or fails. */
async function compose(facts: SocialFacts): Promise<{ body: string; aiWritten: boolean; error?: string }> {
  const template = templateText(facts);
  if (!hasAiKey()) return { body: template, aiWritten: false };
  try {
    return { body: await writeSocialPost(facts, template), aiWritten: true };
  } catch (err) {
    const error = err instanceof AiRefusalError ? "Claude татгалзлаа" : err instanceof Error ? err.message : String(err);
    console.error("social post AI failed", error);
    return { body: template, aiWritten: false, error };
  }
}

/** Inserts a draft unless one already exists for `refKey`. Returns true when added. */
async function addDraft(refKey: string, facts: SocialFacts): Promise<boolean> {
  const db = getDb();
  const { data: exists } = await db.from("social_posts").select("id").eq("ref_key", refKey).maybeSingle();
  if (exists) return false;
  const { body, aiWritten } = await compose(facts);
  const { data, error } = await db
    .from("social_posts")
    .upsert(
      { kind: facts.kind, ref_key: refKey, title: titleFor(facts), facts, body, link_url: facts.url, ai_written: aiWritten },
      { onConflict: "ref_key", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}

/** Re-writes one draft with Claude (the editor's "rewrite" button). */
export async function rewriteSocialPost(id: number): Promise<{ ok: boolean; error?: string }> {
  const post = await getSocialPost(id);
  if (!post) return { ok: false, error: "Пост олдсонгүй." };
  if (!hasAiKey()) return { ok: false, error: "ANTHROPIC_API_KEY тохируулагдаагүй байна." };
  const r = await compose(post.facts);
  if (!r.aiWritten) return { ok: false, error: r.error ?? "Claude бичиж чадсангүй." };
  const { error } = await getDb()
    .from("social_posts")
    .update({ body: r.body, ai_written: true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Finding things worth posting about
// ---------------------------------------------------------------------------

const MN_OFFSET_MS = 8 * 60 * 60 * 1000; // Mongolia is UTC+8, no DST
const DAY_MS = 86_400_000;

/** The last full Monday–Sunday week in Mongolian time, as UTC instants. */
export function lastFullWeek(now = new Date()): { start: Date; end: Date; key: string; label: string } {
  const mn = new Date(now.getTime() + MN_OFFSET_MS);
  const dow = (mn.getUTCDay() + 6) % 7; // Monday = 0
  const thisMonday = Date.UTC(mn.getUTCFullYear(), mn.getUTCMonth(), mn.getUTCDate()) - dow * DAY_MS;
  const startMn = new Date(thisMonday - 7 * DAY_MS);
  const lastDayMn = new Date(thisMonday - DAY_MS);
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const dot = (d: Date) => ymd(d).replace(/-/g, ".");
  return {
    start: new Date(startMn.getTime() - MN_OFFSET_MS),
    end: new Date(thisMonday - MN_OFFSET_MS),
    key: ymd(startMn),
    label: `${dot(startMn)} – ${dot(lastDayMn).slice(5)}`,
  };
}

const displayTitle = (m: { title: string; title_mn: string | null }) => m.title_mn?.trim() || m.title;
const shorten = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : s);

type MovieRow = {
  id: number;
  slug: string;
  title: string;
  title_mn: string | null;
  year: number | null;
  overview: string | null;
  overview_mn: string | null;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number | null;
  movie_genres: { genres: { name_mn: string } | null }[];
};

const MOVIE_COLS =
  "id, slug, title, title_mn, year, overview, overview_mn, poster_path, backdrop_path, vote_average, movie_genres(genres(name_mn))";

async function moviesById(ids: number[]): Promise<Map<number, MovieRow>> {
  if (!ids.length) return new Map();
  const { data, error } = await getDb().from("movies").select(MOVIE_COLS).in("id", ids);
  if (error) throw error;
  return new Map((data as unknown as MovieRow[]).map((m) => [m.id, m]));
}

/** Channels that recapped each movie, most viewed video first (one entry per channel). */
async function channelsByMovie(ids: number[]): Promise<Map<number, { name: string; views: number | null }[]>> {
  const out = new Map<number, { name: string; views: number | null }[]>();
  if (!ids.length) return out;
  const { data, error } = await getDb()
    .from("videos")
    .select("movie_id, channel_id, view_count, channels(title)")
    .in("movie_id", ids)
    .eq("is_available", true)
    .order("view_count", { ascending: false, nullsFirst: false });
  if (error) throw error;
  const seen = new Set<string>();
  for (const v of data ?? []) {
    const key = `${v.movie_id}:${v.channel_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const name = (v.channels as unknown as { title: string } | null)?.title ?? "YouTube суваг";
    out.set(v.movie_id, [...(out.get(v.movie_id) ?? []), { name, views: v.view_count }]);
  }
  return out;
}

const genresOf = (m: MovieRow) => m.movie_genres.map((g) => g.genres?.name_mn).filter((g): g is string => !!g);

async function weeklyCandidates(): Promise<[string, WeeklyFacts][]> {
  const week = lastFullWeek();
  const { data, error } = await getDb().rpc("top_played_movies_between", {
    from_ts: week.start.toISOString(),
    to_ts: week.end.toISOString(),
    result_limit: 5,
  });
  if (error) throw error;
  const rows = (data ?? []) as {
    slug: string;
    title: string;
    title_mn: string | null;
    year: number | null;
    poster_path: string | null;
    play_count: number;
  }[];
  if (rows.length < 3) return []; // too quiet a week to brag about
  const base = publicUrl();
  return [
    [
      `weekly:${week.key}`,
      {
        kind: "weekly",
        weekLabel: week.label,
        movies: rows.map((r) => ({
          title: displayTitle(r),
          year: r.year,
          poster: posterUrl(r.poster_path, "w342"),
          plays: Number(r.play_count),
          url: `${base}/kino/${r.slug}`,
        })),
        url: base,
      },
    ],
  ];
}

/** Movies that first appeared on the site in the last 7 days. */
async function newCandidates(): Promise<[string, NewFacts][]> {
  const since = new Date(Date.now() - 7 * DAY_MS).toISOString();
  const { data, error } = await getDb()
    .from("movies")
    .select("id, videos!inner(id)")
    .gte("created_at", since)
    .eq("videos.is_available", true)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw error;
  const ids = (data ?? []).map((r) => r.id as number);
  const [movies, channels] = await Promise.all([moviesById(ids), channelsByMovie(ids)]);
  const base = publicUrl();
  const out: [string, NewFacts][] = [];
  for (const id of ids) {
    const m = movies.get(id);
    if (!m || !m.poster_path) continue; // a post without a poster looks broken
    out.push([
      `new:${id}`,
      {
        kind: "new",
        movieId: id,
        title: displayTitle(m),
        titleEn: m.title,
        year: m.year,
        genres: genresOf(m),
        rating: m.vote_average ? Number(m.vote_average) : null,
        overview: shorten((m.overview_mn?.trim() || m.overview?.trim() || ""), 400),
        poster: posterUrl(m.poster_path, "w500"),
        backdrop: backdropUrl(m.backdrop_path, "w1280"),
        channels: (channels.get(id) ?? []).map((c) => c.name),
        url: `${base}/kino/${m.slug}`,
      },
    ]);
  }
  return out;
}

/** Movies recapped by 3+ channels: "which recap is best?" posts that invite comments. */
async function multiCandidates(): Promise<[string, MultiFacts][]> {
  const { data, error } = await getDb().rpc("movies_by_channel_count", { min_channels: 3, result_limit: 40 });
  if (error) throw error;
  const ids = ((data ?? []) as { movie_id: number }[]).map((r) => r.movie_id);
  const [movies, channels] = await Promise.all([moviesById(ids), channelsByMovie(ids)]);
  const base = publicUrl();
  const out: [string, MultiFacts][] = [];
  for (const id of ids) {
    const m = movies.get(id);
    const ch = channels.get(id) ?? [];
    if (!m || !m.poster_path || ch.length < 3) continue;
    out.push([
      `multi:${id}`,
      {
        kind: "multi",
        movieId: id,
        title: displayTitle(m),
        titleEn: m.title,
        year: m.year,
        genres: genresOf(m),
        poster: posterUrl(m.poster_path, "w500"),
        channels: ch.slice(0, 6),
        url: `${base}/kino/${m.slug}`,
      },
    ]);
  }
  return out;
}

/**
 * At most this many open drafts per kind: the scan tops each kind up to its cap
 * instead of drafting every candidate at once (each draft is one Claude call).
 */
const MAX_OPEN: Record<SocialKind, number> = { weekly: 1, new: 5, multi: 3 };

async function openDraftCounts(): Promise<Record<SocialKind, number>> {
  const { data, error } = await getDb().from("social_posts").select("kind").eq("status", "draft");
  if (error) throw error;
  const counts: Record<SocialKind, number> = { weekly: 0, new: 0, multi: 0 };
  for (const r of data ?? []) counts[r.kind as SocialKind] = (counts[r.kind as SocialKind] ?? 0) + 1;
  return counts;
}

async function existingKeys(keys: string[]): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const { data, error } = await getDb().from("social_posts").select("ref_key").in("ref_key", keys);
  if (error) throw error;
  return new Set((data ?? []).map((r) => r.ref_key as string));
}

export type ScanResult = { added: number; errors: string[] };

const SCAN_EVERY_MS = 30 * 60 * 1000;
let lastScan = 0;
let running: Promise<ScanResult> | null = null;

/**
 * Looks for new things to post about (at most every 30 minutes per server unless
 * forced) and drafts them. A scan that starts while another runs joins it.
 */
export function scanSocial(opts: { force?: boolean } = {}): Promise<ScanResult> {
  if (!opts.force && !running && Date.now() - lastScan < SCAN_EVERY_MS) {
    return Promise.resolve({ added: 0, errors: [] });
  }
  running ??= doScan().finally(() => {
    lastScan = Date.now();
    running = null;
  });
  return running;
}

async function doScan(): Promise<ScanResult> {
  let added = 0;
  const errors: string[] = [];
  const counts = await openDraftCounts();
  const sources: [string, SocialKind, () => Promise<[string, SocialFacts][]>][] = [
    ["7 хоногийн топ", "weekly", weeklyCandidates],
    ["Шинэ тайлбар", "new", newCandidates],
    ["Олон суваг", "multi", multiCandidates],
  ];
  for (const [name, kind, find] of sources) {
    try {
      let room = MAX_OPEN[kind] - counts[kind];
      if (room <= 0) continue;
      const candidates = await find();
      const taken = await existingKeys(candidates.map(([k]) => k));
      for (const [key, facts] of candidates) {
        if (room <= 0) break;
        if (taken.has(key)) continue;
        if (await addDraft(key, facts)) {
          added++;
          room--;
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : typeof err === "object" && err && "message" in err ? String(err.message) : String(err);
      errors.push(`${name}: ${msg}`);
    }
  }
  return { added, errors };
}
