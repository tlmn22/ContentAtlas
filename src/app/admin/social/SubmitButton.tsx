"use client";

import { useFormStatus } from "react-dom";

/** A submit button that shows `pendingLabel` while its form's server action runs. */
export function SubmitButton({
  children,
  pendingLabel = "…",
  className = "rounded-lg border border-white/10 px-2.5 py-1 text-xs font-medium transition hover:bg-white/5 disabled:opacity-50",
}: {
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={className}>
      {pending ? pendingLabel : children}
    </button>
  );
}
