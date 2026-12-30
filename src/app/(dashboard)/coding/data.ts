import type { ApiResponse, ProjectStatus } from "@/types";

export type SyncStatus = "idle" | "loading" | "saving" | "saved" | "error";

export type ApiCallResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; unauthorized: boolean; error: string };

export const PROJECT_STATUS_STYLES: Record<ProjectStatus, string> = {
  NOT_STARTED:
    "bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800/80 dark:text-stone-300 dark:border-stone-700",
  IN_PROGRESS:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  COMPLETED:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
};

export const CODE_LANGUAGES = [
  "typescript",
  "javascript",
  "tsx",
  "html",
  "css",
  "sql",
  "python",
  "bash",
  "json",
] as const;

export function normalizeCodeLanguage(lang: string | null | undefined): string {
  if (!lang) return "typescript";
  const lower = lang.trim().toLowerCase();
  if (lower === "ts") return "typescript";
  if (lower === "js") return "javascript";
  return lower;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const PROJECT_LIMITS = {
  titleMin: 2,
  titleMax: 120,
  descriptionMax: 1000,
  techStackMaxItems: 15,
  techStackItemMax: 40,
} as const;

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

export function deriveStatusFromProgress(progress: number): ProjectStatus {
  if (progress >= 100) return "COMPLETED";
  if (progress <= 0) return "NOT_STARTED";
  return "IN_PROGRESS";
}

export function syncProgressFromStatus(
  status: ProjectStatus,
  currentProgress: number
): number {
  const safe = Math.min(100, Math.max(0, Math.round(currentProgress)));
  if (status === "COMPLETED") return 100;
  if (status === "NOT_STARTED") return 0;
  return safe === 0 || safe === 100 ? 25 : safe;
}

export function syncStatusWithProgress(
  status: ProjectStatus,
  progress: number
): { status: ProjectStatus; progress: number } {
  const safe = Math.min(100, Math.max(0, Math.round(progress)));
  if (status === "COMPLETED") return { status: "COMPLETED", progress: 100 };
  if (status === "NOT_STARTED") return { status: "NOT_STARTED", progress: 0 };
  return {
    status: "IN_PROGRESS",
    progress: safe === 0 || safe === 100 ? 25 : safe,
  };
}

export async function codingApiRequest<T>(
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

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
