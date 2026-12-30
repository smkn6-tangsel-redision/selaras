"use client";

import React, { useId, useMemo, useState } from "react";
import {
  MOOD_OPTIONS,
  type BatteryTrendPoint,
  type DateString,
  type MoodLevel,
  type MoodStripItem,
} from "@/types";

const DAY_SHORT_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTH_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatShortDay(dateStr: DateString): { weekday: string; dayMonth: string } {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: DAY_SHORT_ID[dt.getUTCDay()] ?? "",
    dayMonth: `${d} ${MONTH_SHORT_ID[m - 1] ?? ""}`,
  };
}

const MOOD_SURFACE_CLASSES: Record<MoodLevel, string> = {
  GREAT:
    "border-emerald-200 bg-emerald-50/90 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-200",
  GOOD:
    "border-teal-200 bg-teal-50/90 text-teal-800 dark:border-teal-800/70 dark:bg-teal-950/60 dark:text-teal-200",
  OKAY:
    "border-amber-200 bg-amber-50/90 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200",
  LOW:
    "border-orange-200 bg-orange-50/90 text-orange-800 dark:border-orange-800/70 dark:bg-orange-950/50 dark:text-orange-200",
  DRAINED:
    "border-rose-200 bg-rose-50/90 text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200",
};

function MoodFaceGlyph({ mood }: { mood: MoodLevel | null }) {
  if (!mood) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 text-stone-400" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
        <circle cx="12" cy="12" r="9" strokeDasharray="3 3" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="0.8" fill="currentColor" />
      <circle cx="15" cy="10" r="0.8" fill="currentColor" />
      {mood === "GREAT" ? (
        <path d="M8 14.2c1 1.9 2.4 2.8 4 2.8s3-.9 4-2.8" />
      ) : mood === "GOOD" ? (
        <path d="M8.5 14.5c1 1.3 2.2 2 3.5 2s2.5-.7 3.5-2" />
      ) : mood === "OKAY" ? (
        <line x1="9" y1="15" x2="15" y2="15" />
      ) : mood === "LOW" ? (
        <path d="M9 16c1-1 2-1.4 3-1.4s2 .4 3 1.4" />
      ) : (
        <path d="M8.5 16.5c1-1.5 2.2-2.2 3.5-2.2s2.5.7 3.5 2.2" />
      )}
    </svg>
  );
}

export function MoodStrip({ items }: { items: MoodStripItem[] }) {
  return (
    <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[420px] grid-cols-7 gap-1.5 sm:min-w-0 sm:gap-2">
        {items.map((item) => {
          const { weekday, dayMonth } = formatShortDay(item.date);
          const meta = item.mood
            ? MOOD_OPTIONS.find((m) => m.value === item.mood)
            : null;

          return (
            <div
              key={item.date}
              className={`flex flex-col items-center justify-between rounded-xl border px-1.5 py-2.5 text-center transition-colors ${
                item.mood
                  ? MOOD_SURFACE_CLASSES[item.mood]
                  : "border-stone-200/80 bg-stone-50/70 text-stone-400 dark:border-emerald-950/60 dark:bg-[#101613] dark:text-stone-500"
              }`}
            >
              <span className="text-[10px] font-medium uppercase tracking-wide opacity-80">
                {weekday}
              </span>
              <div className="my-1.5">
                <MoodFaceGlyph mood={item.mood} />
              </div>
              <span className="line-clamp-1 text-[10px] font-semibold">
                {meta ? meta.label : "Kosong"}
              </span>
              <span className="mt-0.5 text-[9px] opacity-70">{dayMonth}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BatteryTrendChart({ points }: { points: BatteryTrendPoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradientId = `selaras-battery-${useId().replace(/:/g, "")}`;

  const width = 560;
  const height = 180;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coordinates = useMemo(() => {
    const count = Math.max(points.length, 1);
    return points.map((pt, index) => {
      const x =
        count === 1
          ? padLeft + plotW / 2
          : padLeft + (index / (count - 1)) * plotW;
      const y =
        pt.batteryLevel !== null
          ? padTop + (1 - Math.max(0, Math.min(100, pt.batteryLevel)) / 100) * plotH
          : null;
      return { ...pt, x, y, index };
    });
  }, [points, plotW, plotH]);

  const hasValidPoints = coordinates.some((c) => c.y !== null);

  // Pisahkan path per segmen kontigu agar garis & area tidak menjembatani celah null
  const { linePath, areaPaths } = useMemo(() => {
    const segments: Array<Array<{ x: number; y: number }>> = [];
    let current: Array<{ x: number; y: number }> = [];

    for (const pt of coordinates) {
      if (pt.y !== null) {
        current.push({ x: pt.x, y: pt.y });
      } else if (current.length > 0) {
        segments.push(current);
        current = [];
      }
    }
    if (current.length > 0) segments.push(current);

    const baseline = padTop + plotH;
    const lines = segments
      .filter((seg) => seg.length >= 2)
      .map((seg) =>
        seg
          .map(
            (pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
          )
          .join(" ")
      )
      .join(" ");

    const areas = segments
      .filter((seg) => seg.length >= 2)
      .map((seg) => {
        const line = seg
          .map(
            (pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
          )
          .join(" ");
        const first = seg[0];
        const last = seg[seg.length - 1];
        return `${line} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
      });

    return { linePath: lines, areaPaths: areas };
  }, [coordinates, plotH]);

  const activePoint =
    hoveredIdx !== null ? coordinates[hoveredIdx] ?? null : null;
  const activeMoodMeta =
    activePoint?.mood
      ? MOOD_OPTIONS.find((m) => m.value === activePoint.mood)
      : null;

  if (!hasValidPoints) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-8 text-center text-xs text-stone-500 dark:border-emerald-950/70 dark:bg-[#101613] dark:text-stone-400">
        Belum ada data Social Battery dalam 14 hari terakhir. Gunakan tombol
        Check-In Ringkas untuk mulai mencatat energi sosialmu.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex min-h-[22px] flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-stone-500 dark:text-stone-400">
          Tren kapasitas energi sosial 14 hari terakhir (0–100%)
        </span>
        {activePoint ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            {formatShortDay(activePoint.date).dayMonth}:{" "}
            {activePoint.batteryLevel !== null
              ? `${activePoint.batteryLevel}%`
              : "Belum diisi"}
            {activeMoodMeta ? ` · ${activeMoodMeta.label}` : ""}
          </span>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[360px] select-none"
          role="img"
          aria-label="Grafik tren Social Battery 14 hari"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Garis referensi 0%, 50%, 100% */}
          {[0, 50, 100].map((val) => {
            const y = padTop + (1 - val / 100) * plotH;
            return (
              <g key={val}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  strokeDasharray={val === 50 ? "4 4" : undefined}
                  strokeWidth={1}
                  className="stroke-stone-200 dark:stroke-emerald-950/70"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-stone-400 text-[9px] dark:fill-stone-500"
                >
                  {val}%
                </text>
              </g>
            );
          })}

          {/* Area & garis tren */}
          {areaPaths.map((d, i) => (
            <path key={i} d={d} fill={`url(#${gradientId})`} />
          ))}
          {linePath ? (
            <path
              d={linePath}
              fill="none"
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-emerald-600 dark:stroke-emerald-400"
            />
          ) : null}

          {/* Label tanggal di sumbu X (hindari tabrakan pada idx 12 & 13) */}
          {coordinates.map((pt, idx) => {
            const showLabel =
              idx === 0 ||
              idx === coordinates.length - 1 ||
              (idx % 3 === 0 && idx < coordinates.length - 2);
            const { dayMonth } = formatShortDay(pt.date);
            return (
              <g key={pt.date}>
                {showLabel ? (
                  <text
                    x={pt.x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-stone-400 text-[9px] dark:fill-stone-500"
                  >
                    {dayMonth}
                  </text>
                ) : null}

                {pt.y !== null ? (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === idx ? 5 : 3.5}
                    tabIndex={0}
                    aria-label={`${dayMonth}: ${pt.batteryLevel}%`}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onFocus={() => setHoveredIdx(idx)}
                    onBlur={() => setHoveredIdx(null)}
                    className="cursor-pointer fill-emerald-600 stroke-white stroke-2 transition-all focus:outline-none dark:fill-emerald-400 dark:stroke-[#141b18]"
                  />
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
