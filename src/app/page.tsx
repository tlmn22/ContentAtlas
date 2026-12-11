import Link from "next/link";
import ChannelRow from "@/components/ChannelRow";
import HeroCarousel from "@/components/HeroCarousel";
import MovieRow from "@/components/MovieRow";
import Section from "@/components/Section";
import Sidebar from "@/components/Sidebar";
import { COUNTRIES } from "@/lib/countries";
import {
  getActiveChannels,
  getCountryMovieCounts,
  getFeaturedMovies,
  getGenreMovieCounts,
  getGenres,
  getLatestMovies,
  getLatestTvShows,
  getMoviesByCountry,
  getMoviesByGenre,
  getPopularMovies,
  getTopRatedMovies,
} from "@/lib/public-data";

// Static page rebuilt in the background at most every 5 minutes (and right
// after admin edits / ingest, see refreshCatalog), instead of ~20 DB queries per visit.
export const revalidate = 300;

// Action, comedy, horror: the rest stay one click away in the sidebar.
const HOME_GENRE_IDS = [28, 35, 27];
const HOME_COUNTRY_CODES = ["KR", "IN"];

async function loadHome() {
  const genres = await getGenres();
  const homeGenres = HOME_GENRE_IDS.map((id) => genres.find((g) => g.id === id)).filter(
    (g) => g !== undefined
  );
  const homeCountries = HOME_COUNTRY_CODES.map((code) => COUNTRIES.find((c) => c.code === code)).filter(
    (c) => c !== undefined
  );
  const [featured, channels, genreCounts, countryCounts, latest, popular, topRated, tvShows, genreRows, countryRows] =
    await Promise.all([
      getFeaturedMovies(5),
      getActiveChannels(),
      getGenreMovieCounts(),
      getCountryMovieCounts(),
      getLatestMovies(15),
      getPopularMovies(15),
      getTopRatedMovies(15),
      getLatestTvShows(15),
      Promise.all(
        homeGenres.map((g) => getMoviesByGenre(g.id, 15).then((movies) => ({ genre: g, movies })))
      ),
      Promise.all(
        homeCountries.map((c) => getMoviesByCountry(c.code, 15).then((movies) => ({ country: c, movies })))
      ),
    ]);
  return {
    featured,
    genres,
    channels,
    genreCounts,
    countryCounts,
    latest,
    popular,
    topRated,
    tvShows,
    genreRows,
    countryRows,
  };
}

export default async function HomePage() {
  let data: Awaited<ReturnType<typeof loadHome>>;
  try {
    data = await loadHome();
  } catch (e) {
    // In production a failed background rebuild must throw, so the last good page
    // keeps being served instead of this setup notice getting cached.
    if (process.env.NODE_ENV === "production") throw e;
    return (
      <div className="py-24 text-center">
        <h1 className="text-xl font-bold">Тохиргоо дутуу байна</h1>
        <p className="mt-3 text-muted">
          Өгөгдлийн сантай холбогдож чадсангүй. <code>.env.local</code> файлд Supabase түлхүүрүүдээ
          тохируулаад, <code>supabase/migrations</code> доторх schema-г ажиллуулна уу.
        </p>
      </div>
    );
  }

  const {
    featured,
    genres,
    channels,
    genreCounts,
    countryCounts,
    latest,
    popular,
    topRated,
    tvShows,
    genreRows,
    countryRows,
  } = data;
  const isEmpty = latest.length === 0 && popular.length === 0;

  return (
    <div>
      <h1 className="sr-only">KinoTailbar — Кино тайлбарын нэгдсэн сан</h1>

      {featured.length > 0 ? (
        <HeroCarousel movies={featured} />
      ) : (
        <div className="mt-6 rounded-2xl bg-gradient-to-r from-surface to-background p-6 ring-1 ring-white/5 sm:p-10">
          <p className="text-2xl font-extrabold sm:text-3xl">Кино тайлбарын нэгдсэн сан</p>
          <p className="mt-2 text-sm text-muted sm:text-base">
            Монголын шилдэг кино тайлбар сувгуудын бичлэгүүдийг нэг дороос
          </p>
        </div>
      )}

      <div className="mt-10 flex flex-col gap-10 md:flex-row md:items-start">
        <div className="min-w-0 flex-1">
          {isEmpty ? (
            <div className="py-20 text-center text-muted">
              <p>Одоогоор контент алга. Ingestion worker ажиллуулсны дараа кинонууд энд гарч ирнэ.</p>
              <p className="mt-2 text-sm">
                <Link href="/admin" className="text-accent hover:underline">
                  /admin
                </Link>{" "}
                хуудсаар суваг нэмээд <code>npm run ingest</code> ажиллуулна уу.
              </p>
            </div>
          ) : (
            <>
              {latest.length > 0 && (
                <Section title="Шинэ нэмэгдсэн" href="/hailt?sort=new">
                  <MovieRow movies={latest} priority />
                </Section>
              )}
              {popular.length > 0 && (
                <Section title="Их үзэлттэй" href="/hailt?sort=views">
                  <MovieRow movies={popular} />
                </Section>
              )}
              {channels.length > 0 && (
                <Section title="Тайлбарын сувгууд" href="/suvag">
                  <ChannelRow channels={channels} />
                </Section>
              )}
              {topRated.length > 0 && (
                <Section title="Өндөр үнэлгээтэй" href="/hailt?sort=rating">
                  <MovieRow movies={topRated} />
                </Section>
              )}
              {tvShows.length > 0 && (
                <Section title="ТВ цуврал" href="/tv">
                  <MovieRow movies={tvShows} hrefPrefix="/tv" />
                </Section>
              )}
              {genreRows.map(
                ({ genre, movies }) =>
                  movies.length > 0 && (
                    <Section
                      key={genre.id}
                      title={genre.name_mn}
                      href={`/hailt?genre=${genre.id}`}
                      count={genreCounts[genre.id] ?? movies.length}
                    >
                      <MovieRow movies={movies} />
                    </Section>
                  )
              )}
              {countryRows.map(
                ({ country, movies }) =>
                  movies.length > 0 && (
                    <Section
                      key={country.code}
                      title={`${country.name_mn} кино`}
                      href={`/hailt?country=${country.code}`}
                      count={countryCounts[country.code] ?? movies.length}
                    >
                      <MovieRow movies={movies} />
                    </Section>
                  )
              )}
            </>
          )}
        </div>

        {genres.length > 0 && (
          <aside className="md:sticky md:top-20 md:order-first md:max-h-[calc(100vh-6rem)] md:w-48 md:shrink-0 md:overflow-y-auto md:pr-1 thin-scroll">
            <Sidebar
              genres={genres}
              counts={genreCounts}
              countries={COUNTRIES}
              countryCounts={countryCounts}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
