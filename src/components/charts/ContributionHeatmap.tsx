"use client";

import React, { useMemo, useState } from "react";
import {
  HEATMAP_LABELS,
  type DateString,
  type HeatmapDay,
  type HeatmapModule,
} from "@/types";

const HEATMAP_MODULES_ORDER: HeatmapModule[] = [
  "combined",
  "coding",
  "mindfulness",
  "habits",
  "professional_selfgrowth",
];

const LEVEL_FILL_CLASSES: Record<HeatmapDay["level"], string> = {
  0: "fill-stone-100 stroke-stone-200/70 dark:fill-[#1b2420] dark:stroke-emerald-950/60",
  1: "fill-emerald-200 stroke-emerald-300/60 dark:fill-emerald-950/90 dark:stroke-emerald-800/70",
  2: "fill-emerald-400 stroke-emerald-500/40 dark:fill-emerald-800 dark:stroke-emerald-700/70",
  3: "fill-emerald-500 stroke-emerald-600/40 dark:fill-emerald-600 dark:stroke-emerald-500/60",
  4: "fill-emerald-700 stroke-emerald-800/40 dark:fill-emerald-400 dark:stroke-emerald-300/70",
};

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

function getIsoWeekdayIndex(dateStr: DateString): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 6 : day - 1; // Senin=0 .. Minggu=6
}

function formatDateId(dateStr: DateString): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${d} ${MONTH_SHORT_ID[m - 1] ?? ""} ${y}`;
}

interface PositionedCell {
  day: HeatmapDay;
  weekIndex: number;
  rowIndex: number;
}

export function ContributionHeatmap({
  days,
  title,
  compact = false,
}: {
  days: HeatmapDay[];
  title?: string;
  compact?: boolean;
}) {
  const [hovered, setHovered] = useState<HeatmapDay | null>(null);

  const { cells, weekCount, monthMarkers, totalCount, activeDays } =
    useMemo(() => {
      if (days.length === 0) {
        return {
          cells: [] as PositionedCell[],
          weekCount: 0,
          monthMarkers: [] as Array<{ weekIndex: number; label: string }>,
          totalCount: 0,
          activeDays: 0,
        };
      }

      const firstOffset = getIsoWeekdayIndex(days[0].date);
      const positioned: PositionedCell[] = [];
      const markers: Array<{ weekIndex: number; label: string }> = [];
      let lastMonth = "";
      let sum = 0;
      let active = 0;

      days.forEach((day, idx) => {
        const linear = firstOffset + idx;
        const weekIndex = Math.floor(linear / 7);
        const rowIndex = linear % 7;

        positioned.push({ day, weekIndex, rowIndex });

        const monthKey = day.date.slice(0, 7);
        if (monthKey !== lastMonth) {
          const monthNum = Number(day.date.slice(5, 7));
          const label = MONTH_SHORT_ID[monthNum - 1] ?? "";
          if (
            markers.length === 0 ||
            weekIndex - markers[markers.length - 1].weekIndex >= 2
          ) {
            markers.push({ weekIndex, label });
          }
          lastMonth = monthKey;
        }

        sum += day.count;
        if (day.count > 0) active += 1;
      });

      const totalWeeks = Math.ceil((firstOffset + days.length) / 7);
      return {
        cells: positioned,
        weekCount: totalWeeks,
        monthMarkers: markers,
        totalCount: sum,
        activeDays: active,
      };
    }, [days]);

  const cellSize = compact ? 11 : 13;
  const gap = compact ? 3 : 4;
  const step = cellSize + gap;
  const leftPad = compact ? 24 : 28;
  const topPad = 18;
  const svgWidth = Math.max(leftPad + weekCount * step + 24, 180);
  const svgHeight = topPad + 7 * step + 4;

  const dayLabels: Array<{ row: number; text: string }> = [
    { row: 0, text: "Sen" },
    { row: 2, text: "Rab" },
    { row: 4, text: "Jum" },
  ];

  return (
    <div className="rounded-xl border border-stone-200/70 bg-stone-50/50 p-3.5 dark:border-emerald-950/50 dark:bg-[#101613]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          {title ? (
            <h3 className="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {title}
            </h3>
          ) : null}
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            {totalCount} aktivitas dalam {activeDays} hari aktif
          </p>
        </div>

        <div className="min-h-[18px] text-[11px] text-stone-600 dark:text-stone-300">
          {hovered ? (
            <span className="rounded-md bg-white px-2 py-0.5 shadow-2xs ring-1 ring-stone-200/80 dark:bg-[#18211d] dark:ring-emerald-900/70">
              {formatDateId(hovered.date)}:{" "}
              <strong>{hovered.count}</strong> aktivitas
            </span>
          ) : (
            <span className="text-stone-400 dark:text-stone-500">
              Arahkan ke kotak untuk detail
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          width={svgWidth}
          height={svgHeight}
          role="img"
          aria-label={title ? `Heatmap ${title}` : "Heatmap kontribusi"}
          className="block select-none"
        >
          {/* Label bulan */}
          {monthMarkers.map((m) => (
            <text
              key={`${m.weekIndex}-${m.label}`}
              x={leftPad + m.weekIndex * step}
              y={11}
              className="fill-stone-400 text-[9px] dark:fill-stone-500"
            >
              {m.label}
            </text>
          ))}

          {/* Label hari */}
          {dayLabels.map((dl) => (
            <text
              key={dl.row}
              x={0}
              y={topPad + dl.row * step + cellSize - 2}
              className="fill-stone-400 text-[9px] dark:fill-stone-500"
            >
              {dl.text}
            </text>
          ))}

          {/* Sel kontribusi */}
          {cells.map(({ day, weekIndex, rowIndex }) => (
            <rect
              key={day.date}
              x={leftPad + weekIndex * step}
              y={topPad + rowIndex * step}
              width={cellSize}
              height={cellSize}
              rx={3}
              strokeWidth={1}
              tabIndex={0}
              onMouseEnter={() => setHovered(day)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(day)}
              onBlur={() => setHovered(null)}
              aria-label={`${formatDateId(day.date)}: ${day.count} aktivitas`}
              className={`cursor-pointer transition-opacity hover:opacity-80 focus:outline-none ${LEVEL_FILL_CLASSES[day.level]}`}
            />
          ))}
        </svg>
      </div>

      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-stone-400 dark:text-stone-500">
        <span>Sedikit</span>
        {([0, 1, 2, 3, 4] as const).map((lvl) => (
          <svg key={lvl} width={10} height={10} aria-hidden="true">
            <rect
              width={10}
              height={10}
              rx={2}
              strokeWidth={1}
              className={LEVEL_FILL_CLASSES[lvl]}
            />
          </svg>
        ))}
        <span>Banyak</span>
      </div>
    </div>
  );
}

export function DashboardHeatmaps({
  heatmaps,
}: {
  heatmaps: Record<HeatmapModule, HeatmapDay[]>;
}) {
  const [viewMode, setViewMode] = useState<"all" | HeatmapModule>("all");

  return (
    <div className="space-y-4">
      {/* Filter tampilan: Semua 5 Heatmap atau Fokus 1 Modul */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setViewMode("all")}
          className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
            viewMode === "all"
              ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950"
              : "bg-stone-100 text-stone-600 hover:bg-stone-200/80 dark:bg-[#19221e] dark:text-stone-300 dark:hover:bg-emerald-950/60"
          }`}
        >
          Semua 5 Heatmap
        </button>

        {HEATMAP_MODULES_ORDER.map((mod) => {
          const active = viewMode === mod;
          return (
            <button
              key={mod}
              type="button"
              onClick={() => setViewMode(mod)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200/80 dark:bg-[#19221e] dark:text-stone-300 dark:hover:bg-emerald-950/60"
              }`}
            >
              {HEATMAP_LABELS[mod]}
            </button>
          );
        })}
      </div>

      {viewMode === "all" ? (
        <div className="space-y-3">
          {/* Heatmap Utama: Gabungan Semua Jurnal */}
          <ContributionHeatmap
            days={heatmaps.combined}
            title={HEATMAP_LABELS.combined}
          />
          {/* 4 Heatmap per Modul */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {HEATMAP_MODULES_ORDER.filter((m) => m !== "combined").map(
              (mod) => (
                <ContributionHeatmap
                  key={mod}
                  days={heatmaps[mod]}
                  title={HEATMAP_LABELS[mod]}
                  compact
                />
              )
            )}
          </div>
        </div>
      ) : (
        <ContributionHeatmap
          days={heatmaps[viewMode]}
          title={HEATMAP_LABELS[viewMode]}
        />
      )}
    </div>
  );
}
