"use client";

/** Sélecteur à segments (un seul choix), utilisé pour les vues, périodes, filtres. */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="flex rounded-full bg-surface-2 p-1 text-sm ring-1 ring-line" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-medium whitespace-nowrap transition-all active:scale-95 ${
              on ? "bg-surface text-ink shadow-sm shadow-shadow" : "text-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
