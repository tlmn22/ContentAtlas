import Link from "next/link";
import { after } from "next/server";
import { hasAiKey } from "@/lib/social/ai";
import { listSocialPosts, scanSocial, type SocialPost, type SocialStatus } from "@/lib/social/social";
import { KIND_LABEL } from "@/lib/social/templates";
import { rewriteSocialAction, scanSocialAction, setSocialStatusAction } from "./actions";
import { PostEditor } from "./PostEditor";
import { SubmitButton } from "./SubmitButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "Facebook пост · Админ" };

const TABS: { key: SocialStatus; label: string }[] = [
  { key: "draft", label: "Ноорог" },
  { key: "posted", label: "Нийтэлсэн" },
  { key: "dismissed", label: "Хассан" },
];

const KIND_STYLE: Record<string, string> = {
  weekly: "bg-accent text-black",
  new: "bg-sky-500 text-black",
  multi: "bg-rose-500 text-white",
};

interface Props {
  searchParams: Promise<{ status?: string; ok?: string; error?: string }>;
}

export default async function SocialPage({ searchParams }: Props) {
  const sp = await searchParams;
  const status = TABS.find((t) => t.key === sp.status)?.key ?? "draft";

  let posts: SocialPost[] = [];
  let loadError: string | null = null;
  try {
    posts = await listSocialPosts(status);
    // No cron job: opening the page looks for new things to post about in the background.
    after(() => scanSocial().catch((e) => console.error("social scan failed", e)));
  } catch (e) {
    loadError = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String(e.message) : String(e);
  }

  return (
    <div className="mt-8 space-y-5">
      <p className="text-sm text-muted">
        <Link href="/admin" className="text-accent hover:underline">
          ← Админ
        </Link>
      </p>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Facebook пост</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Сайтын өгөгдлөөс постын ноорог бэлдэнэ: 7 хоногийн топ, шинэ тайлбар, олон суваг тайлбарласан кино.
            Текстээ засаад хуулж, зургаа татаж аваад page дээрээ өөрөө тавина. Автоматаар нийтлэхгүй.
          </p>
        </div>
        <form action={scanSocialAction}>
          <SubmitButton
            pendingLabel="Хайж байна…"
            className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-black transition hover:opacity-90 disabled:opacity-50"
          >
            ↻ Шинэ санал хайх
          </SubmitButton>
        </form>
      </div>

      {sp.ok && <p className="rounded-lg bg-green-500/10 px-4 py-2 text-sm text-green-400">{sp.ok}</p>}
      {sp.error && <p className="rounded-lg bg-red-500/10 px-4 py-2 text-sm text-red-400">{sp.error}</p>}

      {!hasAiKey() && (
        <p className="rounded-lg bg-white/5 px-4 py-2 text-sm text-muted">
          <b>ANTHROPIC_API_KEY</b> тохируулагдаагүй тул постууд бэлэн загвараар бичигдэнэ.
        </p>
      )}

      <nav className="flex gap-1.5 text-sm">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === "draft" ? "/admin/social" : `/admin/social?status=${t.key}`}
            className={`rounded-full px-3 py-1 font-medium transition ${
              status === t.key ? "bg-white text-black" : "bg-white/5 text-muted hover:text-foreground"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {loadError ? (
        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-sm">
          <p className="font-semibold text-red-400">Пост ачаалж чадсангүй: {loadError}</p>
          <p className="mt-2 text-muted">
            <code>social_posts</code> хүснэгт байхгүй бол Supabase SQL Editor дээр{" "}
            <code>supabase/migrations/0009_social_posts.sql</code> файлыг ажиллуулна уу.
          </p>
        </div>
      ) : posts.length === 0 ? (
        <p className="rounded-xl bg-white/5 p-10 text-center text-sm text-muted">
          {status === "draft" ? "Ноорог алга. \"Шинэ санал хайх\" дарна уу." : "Энд одоогоор пост алга."}
        </p>
      ) : (
        <div className="grid gap-4">
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function PostCard({ post: p }: { post: SocialPost }) {
  const img = `/admin/social/${p.id}/image`;
  const when = new Date(p.status === "posted" && p.postedAt ? p.postedAt : p.createdAt).toLocaleString("mn-MN", {
    timeZone: "Asia/Ulaanbaatar",
    dateStyle: "short",
    timeStyle: "short",
  });
  return (
    <article className="flex flex-col gap-4 rounded-xl border border-white/10 bg-surface p-4 lg:flex-row">
      <div className="flex shrink-0 flex-col gap-2 lg:w-64">
        <a href={img} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-white/10">
          {/* eslint-disable-next-line @next/next/no-img-element -- generated per post, admin only */}
          <img src={img} alt={`${p.title}: постын зураг`} width={1080} height={1350} loading="lazy" className="aspect-[4/5] w-full bg-background" />
        </a>
        <a
          href={`${img}?download=1`}
          className="rounded-lg border border-white/10 px-3 py-1.5 text-center text-sm font-medium transition hover:bg-white/5"
        >
          ⬇ Зураг татах (1080×1350)
        </a>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded px-1.5 py-0.5 font-semibold ${KIND_STYLE[p.kind]}`}>{KIND_LABEL[p.kind]}</span>
          <span className="font-medium">{p.title}</span>
          <span className="text-muted">
            {p.status === "posted" ? "Нийтэлсэн " : ""}
            {when}
          </span>
          <span className="text-muted">· {p.aiWritten ? "Claude бичсэн" : "Загвар текст"}</span>
        </div>

        <PostEditor key={p.body} id={p.id} body={p.body} readOnly={p.status !== "draft"} />

        <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          {p.status === "draft" ? (
            <>
              <StatusButton id={p.id} status="posted" className="rounded-lg bg-green-500/15 px-2.5 py-1 text-xs font-semibold text-green-400 transition hover:bg-green-500/25 disabled:opacity-50">
                ✓ Нийтэлсэн гэж тэмдэглэх
              </StatusButton>
              {hasAiKey() && (
                <form action={rewriteSocialAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton pendingLabel="Бичиж байна…">✨ Claude-ээр дахин бичих</SubmitButton>
                </form>
              )}
              <StatusButton id={p.id} status="dismissed">
                Хасах
              </StatusButton>
            </>
          ) : (
            <StatusButton id={p.id} status="draft">
              ↩ Ноорог руу буцаах
            </StatusButton>
          )}
          {p.linkUrl && (
            <a href={p.linkUrl} target="_blank" rel="noopener noreferrer" className="ml-auto truncate text-xs text-muted hover:text-accent">
              {p.linkUrl}
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

function StatusButton({
  id,
  status,
  className,
  children,
}: {
  id: number;
  status: SocialStatus;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <form action={setSocialStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton className={className}>{children}</SubmitButton>
    </form>
  );
}
