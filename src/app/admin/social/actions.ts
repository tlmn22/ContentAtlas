"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { rewriteSocialPost, scanSocial, setSocialStatus, updateSocialBody, type SocialStatus } from "@/lib/social/social";

// /admin/* (and the server actions posted to it) is behind the session check in src/proxy.ts.

const postId = (form: FormData) => {
  const id = Number(form.get("id"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const back = (params: Record<string, string>) => `/admin/social?${new URLSearchParams(params)}`;

export async function scanSocialAction() {
  const r = await scanSocial({ force: true });
  revalidatePath("/admin/social");
  const text = r.added ? `${r.added} шинэ пост бэлдлээ.` : "Шинэ санал алга.";
  redirect(r.errors.length ? back({ error: `${text} Алдаа: ${r.errors.join("; ")}` }) : back({ ok: text }));
}

export async function setSocialStatusAction(form: FormData) {
  const id = postId(form);
  const s = form.get("status");
  const status: SocialStatus = s === "posted" ? "posted" : s === "dismissed" ? "dismissed" : "draft";
  if (id) await setSocialStatus(id, status);
  revalidatePath("/admin/social");
}

export async function rewriteSocialAction(form: FormData) {
  const id = postId(form);
  if (!id) return;
  const r = await rewriteSocialPost(id);
  revalidatePath("/admin/social");
  redirect(r.ok ? back({ ok: "Claude дахин бичлээ." }) : back({ error: r.error ?? "Алдаа гарлаа." }));
}

export type SaveResult = { ok: boolean; text: string } | null;

export async function saveSocialBodyAction(_prev: SaveResult, form: FormData): Promise<SaveResult> {
  const id = postId(form);
  const body = String(form.get("body") ?? "").trim();
  if (!id) return { ok: false, text: "Пост олдсонгүй." };
  if (!body || body.length > 5000) return { ok: false, text: "Текст 1–5000 тэмдэгт байна." };
  await updateSocialBody(id, body);
  revalidatePath("/admin/social");
  return { ok: true, text: "Хадгаллаа." };
}
