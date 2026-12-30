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

export function createDefaultProjects(): CodingProject[] {
  const today = getTodayDateString();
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

export function createDefaultBugLogs(): BugLog[] {
  const today = getTodayDateString();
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
