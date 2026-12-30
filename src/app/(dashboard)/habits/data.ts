import { addDays, getLastNDates, getTodayDateString } from "@/lib/dates";
import type {
  AtomicHabit,
  AtomicHabitLog,
  MoodLevel,
  SocialBatteryLog,
  SocialButterflyChallenge,
  SocialButterflyLog,
} from "@/types";

export const HABITS_STORAGE_KEYS = {
  butterfly: "selaras:habits:social-butterfly:v1",
  atomicHabits: "selaras:habits:atomic-habits:v1",
  atomicLogs: "selaras:habits:atomic-logs:v1",
  batteryLogs: "selaras:habits:social-battery:v1",
} as const;

export const BUTTERFLY_HABIT_COLUMNS = [
  { key: "greetFirst", label: "Sapa Duluan", short: "Sapa" },
  {
    key: "askOpenQuestion",
    label: "Tanya 1 Pertanyaan Terbuka",
    short: "Tanya",
  },
  {
    key: "activeListening",
    label: "Dengar Aktif Tanpa Menyela",
    short: "Dengar",
  },
  {
    key: "stayCalmEnergy",
    label: "Kontrol Energi / Tetap Tenang",
    short: "Tenang",
  },
] as const;

export type ButterflyHabitKey = (typeof BUTTERFLY_HABIT_COLUMNS)[number]["key"];

export const MOOD_BADGE_STYLES: Record<MoodLevel, string> = {
  GREAT:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  GOOD:
    "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60",
  OKAY:
    "bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800/70 dark:text-stone-300 dark:border-stone-700",
  LOW:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  DRAINED:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60",
};

export function buildChallengeDates(startDate: string, days = 30): string[] {
  return Array.from({ length: days }, (_, idx) => addDays(startDate, idx));
}

export function createDefaultButterflyChallenge(): SocialButterflyChallenge {
  const today = getTodayDateString();
  const startDate = addDays(today, -4);
  const endDate = addDays(startDate, 29);
  const now = new Date().toISOString();

  const sampleLogs: SocialButterflyLog[] = [
    {
      id: "sb-log-1",
      challengeId: "sb-challenge-1",
      date: addDays(today, -4),
      greetFirst: true,
      askOpenQuestion: true,
      activeListening: true,
      stayCalmEnergy: true,
      note: "Menyapa rekan tim lebih dulu sebelum mulai rapat pagi, terasa lebih hangat.",
    },
    {
      id: "sb-log-2",
      challengeId: "sb-challenge-1",
      date: addDays(today, -3),
      greetFirst: true,
      askOpenQuestion: false,
      activeListening: true,
      stayCalmEnergy: true,
      note: "Fokus mendengarkan saat diskusi teknis tanpa memotong pembicaraan.",
    },
    {
      id: "sb-log-3",
      challengeId: "sb-challenge-1",
      date: addDays(today, -2),
      greetFirst: true,
      askOpenQuestion: true,
      activeListening: true,
      stayCalmEnergy: false,
      note: "Sempat terburu-buru di sore hari, perlu jeda napas sebelum balas pesan.",
    },
    {
      id: "sb-log-4",
      challengeId: "sb-challenge-1",
      date: addDays(today, -1),
      greetFirst: true,
      askOpenQuestion: true,
      activeListening: true,
      stayCalmEnergy: true,
      note: "Obrolan santai saat makan siang berjalan nyaman dan tidak melelahkan.",
    },
  ];

  return {
    id: "sb-challenge-1",
    title: "Tantangan Social Butterfly 30 Hari",
    startDate,
    endDate,
    isActive: true,
    logs: sampleLogs,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultAtomicHabits(): AtomicHabit[] {
  const now = new Date().toISOString();
  return [
    {
      id: "habit-1",
      name: "Minum air putih segera setelah bangun",
      description: "1 gelas penuh sebelum menyentuh layar HP",
      category: "Kesehatan",
      color: "emerald",
      sortOrder: 1,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "habit-2",
      name: "Membaca atau belajar 15 menit",
      description: "Dokumentasi, buku non-fiksi, atau artikel teknis",
      category: "Belajar",
      color: "teal",
      sortOrder: 2,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "habit-3",
      name: "Jalan santai / peregangan 10 menit",
      description: "Melepas ketegangan bahu setelah bekerja di depan laptop",
      category: "Energi",
      color: "amber",
      sortOrder: 3,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultAtomicLogs(): AtomicHabitLog[] {
  const last7 = getLastNDates(7);
  const logs: AtomicHabitLog[] = [];

  // Pola dummy yang realistis untuk 7 hari terakhir
  last7.forEach((date, idx) => {
    if (idx >= 2 && idx <= 6) {
      logs.push({
        id: `alog-h1-${date}`,
        habitId: "habit-1",
        date,
        completed: true,
        note: null,
      });
    }
    if (idx >= 3 && idx <= 5) {
      logs.push({
        id: `alog-h2-${date}`,
        habitId: "habit-2",
        date,
        completed: true,
        note: null,
      });
    }
    if (idx === 1 || idx === 4 || idx === 5) {
      logs.push({
        id: `alog-h3-${date}`,
        habitId: "habit-3",
        date,
        completed: true,
        note: null,
      });
    }
  });

  return logs;
}

export function createDefaultBatteryLogs(): SocialBatteryLog[] {
  const today = getTodayDateString();
  const now = new Date().toISOString();

  return [
    {
      id: "bat-1",
      date: addDays(today, -1),
      batteryLevel: 72,
      mood: "GOOD",
      energyDrainers: "Rapat online beruntun lebih dari 2 jam tanpa jeda.",
      energyGainers:
        "Kerja fokus dengan musik instrumental dan jalan sore 15 menit.",
      boundaryKept:
        "Menunda membalas pesan non-darurat setelah pukul 20.00 agar waktu istirahat terjaga.",
      note: "Tidur lebih nyenyak saat notifikasi dimatikan sebelum jam 9 malam.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "bat-2",
      date: addDays(today, -2),
      batteryLevel: 45,
      mood: "OKAY",
      energyDrainers: "Multitasking antara chat grup dan pengerjaan fitur.",
      energyGainers: "Makan siang tenang tanpa melihat layar.",
      boundaryKept:
        "Meminta waktu 1 jam tanpa gangguan untuk menyelesaikan satu tugas prioritas.",
      note: null,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function calculateButterflyStats(challenge: SocialButterflyChallenge): {
  totalChecked: number;
  totalPossible: number;
  successRatePercent: number;
  activeDays: number;
} {
  const dates = new Set(buildChallengeDates(challenge.startDate, 30));
  const totalPossible = 30 * BUTTERFLY_HABIT_COLUMNS.length; // 120
  let totalChecked = 0;
  let activeDays = 0;

  for (const log of challenge.logs) {
    if (!dates.has(log.date)) continue;
    const count =
      (log.greetFirst ? 1 : 0) +
      (log.askOpenQuestion ? 1 : 0) +
      (log.activeListening ? 1 : 0) +
      (log.stayCalmEnergy ? 1 : 0);
    totalChecked += count;
    if (count > 0) activeDays += 1;
  }

  const successRatePercent = Math.round((totalChecked / totalPossible) * 100);
  return { totalChecked, totalPossible, successRatePercent, activeDays };
}

export function calculateHabitStreak(
  habitId: string,
  logs: AtomicHabitLog[],
  today: string = getTodayDateString()
): number {
  const completedDates = new Set(
    logs.filter((l) => l.habitId === habitId && l.completed).map((l) => l.date)
  );

  // Mulai hitung dari hari ini; jika hari ini belum dicentang, cek mulai kemarin
  let cursor = completedDates.has(today) ? today : addDays(today, -1);
  let streak = 0;

  while (completedDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

export function formatShortDayLabel(dateStr: string): {
  weekday: string;
  dayNum: string;
} {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    timeZone: "UTC",
  }).format(date);
  return { weekday, dayNum: String(day) };
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function getBatteryTone(level: number): {
  label: string;
  barClass: string;
  textClass: string;
} {
  if (level >= 70) {
    return {
      label: "Terisi Baik",
      barClass: "bg-emerald-600 dark:bg-emerald-500",
      textClass: "text-emerald-700 dark:text-emerald-400",
    };
  }
  if (level >= 40) {
    return {
      label: "Perlu Jeda Ringan",
      barClass: "bg-amber-500 dark:bg-amber-400",
      textClass: "text-amber-700 dark:text-amber-400",
    };
  }
  return {
    label: "Butuh Recharge",
    barClass: "bg-rose-500 dark:bg-rose-400",
    textClass: "text-rose-700 dark:text-rose-400",
  };
}

export function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
