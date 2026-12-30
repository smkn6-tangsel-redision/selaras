import { addDays } from "@/lib/dates";
import type {
  ApiResponse,
  MoodLevel,
  SocialButterflyChallenge,
  SocialButterflyLog,
} from "@/types";

export type SyncStatus = "idle" | "loading" | "saving" | "saved" | "error";

export type ApiCallResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; unauthorized: boolean; error: string };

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

export const HABIT_COLOR_OPTIONS = [
  {
    value: "emerald",
    label: "Emerald",
    dotClass: "bg-emerald-500",
    activeDayClass:
      "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-stone-950",
    badgeClass:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  {
    value: "teal",
    label: "Teal",
    dotClass: "bg-teal-500",
    activeDayClass:
      "border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-stone-950",
    badgeClass:
      "bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300",
  },
  {
    value: "sky",
    label: "Sky",
    dotClass: "bg-sky-500",
    activeDayClass:
      "border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500 dark:text-stone-950",
    badgeClass: "bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300",
  },
  {
    value: "amber",
    label: "Amber",
    dotClass: "bg-amber-500",
    activeDayClass:
      "border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-stone-950",
    badgeClass:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  },
  {
    value: "rose",
    label: "Rose",
    dotClass: "bg-rose-500",
    activeDayClass:
      "border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500 dark:text-stone-950",
    badgeClass:
      "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  },
  {
    value: "violet",
    label: "Violet",
    dotClass: "bg-violet-500",
    activeDayClass:
      "border-violet-600 bg-violet-600 text-white dark:border-violet-500 dark:bg-violet-500 dark:text-stone-950",
    badgeClass:
      "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  },
] as const;

export type HabitColorName = (typeof HABIT_COLOR_OPTIONS)[number]["value"];

export function getHabitColorStyles(color: string | null | undefined) {
  const normalized = (color ?? "emerald").trim().toLowerCase();
  return (
    HABIT_COLOR_OPTIONS.find((opt) => opt.value === normalized) ??
    HABIT_COLOR_OPTIONS[0]
  );
}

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

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateString(value: unknown): value is string {
  if (typeof value !== "string" || !DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

export function createEmptyButterflyChallenge(
  defaultToday = ""
): SocialButterflyChallenge {
  const startDate = isValidDateString(defaultToday) ? defaultToday : "";
  const endDate = startDate ? addDays(startDate, 29) : "";
  return {
    id: "",
    title: "Tantangan Social Butterfly 30 Hari",
    startDate,
    endDate,
    isActive: true,
    logs: [],
    createdAt: "",
    updatedAt: "",
  };
}

export function buildChallengeDates(startDate: string, days = 30): string[] {
  if (!isValidDateString(startDate)) return [];
  return Array.from({ length: days }, (_, idx) => addDays(startDate, idx));
}

export function calculateButterflyStats(challenge: SocialButterflyChallenge): {
  totalChecked: number;
  totalPossible: number;
  successRatePercent: number;
  activeDays: number;
} {
  const totalPossible = 30 * BUTTERFLY_HABIT_COLUMNS.length; // 120
  if (!isValidDateString(challenge.startDate)) {
    return {
      totalChecked: 0,
      totalPossible,
      successRatePercent: 0,
      activeDays: 0,
    };
  }

  const dates = new Set(buildChallengeDates(challenge.startDate, 30));
  const uniqueLogsByDate = new Map<string, SocialButterflyLog>();
  for (const log of challenge.logs) {
    if (!dates.has(log.date)) continue;
    uniqueLogsByDate.set(log.date, log);
  }

  let totalChecked = 0;
  let activeDays = 0;

  for (const log of uniqueLogsByDate.values()) {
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

export async function habitsApiRequest<T>(
  url: string,
  init?: RequestInit
): Promise<ApiCallResult<T>> {
  try {
    const headers = new Headers(init?.headers);
    if (init?.body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await fetch(url, {
      ...init,
      headers,
      credentials: "same-origin",
    });

    if (res.status === 401) {
      return {
        ok: false,
        unauthorized: true,
        error: "Sesi berakhir. Mengarahkan ke halaman login...",
      };
    }

    let payload: ApiResponse<T> | null = null;
    try {
      payload = (await res.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }

    if (!payload) {
      return {
        ok: false,
        unauthorized: false,
        error: `Gagal memproses respons server (${res.status}).`,
      };
    }

    if (!payload.success) {
      if (payload.error.code === "UNAUTHORIZED") {
        return {
          ok: false,
          unauthorized: true,
          error: payload.error.message,
        };
      }

      const firstDetail = payload.error.details
        ? Object.values(payload.error.details).flat().find(Boolean)
        : undefined;

      return {
        ok: false,
        unauthorized: false,
        error: firstDetail ?? payload.error.message ?? "Terjadi kesalahan.",
      };
    }

    return { ok: true, data: payload.data, message: payload.message };
  } catch {
    return {
      ok: false,
      unauthorized: false,
      error: "Tidak dapat terhubung ke server. Periksa koneksi Anda.",
    };
  }
}

export function formatShortDayLabel(dateStr: string): {
  weekday: string;
  dayNum: string;
} {
  if (!isValidDateString(dateStr)) return { weekday: "", dayNum: "" };
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    timeZone: "UTC",
  }).format(date);
  return { weekday, dayNum: String(day) };
}

export function formatDisplayDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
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
