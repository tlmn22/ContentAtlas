"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  movie: "M4 5h16v14H4zM4 9h16M8 5v4M12 5v4M16 5v4",
  tv: "M3 6h18v12H3zM8 21h8M12 18v3",
  channel: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3",
};

const LINKS = [
  { href: "/", label: "Нүүр", icon: ICONS.home, desktop: false },
  { href: "/kino", label: "Кино", icon: ICONS.movie, desktop: true },
  { href: "/tv", label: "ТВ цуврал", icon: ICONS.tv, desktop: true },
  { href: "/suvag", label: "Сувгууд", icon: ICONS.channel, desktop: true },
  { href: "/hailt", label: "Хайлт", icon: ICONS.search, desktop: true },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Header links (md and up). */
export function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Үндсэн цэс" className="hidden items-center gap-1 text-sm md:flex">
      {LINKS.filter((l) => l.desktop).map((l) => {
        const active = isActive(pathname, l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 transition-colors ${
              active ? "bg-white/10 text-foreground" : "text-muted hover:text-foreground"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Fixed bottom tab bar on phones, where the header has no room for links. */
export function MobileTabBar() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return (
    <nav
      aria-label="Үндсэн цэс"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {LINKS.map((l) => {
          const active = isActive(pathname, l.href);
          return (
            <li key={l.href} className="flex-1">
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] transition-colors ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={active ? 2.2 : 1.8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d={l.icon} />
                </svg>
                {l.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
