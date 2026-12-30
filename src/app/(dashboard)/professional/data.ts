import { addDays, getTodayDateString } from "@/lib/dates";
import type {
  ApiResponse,
  MoodLevel,
  PortfolioAchievement,
  ProfessionalCompass,
} from "@/types";

export type SyncStatus = "idle" | "loading" | "saving" | "saved" | "error";

export type ApiCallResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; unauthorized: boolean; error: string };

export const ENERGY_LABELS: Record<number, string> = {
  1: "Sangat Lelah",
  2: "Rendah",
  3: "Stabil",
  4: "Berenergi",
  5: "Prima",
};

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

export function createEmptyCompass(defaultToday = ""): ProfessionalCompass {
  const startDate = isValidDateString(defaultToday) ? defaultToday : "";
  const endDate = startDate ? addDays(startDate, 29) : "";
  return {
    id: "",
    title: "Kompas 30 Hari — Fondasi Kerja Tenang & Terukur",
    startDate,
    endDate,
    isActive: true,
    technicalSkills: ["", "", ""],
    workAttitudes: ["", "", ""],
    initialFears: "",
    closingLetter: null,
    createdAt: "",
    updatedAt: "",
  };
}

export function normalizeCompassForUi(
  compass: ProfessionalCompass
): ProfessionalCompass {
  return {
    ...compass,
    technicalSkills: [
      compass.technicalSkills?.[0] ?? "",
      compass.technicalSkills?.[1] ?? "",
      compass.technicalSkills?.[2] ?? "",
    ],
    workAttitudes: [
      compass.workAttitudes?.[0] ?? "",
      compass.workAttitudes?.[1] ?? "",
      compass.workAttitudes?.[2] ?? "",
    ],
  };
}

export async function professionalApiRequest<T>(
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

export function formatMonthYear(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function calculateCompassProgress(
  startDate: string,
  endDate: string,
  today: string = getTodayDateString()
): {
  currentDay: number;
  totalDays: number;
  percent: number;
} {
  if (
    !isValidDateString(startDate) ||
    !isValidDateString(endDate) ||
    !isValidDateString(today)
  ) {
    return { currentDay: 0, totalDays: 30, percent: 0 };
  }

  const toUtcMs = (d: string) => {
    const [y, m, day] = d.split("-").map(Number);
    return Date.UTC(y, m - 1, day);
  };

  const startMs = toUtcMs(startDate);
  const endMs = toUtcMs(endDate);
  const todayMs = toUtcMs(today);
  const dayMs = 86_400_000;

  const totalDays = Math.max(1, Math.round((endMs - startMs) / dayMs) + 1);
  const elapsed = Math.floor((todayMs - startMs) / dayMs) + 1;
  const currentDay = Math.min(Math.max(elapsed, 0), totalDays);
  const percent = Math.round((currentDay / totalDays) * 100);

  return { currentDay, totalDays, percent };
}

function stripNewlines(value: string): string {
  return value.replace(/\r\n|\r|\n/g, " ").trim();
}

export function formatAchievementAsCvBullet(item: PortfolioAchievement): string {
  const metaParts: string[] = [];
  if (item.roleOrContext?.trim()) metaParts.push(stripNewlines(item.roleOrContext));
  if (item.date) metaParts.push(formatMonthYear(item.date));

  const title = stripNewlines(item.title);
  const header =
    metaParts.length > 0 ? `${title} (${metaParts.join(" · ")})` : title;

  const cleanSkills = item.skillsUsed.map(stripNewlines).filter(Boolean);
  const skills =
    cleanSkills.length > 0 ? ` [Skill: ${cleanSkills.join(", ")}]` : "";

  const result = stripNewlines(item.measurableResult);
  const trimmedLink = item.link ? stripNewlines(item.link) : "";
  const linkPart =
    trimmedLink && isSafeHttpUrl(trimmedLink) ? ` (${trimmedLink})` : "";

  return `• ${header} — ${result}${skills}${linkPart}`;
}

export function formatAchievementsForCv(items: PortfolioAchievement[]): string {
  return items.map(formatAchievementAsCvBullet).join("\n");
}

function escapeCsvCell(raw: string): string {
  const normalized = raw.replace(/\r\n|\r|\n/g, " ");
  const trimmed = normalized.trim();
  const safe =
    /^[=+\-@\t\r]/.test(normalized) || /^[=+\-@\t\r]/.test(trimmed)
      ? `'${trimmed || normalized}`
      : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildAchievementsCsv(items: PortfolioAchievement[]): string {
  const headers = [
    "Tanggal",
    "Judul Pencapaian",
    "Peran / Konteks",
    "Skill yang Digunakan",
    "Hasil Terukur",
    "Tautan Bukti",
  ];

  const rows = items.map((item) => [
    escapeCsvCell(item.date),
    escapeCsvCell(item.title),
    escapeCsvCell(item.roleOrContext ?? ""),
    escapeCsvCell(item.skillsUsed.join("; ")),
    escapeCsvCell(item.measurableResult),
    escapeCsvCell(item.link ?? ""),
  ]);

  return (
    "\uFEFF" +
    [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join(
      "\n"
    )
  );
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
