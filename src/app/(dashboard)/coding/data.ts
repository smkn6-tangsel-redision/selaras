import { addDays, getTodayDateString } from "@/lib/dates";
import type { BugLog, CodingProject, ProjectStatus, Tag } from "@/types";

export const CODING_STORAGE_KEYS = {
  projects: "selaras:coding:projects:v1",
  bugLogs: "selaras:coding:bug-logs:v1",
  tags: "selaras:coding:tags:v1",
} as const;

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

export const DEFAULT_TAGS: Tag[] = [
  { id: "tag-nextjs", name: "Next.js", color: "stone" },
  { id: "tag-ts", name: "TypeScript", color: "sky" },
  { id: "tag-react", name: "React", color: "cyan" },
  { id: "tag-tailwind", name: "Tailwind CSS", color: "teal" },
  { id: "tag-prisma", name: "Prisma", color: "emerald" },
  { id: "tag-sql", name: "PostgreSQL", color: "indigo" },
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_PROJECT_STATUSES = new Set<ProjectStatus>([
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
]);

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidTag(value: unknown): value is Tag {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.color === "string"
  );
}

export function parseStoredProjects(raw: unknown): CodingProject[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length === 0) return [];

  const valid: CodingProject[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (
      typeof item.id !== "string" ||
      typeof item.title !== "string" ||
      !Array.isArray(item.techStack) ||
      !item.techStack.every((s) => typeof s === "string") ||
      typeof item.status !== "string" ||
      !VALID_PROJECT_STATUSES.has(item.status as ProjectStatus) ||
      typeof item.progress !== "number" ||
      !Number.isFinite(item.progress) ||
      typeof item.createdAt !== "string" ||
      typeof item.updatedAt !== "string"
    ) {
      continue;
    }

    const description =
      typeof item.description === "string" ? item.description : null;
    const repoUrl = typeof item.repoUrl === "string" ? item.repoUrl : null;
    const demoUrl = typeof item.demoUrl === "string" ? item.demoUrl : null;
    const targetDate = isValidDateString(item.targetDate)
      ? item.targetDate
      : null;

    const notes = Array.isArray(item.notes)
      ? item.notes
          .filter(
            (n): n is CodingProject["notes"] extends (infer U)[] | undefined ? U : never =>
              isRecord(n) &&
              typeof n.id === "string" &&
              typeof n.projectId === "string" &&
              isValidDateString(n.date) &&
              typeof n.content === "string" &&
              typeof n.createdAt === "string"
          )
      : [];

    const clampedProgress = Math.min(100, Math.max(0, Math.round(item.progress)));
    const synced = syncStatusWithProgress(
      item.status as ProjectStatus,
      clampedProgress
    );

    valid.push({
      id: item.id,
      title: item.title,
      description,
      techStack: item.techStack,
      status: synced.status,
      progress: synced.progress,
      repoUrl,
      demoUrl,
      targetDate,
      notes,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  return valid.length > 0 ? valid : null;
}

export function parseStoredBugLogs(raw: unknown): BugLog[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length === 0) return [];

  const valid: BugLog[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (
      typeof item.id !== "string" ||
      !isValidDateString(item.date) ||
      typeof item.title !== "string" ||
      typeof item.errorMessage !== "string" ||
      typeof item.rootCause !== "string" ||
      typeof item.solution !== "string" ||
      !Array.isArray(item.tags) ||
      typeof item.createdAt !== "string" ||
      typeof item.updatedAt !== "string"
    ) {
      continue;
    }

    valid.push({
      id: item.id,
      projectId: typeof item.projectId === "string" ? item.projectId : null,
      date: item.date,
      title: item.title,
      errorMessage: item.errorMessage,
      rootCause: item.rootCause,
      solution: item.solution,
      codeLanguage:
        typeof item.codeLanguage === "string" ? item.codeLanguage : null,
      codeSnippet:
        typeof item.codeSnippet === "string" ? item.codeSnippet : null,
      tags: item.tags.filter(isValidTag),
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  return valid.length > 0 ? valid : null;
}

export function parseStoredTags(raw: unknown): Tag[] | null {
  if (!Array.isArray(raw)) return null;
  const valid = raw.filter(isValidTag);
  return valid.length > 0 ? valid : null;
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

export function createDefaultProjects(
  today: string = getTodayDateString()
): CodingProject[] {
  const now = new Date().toISOString();

  return [
    {
      id: "proj-selaras",
      title: "Selaras — Aplikasi Jurnal All-in-One",
      description:
        "Membangun modul Profesional, Koding, serta Habit & Battery Tracker dengan antarmuka tenang dan struktur data siap integrasi API.",
      techStack: ["Next.js", "TypeScript", "Tailwind CSS", "Prisma"],
      status: "IN_PROGRESS",
      progress: 65,
      repoUrl: "https://github.com",
      demoUrl: null,
      targetDate: addDays(today, 14),
      notes: [
        {
          id: "note-1",
          projectId: "proj-selaras",
          date: addDays(today, -1),
          content:
            "Memisahkan data helper dan dummy state ke file data.ts agar page.tsx tetap bersih dan mudah dimigrasi ke fetch API.",
          createdAt: now,
        },
        {
          id: "note-2",
          projectId: "proj-selaras",
          date: addDays(today, -3),
          content:
            "Menyelaraskan seluruh tipe data dengan src/types/index.ts dan validasi Zod v4 milik backend.",
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "proj-cli-notes",
      title: "Markdown Snippet Organizer",
      description:
        "Eksperimen kecil untuk mengelompokkan catatan kode dan pencarian cepat berbasis tag.",
      techStack: ["TypeScript", "Node.js"],
      status: "NOT_STARTED",
      progress: 10,
      repoUrl: null,
      demoUrl: null,
      targetDate: addDays(today, 30),
      notes: [
        {
          id: "note-3",
          projectId: "proj-cli-notes",
          date: addDays(today, -5),
          content:
            "Merancang skema tag kustom dan format penyimpanan JSON ringan.",
          createdAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultBugLogs(
  today: string = getTodayDateString()
): BugLog[] {
  const now = new Date().toISOString();

  return [
    {
      id: "bug-1",
      projectId: "proj-selaras",
      date: addDays(today, -1),
      title: "ESLint react-hooks/set-state-in-effect saat baca localStorage",
      errorMessage:
        "Error: Calling setState synchronously within an effect can trigger cascading renders",
      rootCause:
        "React 19 + eslint-config-next memblokir pemanggilan setState sinkron langsung di dalam body useEffect.",
      solution:
        "Bungkus pembacaan awal di dalam fungsi async dengan await Promise.resolve() dan flag cleanup cancelled, sehingga siap diganti ke fetch API.",
      codeLanguage: "tsx",
      codeSnippet: `useEffect(() => {
  let cancelled = false;
  async function load() {
    await Promise.resolve();
    if (cancelled) return;
    const raw = window.localStorage.getItem("key");
    if (raw) setData(JSON.parse(raw));
  }
  void load();
  return () => { cancelled = true; };
}, []);`,
      tags: [
        { id: "tag-react", name: "React", color: "cyan" },
        { id: "tag-nextjs", name: "Next.js", color: "stone" },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "bug-2",
      projectId: "proj-selaras",
      date: addDays(today, -4),
      title: "Tanggal bergeser 1 hari saat konversi ke ISO UTC",
      errorMessage:
        "new Date().toISOString().slice(0, 10) menampilkan tanggal kemarin pada jam 00:00–06:59 WIB",
      rootCause:
        "toISOString() selalu mengonversi waktu lokal ke UTC (selisih -7 jam dari Asia/Jakarta).",
      solution:
        "Gunakan helper getTodayDateString() berbasis Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).",
      codeLanguage: "typescript",
      codeSnippet: `const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());`,
      tags: [{ id: "tag-ts", name: "TypeScript", color: "sky" }],
      createdAt: now,
      updatedAt: now,
    },
  ];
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

export function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
