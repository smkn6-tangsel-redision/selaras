import { addDays, getLastNDates, getTodayDateString } from "@/lib/dates";
import type {
  CharacterScoreMap,
  DashboardSummary,
  DateString,
  HeatmapDay,
  HeatmapModule,
  MoodLevel,
} from "@/types";

export const DASHBOARD_STORAGE_KEY = "selaras_dashboard_summary";
export const DASHBOARD_UPDATED_EVENT = "selaras:dashboard-updated";
export const LOW_ENERGY_MODE_KEY = "selaras_low_energy_mode";

export const INITIAL_CHARACTER_BASELINE: CharacterScoreMap = {
  DISCIPLINE: 6,
  EMPATHY: 7,
  PATIENCE: 5,
  HONESTY: 8,
  FOCUS: 6,
  GRATITUDE: 7,
  RESILIENCE: 6,
  HUMILITY: 7,
  RESPONSIBILITY: 7,
};

function toHeatmapLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
}

function buildHeatmaps(
  dates: DateString[]
): Record<HeatmapModule, HeatmapDay[]> {
  const coding: HeatmapDay[] = [];
  const mindfulness: HeatmapDay[] = [];
  const habits: HeatmapDay[] = [];
  const professionalSelfgrowth: HeatmapDay[] = [];
  const combined: HeatmapDay[] = [];

  dates.forEach((date, i) => {
    // Pola deterministik menyerupai aktivitas nyata 13 minggu terakhir
    const codingCount =
      i % 7 === 6 ? 0 : (i * 3 + 1) % 5 === 0 ? 3 : (i + 2) % 3 === 0 ? 2 : 1;
    const mindfulCount = i % 4 === 0 ? 2 : i % 6 === 5 ? 0 : 1;
    const habitCount = i % 9 === 0 ? 1 : i % 5 === 0 ? 4 : 3;
    const profCount = i % 7 === 5 || i % 7 === 6 ? 0 : (i % 3) + 1;
    const total = codingCount + mindfulCount + habitCount + profCount;

    coding.push({ date, count: codingCount, level: toHeatmapLevel(codingCount) });
    mindfulness.push({
      date,
      count: mindfulCount,
      level: toHeatmapLevel(mindfulCount),
    });
    habits.push({ date, count: habitCount, level: toHeatmapLevel(habitCount) });
    professionalSelfgrowth.push({
      date,
      count: profCount,
      level: toHeatmapLevel(profCount),
    });

    const combinedLevel: 0 | 1 | 2 | 3 | 4 =
      total <= 0
        ? 0
        : total <= 3
          ? 1
          : total <= 6
            ? 2
            : total <= 8
              ? 3
              : 4;
    combined.push({ date, count: total, level: combinedLevel });
  });

  return {
    combined,
    coding,
    mindfulness,
    habits,
    professional_selfgrowth: professionalSelfgrowth,
  };
}

export function createMockDashboardSummary(): DashboardSummary {
  const today = getTodayDateString();
  const dates91 = getLastNDates(91, today);
  const dates7 = getLastNDates(7, today);
  const dates14 = getLastNDates(14, today);

  const moodCycle7: MoodLevel[] = [
    "GOOD",
    "OKAY",
    "GREAT",
    "GOOD",
    "LOW",
    "GOOD",
    "GREAT",
  ];

  const batteryLevels14 = [72, 68, 60, 75, 82, 78, 65, 58, 70, 76, 80, 74, 84, 78];
  const batteryMoods14: MoodLevel[] = [
    "GOOD",
    "OKAY",
    "LOW",
    "GOOD",
    "GREAT",
    "GOOD",
    "OKAY",
    "LOW",
    "GOOD",
    "GOOD",
    "GREAT",
    "GOOD",
    "GREAT",
    "GOOD",
  ];

  return {
    today,
    todayProgress: {
      atomicHabitsCompleted: 4,
      atomicHabitsTotal: 5,
      atomicHabitsPercent: 80,
      characterHabitsCompleted: 7,
      characterHabitsTotal: 9,
      characterHabitsPercent: 78,
      mood: "GOOD",
      socialBattery: 78,
    },
    activeCompass: {
      id: "compass-30d-1",
      title: "Kompas 30 Hari: Bangun Ritme Tenang & Konsisten",
      startDate: addDays(today, -11),
      endDate: addDays(today, 18),
      technicalSkills: [
        "Arsitektur Next.js App Router & Server/Client boundary",
        "Visualisasi data SVG custom yang aksesibel",
        "Query relasional & validasi kontrak API TypeScript",
      ],
      workAttitudes: [
        "Deep work 90 menit pagi sebelum buka notifikasi",
        "Komunikasi progres harian yang jujur dan ringkas",
        "Jaga batas energi setelah jam kerja selesai",
      ],
    },
    codingProgress: {
      totalProjects: 4,
      completedProjects: 1,
      // Rata-rata dari 1 proyek selesai (100%) + 3 proyek aktif (75, 55, 20)
      averageProgressPercent: 63,
      activeProjects: [
        {
          id: "proj-selaras-ui",
          title: "Selaras — UI Shell & Dashboard Read-Only",
          status: "IN_PROGRESS",
          progress: 75,
          techStack: ["Next.js 16", "TypeScript", "Tailwind v4", "SVG"],
        },
        {
          id: "proj-api-sync",
          title: "Integrasi REST API & Kontrak Prisma",
          status: "IN_PROGRESS",
          progress: 55,
          techStack: ["Prisma 7", "Neon", "Zod"],
        },
        {
          id: "proj-portfolio",
          title: "Portofolio Ringkas & Catatan Bug",
          status: "NOT_STARTED",
          progress: 20,
          techStack: ["React", "CSV Export"],
        },
      ],
    },
    todayFocusItems: [
      {
        id: "focus-1",
        order: 1,
        text: "Selesaikan layout responsif Sidebar & Bottom Bar HP",
        isDone: true,
      },
      {
        id: "focus-2",
        order: 2,
        text: "Rapikan kontrak props RadarChart 9 nilai karakter",
        isDone: true,
      },
      {
        id: "focus-3",
        order: 3,
        text: "Jalan sore 20 menit tanpa ponsel untuk isi ulang energi",
        isDone: false,
      },
    ],
    periodicTargets: {
      nextWeekTarget:
        "Menjaga konsistensi tidur sebelum 22.30 dan menyelesaikan 5 komponen SVG Dashboard.",
      nextMonthTarget:
        "Merilis Selaras MVP bersama tim dan menutup fase 30 hari Social Butterfly dengan success rate >= 80%.",
    },
    socialButterflySummary: {
      challengeId: "sb-30d-1",
      title: "Tantangan Interaksi Tenang 30 Hari",
      startDate: addDays(today, -17),
      endDate: addDays(today, 12),
      daysCompleted: 15,
      totalDays: 30,
      successRatePercent: 83,
    },
    heatmaps: buildHeatmaps(dates91),
    moodStrip7Days: dates7.map((date, idx) => ({
      date,
      mood: moodCycle7[idx] ?? "GOOD",
    })),
    batteryTrend14Days: dates14.map((date, idx) => ({
      date,
      batteryLevel: batteryLevels14[idx] ?? 70,
      mood: batteryMoods14[idx] ?? "GOOD",
    })),
    recentNotes: [
      {
        date: today,
        source: "mindfulness",
        title: "Niat Pagi: Hadir Penuh Tanpa Terburu-buru",
        excerpt:
          "Fokus pada satu hal di satu waktu. Saat muncul rasa ingin multitasking, tarik napas 4 hitungan dan kembali ke prioritas utama.",
      },
      {
        date: addDays(today, -1),
        source: "coding",
        title: "Catatan Bug: Tailwind v4 Dark Mode Class Variant",
        excerpt:
          "Menambahkan @custom-variant dark di globals.css supaya toggle tema manual sinkron dengan class .dark pada elemen html.",
      },
      {
        date: addDays(today, -1),
        source: "habits",
        title: "Boundary Log: Jeda 30 Menit Setelah Sekolah/Kerja",
        excerpt:
          "Menolak ajakan nongkrong mendadak karena baterai sosial di 58%; diganti istirahat tenang dan baca buku 20 halaman.",
      },
      {
        date: addDays(today, -2),
        source: "professional_selfgrowth",
        title: "Small Win Profesional: Kontrak Tipe Data Sepakat",
        excerpt:
          "Tim menyepakati kontrak src/types/index.ts sehingga halaman frontend dan endpoint backend bisa dikerjakan paralel.",
      },
    ],
    latestCharacterSnapshot: {
      id: "char-snap-latest",
      label: "Evaluasi Pekan Ini",
      date: addDays(today, -1),
      note: "Fokus dan disiplin membaik setelah mengurangi distraksi pagi.",
      scores: {
        DISCIPLINE: 8,
        EMPATHY: 8,
        PATIENCE: 7,
        HONESTY: 9,
        FOCUS: 8,
        GRATITUDE: 8,
        RESILIENCE: 7,
        HUMILITY: 8,
        RESPONSIBILITY: 9,
      },
      createdAt: `${today}T08:00:00.000Z`,
    },
  };
}

function isValidDateString(value: unknown): value is DateString {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isValidDashboardSummary(value: unknown): value is DashboardSummary {
  if (!isPlainObject(value)) return false;
  if (!isValidDateString(value.today)) return false;
  if (!isPlainObject(value.todayProgress)) return false;
  if (!isPlainObject(value.periodicTargets)) return false;

  if (!isPlainObject(value.heatmaps)) return false;
  const heatmapKeys: HeatmapModule[] = [
    "combined",
    "coding",
    "mindfulness",
    "habits",
    "professional_selfgrowth",
  ];
  if (!heatmapKeys.every((k) => Array.isArray(value.heatmaps && (value.heatmaps as Record<string, unknown>)[k]))) {
    return false;
  }

  if (!Array.isArray(value.moodStrip7Days)) return false;
  if (!Array.isArray(value.batteryTrend14Days)) return false;
  if (!Array.isArray(value.todayFocusItems)) return false;
  if (!Array.isArray(value.recentNotes)) return false;

  if (
    !isPlainObject(value.codingProgress) ||
    !Array.isArray(value.codingProgress.activeProjects)
  ) {
    return false;
  }

  return (
    value.moodStrip7Days.every(
      (item) => isPlainObject(item) && isValidDateString(item.date)
    ) &&
    value.batteryTrend14Days.every(
      (item) => isPlainObject(item) && isValidDateString(item.date)
    ) &&
    value.recentNotes.every(
      (item) => isPlainObject(item) && isValidDateString(item.date)
    ) &&
    value.codingProgress.activeProjects.every(
      (item) => isPlainObject(item) && Array.isArray(item.techStack)
    )
  );
}

/**
 * Muat data Dashboard dari localStorage (jika sudah ada dari modul lain / uji coba)
 * atau fallback ke dummy data 30-90 hari. Struktur return mengikuti `DashboardSummary`
 * sehingga mudah diganti `fetch('/api/dashboard/summary')` saat integrasi Orang 4.
 */
export function loadDashboardSummaryFromStorage(): {
  summary: DashboardSummary;
  source: "localStorage" | "preview";
} {
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(DASHBOARD_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isValidDashboardSummary(parsed)) {
          return { summary: parsed, source: "localStorage" };
        }
      }
    } catch {
      // Abaikan JSON rusak / storage terbatas dan gunakan data preview bawaan
    }
  }
  return { summary: createMockDashboardSummary(), source: "preview" };
}

/**
 * Simpan check-in ringkas (mood, social battery, dan catatan singkat opsional)
 * ke localStorage agar Dashboard langsung terbarui. Saat integrasi API Orang 4,
 * fungsi ini bisa memanggil POST /api/habits/battery sebelum memperbarui state.
 */
export function saveDashboardCheckIn({
  mood,
  socialBattery,
  shortNote,
}: {
  mood: MoodLevel;
  socialBattery: number;
  shortNote?: string;
}): DashboardSummary {
  const { summary } = loadDashboardSummaryFromStorage();
  const today = getTodayDateString();
  const clampedBattery = Math.max(0, Math.min(100, Math.round(socialBattery)));

  // Gulirkan jendela 7/14 hari ke `today` bila hari sudah berganti
  const moodByDate = new Map(
    summary.moodStrip7Days.map((item) => [item.date, item.mood])
  );
  moodByDate.set(today, mood);
  const updatedMoodStrip =
    summary.today !== today || !summary.moodStrip7Days.some((i) => i.date === today)
      ? getLastNDates(7, today).map((date) => ({
          date,
          mood: moodByDate.get(date) ?? null,
        }))
      : summary.moodStrip7Days.map((item) =>
          item.date === today ? { ...item, mood } : item
        );

  const batteryByDate = new Map(
    summary.batteryTrend14Days.map((pt) => [pt.date, pt])
  );
  batteryByDate.set(today, {
    date: today,
    batteryLevel: clampedBattery,
    mood,
  });
  const updatedBatteryTrend =
    summary.today !== today ||
    !summary.batteryTrend14Days.some((p) => p.date === today)
      ? getLastNDates(14, today).map((date) => {
          const existing = batteryByDate.get(date);
          return existing
            ? { ...existing, date }
            : { date, batteryLevel: null, mood: null };
        })
      : summary.batteryTrend14Days.map((pt) =>
          pt.date === today
            ? { ...pt, batteryLevel: clampedBattery, mood }
            : pt
        );

  const updatedNotes = shortNote
    ? [
        {
          date: today,
          source: "habits" as const,
          title: "Check-In Ringkas Hari Ini",
          excerpt: shortNote,
        },
        ...summary.recentNotes.slice(0, 5),
      ]
    : summary.recentNotes;

  const next: DashboardSummary = {
    ...summary,
    today,
    todayProgress: {
      ...summary.todayProgress,
      mood,
      socialBattery: clampedBattery,
    },
    moodStrip7Days: updatedMoodStrip,
    batteryTrend14Days: updatedBatteryTrend,
    recentNotes: updatedNotes,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(DASHBOARD_UPDATED_EVENT));
    } catch {
      // Abaikan error storage terbatas / kuota penuh
    }
  }

  return next;
}
