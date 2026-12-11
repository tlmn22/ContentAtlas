import { Metadata } from "next";
import Link from "next/link";
import MovieGrid from "@/components/MovieGrid";
import { countryLabel } from "@/lib/countries";
import { getGenres, searchMovies } from "@/lib/public-data";

interface Props {
  searchParams: Promise<{ q?: string; genre?: string; year?: string; country?: string; sort?: string }>;
}

export const metadata: Metadata = {
  title: "Хайлт",
  description: "Кино нэр, төрөл, улс, оноор хайх.",
};

const SORTS = [
  { key: "views", label: "Их үзэлттэй" },
  { key: "rating", label: "Өндөр үнэлгээтэй" },
  { key: "new", label: "Шинэ" },
] as const;
type Sort = (typeof SORTS)[number]["key"];

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q?.trim() || undefined;
  const genreId = sp.genre ? Number(sp.genre) || undefined : undefined;
  const year = sp.year ? Number(sp.year) || undefined : undefined;
  const countryCode = sp.country?.trim().toUpperCase() || undefined;
  const hasFilter = !!(q || genreId || year || countryCode);
  // "new" only exists without filters (it lists the latest recaps, not a filtered set)
  const sorts = hasFilter ? SORTS.filter((s) => s.key !== "new") : SORTS;
  const sort: Sort = sorts.find((s) => s.key === sp.sort)?.key ?? "views";

  const [genres, movies] = await Promise.all([
    getGenres(),
    searchMovies({ q, genreId, year, countryCode, sort }),
  ]);

  const activeGenre = genres.find((g) => g.id === genreId);
  const title = q
    ? `«${q}» хайлтын илэрц`
    : activeGenre
      ? `${activeGenre.name_mn} кинонууд`
      : countryCode
        ? `${countryLabel(countryCode)} кино`
        : sort === "rating"
          ? "Өндөр үнэлгээтэй кинонууд"
          : sort === "new"
            ? "Шинэ нэмэгдсэн кинонууд"
            : "Их үзэлттэй кинонууд";

  const hrefFor = (s: Sort) => {
    const p = new URLSearchParams();
    if (sp.q) p.set("q", sp.q);
    if (sp.genre) p.set("genre", sp.genre);
    if (sp.year) p.set("year", sp.year);
    if (sp.country) p.set("country", sp.country);
    if (s !== "views") p.set("sort", s);
    const qs = p.toString();
    return qs ? `/hailt?${qs}` : "/hailt";
  };

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <nav aria-label="Эрэмбэ" className="flex gap-1 rounded-full bg-surface p-1 text-sm ring-1 ring-white/5">
          {sorts.map((s) => (
            <Link
              key={s.key}
              href={hrefFor(s.key)}
              scroll={false}
              aria-current={s.key === sort ? "true" : undefined}
              className={`rounded-full px-3 py-1 transition-colors ${
                s.key === sort ? "bg-accent font-semibold text-black" : "text-muted hover:text-foreground"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mt-8">
        <MovieGrid movies={movies} />
      </div>
    </div>
  );
}
