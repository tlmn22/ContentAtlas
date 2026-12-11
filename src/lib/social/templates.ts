// Social agent: the facts each kind of Facebook post is built from, and the plain
// template text used when Claude isn't available. Pure functions (no DB), shared by
// the scanner, the admin page and the image route.

export type WeeklyMovie = {
  title: string; // display title (Mongolian when known)
  year: number | null;
  poster: string | null; // absolute image URL
  plays: number;
  url: string;
};

export type WeeklyFacts = {
  kind: "weekly";
  weekLabel: string; // "2026.11.30 – 12.06"
  movies: WeeklyMovie[]; // 1–5, most played first
  url: string;
};

export type NewFacts = {
  kind: "new";
  movieId: number;
  title: string;
  titleEn: string;
  year: number | null;
  genres: string[];
  rating: number | null; // TMDB vote average
  overview: string; // short, may be English when no Mongolian overview exists
  poster: string | null;
  backdrop: string | null;
  channels: string[]; // channels that recapped it
  url: string;
};

export type MultiFacts = {
  kind: "multi";
  movieId: number;
  title: string;
  titleEn: string;
  year: number | null;
  genres: string[];
  poster: string | null;
  channels: { name: string; views: number | null }[]; // most viewed first
  url: string;
};

export type SocialFacts = WeeklyFacts | NewFacts | MultiFacts;
export type SocialKind = SocialFacts["kind"];

export const KIND_LABEL: Record<SocialKind, string> = {
  weekly: "7 хоногийн топ",
  new: "Шинэ тайлбар",
  multi: "Олон суваг",
};

const TAGS = "#KinoTailbar #КиноТайлбар #кино";
const NUMBERS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];

const withYear = (title: string, year: number | null) => (year ? `${title} (${year})` : title);
const fmt = (n: number) => n.toLocaleString("en-US");

/** Short label for the admin list. */
export function titleFor(f: SocialFacts): string {
  switch (f.kind) {
    case "weekly":
      return `7 хоногийн топ ${f.movies.length} · ${f.weekLabel}`;
    case "new":
      return withYear(f.title, f.year);
    case "multi":
      return `${withYear(f.title, f.year)} · ${f.channels.length} суваг`;
  }
}

/** The post text built from a template (used as-is without Claude, and as Claude's starting point). */
export function templateText(f: SocialFacts): string {
  switch (f.kind) {
    case "weekly":
      return [
        `🍿 Энэ 7 хоногт хамгийн их үзсэн кино тайлбарууд (${f.weekLabel})`,
        "",
        ...f.movies.map((m, i) => `${NUMBERS[i]} ${withYear(m.title, m.year)}`),
        "",
        "Аль нь таны дуртай вэ? Комментод бичээрэй 👇",
        `👉 ${f.url}`,
        "",
        TAGS,
      ].join("\n");
    case "new": {
      const meta = [f.genres.slice(0, 3).join(", "), f.rating ? `⭐ ${f.rating.toFixed(1)}` : ""].filter(Boolean).join(" · ");
      return [
        `🎬 Шинэ тайлбар: ${withYear(f.title, f.year)}`,
        meta,
        "",
        f.overview,
        "",
        `🎙 Тайлбарласан: ${f.channels.join(", ")}`,
        `👉 ${f.url}`,
        "",
        TAGS,
      ]
        .filter((line, i, all) => line !== "" || all[i - 1] !== "")
        .join("\n");
    }
    case "multi":
      return [
        `🔥 ${withYear(f.title, f.year)} киног ${f.channels.length} өөр суваг тайлбарласан байна!`,
        "",
        ...f.channels.map((c) => `🎙 ${c.name}${c.views ? ` (${fmt(c.views)} үзэлт)` : ""}`),
        "",
        "Та алийнх нь тайлбарыг сонсох вэ? Комментод бичээрэй 👇",
        `👉 ${f.url}`,
        "",
        TAGS,
      ].join("\n");
  }
}
