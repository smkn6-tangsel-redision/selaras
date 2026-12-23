// =============================================================================
// Selaras — Kontrak Tipe Data Bersama (Shared Types)
// Owner: Orang 4 (Lead Backend) — disepakati bersama Orang 1, 2, 3
//
// ATURAN WAJIB:
// 1. Semua tanggal harian menggunakan format string "YYYY-MM-DD" (aman timezone).
// 2. userId TIDAK pernah dikirim dari client body saat create/update — selalu
//    diambil dari session server.
// 3. Jangan ubah nama field di sini tanpa koordinasi grup karena dipakai lintas
//    modul (terutama Dashboard Read-Only & RadarChart).
// =============================================================================

/** Format tanggal harian wajib: "YYYY-MM-DD" (contoh: "2026-12-23") */
export type DateString = string;

/**
 * Kunci periode refleksi:
 * - Mingguan: "YYYY-Www" (ISO week, contoh: "2026-W52")
 * - Bulanan:  "YYYY-MM"  (contoh: "2026-12")
 */
export type PeriodKey = string;

export type ThemePreference = "light" | "dark" | "system";

export type MoodLevel = "GREAT" | "GOOD" | "OKAY" | "LOW" | "DRAINED";

export const MOOD_OPTIONS: ReadonlyArray<{
  value: MoodLevel;
  label: string;
  score: number;
}> = [
  { value: "GREAT", label: "Sangat Baik", score: 5 },
  { value: "GOOD", label: "Baik", score: 4 },
  { value: "OKAY", label: "Biasa", score: 3 },
  { value: "LOW", label: "Rendah", score: 2 },
  { value: "DRAINED", label: "Terkuras", score: 1 },
] as const;

export type ProjectStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  NOT_STARTED: "Belum Mulai",
  IN_PROGRESS: "Sedang Berjalan",
  COMPLETED: "Selesai",
};

export type ReflectionPeriodType = "WEEKLY" | "MONTHLY";

// -----------------------------------------------------------------------------
// 9 Nilai Karakter Universal (dipakai bersama Modul Character & Mindfulness)
// -----------------------------------------------------------------------------

export type CharacterTrait =
  | "DISCIPLINE"
  | "EMPATHY"
  | "PATIENCE"
  | "HONESTY"
  | "FOCUS"
  | "GRATITUDE"
  | "RESILIENCE"
  | "HUMILITY"
  | "RESPONSIBILITY";

export const CHARACTER_TRAITS: ReadonlyArray<{
  key: CharacterTrait;
  label: string;
  shortLabel: string;
}> = [
  { key: "DISCIPLINE", label: "Disiplin", shortLabel: "Disiplin" },
  { key: "EMPATHY", label: "Empati", shortLabel: "Empati" },
  { key: "PATIENCE", label: "Kesabaran", shortLabel: "Sabar" },
  { key: "HONESTY", label: "Kejujuran", shortLabel: "Jujur" },
  { key: "FOCUS", label: "Fokus", shortLabel: "Fokus" },
  { key: "GRATITUDE", label: "Rasa Syukur", shortLabel: "Syukur" },
  { key: "RESILIENCE", label: "Ketangguhan", shortLabel: "Tangguh" },
  { key: "HUMILITY", label: "Kerendahan Hati", shortLabel: "Rendah Hati" },
  { key: "RESPONSIBILITY", label: "Tanggung Jawab", shortLabel: "T. Jawab" },
] as const;

/** Skor 1–10 untuk masing-masing dari 9 nilai karakter */
export type CharacterScoreMap = Record<CharacterTrait, number>;

// -----------------------------------------------------------------------------
// Standard REST API Response Envelope
// -----------------------------------------------------------------------------

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code:
      | "BAD_REQUEST"
      | "UNAUTHORIZED"
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "CONFLICT"
      | "VALIDATION_ERROR"
      | "INTERNAL_ERROR";
    message: string;
    details?: Partial<Record<string, string[]>>;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// -----------------------------------------------------------------------------
// Auth & User Settings (terhubung ke Sidebar/Bottom Bar Orang 1 & Settings Orang 2)
// -----------------------------------------------------------------------------

export type ModuleKey =
  | "professional"
  | "selfGrowth"
  | "coding"
  | "habits"
  | "character"
  | "mindfulness";

/** Toggle aktif/nonaktif 6 modul jurnal (Dashboard selalu aktif) */
export type EnabledModules = Record<ModuleKey, boolean>;

export const DEFAULT_ENABLED_MODULES: EnabledModules = {
  professional: true,
  selfGrowth: true,
  coding: true,
  habits: true,
  character: true,
  mindfulness: true,
};

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  isGuest: boolean;
  createdAt: string;
}

export interface UserSettings {
  theme: ThemePreference;
  enabledModules: EnabledModules;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Modul 1 — Dashboard (Read-Only) & Shared Chart Props (Orang 1 & Orang 2)
// -----------------------------------------------------------------------------

export type HeatmapModule =
  | "combined"
  | "coding"
  | "mindfulness"
  | "habits"
  | "professional_selfgrowth";

export const HEATMAP_LABELS: Record<HeatmapModule, string> = {
  combined: "Gabungan Semua Jurnal",
  coding: "Jurnal Koding",
  mindfulness: "Karakter & Mindfulness",
  habits: "Atomic Habits & Battery",
  professional_selfgrowth: "Profesional & 5-in-1",
};

export interface HeatmapDay {
  date: DateString;
  count: number;
  /** Intensitas ala GitHub Contribution Graph: 0 (kosong) s.d. 4 (tertinggi) */
  level: 0 | 1 | 2 | 3 | 4;
}

export interface MoodStripItem {
  date: DateString;
  mood: MoodLevel | null;
}

export interface BatteryTrendPoint {
  date: DateString;
  batteryLevel: number | null; // 0–100
  mood: MoodLevel | null;
}

export interface RecentDailyNotePreview {
  date: DateString;
  source: Exclude<HeatmapModule, "combined">;
  title: string;
  excerpt: string;
}

export interface DashboardSummary {
  today: DateString;
  todayProgress: {
    atomicHabitsCompleted: number;
    atomicHabitsTotal: number;
    atomicHabitsPercent: number;
    characterHabitsCompleted: number;
    characterHabitsTotal: number; // 9
    characterHabitsPercent: number;
    mood: MoodLevel | null;
    socialBattery: number | null; // 0–100
  };
  activeCompass: Pick<
    ProfessionalCompass,
    "id" | "title" | "startDate" | "endDate" | "technicalSkills" | "workAttitudes"
  > | null;
  codingProgress: {
    totalProjects: number;
    completedProjects: number;
    averageProgressPercent: number;
    activeProjects: Array<
      Pick<CodingProject, "id" | "title" | "status" | "progress" | "techStack">
    >;
  };
  todayFocusItems: SelfGrowthFocusItem[];
  periodicTargets: {
    nextWeekTarget: string | null;
    nextMonthTarget: string | null;
  };
  socialButterflySummary: {
    challengeId: string;
    title: string;
    startDate: DateString;
    endDate: DateString;
    daysCompleted: number;
    totalDays: number; // 30
    successRatePercent: number;
  } | null;
  heatmaps: Record<HeatmapModule, HeatmapDay[]>;
  moodStrip7Days: MoodStripItem[];
  batteryTrend14Days: BatteryTrendPoint[];
  recentNotes: RecentDailyNotePreview[];
  latestCharacterSnapshot: CharacterSnapshot | null;
}

/** Kontrak props komponen SVG RadarChart (dibuat Orang 1, dipakai Orang 2) */
export interface RadarChartProps {
  values: CharacterScoreMap;
  primaryLabel?: string;
  compareValues?: CharacterScoreMap | null;
  compareLabel?: string;
  size?: number;
  interactive?: boolean;
  onChange?: (trait: CharacterTrait, score: number) => void;
  className?: string;
}

// -----------------------------------------------------------------------------
// Modul 2 — Jurnal Profesional & Portofolio (Orang 3)
// -----------------------------------------------------------------------------

export interface ProfessionalCompass {
  id: string;
  title: string;
  startDate: DateString;
  endDate: DateString;
  isActive: boolean;
  /** Maksimal 3 target skill teknis selama 30 hari */
  technicalSkills: string[];
  /** Maksimal 3 target sikap kerja selama 30 hari */
  workAttitudes: string[];
  initialFears: string;
  closingLetter: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProfessionalDailyLog {
  id: string;
  date: DateString;
  energyLevel: number; // 1–5
  mood: MoodLevel;
  learnedToday: string;
  smallWin: string;
  hardMoment: string;
  improvementTomorrow: string;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioAchievement {
  id: string;
  title: string;
  roleOrContext: string | null;
  date: DateString;
  skillsUsed: string[];
  measurableResult: string;
  link: string | null;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Modul 3 — Jurnal Pengembangan Diri / 5-in-1 (Orang 2)
// -----------------------------------------------------------------------------

export interface SelfGrowthFocusItem {
  id: string;
  order: number; // 1, 2, atau 3
  text: string;
  isDone: boolean;
}

export interface SelfGrowthDailyLog {
  id: string;
  date: DateString;
  morningPages: string;
  futureSelfVisualization: string;
  focusItems: SelfGrowthFocusItem[];
  emotionReflection: string;
  gratitudeClosing: string;
  createdAt: string;
  updatedAt: string;
}

export interface PeriodicReflection {
  id: string;
  periodType: ReflectionPeriodType;
  periodKey: PeriodKey;
  growthSummary: string;
  emotionalLessons: string;
  skillProgress: string;
  nextPeriodTarget: string;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Modul 4 — Jurnal Koding (Orang 3)
// -----------------------------------------------------------------------------

export interface CodingProjectNote {
  id: string;
  projectId: string;
  date: DateString;
  content: string;
  createdAt: string;
}

export interface CodingProject {
  id: string;
  title: string;
  description: string | null;
  techStack: string[];
  status: ProjectStatus;
  progress: number; // 0–100
  repoUrl: string | null;
  demoUrl: string | null;
  targetDate: DateString | null;
  notes?: CodingProjectNote[];
  createdAt: string;
  updatedAt: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string | null;
}

export interface BugLog {
  id: string;
  projectId: string | null;
  date: DateString;
  title: string;
  errorMessage: string;
  rootCause: string;
  solution: string;
  codeSnippet: string | null;
  codeLanguage: string | null;
  tags: Tag[];
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Modul 5 — Habit & Battery Tracker (Orang 3)
// -----------------------------------------------------------------------------

export interface SocialButterflyLog {
  id: string;
  challengeId: string;
  date: DateString;
  /** 1. Sapa duluan */
  greetFirst: boolean;
  /** 2. Tanya 1 pertanyaan terbuka */
  askOpenQuestion: boolean;
  /** 3. Dengar aktif tanpa menyela */
  activeListening: boolean;
  /** 4. Kontrol energi / tetap tenang */
  stayCalmEnergy: boolean;
  note: string | null;
}

export interface SocialButterflyChallenge {
  id: string;
  title: string;
  startDate: DateString;
  endDate: DateString;
  isActive: boolean;
  logs: SocialButterflyLog[];
  /** Dihitung otomatis di server: (total centang / total kemungkinan) * 100 */
  successRatePercent?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AtomicHabitLog {
  id: string;
  habitId: string;
  date: DateString;
  completed: boolean;
  note: string | null;
}

export interface AtomicHabit {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  color: string | null;
  sortOrder: number;
  isArchived: boolean;
  /** Dihitung di server untuk tampilan list */
  currentStreak?: number;
  last7Days?: Array<{ date: DateString; completed: boolean }>;
  createdAt: string;
  updatedAt: string;
}

export interface SocialBatteryLog {
  id: string;
  date: DateString;
  batteryLevel: number; // 0–100
  mood: MoodLevel;
  energyDrainers: string;
  energyGainers: string;
  boundaryKept: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Modul 6 — Evaluasi & Radar Karakter (Orang 2)
// -----------------------------------------------------------------------------

export interface CharacterSnapshot {
  id: string;
  label: string;
  date: DateString;
  note: string | null;
  scores: CharacterScoreMap;
  createdAt: string;
}

// -----------------------------------------------------------------------------
// Modul 7 — Jurnal Karakter & Mindfulness (Orang 2)
// -----------------------------------------------------------------------------

export interface MorningIntention {
  id: string;
  date: DateString;
  quoteOrPrinciple: string;
  morningNote: string;
  concreteApplication: string;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterHabitLog {
  id: string;
  date: DateString;
  trait: CharacterTrait;
  completed: boolean;
  actionNote: string;
  /** Streak berturut-turut untuk trait ini (opsional dari server) */
  currentStreak?: number;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Export / Import JSON Payload (Settings Orang 2 <-> API Orang 4)
// -----------------------------------------------------------------------------

export interface ExportPayload {
  version: "1.0";
  exportedAt: string;
  settings: Pick<UserSettings, "theme" | "enabledModules">;
  professional: {
    compasses: Omit<ProfessionalCompass, "createdAt" | "updatedAt">[];
    dailyLogs: Omit<ProfessionalDailyLog, "createdAt" | "updatedAt">[];
    achievements: Omit<PortfolioAchievement, "createdAt" | "updatedAt">[];
  };
  selfGrowth: {
    dailyLogs: Omit<SelfGrowthDailyLog, "createdAt" | "updatedAt">[];
    periodicReflections: Omit<PeriodicReflection, "createdAt" | "updatedAt">[];
  };
  coding: {
    projects: Array<
      Omit<CodingProject, "createdAt" | "updatedAt" | "notes"> & {
        notes: Array<Omit<CodingProjectNote, "createdAt">>;
      }
    >;
    tags: Tag[];
    bugLogs: Array<
      Omit<BugLog, "createdAt" | "updatedAt" | "tags"> & {
        tagNames: string[];
      }
    >;
  };
  habits: {
    socialButterflyChallenges: Array<
      Omit<SocialButterflyChallenge, "createdAt" | "updatedAt" | "successRatePercent">
    >;
    atomicHabits: Array<
      Omit<AtomicHabit, "createdAt" | "updatedAt" | "currentStreak" | "last7Days">
    >;
    atomicHabitLogs: AtomicHabitLog[];
    socialBatteryLogs: Omit<SocialBatteryLog, "createdAt" | "updatedAt">[];
  };
  character: {
    snapshots: Omit<CharacterSnapshot, "createdAt">[];
  };
  mindfulness: {
    morningIntentions: Omit<MorningIntention, "createdAt" | "updatedAt">[];
    characterHabitLogs: Array<
      Omit<CharacterHabitLog, "createdAt" | "updatedAt" | "currentStreak">
    >;
  };
}
