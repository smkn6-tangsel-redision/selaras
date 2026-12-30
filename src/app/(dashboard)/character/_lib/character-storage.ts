import {
  CHARACTER_TRAITS,
  type ApiErrorResponse,
  type ApiResponse,
  type CharacterScoreMap,
  type CharacterSnapshot,
  type CharacterTrait,
  type DateString,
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

const MIN_SCORE = 1;
const MAX_SCORE = 10;

const INDONESIAN_SHORT_MONTHS = [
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
] as const;

export const DEFAULT_CHARACTER_SCORES: CharacterScoreMap = {
  DISCIPLINE: 5,
  EMPATHY: 5,
  PATIENCE: 5,
  HONESTY: 5,
  FOCUS: 5,
  GRATITUDE: 5,
  RESILIENCE: 5,
  HUMILITY: 5,
  RESPONSIBILITY: 5,
};

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 5;
  return Math.max(MIN_SCORE, Math.min(MAX_SCORE, Math.round(value)));
}

/** Validasi string "YYYY-MM-DD" terhadap kalender nyata (menolak mis. 2026-02-31). */
export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (
    utc.getUTCFullYear() === y &&
    utc.getUTCMonth() === m - 1 &&
    utc.getUTCDate() === d
  );
}

export function formatDateShort(dateStr: DateString): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split("-").map(Number);
  return `${d} ${INDONESIAN_SHORT_MONTHS[m - 1] ?? ""} ${y}`;
}

export function formatTimeShort(date: Date): string {
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function normalizeScoreMap(raw: CharacterScoreMap): CharacterScoreMap {
  return {
    DISCIPLINE: clampScore(raw.DISCIPLINE),
    EMPATHY: clampScore(raw.EMPATHY),
    PATIENCE: clampScore(raw.PATIENCE),
    HONESTY: clampScore(raw.HONESTY),
    FOCUS: clampScore(raw.FOCUS),
    GRATITUDE: clampScore(raw.GRATITUDE),
    RESILIENCE: clampScore(raw.RESILIENCE),
    HUMILITY: clampScore(raw.HUMILITY),
    RESPONSIBILITY: clampScore(raw.RESPONSIBILITY),
  };
}

export function sortSnapshotsNewestFirst(
  snapshots: CharacterSnapshot[]
): CharacterSnapshot[] {
  return [...snapshots].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function getAverageScore(scores: CharacterScoreMap): number {
  const total = CHARACTER_TRAITS.reduce(
    (sum, trait) => sum + clampScore(scores[trait.key]),
    0
  );
  return Number((total / CHARACTER_TRAITS.length).toFixed(1));
}

export function getTopTrait(scores: CharacterScoreMap): {
  key: CharacterTrait;
  label: string;
  score: number;
} {
  let best = CHARACTER_TRAITS[0];
  let bestScore = clampScore(scores[best.key]);
  for (const trait of CHARACTER_TRAITS) {
    const score = clampScore(scores[trait.key]);
    if (score > bestScore) {
      best = trait;
      bestScore = score;
    }
  }
  return { key: best.key, label: best.label, score: bestScore };
}

export function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  return String(delta);
}

// -----------------------------------------------------------------------------
// REST API Client (/api/character/snapshots & /api/character/snapshots/[id])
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

export async function fetchCharacterSnapshots(
  signal?: AbortSignal
): Promise<ApiResult<CharacterSnapshot[]>> {
  const result = await requestJson<CharacterSnapshot[]>(
    "/api/character/snapshots",
    { method: "GET", signal }
  );
  if (!result.ok) return result;
  return {
    ...result,
    data: sortSnapshotsNewestFirst(
      result.data.map((snap) => ({
        ...snap,
        scores: normalizeScoreMap(snap.scores),
      }))
    ),
  };
}

export async function createCharacterSnapshot(input: {
  label: string;
  date: DateString;
  note: string | null;
  scores: CharacterScoreMap;
}): Promise<ApiResult<CharacterSnapshot>> {
  const result = await requestJson<CharacterSnapshot>(
    "/api/character/snapshots",
    {
      method: "POST",
      body: JSON.stringify({
        label: input.label,
        date: input.date,
        note: input.note,
        scores: normalizeScoreMap(input.scores),
      }),
    }
  );
  if (!result.ok) return result;
  return {
    ...result,
    data: {
      ...result.data,
      scores: normalizeScoreMap(result.data.scores),
    },
  };
}

export async function deleteCharacterSnapshot(
  id: string
): Promise<ApiResult<{ id: string }>> {
  return requestJson<{ id: string }>(
    `/api/character/snapshots/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}
