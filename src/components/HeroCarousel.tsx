"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatViews } from "@/lib/format";
import type { FeaturedMovie } from "@/lib/queries";
import { backdropUrl } from "@/lib/tmdb";

const INTERVAL_MS = 7000;

/** Home-page hero: crossfading backdrops of this month's most-watched recaps. */
export default function HeroCarousel({ movies }: { movies: FeaturedMovie[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = movies.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const t = setTimeout(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % count);
    }, INTERVAL_MS);
    return () => clearTimeout(t);
  }, [index, paused, count]);

  if (count === 0) return null;
  const go = (i: number) => setIndex((i + count) % count);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Онцлох кинонууд"
      className="relative mt-4 h-[26rem] overflow-hidden rounded-2xl bg-surface ring-1 ring-white/5 sm:mt-6 sm:h-[30rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      {movies.map((m, i) => {
        const active = i === index;
        const name = m.title_mn ?? m.title;
        const blurb = m.overview_mn ?? m.tagline;
        return (
          <div
            key={m.id}
            data-active={active}
            aria-hidden={!active}
            className={`hero-slide absolute inset-0 ${active ? "z-10 opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <Image
              src={backdropUrl(m.backdrop_path)!}
              alt=""
              fill
              priority={i === 0}
              sizes="(max-width: 1152px) 100vw, 1152px"
              className="object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/30 to-transparent" />

            <div className="absolute inset-x-0 bottom-0 p-5 pb-12 sm:p-10 sm:pb-14">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">Энэ сарын топ тайлбар</p>
              <h2 className="mt-2 max-w-2xl text-3xl font-extrabold leading-tight drop-shadow sm:text-5xl">{name}</h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-2 text-sm text-foreground/80">
                {m.vote_average ? <span className="font-semibold text-accent">★ {Number(m.vote_average).toFixed(1)}</span> : null}
                {m.year && <span>{m.year}</span>}
                {m.video.channel && <span>· {m.video.channel}</span>}
                {m.video.views ? <span>· {formatViews(m.video.views)}</span> : null}
              </p>
              {blurb && <p className="mt-3 line-clamp-2 max-w-xl text-sm text-foreground/75 sm:text-base">{blurb}</p>}
              <Link
                href={`/kino/${m.slug}`}
                tabIndex={active ? 0 : -1}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-2.5 text-sm font-bold text-black shadow-lg shadow-accent/20 transition hover:scale-105 hover:brightness-110 active:scale-100"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
                Тайлбар үзэх
              </Link>
            </div>
          </div>
        );
      })}

      {count > 1 && (
        <div className="absolute bottom-5 right-5 z-20 flex gap-1.5 sm:right-10">
          {movies.map((m, i) => (
            <button
              key={m.id}
              type="button"
              aria-label={`${i + 1}-р слайд`}
              aria-current={i === index}
              onClick={() => go(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === index ? "w-7 bg-accent" : "w-3 bg-white/30 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
