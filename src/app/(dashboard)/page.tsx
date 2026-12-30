"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  HEATMAP_LABELS,
  PROJECT_STATUS_LABELS,
  type DashboardSummary,
  type DateString,
  type HeatmapModule,
} from "@/types";
import { DashboardHeatmaps } from "@/components/charts/ContributionHeatmap";
import {
  BatteryTrendChart,
  MoodStrip,
} from "@/components/charts/MoodBatteryCharts";
import { RadarChart } from "@/components/charts/RadarChart";
import {
  DASHBOARD_STORAGE_KEY,
  DASHBOARD_UPDATED_EVENT,
  INITIAL_CHARACTER_BASELINE,
  LOW_ENERGY_MODE_KEY,
  loadDashboardSummaryFromStorage,
} from "@/components/ui/dashboardMockData";
import { LowEnergyCheckInModal } from "@/components/ui/LowEnergyCheckInModal";
import {
  MoodBadge,
  ProgressBar,
  SectionCard,
} from "@/components/ui/StatCard";
import { useSelarasShell } from "@/components/ui/ThemeProvider";

const MONTHS_FULL_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const DAYS_FULL_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

function formatFullDateId(dateStr: DateString): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayName = DAYS_FULL_ID[dt.getUTCDay()] ?? "";
  const monthName = MONTHS_FULL_ID[m - 1] ?? "";
  return `${dayName}, ${d} ${monthName} ${y}`;
}

const SOURCE_LINKS: Record<
  Exclude<HeatmapModule, "combined">,
  { href: string; label: string }
> = {
  coding: { href: "/coding", label: HEATMAP_LABELS.coding },
  mindfulness: { href: "/mindfulness", label: HEATMAP_LABELS.mindfulness },
  habits: { href: "/habits", label: HEATMAP_LABELS.habits },
  professional_selfgrowth: {
    href: "/self-growth",
    label: HEATMAP_LABELS.professional_selfgrowth,
  },
};

type DashboardSnapshot = {
  summary: DashboardSummary;
  source: "localStorage" | "preview";
};

let cachedDashboardRaw: string | null | undefined = undefined;
let cachedDashboardSnapshot: DashboardSnapshot | null = null;

function subscribeDashboardStorage(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === DASHBOARD_STORAGE_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(DASHBOARD_UPDATED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(DASHBOARD_UPDATED_EVENT, callback);
  };
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Abaikan error storage terbatas / kuota penuh
  }
}

function getDashboardSnapshot(): DashboardSnapshot | null {
  const raw = safeGetItem(DASHBOARD_STORAGE_KEY);
  if (raw !== cachedDashboardRaw || !cachedDashboardSnapshot) {
    cachedDashboardRaw = raw;
    cachedDashboardSnapshot = loadDashboardSummaryFromStorage();
  }
  return cachedDashboardSnapshot;
}

function getDashboardServerSnapshot(): DashboardSnapshot | null {
  return null;
}

const LOW_ENERGY_EVENT = "selaras:low-energy-updated";

function subscribeLowEnergyMode(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOW_ENERGY_MODE_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOW_ENERGY_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOW_ENERGY_EVENT, callback);
  };
}

function getLowEnergySnapshot(): boolean {
  return safeGetItem(LOW_ENERGY_MODE_KEY) === "true";
}

function getLowEnergyServerSnapshot(): boolean {
  return false;
}

export default function DashboardPage() {
  const { enabledModules } = useSelarasShell();
  const snapshot = useSyncExternalStore(
    subscribeDashboardStorage,
    getDashboardSnapshot,
    getDashboardServerSnapshot
  );
  const lowEnergyMode = useSyncExternalStore(
    subscribeLowEnergyMode,
    getLowEnergySnapshot,
    getLowEnergyServerSnapshot
  );
  const [showRadarCompare, setShowRadarCompare] = useState(true);
  const [checkInOpen, setCheckInOpen] = useState(false);

  const toggleLowEnergyMode = () => {
    const next = !lowEnergyMode;
    safeSetItem(LOW_ENERGY_MODE_KEY, String(next));
    window.dispatchEvent(new Event(LOW_ENERGY_EVENT));
  };

  if (!snapshot) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat Dashboard">
        <div className="h-16 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-[#161e1a]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-[#161e1a]"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-stone-200/70 dark:bg-[#161e1a]" />
      </div>
    );
  }

  const { summary, source: dataSource } = snapshot;

  const {
    today,
    todayProgress,
    activeCompass,
    codingProgress,
    todayFocusItems,
    periodicTargets,
    socialButterflySummary,
    heatmaps,
    moodStrip7Days,
    batteryTrend14Days,
    recentNotes,
    latestCharacterSnapshot,
  } = summary;

  const visibleRecentNotes = recentNotes.filter((note) => {
    if (note.source === "coding") return enabledModules.coding;
    if (note.source === "mindfulness") return enabledModules.mindfulness;
    if (note.source === "habits") return enabledModules.habits;
    return enabledModules.selfGrowth || enabledModules.professional;
  });

  const showFocusSection = enabledModules.selfGrowth;
  const showCompassSection = enabledModules.professional;
  const showCodingSection = enabledModules.coding;
  const showSocialButterflySection = enabledModules.habits;
  const showRadarSection = enabledModules.character;
  const showMoodBatterySection = enabledModules.habits;
  const hasKpiCards = enabledModules.habits || enabledModules.mindfulness;

  return (
    <div className="space-y-6">
      {/* Header Dashboard */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {lowEnergyMode ? "Mode Ringkas · Low-Energy" : "Ringkasan Read-Only"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl dark:text-stone-100">
            Selamat bertumbuh dengan tenang
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {formatFullDateId(today)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setCheckInOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400"
          >
            + Check-In Ringkas
          </button>

          <button
            type="button"
            onClick={toggleLowEnergyMode}
            aria-pressed={lowEnergyMode}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              lowEnergyMode
                ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-200"
                : "border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-emerald-950/70 dark:bg-[#141b18] dark:text-stone-300 dark:hover:bg-emerald-950/40"
            }`}
          >
            {lowEnergyMode ? "Tampilan Lengkap" : "Mode Ringkas"}
          </button>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 dark:border-emerald-950/70 dark:bg-[#141b18] dark:text-stone-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {dataSource === "localStorage"
              ? "Data Browser Lokal"
              : "Data Preview 90 Hari"}
          </span>
        </div>
      </header>

      {/* Ringkasan Progres Hari Ini (KPI sesuai modul aktif) */}
      {hasKpiCards ? (
        <section aria-label="Ringkasan progres hari ini">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {enabledModules.habits ? (
              <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-4 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18]/90">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span>Atomic Habits</span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-300">
                    {todayProgress.atomicHabitsPercent}%
                  </span>
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight">
                  {todayProgress.atomicHabitsCompleted}
                  <span className="text-sm font-normal text-stone-400">
                    {" "}
                    / {todayProgress.atomicHabitsTotal} selesai
                  </span>
                </p>
                <div className="mt-3">
                  <ProgressBar
                    percent={todayProgress.atomicHabitsPercent}
                    label="Progres Atomic Habits hari ini"
                  />
                </div>
              </div>
            ) : null}

            {enabledModules.mindfulness ? (
              <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-4 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18]/90">
                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span>Nilai Karakter</span>
                  <span className="font-medium text-teal-700 dark:text-teal-300">
                    {todayProgress.characterHabitsPercent}%
                  </span>
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight">
                  {todayProgress.characterHabitsCompleted}
                  <span className="text-sm font-normal text-stone-400">
                    {" "}
                    / {todayProgress.characterHabitsTotal} nilai
                  </span>
                </p>
                <div className="mt-3">
                  <ProgressBar
                    percent={todayProgress.characterHabitsPercent}
                    colorClass="bg-teal-600 dark:bg-teal-400"
                    label="Progres Nilai Karakter hari ini"
                  />
                </div>
              </div>
            ) : null}

            {enabledModules.habits ? (
              <>
                <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-4 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18]/90">
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                    <span>Mood Hari Ini</span>
                    <Link
                      href="/habits"
                      className="text-[11px] font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      Lihat
                    </Link>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <MoodBadge mood={todayProgress.mood} />
                  </div>
                  <p className="mt-3 text-xs text-stone-500 dark:text-stone-400">
                    Tercatat dari check-in harian
                  </p>
                </div>

                <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-4 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18]/90">
                  <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                    <span>Social Battery</span>
                    <span className="font-medium text-emerald-700 dark:text-emerald-300">
                      {todayProgress.socialBattery !== null
                        ? `${todayProgress.socialBattery}%`
                        : "—"}
                    </span>
                  </div>
                  <p className="mt-2 text-2xl font-semibold tracking-tight">
                    {todayProgress.socialBattery !== null
                      ? `${todayProgress.socialBattery}%`
                      : "Belum diisi"}
                  </p>
                  <div className="mt-3">
                    <ProgressBar
                      percent={todayProgress.socialBattery ?? 0}
                      colorClass="bg-amber-500 dark:bg-amber-400"
                      label="Kapasitas Social Battery hari ini"
                    />
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      {lowEnergyMode ? (
        /* Tampilan Ringkas: hanya 3 Fokus & Strip Mood 7 Hari agar tetap tenang */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {showFocusSection ? (
            <SectionCard
              title="3 Fokus Utama Hari Ini"
              subtitle="Satu langkah kecil tetap berarti"
            >
              {todayFocusItems.length === 0 ? (
                <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-3.5 py-5 text-center text-xs text-stone-500 dark:border-emerald-950/70 dark:bg-[#101613] dark:text-stone-400">
                  Belum ada fokus hari ini. Tambahkan di modul Pengembangan Diri.
                </p>
              ) : (
                <ul className="space-y-2">
                  {todayFocusItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-xl border border-stone-200/70 bg-stone-50/70 px-3 py-2.5 text-sm dark:border-emerald-950/50 dark:bg-[#101613]"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                          item.isDone
                            ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-stone-950"
                            : "border-stone-300 dark:border-stone-600"
                        }`}
                      >
                        {item.isDone ? "✓" : item.order}
                      </span>
                      <span
                        className={
                          item.isDone
                            ? "text-stone-400 line-through dark:text-stone-500"
                            : "text-stone-800 dark:text-stone-200"
                        }
                      >
                        {item.text}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          ) : null}

          {showMoodBatterySection ? (
            <SectionCard
              title="Strip Mood 7 Hari"
              subtitle="Mode Ringkas menyembunyikan metrik berat sementara"
            >
              <MoodStrip items={moodStrip7Days} />
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-100/80 px-3.5 py-2.5 text-xs text-stone-600 dark:bg-[#18211d] dark:text-stone-300">
                <span>Ingin melihat semua grafik &amp; heatmap?</span>
                <button
                  type="button"
                  onClick={toggleLowEnergyMode}
                  className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                >
                  Aktifkan Tampilan Lengkap
                </button>
              </div>
            </SectionCard>
          ) : null}
        </div>
      ) : (
        <>
          {/* 3 Fokus Hari Ini (5-in-1) + Target Periodik & Kompas 30 Hari */}
          {showFocusSection || showCompassSection ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {showFocusSection ? (
                <SectionCard
                  title="3 Fokus Hari Ini & Target Periode"
                  subtitle="Ringkasan dari Jurnal Pengembangan Diri 5-in-1"
                  action={
                    <Link
                      href="/self-growth"
                      className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      Buka 5-in-1 →
                    </Link>
                  }
                  className={!showCompassSection ? "lg:col-span-2" : undefined}
                >
                  {todayFocusItems.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-3.5 py-5 text-center text-xs text-stone-500 dark:border-emerald-950/70 dark:bg-[#101613] dark:text-stone-400">
                      Belum ada fokus harian yang tercatat.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {todayFocusItems.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start gap-2.5 rounded-xl border border-stone-200/70 bg-stone-50/70 px-3 py-2.5 text-sm dark:border-emerald-950/50 dark:bg-[#101613]"
                        >
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                              item.isDone
                                ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-stone-950"
                                : "border-stone-300 dark:border-stone-600"
                            }`}
                          >
                            {item.isDone ? "✓" : item.order}
                          </span>
                          <span
                            className={
                              item.isDone
                                ? "text-stone-400 line-through dark:text-stone-500"
                                : "text-stone-800 dark:text-stone-200"
                            }
                          >
                            {item.text}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl bg-stone-100/80 p-3 dark:bg-[#18211d]">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">
                        Target Minggu Depan
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-stone-200">
                        {periodicTargets.nextWeekTarget ??
                          "Belum ada target mingguan."}
                      </p>
                    </div>
                    <div className="rounded-xl bg-stone-100/80 p-3 dark:bg-[#18211d]">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">
                        Target Bulan Depan
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-stone-200">
                        {periodicTargets.nextMonthTarget ??
                          "Belum ada target bulanan."}
                      </p>
                    </div>
                  </div>
                </SectionCard>
              ) : null}

              {showCompassSection ? (
                <SectionCard
                  title="Kompas Pengingat 30 Hari"
                  subtitle={
                    activeCompass
                      ? `${activeCompass.title} (${activeCompass.startDate} s.d. ${activeCompass.endDate})`
                      : "Belum ada kompas 30 hari aktif"
                  }
                  action={
                    <Link
                      href="/professional"
                      className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      Buka Profesional →
                    </Link>
                  }
                  className={!showFocusSection ? "lg:col-span-2" : undefined}
                >
                  {activeCompass ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                          3 Skill Teknis
                        </h3>
                        <ol className="space-y-1.5 text-xs text-stone-700 dark:text-stone-300">
                          {activeCompass.technicalSkills.map((skill, idx) => (
                            <li
                              key={idx}
                              className="flex gap-2 rounded-lg bg-stone-50 px-2.5 py-2 dark:bg-[#101613]"
                            >
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                {idx + 1}.
                              </span>
                              <span>{skill}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                          3 Sikap Kerja
                        </h3>
                        <ol className="space-y-1.5 text-xs text-stone-700 dark:text-stone-300">
                          {activeCompass.workAttitudes.map((attitude, idx) => (
                            <li
                              key={idx}
                              className="flex gap-2 rounded-lg bg-stone-50 px-2.5 py-2 dark:bg-[#101613]"
                            >
                              <span className="font-semibold text-teal-700 dark:text-teal-400">
                                {idx + 1}.
                              </span>
                              <span>{attitude}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      Buat kompas 30 hari di modul Profesional agar pengingat muncul
                      di sini.
                    </p>
                  )}
                </SectionCard>
              ) : null}
            </div>
          ) : null}

          {/* Progres Proyek Koding & Tantangan Social Butterfly 30 Hari */}
          {showCodingSection || showSocialButterflySection ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {showCodingSection ? (
                <SectionCard
                  title="Progres Proyek Koding"
                  subtitle={`${codingProgress.completedProjects} dari ${codingProgress.totalProjects} proyek selesai · Rata-rata ${codingProgress.averageProgressPercent}%`}
                  action={
                    <Link
                      href="/coding"
                      className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      Buka Jurnal Koding →
                    </Link>
                  }
                  className={
                    !showSocialButterflySection ? "lg:col-span-2" : undefined
                  }
                >
                  {codingProgress.activeProjects.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-3.5 py-6 text-center text-xs text-stone-500 dark:border-emerald-950/70 dark:bg-[#101613] dark:text-stone-400">
                      Belum ada proyek koding aktif. Tambahkan proyek di modul Jurnal
                      Koding.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {codingProgress.activeProjects.map((project) => (
                        <div
                          key={project.id}
                          className="rounded-xl border border-stone-200/70 bg-stone-50/70 p-3 dark:border-emerald-950/50 dark:bg-[#101613]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                              {project.title}
                            </span>
                            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                              {project.progress}% ·{" "}
                              {PROJECT_STATUS_LABELS[project.status]}
                            </span>
                          </div>
                          <div className="mt-2">
                            <ProgressBar
                              percent={project.progress}
                              label={`Progres ${project.title}`}
                            />
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {project.techStack.map((tech) => (
                              <span
                                key={tech}
                                className="rounded-md bg-white px-2 py-0.5 text-[11px] text-stone-600 ring-1 ring-stone-200/80 dark:bg-[#18211d] dark:text-stone-300 dark:ring-emerald-950/70"
                              >
                                {tech}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </SectionCard>
              ) : null}

              {showSocialButterflySection ? (
                <SectionCard
                  title="Tantangan Social Butterfly 30 Hari"
                  subtitle={
                    socialButterflySummary
                      ? `${socialButterflySummary.startDate} s.d. ${socialButterflySummary.endDate}`
                      : "Belum ada tantangan aktif"
                  }
                  action={
                    <Link
                      href="/habits"
                      className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-300"
                    >
                      Buka Matriks →
                    </Link>
                  }
                  className={!showCodingSection ? "lg:col-span-2" : undefined}
                >
                  {socialButterflySummary ? (
                    <div className="space-y-4">
                      <div className="rounded-xl bg-emerald-50/70 p-4 dark:bg-emerald-950/30">
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {socialButterflySummary.title}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-3">
                          <div>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              Hari Tercatat
                            </p>
                            <p className="text-xl font-semibold text-stone-900 dark:text-stone-100">
                              {socialButterflySummary.daysCompleted}
                              <span className="text-xs font-normal text-stone-500">
                                {" "}
                                / {socialButterflySummary.totalDays} hari
                              </span>
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400">
                              Success Rate
                            </p>
                            <p className="text-xl font-semibold text-emerald-700 dark:text-emerald-300">
                              {socialButterflySummary.successRatePercent}%
                            </p>
                          </div>
                        </div>
                        <div className="mt-3">
                          <ProgressBar
                            percent={socialButterflySummary.successRatePercent}
                            label="Success rate tantangan Social Butterfly"
                          />
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                        Melatih 4 kebiasaan interaksi tenang: sapa duluan, tanya 1
                        pertanyaan terbuka, dengar aktif tanpa menyela, dan jaga
                        energi tetap tenang.
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      Mulai tantangan 30 hari di modul Habit &amp; Battery.
                    </p>
                  )}
                </SectionCard>
              ) : null}
            </div>
          ) : null}

          {/* 5 GitHub Contribution Heatmaps */}
          <SectionCard
            title="Jejak Konsistensi (5 Contribution Heatmaps)"
            subtitle="Visualisasi aktivitas gabungan dan per modul dalam 13 minggu terakhir"
          >
            <DashboardHeatmaps heatmaps={heatmaps} />
          </SectionCard>

          {/* Radar Karakter & Riwayat Mood/Battery */}
          {showRadarSection || showMoodBatterySection ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {showRadarSection ? (
                <SectionCard
                  title="Radar Karakter (9 Nilai)"
                  subtitle={
                    latestCharacterSnapshot
                      ? `${latestCharacterSnapshot.label} · ${latestCharacterSnapshot.date}`
                      : "Belum ada snapshot karakter"
                  }
                  action={
                    <button
                      type="button"
                      onClick={() => setShowRadarCompare((prev) => !prev)}
                      className="rounded-full border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:border-emerald-950/70 dark:text-stone-300 dark:hover:bg-emerald-950/50"
                    >
                      {showRadarCompare ? "Sembunyikan Awal" : "Bandingkan Awal"}
                    </button>
                  }
                  className={
                    showMoodBatterySection ? "lg:col-span-5" : "lg:col-span-12"
                  }
                >
                  {latestCharacterSnapshot ? (
                    <div>
                      <RadarChart
                        values={latestCharacterSnapshot.scores}
                        primaryLabel={latestCharacterSnapshot.label}
                        compareValues={
                          showRadarCompare ? INITIAL_CHARACTER_BASELINE : null
                        }
                        compareLabel="Baseline Awal"
                      />
                      {latestCharacterSnapshot.note ? (
                        <p className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600 dark:bg-[#101613] dark:text-stone-300">
                          “{latestCharacterSnapshot.note}”
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-stone-500 dark:text-stone-400">
                      Simpan snapshot karakter pertamamu di modul{" "}
                      <Link href="/character" className="text-emerald-700 underline">
                        Radar Karakter
                      </Link>
                      .
                    </p>
                  )}
                </SectionCard>
              ) : null}

              {showMoodBatterySection ? (
                <SectionCard
                  title="Riwayat Mood & Social Battery"
                  subtitle="Strip mood 7 hari terakhir dan grafik tren baterai 14 hari"
                  className={showRadarSection ? "lg:col-span-7" : "lg:col-span-12"}
                >
                  <div className="space-y-5">
                    <div>
                      <h3 className="mb-2 text-xs font-semibold text-stone-700 dark:text-stone-300">
                        Strip Mood 7 Hari
                      </h3>
                      <MoodStrip items={moodStrip7Days} />
                    </div>

                    <div className="border-t border-stone-200/70 pt-4 dark:border-emerald-950/60">
                      <h3 className="mb-1 text-xs font-semibold text-stone-700 dark:text-stone-300">
                        Tren Social Battery 14 Hari
                      </h3>
                      <BatteryTrendChart points={batteryTrend14Days} />
                    </div>
                  </div>
                </SectionCard>
              ) : null}
            </div>
          ) : null}

          {/* Daftar Catatan Harian Terbaru */}
          <SectionCard
            title="Catatan Harian Terbaru"
            subtitle="Cuplikan refleksi dan pembelajaran terbaru lintas modul"
          >
            {visibleRecentNotes.length === 0 ? (
              <p className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-6 text-center text-xs text-stone-500 dark:border-emerald-950/70 dark:bg-[#101613] dark:text-stone-400">
                Belum ada catatan terbaru untuk modul yang sedang aktif.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {visibleRecentNotes.map((note, idx) => {
                  const sourceInfo = SOURCE_LINKS[note.source];
                  const noteHref =
                    note.source === "professional_selfgrowth" &&
                    !enabledModules.selfGrowth
                      ? "/professional"
                      : sourceInfo.href;
                  return (
                    <Link
                      key={`${note.date}-${note.source}-${idx}`}
                      href={noteHref}
                      className="group rounded-xl border border-stone-200/70 bg-stone-50/70 p-3.5 transition-colors hover:border-emerald-300 hover:bg-white dark:border-emerald-950/50 dark:bg-[#101613] dark:hover:border-emerald-800/70 dark:hover:bg-[#161e1a]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="rounded-full bg-emerald-600/10 px-2.5 py-0.5 font-medium text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {sourceInfo.label}
                        </span>
                        <span className="text-stone-400 dark:text-stone-500">
                          {note.date}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-semibold text-stone-900 group-hover:text-emerald-800 dark:text-stone-100 dark:group-hover:text-emerald-300">
                        {note.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                        {note.excerpt}
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </>
      )}

      <LowEnergyCheckInModal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
      />
    </div>
  );
}
