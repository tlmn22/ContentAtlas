import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/supabase";
import { ingestAll } from "@/lib/ingest";
import { refreshCatalog } from "@/lib/public-data";
import { hasAiKey } from "@/lib/social/ai";
import { translateMissingOverviews } from "@/lib/translate";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Cron entrypoint. Called by Vercel Cron or GitHub Actions with
 * Authorization: Bearer <CRON_SECRET>.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const db = getDb();
  const results = await ingestAll(db);

  // Newly matched movies arrive with TMDB's English overview only.
  if (hasAiKey()) {
    for (const table of ["movies", "tv_shows"] as const) {
      await translateMissingOverviews(db, table, { limit: 40 }).catch((e) =>
        console.error(`overview translation (${table}) failed`, e)
      );
    }
  }
  refreshCatalog();
  const ok = results.every((r) => !r.error);
  return NextResponse.json({ ok, results }, { status: ok ? 200 : 500 });
}
