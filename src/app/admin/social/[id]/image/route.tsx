import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { getSocialPost } from "@/lib/social/social";
import type { MultiFacts, NewFacts, SocialFacts, WeeklyFacts } from "@/lib/social/templates";

// Behind the /admin session check in src/proxy.ts.

const W = 1080;
const H = 1350; // 4:5 portrait: the largest a single image shows in the Facebook feed
const BG = "#0c0e14";
const ACCENT = "#f5c518";
const MUTED = "rgba(255,255,255,0.62)";

// Montserrat (SIL OFL, assets/fonts). The Latin and Cyrillic subsets are separate files; they get
// separate family names because the renderer keeps only one font per name + weight.
type Font = { name: string; data: Buffer; weight: 600 | 900; style: "normal" };
let fonts: Promise<Font[]> | null = null;
function loadFonts() {
  fonts ??= Promise.all(
    (["latin-600", "cyrillic-600", "latin-900", "cyrillic-900"] as const).map(async (f) => ({
      name: f.startsWith("cyrillic") ? "Montserrat Cyrillic" : "Montserrat",
      data: await readFile(join(process.cwd(), "assets", "fonts", `montserrat-${f}-normal.woff`)),
      weight: (f.endsWith("900") ? 900 : 600) as 600 | 900,
      style: "normal" as const,
    })),
  );
  return fonts;
}

/** An image as a data URL (JPEG/PNG only, which the renderer supports), or null. */
async function dataUrl(url: string | null): Promise<string | null> {
  if (!url || !/^https?:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    if (!res.ok || !["image/jpeg", "image/png"].includes(type)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 5_000_000) return null;
    return `data:${type};base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

type Images = { posters: (string | null)[]; backdrop: string | null };

async function loadImages(f: SocialFacts): Promise<Images> {
  switch (f.kind) {
    case "weekly":
      return { posters: await Promise.all(f.movies.map((m) => dataUrl(m.poster))), backdrop: null };
    case "new": {
      const [poster, backdrop] = await Promise.all([dataUrl(f.poster), dataUrl(f.backdrop)]);
      return { posters: [poster], backdrop };
    }
    case "multi":
      return { posters: [await dataUrl(f.poster)], backdrop: null };
  }
}

/** The post's 1080×1350 image. `?download=1` saves it as a file. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = Number.isSafeInteger(Number(id)) ? await getSocialPost(Number(id)) : null;
  if (!post) return new Response("Not found", { status: 404 });

  const images = await loadImages(post.facts);
  const headers: Record<string, string> = { "Cache-Control": "private, no-store" };
  if (request.nextUrl.searchParams.get("download")) {
    headers["Content-Disposition"] = `attachment; filename="kinotailbar-${post.kind}-${post.id}.png"`;
  }
  return new ImageResponse(<Frame facts={post.facts} images={images} />, {
    width: W,
    height: H,
    fonts: await loadFonts(),
    headers,
  });
}

const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);
const fmt = (n: number) => n.toLocaleString("en-US");

function Frame({ facts, images }: { facts: SocialFacts; images: Images }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        fontFamily: '"Montserrat", "Montserrat Cyrillic"',
        color: "#fff",
        backgroundColor: BG,
        backgroundImage:
          "radial-gradient(circle at 0% 0%, rgba(245,197,24,0.22), transparent 50%), radial-gradient(circle at 100% 100%, rgba(225,29,72,0.25), transparent 55%)",
      }}
    >
      {images.backdrop && (
        <div style={{ display: "flex", position: "absolute", top: 0, left: 0, width: W, height: H }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not a page */}
          <img src={images.backdrop} width={W} height={H} style={{ objectFit: "cover" }} alt="" />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              backgroundImage: "linear-gradient(to bottom, rgba(12,14,20,0.72) 0%, rgba(12,14,20,0.88) 45%, rgba(12,14,20,1) 75%)",
            }}
          />
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "56px 64px" }}>
        <Header />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          {facts.kind === "weekly" && <Weekly facts={facts} posters={images.posters} />}
          {facts.kind === "new" && <NewRecap facts={facts} poster={images.posters[0]} />}
          {facts.kind === "multi" && <Multi facts={facts} poster={images.posters[0]} />}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, fontWeight: 600, color: MUTED }}>
          <span>kinotailbar.com</span>
          <span>Кино мэдээлэл: TMDB</span>
        </div>
      </div>
    </div>
  );
}

function Header() {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <span
        style={{
          fontSize: 40,
          fontWeight: 900,
          color: "#000",
          backgroundColor: ACCENT,
          padding: "4px 14px",
          borderRadius: 8,
          letterSpacing: 1,
        }}
      >
        KINO
      </span>
      <span style={{ fontSize: 48, fontWeight: 900, marginLeft: 14, letterSpacing: 1 }}>TAILBAR</span>
    </div>
  );
}

function Poster({ src, w, h, radius = 16 }: { src: string | null; w: number; h: number; radius?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- rendered to PNG, not a page
    <img src={src} width={w} height={h} style={{ objectFit: "cover", borderRadius: radius, border: "2px solid rgba(255,255,255,0.12)" }} alt="" />
  ) : (
    <div style={{ display: "flex", width: w, height: h, borderRadius: radius, backgroundColor: "rgba(255,255,255,0.08)" }} />
  );
}

function Pill({ children }: { children: string }) {
  return (
    <span
      style={{
        fontSize: 28,
        fontWeight: 900,
        color: "#000",
        backgroundColor: ACCENT,
        padding: "8px 22px",
        borderRadius: 999,
        letterSpacing: 1,
      }}
    >
      {children}
    </span>
  );
}

function Weekly({ facts, posters }: { facts: WeeklyFacts; posters: (string | null)[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <span style={{ fontSize: 30, fontWeight: 600, color: ACCENT }}>{facts.weekLabel}</span>
      <span style={{ fontSize: 68, fontWeight: 900, lineHeight: 1.05, marginTop: 6 }}>{`7 хоногийн топ ${facts.movies.length}`}</span>
      <span style={{ fontSize: 30, fontWeight: 600, color: MUTED, marginTop: 8 }}>Хамгийн их үзсэн кино тайлбарууд</span>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 32 }}>
        {facts.movies.map((m, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              padding: "12px 20px 12px 12px",
              marginBottom: 14,
              borderRadius: 20,
              backgroundColor: i === 0 ? "rgba(245,197,24,0.14)" : "rgba(255,255,255,0.05)",
              border: i === 0 ? `2px solid ${ACCENT}` : "2px solid rgba(255,255,255,0.08)",
            }}
          >
            <span style={{ width: 70, fontSize: 56, fontWeight: 900, color: i === 0 ? ACCENT : "#fff", textAlign: "center" }}>
              {String(i + 1)}
            </span>
            <div style={{ display: "flex", marginLeft: 8 }}>
              <Poster src={posters[i]} w={96} h={144} radius={10} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 24 }}>
              <span style={{ fontSize: 38, fontWeight: 900, lineHeight: 1.15 }}>{cut(m.title, 40)}</span>
              {m.year && <span style={{ fontSize: 26, fontWeight: 600, color: MUTED, marginTop: 6 }}>{String(m.year)}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NewRecap({ facts, poster }: { facts: NewFacts; poster: string | null }) {
  const meta = [facts.year ? String(facts.year) : "", facts.genres.slice(0, 3).join(" · "), facts.rating ? `TMDB ${facts.rating.toFixed(1)}` : ""]
    .filter(Boolean)
    .join("  •  ");
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
      <Poster src={poster} w={460} h={690} radius={20} />
      <div style={{ display: "flex", marginTop: 36 }}>
        <Pill>ШИНЭ ТАЙЛБАР</Pill>
      </div>
      <span style={{ fontSize: facts.title.length > 28 ? 52 : 64, fontWeight: 900, lineHeight: 1.1, marginTop: 22 }}>
        {cut(facts.title, 60)}
      </span>
      {meta && <span style={{ fontSize: 28, fontWeight: 600, color: MUTED, marginTop: 14 }}>{meta}</span>}
      {facts.channels.length > 0 && (
        <span style={{ fontSize: 30, fontWeight: 600, color: ACCENT, marginTop: 16 }}>
          {cut(`Тайлбарласан: ${facts.channels.join(", ")}`, 70)}
        </span>
      )}
    </div>
  );
}

function Multi({ facts, poster }: { facts: MultiFacts; poster: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Poster src={poster} w={400} h={600} radius={20} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 48 }}>
          <span style={{ fontSize: 240, fontWeight: 900, lineHeight: 0.9, color: ACCENT }}>{String(facts.channels.length)}</span>
          <span style={{ fontSize: 52, fontWeight: 900, lineHeight: 1.1, marginTop: 10 }}>өөр суваг</span>
          <span style={{ fontSize: 52, fontWeight: 900, lineHeight: 1.1 }}>тайлбарласан</span>
        </div>
      </div>
      <span style={{ fontSize: facts.title.length > 28 ? 50 : 60, fontWeight: 900, lineHeight: 1.1, marginTop: 36 }}>
        {cut(facts.year ? `${facts.title} (${facts.year})` : facts.title, 60)}
      </span>
      <div style={{ display: "flex", flexWrap: "wrap", marginTop: 22 }}>
        {facts.channels.map((c, i) => (
          <span
            key={i}
            style={{
              fontSize: 26,
              fontWeight: 600,
              padding: "10px 20px",
              marginRight: 12,
              marginBottom: 12,
              borderRadius: 999,
              backgroundColor: "rgba(255,255,255,0.08)",
              border: "2px solid rgba(255,255,255,0.14)",
            }}
          >
            {c.views ? `${cut(c.name, 26)} · ${fmt(c.views)} үзэлт` : cut(c.name, 26)}
          </span>
        ))}
      </div>
      <span style={{ fontSize: 36, fontWeight: 900, color: ACCENT, marginTop: 14 }}>Та алийнх нь тайлбарыг үзэх вэ?</span>
    </div>
  );
}
