import { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import MovieRow from "@/components/MovieRow";
import Section from "@/components/Section";
import TrackPlay from "@/components/TrackPlay";
import { formatDate, formatDuration, formatMoney, formatRuntime, formatViews } from "@/lib/format";
import { getChannelMovies, getMovieBySlug, getRelatedMovies } from "@/lib/public-data";
import { backdropUrl, posterUrl } from "@/lib/tmdb";

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ v?: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const movie = await getMovieBySlug(slug).catch(() => null);
  if (!movie) return { title: "Кино олдсонгүй" };

  const name = movie.title_mn ?? movie.title;
  const title = `${name}${movie.year ? ` (${movie.year})` : ""} — кино тайлбар`;
  const description =
    movie.overview_mn ??
    movie.overview?.slice(0, 160) ??
    `${name} киноны тайлбар бичлэгүүдийг үзээрэй.`;
  const poster = posterUrl(movie.poster_path, "w500");

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: poster ? [{ url: poster, width: 500, height: 750 }] : undefined,
    },
  };
}

export default async function MoviePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { v } = await searchParams;

  const movie = await getMovieBySlug(slug);
  if (!movie) notFound();

  const genres = movie.movie_genres.map((mg) => mg.genres).filter(Boolean);
  const activeVideo = movie.videos.find((video) => video.id === v) ?? movie.videos[0];
  const name = movie.title_mn ?? movie.title;
  // movie.videos is already ordered by view_count desc, so the first item is the most-viewed.
  const [topVideo, ...otherVideos] = movie.videos;

  const [related, channelMovies] = await Promise.all([
    getRelatedMovies(
      movie.id,
      genres.map((g) => g.id),
      15
    ).catch(() => []),
    activeVideo
      ? getChannelMovies(activeVideo.channels.id, 16)
          .then((list) => list.filter((m) => m.id !== movie.id).slice(0, 15))
          .catch(() => [])
      : Promise.resolve([]),
  ]);
  const backdrop = backdropUrl(movie.backdrop_path);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Movie",
    name,
    alternateName: movie.title_mn ? movie.title : undefined,
    datePublished: movie.year ? `${movie.year}` : undefined,
    image: posterUrl(movie.poster_path, "w500") ?? undefined,
    description: movie.overview_mn ?? movie.overview ?? undefined,
    duration: movie.runtime ? `PT${movie.runtime}M` : undefined,
    aggregateRating:
      movie.vote_average && movie.vote_count
        ? {
            "@type": "AggregateRating",
            ratingValue: movie.vote_average,
            ratingCount: movie.vote_count,
            bestRating: 10,
          }
        : undefined,
  };

  return (
    <div className="relative pt-8">
      {backdrop && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[34rem] w-screen -translate-x-1/2 overflow-hidden">
          <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover object-top opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-background/80" />
        </div>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="flex flex-col gap-8 md:flex-row">
        <div className="mx-auto w-48 shrink-0 md:mx-0 md:w-56">
          <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface shadow-2xl shadow-black/60 ring-1 ring-white/10">
            {posterUrl(movie.poster_path, "w500") ? (
              <Image
                src={posterUrl(movie.poster_path, "w500")!}
                alt={name}
                fill
                sizes="224px"
                priority
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-center text-muted">
                {name}
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{name}</h1>
          {movie.title_mn && <p className="mt-1 text-lg text-muted">{movie.title}</p>}
          {movie.tagline && <p className="mt-2 italic text-muted">&ldquo;{movie.tagline}&rdquo;</p>}

          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {movie.year && <span className="text-muted">{movie.year}</span>}
            {movie.runtime && <span className="text-muted">{formatRuntime(movie.runtime)}</span>}
            {movie.vote_average ? (
              <span className="font-semibold text-accent">
                ★ {Number(movie.vote_average).toFixed(1)}
                {movie.vote_count ? (
                  <span className="font-normal text-muted"> ({movie.vote_count.toLocaleString("en-US")} санал)</span>
                ) : null}
              </span>
            ) : null}
            {genres.map((g) => (
              <Link
                key={g.id}
                href={`/hailt?genre=${g.id}`}
                className="rounded-full bg-surface px-3 py-1 text-xs text-muted ring-1 ring-white/10 transition hover:text-accent"
              >
                {g.name_mn}
              </Link>
            ))}
            {movie.imdb_id && (
              <a
                href={`https://www.imdb.com/title/${movie.imdb_id}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded bg-[#f5c518] px-2 py-0.5 text-xs font-bold text-black transition hover:brightness-95"
              >
                IMDb
              </a>
            )}
          </div>

          {(movie.overview_mn ?? movie.overview) && (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
              {movie.overview_mn ?? movie.overview}
            </p>
          )}

          {(movie.budget || movie.revenue) && (
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
              {movie.budget ? (
                <span>
                  Төсөв: <span className="text-foreground">{formatMoney(movie.budget)}</span>
                </span>
              ) : null}
              {movie.revenue ? (
                <span>
                  Орлого: <span className="text-foreground">{formatMoney(movie.revenue)}</span>
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {activeVideo ? (
        <div id="player" className="mt-10 scroll-mt-20">
          <TrackPlay movieId={movie.id} videoId={activeVideo.id} />
          <div className="aspect-video w-full overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
            <iframe
              key={activeVideo.id}
              src={`https://www.youtube-nocookie.com/embed/${activeVideo.id}`}
              title={activeVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
          <div className="mt-4">
            <h2 className="text-lg font-semibold leading-snug text-foreground">{activeVideo.title}</h2>
            <Link
              href={`/suvag/${activeVideo.channels.id}`}
              className="mt-2 flex items-center gap-2 text-sm text-muted transition hover:text-accent"
            >
              <span className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-surface">
                {activeVideo.channels.avatar_url && (
                  <Image
                    src={activeVideo.channels.avatar_url}
                    alt={activeVideo.channels.title}
                    fill
                    sizes="28px"
                    className="object-cover"
                  />
                )}
              </span>
              <span className="flex flex-wrap items-center gap-x-1.5">
                <span className="font-medium">{activeVideo.channels.title}</span>
                <span>· {formatViews(activeVideo.view_count)}</span>
                <span>· {formatDate(activeVideo.published_at)}</span>
              </span>
            </Link>
          </div>
        </div>
      ) : (
        <p className="mt-10 text-muted">Энэ кинонд одоогоор тайлбар бичлэг алга.</p>
      )}

      {movie.videos.length > 1 && (
        <div className="mt-8">
          <h2 className="mb-4 text-lg font-bold">Бүх тайлбар бичлэгүүд ({movie.videos.length})</h2>

          <Link
            href={`/kino/${movie.slug}?v=${topVideo.id}#player`}
            className={`flex flex-col gap-3 rounded-lg p-3 ring-1 transition sm:flex-row ${
              topVideo.id === activeVideo?.id
                ? "bg-surface ring-accent/60"
                : "ring-white/5 hover:bg-surface hover:ring-white/10"
            }`}
          >
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded bg-surface sm:w-80">
              {topVideo.thumbnail_url && (
                <Image
                  src={topVideo.thumbnail_url}
                  alt={topVideo.title}
                  fill
                  sizes="(max-width: 640px) 100vw, 320px"
                  className="object-cover"
                />
              )}
              {topVideo.duration_seconds ? (
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-xs">
                  {formatDuration(topVideo.duration_seconds)}
                </span>
              ) : null}
              <span className="absolute left-1.5 top-1.5 rounded bg-accent px-2 py-0.5 text-xs font-semibold text-black">
                Хамгийн их үзэлттэй
              </span>
            </div>
            <div className="min-w-0">
              <p className="text-base font-semibold leading-snug">{topVideo.title}</p>
              <p className="mt-1.5 text-sm text-muted">
                {topVideo.channels.title} · {formatViews(topVideo.view_count)} ·{" "}
                {formatDate(topVideo.published_at)}
              </p>
            </div>
          </Link>

          {otherVideos.length > 0 && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {otherVideos.map((video) => {
                const active = video.id === activeVideo?.id;
                return (
                  <Link
                    key={video.id}
                    href={`/kino/${movie.slug}?v=${video.id}#player`}
                    className={`flex gap-3 rounded-lg p-2 ring-1 transition ${
                      active
                        ? "bg-surface ring-accent/60"
                        : "ring-white/5 hover:bg-surface hover:ring-white/10"
                    }`}
                  >
                    <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded bg-surface">
                      {video.thumbnail_url && (
                        <Image
                          src={video.thumbnail_url}
                          alt={video.title}
                          fill
                          sizes="144px"
                          className="object-cover"
                        />
                      )}
                      {video.duration_seconds ? (
                        <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 py-0.5 text-[10px]">
                          {formatDuration(video.duration_seconds)}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-medium leading-snug">{video.title}</p>
                      <p className="mt-1 text-xs text-muted">
                        {video.channels.title} · {formatViews(video.view_count)} ·{" "}
                        {formatDate(video.published_at)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
      {channelMovies.length > 0 && activeVideo && (
        <div className="mt-12">
          <Section title={`${activeVideo.channels.title} сувгийн бусад тайлбар`} href={`/suvag/${activeVideo.channels.id}`}>
            <MovieRow movies={channelMovies} />
          </Section>
        </div>
      )}

      {related.length > 0 && (
        <div className="mt-12">
          <Section title="Төстэй кинонууд">
            <MovieRow movies={related} />
          </Section>
        </div>
      )}
    </div>
  );
}
