import Link from "next/link";
import { ReactNode } from "react";

export default function Section({
  title,
  href,
  count,
  children,
}: {
  title: string;
  href?: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="mt-10 first:mt-0">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="flex items-center gap-2.5 text-lg font-bold sm:text-xl">
          <span aria-hidden className="h-5 w-1 rounded-full bg-accent" />
          {title}
        </h2>
        {href ? (
          <Link
            href={href}
            className="group/more shrink-0 text-sm text-muted transition-colors hover:text-accent"
          >
            Бүгдийг үзэх{typeof count === "number" ? ` (${count})` : ""}{" "}
            <span className="inline-block transition-transform group-hover/more:translate-x-0.5">→</span>
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
