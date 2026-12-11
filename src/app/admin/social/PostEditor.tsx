"use client";

import { useActionState, useState } from "react";
import { saveSocialBodyAction } from "./actions";

/** Editable post text with Save and Copy (copies what's in the box, saved or not). */
export function PostEditor({ id, body, readOnly = false }: { id: number; body: string; readOnly?: boolean }) {
  const [text, setText] = useState(body);
  const [copied, setCopied] = useState(false);
  const [message, action, pending] = useActionState(saveSocialBodyAction, null);
  const dirty = text !== body;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <form action={action} className="flex flex-1 flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <textarea
        name="body"
        value={text}
        onChange={(e) => setText(e.target.value)}
        readOnly={readOnly}
        rows={12}
        maxLength={5000}
        aria-label="Постын текст"
        className="w-full flex-1 resize-y rounded-lg border border-white/10 bg-background px-3 py-2 text-sm leading-relaxed outline-none focus:border-accent"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-black transition hover:opacity-90"
        >
          {copied ? "Хуулагдлаа ✓" : "Текст хуулах"}
        </button>
        {!readOnly && (
          <button
            disabled={!dirty || pending}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-sm font-medium transition hover:bg-white/5 disabled:opacity-40"
          >
            {pending ? "…" : "Хадгалах"}
          </button>
        )}
        <span className="text-xs tabular-nums text-muted">{text.length} тэмдэгт</span>
        {message && !pending && !dirty && (
          <span className={`text-xs ${message.ok ? "text-green-400" : "text-red-400"}`}>{message.text}</span>
        )}
      </div>
    </form>
  );
}
