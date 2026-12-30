"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CHARACTER_TRAITS,
  type CharacterScoreMap,
  type CharacterTrait,
  type RadarChartProps,
} from "@/types";

const MAX_SCORE = 10;
const MIN_SCORE = 1;
const RING_LEVELS = [2, 4, 6, 8, 10] as const;

function clampScore(value: number): number {
  if (Number.isNaN(value)) return MIN_SCORE;
  return Math.max(MIN_SCORE, Math.min(MAX_SCORE, Math.round(value)));
}

function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleRad: number
): { x: number; y: number } {
  return {
    x: cx + radius * Math.cos(angleRad),
    y: cy + radius * Math.sin(angleRad),
  };
}

function buildPolygonPoints(
  scores: CharacterScoreMap,
  cx: number,
  cy: number,
  maxRadius: number
): string {
  const count = CHARACTER_TRAITS.length;
  return CHARACTER_TRAITS.map((trait, index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    const score = clampScore(scores[trait.key] ?? MIN_SCORE);
    const radius = (score / MAX_SCORE) * maxRadius;
    const { x, y } = polarToCartesian(cx, cy, radius, angle);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
}

/**
 * Komponen Radar Chart 9 Nilai Karakter (SVG custom tanpa library eksternal).
 * Mengikuti kontrak `RadarChartProps` dari `src/types/index.ts` agar dapat
 * dipakai langsung oleh Dashboard (Orang 1) dan Modul Karakter (Orang 2).
 */
export function RadarChart({
  values,
  primaryLabel = "Saat ini",
  compareValues = null,
  compareLabel = "Pembanding",
  size = 340,
  interactive = false,
  onChange,
  className = "",
}: RadarChartProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragMovedRef = useRef(false);
  const [activeTrait, setActiveTrait] = useState<CharacterTrait | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const count = CHARACTER_TRAITS.length;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = size * 0.31;
  const labelRadius = maxRadius + 24;
  // Padding horizontal extra agar label terpanjang ("Rendah Hati (10)") tidak terpotong di layar sempit
  const padX = 72;
  const padY = 16;
  const vbWidth = size + padX * 2;
  const vbHeight = size + padY * 2;

  const axes = useMemo(() => {
    return CHARACTER_TRAITS.map((trait, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
      const end = polarToCartesian(cx, cy, maxRadius, angle);
      const labelPos = polarToCartesian(cx, cy, labelRadius, angle);
      const score = clampScore(values[trait.key] ?? MIN_SCORE);
      const point = polarToCartesian(
        cx,
        cy,
        (score / MAX_SCORE) * maxRadius,
        angle
      );

      let textAnchor: "start" | "middle" | "end" = "middle";
      if (Math.cos(angle) > 0.25) textAnchor = "start";
      else if (Math.cos(angle) < -0.25) textAnchor = "end";

      return {
        ...trait,
        index,
        angle,
        end,
        labelPos,
        textAnchor,
        score,
        point,
      };
    });
  }, [count, cx, cy, labelRadius, maxRadius, values]);

  const primaryPolygon = useMemo(
    () => buildPolygonPoints(values, cx, cy, maxRadius),
    [values, cx, cy, maxRadius]
  );

  const comparePolygon = useMemo(
    () =>
      compareValues ? buildPolygonPoints(compareValues, cx, cy, maxRadius) : null,
    [compareValues, cx, cy, maxRadius]
  );

  const updateFromPointer = (
    clientX: number,
    clientY: number,
    lockedTrait?: CharacterTrait
  ) => {
    if (!interactive || !onChange || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const svgX = -padX + ((clientX - rect.left) / rect.width) * vbWidth;
    const svgY = -padY + ((clientY - rect.top) / rect.height) * vbHeight;
    const dx = svgX - cx;
    const dy = svgY - cy;

    let targetTrait = lockedTrait;
    if (!targetTrait) {
      // Pilih sumbu terdekat dengan sudut pointer
      let pointerAngle = Math.atan2(dy, dx);
      if (pointerAngle < -Math.PI / 2) pointerAngle += 2 * Math.PI;
      let bestDiff = Infinity;
      for (const axis of axes) {
        let axisAngle = axis.angle;
        if (axisAngle < -Math.PI / 2) axisAngle += 2 * Math.PI;
        const diff = Math.abs(
          Math.atan2(
            Math.sin(pointerAngle - axisAngle),
            Math.cos(pointerAngle - axisAngle)
          )
        );
        if (diff < bestDiff) {
          bestDiff = diff;
          targetTrait = axis.key;
        }
      }
    }

    if (!targetTrait) return;
    const axis = axes.find((a) => a.key === targetTrait);
    if (!axis) return;

    // Proyeksi jarak ke arah sumbu supaya drag selalu akurat
    const projected = dx * Math.cos(axis.angle) + dy * Math.sin(axis.angle);
    const nextScore = clampScore((projected / maxRadius) * MAX_SCORE);
    setActiveTrait(targetTrait);
    onChange(targetTrait, nextScore);
  };

  const handleKeyAdjust = (trait: CharacterTrait, key: string) => {
    if (!interactive || !onChange) return;
    const current = clampScore(values[trait] ?? MIN_SCORE);
    if (key === "ArrowUp" || key === "ArrowRight") {
      onChange(trait, clampScore(current + 1));
    } else if (key === "ArrowDown" || key === "ArrowLeft") {
      onChange(trait, clampScore(current - 1));
    }
  };

  const hoveredAxis = activeTrait
    ? axes.find((a) => a.key === activeTrait) ?? null
    : null;

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="relative w-full max-w-[420px]">
        <svg
          ref={svgRef}
          viewBox={`${-padX} ${-padY} ${vbWidth} ${vbHeight}`}
          className={`h-auto w-full select-none ${
            interactive ? "touch-none" : ""
          }`}
          role={interactive ? undefined : "img"}
          aria-label="Radar Chart 9 Nilai Karakter"
          onPointerMove={(e) => {
            if (isDragging && interactive) {
              dragMovedRef.current = true;
              updateFromPointer(e.clientX, e.clientY, activeTrait ?? undefined);
            }
          }}
          onPointerUp={(e) => {
            setIsDragging(false);
            if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
              svgRef.current.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={(e) => {
            setIsDragging(false);
            if (svgRef.current?.hasPointerCapture?.(e.pointerId)) {
              svgRef.current.releasePointerCapture(e.pointerId);
            }
          }}
          onClick={(e) => {
            if (!interactive || isDragging) return;
            if (dragMovedRef.current) {
              dragMovedRef.current = false;
              return;
            }
            updateFromPointer(e.clientX, e.clientY);
          }}
        >
          {/* Ring panduan skala 2, 4, 6, 8, 10 */}
          {RING_LEVELS.map((level) => {
            const ringRadius = (level / MAX_SCORE) * maxRadius;
            const ringPoints = CHARACTER_TRAITS.map((_, idx) => {
              const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / count;
              const p = polarToCartesian(cx, cy, ringRadius, angle);
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            }).join(" ");

            return (
              <g key={level}>
                <polygon
                  points={ringPoints}
                  fill="none"
                  strokeWidth={level === 10 ? 1.25 : 0.9}
                  className="stroke-stone-200 dark:stroke-emerald-950/80"
                />
                <text
                  x={cx + 4}
                  y={cy - ringRadius + 3}
                  className="fill-stone-400 text-[9px] dark:fill-stone-500"
                >
                  {level}
                </text>
              </g>
            );
          })}

          {/* Garis sumbu radial */}
          {axes.map((axis) => (
            <line
              key={axis.key}
              x1={cx}
              y1={cy}
              x2={axis.end.x}
              y2={axis.end.y}
              strokeWidth={1}
              className="stroke-stone-200/90 dark:stroke-emerald-950/70"
            />
          ))}

          {/* Poligon pembanding (opsional) */}
          {comparePolygon ? (
            <polygon
              points={comparePolygon}
              strokeWidth={1.75}
              strokeDasharray="4 3"
              className="fill-amber-500/10 stroke-amber-500 dark:fill-amber-400/10 dark:stroke-amber-400"
            />
          ) : null}

          {/* Poligon utama */}
          <polygon
            points={primaryPolygon}
            strokeWidth={2.25}
            strokeLinejoin="round"
            className="fill-emerald-500/20 stroke-emerald-600 transition-all duration-150 dark:fill-emerald-400/20 dark:stroke-emerald-400"
          />

          {/* Titik & label 9 nilai karakter */}
          {axes.map((axis) => {
            const isActive = activeTrait === axis.key;
            return (
              <g key={axis.key}>
                <circle
                  cx={axis.point.x}
                  cy={axis.point.y}
                  r={interactive ? (isActive ? 6.5 : 5) : isActive ? 5.5 : 4}
                  tabIndex={interactive ? 0 : undefined}
                  role={interactive ? "slider" : "img"}
                  aria-label={`${axis.label}: ${axis.score} dari ${MAX_SCORE}`}
                  aria-valuemin={interactive ? MIN_SCORE : undefined}
                  aria-valuemax={interactive ? MAX_SCORE : undefined}
                  aria-valuenow={interactive ? axis.score : undefined}
                  onPointerDown={(e) => {
                    if (!interactive) return;
                    e.stopPropagation();
                    dragMovedRef.current = false;
                    setActiveTrait(axis.key);
                    setIsDragging(true);
                    svgRef.current?.setPointerCapture?.(e.pointerId);
                  }}
                  onMouseEnter={() => setActiveTrait(axis.key)}
                  onMouseLeave={() => {
                    if (!isDragging) setActiveTrait(null);
                  }}
                  onFocus={() => setActiveTrait(axis.key)}
                  onBlur={() => setActiveTrait(null)}
                  onKeyDown={(e) => handleKeyAdjust(axis.key, e.key)}
                  className={`transition-all focus:outline-none ${
                    interactive ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
                  } fill-emerald-600 stroke-white stroke-2 dark:fill-emerald-400 dark:stroke-[#141b18]`}
                />

                <text
                  x={axis.labelPos.x}
                  y={axis.labelPos.y}
                  textAnchor={axis.textAnchor}
                  dominantBaseline="central"
                  className={`text-[10.5px] font-medium ${
                    isActive
                      ? "fill-emerald-700 dark:fill-emerald-300"
                      : "fill-stone-600 dark:fill-stone-300"
                  }`}
                >
                  {axis.shortLabel} ({axis.score})
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Info titik aktif + legenda */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-stone-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          <span>{primaryLabel}</span>
        </span>

        {compareValues ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-amber-500 bg-amber-500/30 dark:border-amber-400" />
            <span>{compareLabel}</span>
          </span>
        ) : null}

        {hoveredAxis ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
            {hoveredAxis.label}: {hoveredAxis.score}/10
            {compareValues
              ? ` (vs ${clampScore(compareValues[hoveredAxis.key] ?? MIN_SCORE)}/10)`
              : ""}
          </span>
        ) : interactive ? (
          <span className="text-[11px] text-stone-400 dark:text-stone-500">
            Klik atau geser titik pada sumbu untuk mengubah nilai
          </span>
        ) : null}
      </div>
    </div>
  );
}
