import React from "react";
import { MOOD_OPTIONS, type MoodLevel } from "@/types";

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-stone-200/80 bg-white/90 p-5 shadow-xs transition-colors dark:border-emerald-950/60 dark:bg-[#141b18]/90 ${className}`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function ProgressBar({
  percent,
  colorClass = "bg-emerald-600 dark:bg-emerald-500",
  label,
}: {
  percent: number;
  colorClass?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-stone-100 dark:bg-stone-800"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? `Progres ${clamped}%`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

const MOOD_BADGE_CLASSES: Record<MoodLevel, string> = {
  GREAT:
    "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/70",
  GOOD:
    "bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/70 dark:text-teal-300 dark:border-teal-800/70",
  OKAY:
    "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
  LOW:
    "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70",
  DRAINED:
    "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
};

export function getMoodMeta(mood: MoodLevel | null) {
  if (!mood) return null;
  return MOOD_OPTIONS.find((item) => item.value === mood) ?? null;
}

export function MoodBadge({ mood }: { mood: MoodLevel | null }) {
  const meta = getMoodMeta(mood);
  if (!meta) {
    return (
      <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
        Belum diisi
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${MOOD_BADGE_CLASSES[meta.value]}`}
    >
      {meta.label}
    </span>
  );
}
