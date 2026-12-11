import Image from "next/image";
import Link from "next/link";
import ScrollRow from "./ScrollRow";
import { Channel } from "@/lib/types";

/** Horizontally scrollable row of registered channels (avatar + name). */
export default function ChannelRow({ channels }: { channels: Channel[] }) {
  return (
    <ScrollRow>
      {channels.map((c) => (
        <Link
          key={c.id}
          href={`/suvag/${c.id}`}
          className="group flex w-20 shrink-0 snap-start flex-col items-center gap-1.5 text-center"
          title={c.title}
        >
          <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-surface ring-2 ring-white/10 transition duration-300 group-hover:scale-105 group-hover:ring-accent">
            {c.avatar_url && (
              <Image src={c.avatar_url} alt={c.title} fill sizes="64px" className="object-cover" />
            )}
          </span>
          <span className="line-clamp-2 text-xs text-muted transition-colors group-hover:text-foreground">{c.title}</span>
        </Link>
      ))}
    </ScrollRow>
  );
}
