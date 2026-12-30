import { SETTINGS_UPDATED_EVENT } from "@/components/ui/ThemeProvider";
import {
  CHARACTER_TRAITS,
  DEFAULT_ENABLED_MODULES,
  type AtomicHabit,
  type AtomicHabitLog,
  type BugLog,
  type CharacterHabitLog,
  type CharacterSnapshot,
  type CodingProject,
  type EnabledModules,
  type ExportPayload,
  type ModuleKey,
  type MorningIntention,
  type PeriodicReflection,
  type PortfolioAchievement,
  type ProfessionalCompass,
  type ProfessionalDailyLog,
  type SelfGrowthDailyLog,
  type SocialBatteryLog,
  type SocialButterflyChallenge,
  type Tag,
  type ThemePreference,
} from "@/types";

export const LOCAL_STORAGE_KEYS = {
  theme: "selaras_theme",
  enabledModules: "selaras_enabled_modules",
  professionalCompass: "selaras:professional:compass:v1",
  professionalDailyLogs: "selaras:professional:daily-logs:v1",
  professionalAchievements: "selaras:professional:achievements:v1",
  selfGrowth: "selaras:self-growth:v1",
  codingProjects: "selaras:coding:projects:v1",
  codingBugLogs: "selaras:coding:bug-logs:v1",
  codingTags: "selaras:coding:tags:v1",
  habitsButterfly: "selaras:habits:social-butterfly:v1",
  habitsAtomic: "selaras:habits:atomic-habits:v1",
  habitsAtomicLogs: "selaras:habits:atomic-logs:v1",
  habitsBatteryLogs: "selaras:habits:social-battery:v1",
  character: "selaras:character:v1",
  characterDraft: "selaras:character:draft:v1",
  mindfulness: "selaras:mindfulness:v1",
} as const;

export const MODULE_METADATA: ReadonlyArray<{
  key: ModuleKey;
  label: string;
  description: string;
  href: string;
}> = [
  {
    key: "selfGrowth",
    label: "Pengembangan Diri (5-in-1)",
    description: "Morning pages, visualisasi, 3 fokus harian, refleksi emosi & syukur.",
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
    description: "Slider 9 nilai karakter, snapshot evaluasi, dan perbandingan radar.",
    href: "/character",
  },
  {
    key: "professional",
    label: "Profesional & Portofolio",
    description: "Kompas 30 hari, log harian kerja, dan pencapaian portofolio.",
    href: "/professional",
  },
] as const;

export interface LocalDataSummary {
  professional: number;
  selfGrowth: number;
  coding: number;
  habits: number;
  character: number;
  mindfulness: number;
  total: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isValidTheme(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function isValidEnabledModules(value: unknown): value is EnabledModules {
  if (!isRecord(value)) return false;
  return (Object.keys(DEFAULT_ENABLED_MODULES) as ModuleKey[]).every(
    (key) => typeof value[key] === "boolean"
  );
}

function safeReadJson(key: string): {
  exists: boolean;
  value: unknown;
  error: boolean;
} {
  if (typeof window === "undefined") {
    return { exists: false, value: null, error: false };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return { exists: false, value: null, error: false };
    return { exists: true, value: JSON.parse(raw), error: false };
  } catch {
    return { exists: true, value: null, error: true };
  }
}

function safeWriteItem(key: string, value: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function stripTimestamps<T extends Record<string, unknown>>(
  item: T
): Omit<T, "createdAt" | "updatedAt"> {
  const copy = { ...item };
  delete copy.createdAt;
  delete copy.updatedAt;
  return copy;
}

function stripCreatedAt<T extends Record<string, unknown>>(
  item: T
): Omit<T, "createdAt"> {
  const copy = { ...item };
  delete copy.createdAt;
  return copy;
}

function readArrayField<T>(key: string, warnings: string[], label: string): T[] {
  const res = safeReadJson(key);
  if (res.error) {
    warnings.push(`${label} tidak terbaca (JSON rusak)`);
    return [];
  }
  return Array.isArray(res.value) ? (res.value as T[]) : [];
}

function readObjectArrayField<T>(
  key: string,
  field: string,
  warnings: string[],
  label: string
): T[] {
  const res = safeReadJson(key);
  if (res.error) {
    warnings.push(`${label} tidak terbaca (JSON rusak)`);
    return [];
  }
  if (!isRecord(res.value)) return [];
  return Array.isArray(res.value[field]) ? (res.value[field] as T[]) : [];
}

export function collectExportPayload(
  exportedAt: string,
  settings: { theme: ThemePreference; enabledModules: EnabledModules }
): { payload: ExportPayload; warnings: string[] } {
  const warnings: string[] = [];

  // Professional
  const compassRes = safeReadJson(LOCAL_STORAGE_KEYS.professionalCompass);
  if (compassRes.error) {
    warnings.push("Kompas Profesional tidak terbaca (JSON rusak)");
  }
  const compasses: ExportPayload["professional"]["compasses"] = [];
  if (isRecord(compassRes.value) && typeof compassRes.value.id === "string") {
    compasses.push(
      stripTimestamps(compassRes.value) as Omit<
        ProfessionalCompass,
        "createdAt" | "updatedAt"
      >
    );
  }
  const profLogs = readArrayField<ProfessionalDailyLog>(
    LOCAL_STORAGE_KEYS.professionalDailyLogs,
    warnings,
    "Log Harian Profesional"
  ).filter((item) => isRecord(item) && typeof item.id === "string");
  const achievements = readArrayField<PortfolioAchievement>(
    LOCAL_STORAGE_KEYS.professionalAchievements,
    warnings,
    "Pencapaian Portofolio"
  ).filter((item) => isRecord(item) && typeof item.id === "string");

  // Self-growth
  const selfGrowthDaily = readObjectArrayField<SelfGrowthDailyLog>(
    LOCAL_STORAGE_KEYS.selfGrowth,
    "dailyLogs",
    warnings,
    "Log 5-in-1"
  ).filter((item) => isRecord(item) && typeof item.id === "string");
  const periodicReflections = readObjectArrayField<PeriodicReflection>(
    LOCAL_STORAGE_KEYS.selfGrowth,
    "periodicReflections",
    warnings,
    "Refleksi Periodik"
  ).filter((item) => isRecord(item) && typeof item.id === "string");

  // Coding
  const projects = readArrayField<CodingProject>(
    LOCAL_STORAGE_KEYS.codingProjects,
    warnings,
    "Proyek Koding"
  ).filter((item) => isRecord(item) && typeof item.id === "string");
  const tags = readArrayField<Tag>(
    LOCAL_STORAGE_KEYS.codingTags,
    warnings,
    "Tag Koding"
  ).filter(
    (item) =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.name === "string"
  );
  const rawBugs = readArrayField<BugLog>(
    LOCAL_STORAGE_KEYS.codingBugLogs,
    warnings,
    "Bug Log"
  ).filter((item) => isRecord(item) && typeof item.id === "string");

  // Habits
  const butterflyRes = safeReadJson(LOCAL_STORAGE_KEYS.habitsButterfly);
  if (butterflyRes.error) {
    warnings.push("Social Butterfly tidak terbaca (JSON rusak)");
  }
  const socialButterflyChallenges: ExportPayload["habits"]["socialButterflyChallenges"] =
    [];
  if (
    isRecord(butterflyRes.value) &&
    typeof butterflyRes.value.id === "string" &&
    Array.isArray(butterflyRes.value.logs)
  ) {
    const cleaned = stripTimestamps(butterflyRes.value) as Record<
      string,
      unknown
    >;
    delete cleaned.successRatePercent;
    socialButterflyChallenges.push(
      cleaned as Omit<
        SocialButterflyChallenge,
        "createdAt" | "updatedAt" | "successRatePercent"
      >
    );
  }
  const atomicHabits = readArrayField<AtomicHabit>(
    LOCAL_STORAGE_KEYS.habitsAtomic,
    warnings,
    "Atomic Habits"
  ).filter((item) => isRecord(item) && typeof item.id === "string");
  const atomicHabitLogs = readArrayField<AtomicHabitLog>(
    LOCAL_STORAGE_KEYS.habitsAtomicLogs,
    warnings,
    "Log Atomic Habits"
  ).filter((item) => isRecord(item) && typeof item.id === "string");
  const socialBatteryLogs = readArrayField<SocialBatteryLog>(
    LOCAL_STORAGE_KEYS.habitsBatteryLogs,
    warnings,
    "Log Social Battery"
  ).filter((item) => isRecord(item) && typeof item.id === "string");

  // Character
  const snapshots = readObjectArrayField<CharacterSnapshot>(
    LOCAL_STORAGE_KEYS.character,
    "snapshots",
    warnings,
    "Snapshot Karakter"
  ).filter((item) => isRecord(item) && typeof item.id === "string");

  // Mindfulness
  const morningIntentions = readObjectArrayField<MorningIntention>(
    LOCAL_STORAGE_KEYS.mindfulness,
    "morningIntentions",
    warnings,
    "Morning Intention"
  ).filter((item) => isRecord(item) && typeof item.id === "string");
  const characterHabitLogs = readObjectArrayField<CharacterHabitLog>(
    LOCAL_STORAGE_KEYS.mindfulness,
    "characterHabitLogs",
    warnings,
    "Log Kebiasaan Karakter"
  ).filter((item) => isRecord(item) && typeof item.id === "string");

  const payload: ExportPayload = {
    version: "1.0",
    exportedAt,
    settings: {
      theme: settings.theme,
      enabledModules: { ...settings.enabledModules },
    },
    professional: {
      compasses,
      dailyLogs: profLogs.map(
        (item) =>
          stripTimestamps(item as unknown as Record<string, unknown>) as Omit<
            ProfessionalDailyLog,
            "createdAt" | "updatedAt"
          >
      ),
      achievements: achievements.map(
        (item) =>
          stripTimestamps(item as unknown as Record<string, unknown>) as Omit<
            PortfolioAchievement,
            "createdAt" | "updatedAt"
          >
      ),
    },
    selfGrowth: {
      dailyLogs: selfGrowthDaily.map(
        (item) =>
          stripTimestamps(item as unknown as Record<string, unknown>) as Omit<
            SelfGrowthDailyLog,
            "createdAt" | "updatedAt"
          >
      ),
      periodicReflections: periodicReflections.map(
        (item) =>
          stripTimestamps(item as unknown as Record<string, unknown>) as Omit<
            PeriodicReflection,
            "createdAt" | "updatedAt"
          >
      ),
    },
    coding: {
      projects: projects.map((proj) => {
        const cleaned = stripTimestamps(
          proj as unknown as Record<string, unknown>
        );
        const notes = Array.isArray(proj.notes)
          ? proj.notes
              .filter((n) => isRecord(n) && typeof n.id === "string")
              .map((n) =>
                stripCreatedAt(n as unknown as Record<string, unknown>)
              )
          : [];
        return {
          ...cleaned,
          notes,
        } as ExportPayload["coding"]["projects"][number];
      }),
      tags,
      bugLogs: rawBugs.map((bug) => {
        const cleaned = stripTimestamps(
          bug as unknown as Record<string, unknown>
        );
        delete cleaned.tags;
        const tagNames = Array.isArray(bug.tags)
          ? bug.tags
              .map((t) => (isRecord(t) && typeof t.name === "string" ? t.name : ""))
              .filter(Boolean)
          : [];
        return {
          ...cleaned,
          tagNames,
        } as ExportPayload["coding"]["bugLogs"][number];
      }),
    },
    habits: {
      socialButterflyChallenges,
      atomicHabits: atomicHabits.map((h) => {
        const cleaned = stripTimestamps(
          h as unknown as Record<string, unknown>
        );
        delete cleaned.currentStreak;
        delete cleaned.last7Days;
        return cleaned as ExportPayload["habits"]["atomicHabits"][number];
      }),
      atomicHabitLogs,
      socialBatteryLogs: socialBatteryLogs.map(
        (item) =>
          stripTimestamps(item as unknown as Record<string, unknown>) as Omit<
            SocialBatteryLog,
            "createdAt" | "updatedAt"
          >
      ),
    },
    character: {
      snapshots: snapshots.map(
        (s) =>
          stripCreatedAt(s as unknown as Record<string, unknown>) as Omit<
            CharacterSnapshot,
            "createdAt"
          >
      ),
    },
    mindfulness: {
      morningIntentions: morningIntentions.map(
        (item) =>
          stripTimestamps(item as unknown as Record<string, unknown>) as Omit<
            MorningIntention,
            "createdAt" | "updatedAt"
          >
      ),
      characterHabitLogs: characterHabitLogs.map((item) => {
        const cleaned = stripTimestamps(
          item as unknown as Record<string, unknown>
        );
        delete cleaned.currentStreak;
        return cleaned as ExportPayload["mindfulness"]["characterHabitLogs"][number];
      }),
    },
  };

  return { payload, warnings };
}

export type ValidationResult =
  | { valid: true; payload: ExportPayload; summary: LocalDataSummary }
  | { valid: false; error: string };

function isArrayOfRecords(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value) && value.every(isRecord);
}

function hasValidCharacterScores(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return CHARACTER_TRAITS.every(
    (trait) =>
      typeof value[trait.key] === "number" &&
      Number.isFinite(value[trait.key] as number)
  );
}

export function validateExportPayload(raw: unknown): ValidationResult {
  if (!isRecord(raw)) {
    return { valid: false, error: "Format file JSON harus berupa objek root." };
  }
  if (raw.version !== "1.0") {
    return {
      valid: false,
      error: `Versi backup tidak didukung (diharapkan "1.0").`,
    };
  }
  if (typeof raw.exportedAt !== "string" || !raw.exportedAt.trim()) {
    return { valid: false, error: "Field exportedAt wajib berupa string." };
  }
  if (
    !isRecord(raw.settings) ||
    !isValidTheme(raw.settings.theme) ||
    !isValidEnabledModules(raw.settings.enabledModules)
  ) {
    return {
      valid: false,
      error: "Bagian settings (theme atau enabledModules) tidak valid.",
    };
  }

  const prof = raw.professional;
  if (
    !isRecord(prof) ||
    !isArrayOfRecords(prof.compasses) ||
    !isArrayOfRecords(prof.dailyLogs) ||
    !isArrayOfRecords(prof.achievements)
  ) {
    return { valid: false, error: "Struktur data professional tidak valid." };
  }

  const sg = raw.selfGrowth;
  if (
    !isRecord(sg) ||
    !isArrayOfRecords(sg.dailyLogs) ||
    !isArrayOfRecords(sg.periodicReflections)
  ) {
    return { valid: false, error: "Struktur data selfGrowth tidak valid." };
  }

  const coding = raw.coding;
  if (
    !isRecord(coding) ||
    !isArrayOfRecords(coding.projects) ||
    !isArrayOfRecords(coding.tags) ||
    !isArrayOfRecords(coding.bugLogs)
  ) {
    return { valid: false, error: "Struktur data coding tidak valid." };
  }

  const habits = raw.habits;
  if (
    !isRecord(habits) ||
    !isArrayOfRecords(habits.socialButterflyChallenges) ||
    !isArrayOfRecords(habits.atomicHabits) ||
    !isArrayOfRecords(habits.atomicHabitLogs) ||
    !isArrayOfRecords(habits.socialBatteryLogs)
  ) {
    return { valid: false, error: "Struktur data habits tidak valid." };
  }

  const character = raw.character;
  if (!isRecord(character) || !isArrayOfRecords(character.snapshots)) {
    return { valid: false, error: "Struktur data character tidak valid." };
  }
  for (const snap of character.snapshots) {
    if (
      typeof snap.id !== "string" ||
      typeof snap.label !== "string" ||
      typeof snap.date !== "string" ||
      !hasValidCharacterScores(snap.scores)
    ) {
      return {
        valid: false,
        error: "Terdapat snapshot karakter dengan format skor/field tidak valid.",
      };
    }
  }

  const mindfulness = raw.mindfulness;
  if (
    !isRecord(mindfulness) ||
    !isArrayOfRecords(mindfulness.morningIntentions) ||
    !isArrayOfRecords(mindfulness.characterHabitLogs)
  ) {
    return { valid: false, error: "Struktur data mindfulness tidak valid." };
  }

  const summary: LocalDataSummary = {
    professional:
      prof.compasses.length + prof.dailyLogs.length + prof.achievements.length,
    selfGrowth: sg.dailyLogs.length + sg.periodicReflections.length,
    coding: coding.projects.length + coding.bugLogs.length + coding.tags.length,
    habits:
      habits.socialButterflyChallenges.length +
      habits.atomicHabits.length +
      habits.atomicHabitLogs.length +
      habits.socialBatteryLogs.length,
    character: character.snapshots.length,
    mindfulness:
      mindfulness.morningIntentions.length +
      mindfulness.characterHabitLogs.length,
    total: 0,
  };
  summary.total =
    summary.professional +
    summary.selfGrowth +
    summary.coding +
    summary.habits +
    summary.character +
    summary.mindfulness;

  return {
    valid: true,
    payload: raw as unknown as ExportPayload,
    summary,
  };
}

export function applyImportedPayload(
  payload: ExportPayload,
  nowIso: string
): { ok: boolean; failedKeys: string[] } {
  const failedKeys: string[] = [];

  const write = (key: string, label: string, serialized: string) => {
    if (!safeWriteItem(key, serialized)) failedKeys.push(label);
  };

  // Settings
  write(LOCAL_STORAGE_KEYS.theme, "Tema", payload.settings.theme);
  write(
    LOCAL_STORAGE_KEYS.enabledModules,
    "Modul Aktif",
    JSON.stringify(payload.settings.enabledModules)
  );

  // Professional
  const firstCompass = payload.professional.compasses[0];
  if (firstCompass) {
    write(
      LOCAL_STORAGE_KEYS.professionalCompass,
      "Kompas Profesional",
      JSON.stringify({ ...firstCompass, createdAt: nowIso, updatedAt: nowIso })
    );
  } else {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEYS.professionalCompass);
    } catch {
      failedKeys.push("Kompas Profesional");
    }
  }
  write(
    LOCAL_STORAGE_KEYS.professionalDailyLogs,
    "Log Harian Profesional",
    JSON.stringify(
      payload.professional.dailyLogs.map((l) => ({
        ...l,
        createdAt: nowIso,
        updatedAt: nowIso,
      }))
    )
  );
  write(
    LOCAL_STORAGE_KEYS.professionalAchievements,
    "Pencapaian Portofolio",
    JSON.stringify(
      payload.professional.achievements.map((a) => ({
        ...a,
        createdAt: nowIso,
        updatedAt: nowIso,
      }))
    )
  );

  // Self-growth
  write(
    LOCAL_STORAGE_KEYS.selfGrowth,
    "Pengembangan Diri",
    JSON.stringify({
      dailyLogs: payload.selfGrowth.dailyLogs.map((d) => ({
        ...d,
        createdAt: nowIso,
        updatedAt: nowIso,
      })),
      periodicReflections: payload.selfGrowth.periodicReflections.map((r) => ({
        ...r,
        createdAt: nowIso,
        updatedAt: nowIso,
      })),
    })
  );

  // Coding
  const tagMap = new Map<string, Tag>();
  for (const tag of payload.coding.tags) {
    tagMap.set(tag.name.toLowerCase(), tag);
  }
  write(
    LOCAL_STORAGE_KEYS.codingTags,
    "Tag Koding",
    JSON.stringify(payload.coding.tags)
  );
  write(
    LOCAL_STORAGE_KEYS.codingProjects,
    "Proyek Koding",
    JSON.stringify(
      payload.coding.projects.map((p) => ({
        ...p,
        notes: (p.notes ?? []).map((n) => ({ ...n, createdAt: nowIso })),
        createdAt: nowIso,
        updatedAt: nowIso,
      }))
    )
  );
  write(
    LOCAL_STORAGE_KEYS.codingBugLogs,
    "Bug Log",
    JSON.stringify(
      payload.coding.bugLogs.map((b) => {
        const { tagNames, ...rest } = b;
        const resolvedTags: Tag[] = (Array.isArray(tagNames) ? tagNames : []).map(
          (name, idx) =>
            tagMap.get(name.toLowerCase()) ?? {
              id: `tag-import-${idx}-${name.toLowerCase().replace(/\s+/g, "-")}`,
              name,
              color: null,
            }
        );
        return {
          ...rest,
          tags: resolvedTags,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      })
    )
  );

  // Habits
  const firstChallenge = payload.habits.socialButterflyChallenges[0];
  if (firstChallenge) {
    write(
      LOCAL_STORAGE_KEYS.habitsButterfly,
      "Social Butterfly",
      JSON.stringify({ ...firstChallenge, createdAt: nowIso, updatedAt: nowIso })
    );
  } else {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEYS.habitsButterfly);
    } catch {
      failedKeys.push("Social Butterfly");
    }
  }
  write(
    LOCAL_STORAGE_KEYS.habitsAtomic,
    "Atomic Habits",
    JSON.stringify(
      payload.habits.atomicHabits.map((h) => ({
        ...h,
        createdAt: nowIso,
        updatedAt: nowIso,
      }))
    )
  );
  write(
    LOCAL_STORAGE_KEYS.habitsAtomicLogs,
    "Log Atomic Habits",
    JSON.stringify(payload.habits.atomicHabitLogs)
  );
  write(
    LOCAL_STORAGE_KEYS.habitsBatteryLogs,
    "Log Social Battery",
    JSON.stringify(
      payload.habits.socialBatteryLogs.map((l) => ({
        ...l,
        createdAt: nowIso,
        updatedAt: nowIso,
      }))
    )
  );

  // Character
  write(
    LOCAL_STORAGE_KEYS.character,
    "Snapshot Karakter",
    JSON.stringify({
      snapshots: payload.character.snapshots.map((s) => ({
        ...s,
        createdAt: nowIso,
      })),
    })
  );

  // Mindfulness
  write(
    LOCAL_STORAGE_KEYS.mindfulness,
    "Mindfulness",
    JSON.stringify({
      morningIntentions: payload.mindfulness.morningIntentions.map((m) => ({
        ...m,
        createdAt: nowIso,
        updatedAt: nowIso,
      })),
      characterHabitLogs: payload.mindfulness.characterHabitLogs.map((c) => ({
        ...c,
        createdAt: nowIso,
        updatedAt: nowIso,
      })),
    })
  );

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
  }

  return { ok: failedKeys.length === 0, failedKeys };
}

export function getLocalDataSummary(): LocalDataSummary {
  const { payload } = collectExportPayload("", {
    theme: "system",
    enabledModules: DEFAULT_ENABLED_MODULES,
  });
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
    total: professional + selfGrowth + coding + habits + character + mindfulness,
  };
}

export function clearAllModuleLocalData(): {
  ok: boolean;
  failedKeys: string[];
} {
  if (typeof window === "undefined") {
    return { ok: false, failedKeys: ["window"] };
  }
  const moduleKeys = [
    LOCAL_STORAGE_KEYS.professionalCompass,
    LOCAL_STORAGE_KEYS.professionalDailyLogs,
    LOCAL_STORAGE_KEYS.professionalAchievements,
    LOCAL_STORAGE_KEYS.selfGrowth,
    LOCAL_STORAGE_KEYS.codingProjects,
    LOCAL_STORAGE_KEYS.codingBugLogs,
    LOCAL_STORAGE_KEYS.codingTags,
    LOCAL_STORAGE_KEYS.habitsButterfly,
    LOCAL_STORAGE_KEYS.habitsAtomic,
    LOCAL_STORAGE_KEYS.habitsAtomicLogs,
    LOCAL_STORAGE_KEYS.habitsBatteryLogs,
    LOCAL_STORAGE_KEYS.character,
    LOCAL_STORAGE_KEYS.characterDraft,
    LOCAL_STORAGE_KEYS.mindfulness,
  ];
  const failedKeys: string[] = [];
  for (const key of moduleKeys) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      failedKeys.push(key);
    }
  }
  return { ok: failedKeys.length === 0, failedKeys };
}
