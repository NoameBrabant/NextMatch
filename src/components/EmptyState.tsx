import Link from "next/link";

export function EmptyState({ title, text, cta }: { title: string; text: string; cta?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-panel-2 px-6 py-12 text-center">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-muted">{text}</p>
      {cta && (
        <Link href={cta.href} className="mt-2 rounded-full bg-white px-5 py-2 text-sm font-semibold text-black hover:scale-105">
          {cta.label}
        </Link>
      )}
    </div>
  );
}
