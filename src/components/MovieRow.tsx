import MovieCard from "./MovieCard";
import ScrollRow from "./ScrollRow";
import { MovieCardData } from "@/lib/queries";

/** Horizontally scrollable poster row (home page sections). */
export default function MovieRow({
  movies,
  hrefPrefix = "/kino",
  priority = false,
}: {
  movies: MovieCardData[];
  hrefPrefix?: string;
  /** Eager-load the first posters (rows visible without scrolling). */
  priority?: boolean;
}) {
  return (
    <ScrollRow>
      {movies.map((m, i) => (
        <MovieCard key={m.id} movie={m} hrefPrefix={hrefPrefix} priority={priority && i < 6} />
      ))}
    </ScrollRow>
  );
}
