import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import * as q from "./queries";

/**
 * Cached reads for the public site. Every public page used to hit Supabase
 * 10-20 times per request; these serve the same data from Next's cache and
 * refresh it in the background at most every REVALIDATE seconds.
 *
 * Admin pages keep using ./queries directly so they always see live data.
 * Anything that changes the catalog (admin actions, the ingest cron) calls
 * refreshCatalog() so visitors see the change right away.
 */
const CATALOG_TAG = "catalog";
export const REVALIDATE = 300;

function cached<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string) {
  return unstable_cache(fn, [key], { tags: [CATALOG_TAG], revalidate: REVALIDATE });
}

export const getGenres = cached(q.getGenres, "genres");
export const getGenreMovieCounts = cached(q.getGenreMovieCounts, "genre-counts");
export const getCountryMovieCounts = cached(q.getCountryMovieCounts, "country-counts");
export const getActiveChannels = cached(q.getActiveChannels, "active-channels");
export const getFeaturedMovies = cached(q.getFeaturedMovies, "featured");
export const getLatestMovies = cached(q.getLatestMovies, "latest");
export const getPopularMovies = cached(q.getPopularMovies, "popular");
export const getTopRatedMovies = cached(q.getTopRatedMovies, "top-rated");
export const getMoviesByGenre = cached(q.getMoviesByGenre, "by-genre");
export const getMoviesByCountry = cached(q.getMoviesByCountry, "by-country");
export const getLatestTvShows = cached(q.getLatestTvShows, "latest-tv");
export const getAllTvShows = cached(q.getAllTvShows, "all-tv");
export const getAllMoviesForTable = cached(q.getAllMoviesForTable, "all-movies-table");
export const getMovieBySlug = cached(q.getMovieBySlug, "movie");
export const getTvShowBySlug = cached(q.getTvShowBySlug, "tv-show");
export const getRelatedMovies = cached(q.getRelatedMovies, "related");
export const getChannelMovies = cached(q.getChannelMovies, "channel-movies");
export const getChannelWithVideos = cached(q.getChannelWithVideos, "channel-videos");
export const searchMovies = cached(q.searchMovies, "search");

/** Drops every cached public read and page; call after changing movies, videos or channels. */
export function refreshCatalog() {
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}
