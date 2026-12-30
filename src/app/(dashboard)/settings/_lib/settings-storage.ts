import { z } from "zod";
import { exportPayloadSchema } from "@/lib/validators/settings";
import type {
  ApiErrorResponse,
  ApiResponse,
  EnabledModules,
  ExportPayload,
  ModuleKey,
  ThemePreference,
  UserProfile,
  UserSettings,
} from "@/types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export type ApiResult<T> =
  | { ok: true; data: T; message?: string }
  | {
      ok: false;
      unauthorized: boolean;
      message: string;
      details?: Partial<Record<string, string[]>>;
    };

export const MODULE_METADATA: ReadonlyArray<{
  key: ModuleKey;
  label: string;
  description: string;
  href: string;
}> = [
  {
    key: "selfGrowth",
    label: "Pengembangan Diri (5-in-1)",
    description:
      "Morning pages, visualisasi, 3 fokus harian, refleksi emosi & syukur.",
    href: "/self-growth",
  },
  {
    key: "habits",
    label: "Habit & Battery Tracker",
    description: "Social Butterfly 30 hari, Atomic Habits, dan Social Battery.",
    href: "/habits",
  },
  {
    key: "coding",
    label: "Jurnal Koding",
    description: "Daftar proyek, catatan progres, bug & solution log, dan tag.",
    href: "/coding",
  },
  {
    key: "mindfulness",
    label: "Karakter & Mindfulness",
    description: "Morning intention dan checklist 9 nilai karakter beserta streak.",
    href: "/mindfulness",
  },
  {
    key: "character",
    label: "Evaluasi & Radar Karakter",
    description:
      "Slider 9 nilai karakter, snapshot evaluasi, dan perbandingan radar.",
    href: "/character",
  },
  {
    key: "professional",
    label: "Profesional & Portofolio",
    description: "Kompas 30 hari, log harian kerja, dan pencapaian portofolio.",
    href: "/professional",
  },
] as const;

export interface ServerDataSummary {
  professional: number;
  selfGrowth: number;
  coding: number;
  habits: number;
  character: number;
  mindfulness: number;
  total: number;
}

export interface ImportedCounts {
  professionalCompasses: number;
  professionalDailyLogs: number;
  portfolioAchievements: number;
  selfGrowthDailyLogs: number;
  periodicReflections: number;
  codingProjects: number;
  codingProjectNotes: number;
  tags: number;
  bugLogs: number;
  socialButterflyChallenges: number;
  atomicHabits: number;
  atomicHabitLogs: number;
  socialBatteryLogs: number;
  characterSnapshots: number;
  morningIntentions: number;
  characterHabitLogs: number;
}

export type ValidationResult =
  | { valid: true; payload: ExportPayload; summary: ServerDataSummary }
  | { valid: false; error: string };

export function formatTimeShort(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function summarizeExportPayload(
  payload: ExportPayload
): ServerDataSummary {
  const professional =
    payload.professional.compasses.length +
    payload.professional.dailyLogs.length +
    payload.professional.achievements.length;
  const selfGrowth =
    payload.selfGrowth.dailyLogs.length +
    payload.selfGrowth.periodicReflections.length;
  const coding =
    payload.coding.projects.length +
    payload.coding.bugLogs.length +
    payload.coding.tags.length;
  const habits =
    payload.habits.socialButterflyChallenges.length +
    payload.habits.atomicHabits.length +
    payload.habits.atomicHabitLogs.length +
    payload.habits.socialBatteryLogs.length;
  const character = payload.character.snapshots.length;
  const mindfulness =
    payload.mindfulness.morningIntentions.length +
    payload.mindfulness.characterHabitLogs.length;

  return {
    professional,
    selfGrowth,
    coding,
    habits,
    character,
    mindfulness,
    total:
      professional + selfGrowth + coding + habits + character + mindfulness,
  };
}

export function summarizeImportedCounts(
  counts: ImportedCounts
): ServerDataSummary {
  const professional =
    counts.professionalCompasses +
    counts.professionalDailyLogs +
    counts.portfolioAchievements;
  const selfGrowth = counts.selfGrowthDailyLogs + counts.periodicReflections;
  const coding = counts.codingProjects + counts.bugLogs + counts.tags;
  const habits =
    counts.socialButterflyChallenges +
    counts.atomicHabits +
    counts.atomicHabitLogs +
    counts.socialBatteryLogs;
  const character = counts.characterSnapshots;
  const mindfulness = counts.morningIntentions + counts.characterHabitLogs;

  return {
    professional,
    selfGrowth,
    coding,
    habits,
    character,
    mindfulness,
    total:
      professional + selfGrowth + coding + habits + character + mindfulness,
  };
}

export function validateExportPayload(raw: unknown): ValidationResult {
  const parsed = exportPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    const firstFieldMsg = Object.entries(flattened.fieldErrors)
      .flatMap(([field, msgs]) =>
        (msgs ?? []).map((m) => `${field}: ${m}`)
      )[0];
    const firstIssue = parsed.error.issues[0];
    const issuePath =
      firstIssue && firstIssue.path.length > 0
        ? `${firstIssue.path.join(".")}: `
        : "";
    const detail =
      firstFieldMsg ??
      flattened.formErrors[0] ??
      (firstIssue ? `${issuePath}${firstIssue.message}` : null) ??
      "Struktur file backup ExportPayload v1.0 tidak valid.";

    return {
      valid: false,
      error: detail,
    };
  }

  const payload = parsed.data as ExportPayload;
  return {
    valid: true,
    payload,
    summary: summarizeExportPayload(payload),
  };
}

// -----------------------------------------------------------------------------
// REST API Client (/api/settings, /api/settings/export, /api/settings/import)
// -----------------------------------------------------------------------------

function formatApiErrorMessage(error: ApiErrorResponse["error"]): string {
  if (error.details) {
    for (const messages of Object.values(error.details)) {
      if (messages && messages.length > 0 && messages[0]) {
        return messages[0];
      }
    }
  }
  return error.message || "Terjadi kesalahan pada server.";
}

async function requestJson<T>(
  input: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(input, {
      cache: "no-store",
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });

    let parsed: ApiResponse<T> | null = null;
    try {
      parsed = (await response.json()) as ApiResponse<T>;
    } catch {
      parsed = null;
    }

    if (
      response.status === 401 ||
      (parsed && !parsed.success && parsed.error.code === "UNAUTHORIZED")
    ) {
      return {
        ok: false,
        unauthorized: true,
        message:
          parsed && !parsed.success
            ? parsed.error.message
            : "Sesi belum aktif. Silakan masuk terlebih dahulu.",
      };
    }

    if (!parsed) {
      return {
        ok: false,
        unauthorized: false,
        message: `Respons server tidak valid (HTTP ${response.status}).`,
      };
    }

    if (!response.ok || !parsed.success) {
      const errObj = !parsed.success
        ? parsed.error
        : {
            code: "INTERNAL_ERROR" as const,
            message: `Permintaan gagal (HTTP ${response.status}).`,
          };
      return {
        ok: false,
        unauthorized: false,
        message: formatApiErrorMessage(errObj),
        details: errObj.details,
      };
    }

    return {
      ok: true,
      data: parsed.data,
      message: parsed.message,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return {
        ok: false,
        unauthorized: false,
        message: "Permintaan dibatalkan.",
      };
    }
    return {
      ok: false,
      unauthorized: false,
      message: "Gagal terhubung ke server. Periksa koneksi internetmu.",
    };
  }
}

export async function fetchUserSettings(
  signal?: AbortSignal
): Promise<ApiResult<UserSettings>> {
  return requestJson<UserSettings>("/api/settings", {
    method: "GET",
    signal,
  });
}

export async function patchUserSettings(input: {
  theme?: ThemePreference;
  enabledModules?: Partial<EnabledModules>;
}): Promise<ApiResult<UserSettings>> {
  return requestJson<UserSettings>("/api/settings", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function fetchCurrentUser(
  signal?: AbortSignal
): Promise<ApiResult<UserProfile>> {
  return requestJson<UserProfile>("/api/auth/me", {
    method: "GET",
    signal,
  });
}

export async function exportBackupFromServer(
  signal?: AbortSignal
): Promise<ApiResult<ExportPayload>> {
  return requestJson<ExportPayload>("/api/settings/export", {
    method: "GET",
    signal,
  });
}

export async function importBackupToServer(
  payload: ExportPayload
): Promise<ApiResult<{ importedCounts: ImportedCounts }>> {
  return requestJson<{ importedCounts: ImportedCounts }>(
    "/api/settings/import",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
