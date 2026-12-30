import { getTodayDateString, addDays } from "@/lib/dates";
import type {
  MoodLevel,
  PortfolioAchievement,
  ProfessionalCompass,
  ProfessionalDailyLog,
} from "@/types";

export const STORAGE_KEYS = {
  compass: "selaras:professional:compass:v1",
  dailyLogs: "selaras:professional:daily-logs:v1",
  achievements: "selaras:professional:achievements:v1",
} as const;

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

export function createDefaultCompass(): ProfessionalCompass {
  const today = getTodayDateString();
  const startDate = addDays(today, -6);
  const endDate = addDays(startDate, 29);
  const now = new Date().toISOString();

  return {
    id: "compass-initial-1",
    title: "Kompas 30 Hari — Fondasi Kerja Tenang & Terukur",
    startDate,
    endDate,
    isActive: true,
    technicalSkills: [
      "Menulis komponen Next.js & TypeScript yang rapi dan mudah dirawat",
      "Merancang struktur data & integrasi REST API yang konsisten",
      "Dokumentasi teknis & code review yang jelas",
    ],
    workAttitudes: [
      "Komunikasi proaktif sebelum muncul hambatan besar",
      "Menjaga fokus kerja mendalam tanpa multitasking berlebihan",
      "Menerima masukan dengan tenang dan objektif",
    ],
    initialFears:
      "Khawatir belum cukup cepat beradaptasi dengan ritme tim dan takut membuat kesalahan saat mengambil keputusan teknis secara mandiri.",
    closingLetter:
      "Untuk diriku di hari ke-30: ingat bahwa progres kecil yang konsisten jauh lebih berarti daripada kesempurnaan yang ditunda.",
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultDailyLogs(): ProfessionalDailyLog[] {
  const today = getTodayDateString();
  const now = new Date().toISOString();

  return [
    {
      id: "prof-log-1",
      date: addDays(today, -1),
      energyLevel: 4,
      mood: "GOOD",
      learnedToday:
        "Memisahkan tipe data kontrak bersama di awal membuat kolaborasi frontend dan backend jauh lebih minim konflik.",
      smallWin:
        "Menyelesaikan struktur halaman modul profesional tanpa menunda dan langsung menguji tampilan responsif di layar HP.",
      hardMoment:
        "Sempat bingung menentukan prioritas fitur agar antarmuka tetap minimalis dan tidak terasa penuh.",
      improvementTomorrow:
        "Buat daftar 3 prioritas utama sebelum membuka editor agar sesi pagi lebih terarah.",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "prof-log-2",
      date: addDays(today, -3),
      energyLevel: 3,
      mood: "OKAY",
      learnedToday:
        "Menulis catatan singkat setelah rapat membantu mengingat keputusan penting dan tindak lanjut secara akurat.",
      smallWin:
        "Berani mengajukan pertanyaan klarifikasi di awal diskusi sehingga spesifikasi tugas menjadi lebih jelas.",
      hardMoment:
        "Energi menurun di sore hari karena jadwal diskusi yang berdekatan tanpa jeda istirahat.",
      improvementTomorrow:
        "Sisipkan jeda 10 menit tanpa layar setiap selesai 90 menit kerja fokus.",
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createDefaultAchievements(): PortfolioAchievement[] {
  const today = getTodayDateString();
  const now = new Date().toISOString();

  return [
    {
      id: "ach-1",
      title: "Membangun Modul Jurnal Profesional & Portofolio Selaras",
      roleOrContext: "Frontend Developer · Proyek Tim Selaras",
      date: addDays(today, -2),
      skillsUsed: ["Next.js", "TypeScript", "Tailwind CSS", "UI/UX Minimalis"],
      measurableResult:
        "Menyediakan 3 alur refleksi kerja (Kompas 30 Hari, Log Harian, dan Ekspor Portofolio) dengan dukungan Dark/Light Mode & responsif.",
      link: "https://github.com",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "ach-2",
      title: "Optimasi Alur Dokumentasi & Pelacakan Progres Mingguan",
      roleOrContext: "Product Contributor · Magang",
      date: addDays(today, -14),
      skillsUsed: ["Dokumentasi Teknis", "Kolaborasi Tim", "Data Structuring"],
      measurableResult:
        "Memangkas waktu rekap laporan mingguan tim sebesar 40% melalui template pencapaian terstruktur.",
      link: null,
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

export function formatMonthYear(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function calculateCompassProgress(startDate: string, endDate: string): {
  currentDay: number;
  totalDays: number;
  percent: number;
} {
  const today = getTodayDateString();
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

export function formatAchievementAsCvBullet(item: PortfolioAchievement): string {
  const metaParts: string[] = [];
  if (item.roleOrContext?.trim()) metaParts.push(item.roleOrContext.trim());
  if (item.date) metaParts.push(formatMonthYear(item.date));

  const header =
    metaParts.length > 0
      ? `${item.title.trim()} (${metaParts.join(" · ")})`
      : item.title.trim();

  const skills =
    item.skillsUsed.length > 0
      ? ` [Skill: ${item.skillsUsed.join(", ")}]`
      : "";

  const result = item.measurableResult.trim();
  const linkPart = item.link?.trim() ? ` (${item.link.trim()})` : "";

  return `• ${header} — ${result}${skills}${linkPart}`;
}

export function formatAchievementsForCv(items: PortfolioAchievement[]): string {
  return items.map(formatAchievementAsCvBullet).join("\n");
}

function escapeCsvCell(raw: string): string {
  const normalized = raw.replace(/\r?\n/g, " ").trim();
  // Mencegah CSV formula injection di spreadsheet
  const safe = /^[=+\-@]/.test(normalized) ? `'${normalized}` : normalized;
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

  return "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\n");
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
