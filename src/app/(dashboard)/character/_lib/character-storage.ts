import {
  CHARACTER_TRAITS,
  type CharacterScoreMap,
  type CharacterSnapshot,
  type CharacterTrait,
  type DateString,
} from "@/types";

export const CHARACTER_STORAGE_KEY = "selaras:character:v1";
export const CHARACTER_DRAFT_STORAGE_KEY = "selaras:character:draft:v1";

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

export function createSnapshotId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `snap-${crypto.randomUUID()}`;
  }
  return `snap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function isCharacterScoreMap(
  value: unknown
): value is CharacterScoreMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return CHARACTER_TRAITS.every(
    (trait) =>
      typeof record[trait.key] === "number" &&
      Number.isFinite(record[trait.key] as number)
  );
}

function normalizeScoreMap(raw: CharacterScoreMap): CharacterScoreMap {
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

function isCharacterSnapshotRecord(item: unknown): item is CharacterSnapshot {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const record = item as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    record.id.trim().length > 0 &&
    typeof record.label === "string" &&
    record.label.trim().length > 0 &&
    typeof record.date === "string" &&
    isValidDateString(record.date) &&
    (typeof record.note === "string" || record.note === null) &&
    isCharacterScoreMap(record.scores) &&
    typeof record.createdAt === "string"
  );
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

export function readCharacterSnapshots(): {
  snapshots: CharacterSnapshot[];
  corrupt: boolean;
} {
  if (typeof window === "undefined") {
    return { snapshots: [], corrupt: false };
  }
  try {
    const raw = window.localStorage.getItem(CHARACTER_STORAGE_KEY);
    if (!raw) return { snapshots: [], corrupt: false };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { snapshots: [], corrupt: true };
    }
    const rawList = (parsed as Record<string, unknown>).snapshots;
    if (!Array.isArray(rawList)) {
      return { snapshots: [], corrupt: true };
    }

    const seenIds = new Set<string>();
    const valid: CharacterSnapshot[] = [];
    for (const item of rawList) {
      if (!isCharacterSnapshotRecord(item)) continue;
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      valid.push({
        ...item,
        label: item.label.trim(),
        note: item.note ? item.note.trim() || null : null,
        scores: normalizeScoreMap(item.scores),
      });
    }

    return { snapshots: sortSnapshotsNewestFirst(valid), corrupt: false };
  } catch {
    return { snapshots: [], corrupt: true };
  }
}

export function writeCharacterSnapshots(
  snapshots: CharacterSnapshot[]
): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      CHARACTER_STORAGE_KEY,
      JSON.stringify({ snapshots: sortSnapshotsNewestFirst(snapshots) })
    );
    return true;
  } catch {
    return false;
  }
}

export function readCharacterDraftScores(): CharacterScoreMap {
  if (typeof window === "undefined") return { ...DEFAULT_CHARACTER_SCORES };
  try {
    const raw = window.localStorage.getItem(CHARACTER_DRAFT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CHARACTER_SCORES };
    const parsed: unknown = JSON.parse(raw);
    if (!isCharacterScoreMap(parsed)) return { ...DEFAULT_CHARACTER_SCORES };
    return normalizeScoreMap(parsed);
  } catch {
    return { ...DEFAULT_CHARACTER_SCORES };
  }
}

export function writeCharacterDraftScores(scores: CharacterScoreMap): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(
      CHARACTER_DRAFT_STORAGE_KEY,
      JSON.stringify(normalizeScoreMap(scores))
    );
    return true;
  } catch {
    return false;
  }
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
