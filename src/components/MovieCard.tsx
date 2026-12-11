import Image from "next/image";
import Link from "next/link";
import { formatViews } from "@/lib/format";
import { MovieCardData } from "@/lib/queries";
import { posterUrl } from "@/lib/tmdb";

export default function MovieCard({
  movie,
  hrefPrefix = "/kino",
  priority = false,
}: {
  movie: MovieCardData;
  hrefPrefix?: string;
  priority?: boolean;
}) {
  const poster = posterUrl(movie.poster_path);
  const displayTitle = movie.title_mn ?? movie.title;
  const channels = movie.channels.slice(0, 3);
  const meta = [movie.title_mn ? movie.title : null, movie.year, movie.topViews ? formatViews(movie.topViews) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`${hrefPrefix}/${movie.slug}`}
      className="group block w-36 shrink-0 snap-start sm:w-44"
      title={displayTitle}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface ring-1 ring-white/5 transition duration-300 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-black/50 group-hover:ring-accent/70">
        {poster ? (
          <>
            <div aria-hidden className="shimmer absolute inset-0" />
            <Image
              src={poster}
              alt={displayTitle}
              fill
              priority={priority}
              sizes="(max-width: 640px) 144px, 176px"
              className="object-cover transition duration-500 group-hover:scale-105"
            />
          </>
        ) : (
          <div className="flex h-full items-center justify-center p-3 text-center text-sm font-medium text-muted">
            {displayTitle}
          </div>
        )}
        <div
          aria-hidden
          className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-black shadow-lg">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          </span>
        </div>
        {movie.vote_average ? (
          <span className="absolute left-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-accent backdrop-blur-sm">
            ★ {Number(movie.vote_average).toFixed(1)}
          </span>
        ) : null}
      </div>

      <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug transition-colors group-hover:text-accent">
        {displayTitle}
      </p>
      <div className="mt-0.5 flex items-center gap-1.5">
        {channels.length > 0 && (
          <span className="flex shrink-0 -space-x-1.5">
            {channels.map((c) => (
              <span
                key={c.id}
                title={c.title}
                className="relative h-4 w-4 overflow-hidden rounded-full bg-surface ring-1 ring-background"
              >
                {c.avatar_url && <Image src={c.avatar_url} alt="" fill sizes="16px" className="object-cover" />}
              </span>
            ))}
          </span>
        )}
        <p className="truncate text-xs text-muted">
          {meta}
          {movie.channels.length > 3 ? ` · +${movie.channels.length - 3} суваг` : ""}
        </p>
      </div>
    </Link>
  );
}
