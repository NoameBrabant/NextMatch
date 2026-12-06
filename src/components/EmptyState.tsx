import Link from "next/link";
import { CalendarIcon } from "./Icons";

export function EmptyState({ title, text, cta }: { title: string; text: string; cta?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-surface-2 px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent-ink">
        <CalendarIcon size={22} />
      </span>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-muted">{text}</p>
      {cta && (
        <Link
          href={cta.href}
          className="mt-2 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition hover:-translate-y-px hover:brightness-105 active:translate-y-0 active:scale-[0.97]"
        >
          {cta.label}
        </Link>
      )}
    </div>
  );
}
