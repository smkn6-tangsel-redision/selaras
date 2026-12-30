"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, getTodayDateString } from "@/lib/dates";
import {
  MOOD_OPTIONS,
  type MoodLevel,
  type PortfolioAchievement,
  type ProfessionalCompass,
  type ProfessionalDailyLog,
} from "@/types";
import {
  ENERGY_LABELS,
  MOOD_BADGE_STYLES,
  type SyncStatus,
  buildAchievementsCsv,
  calculateCompassProgress,
  createEmptyCompass,
  formatAchievementAsCvBullet,
  formatAchievementsForCv,
  formatDisplayDate,
  isSafeHttpUrl,
  isValidDateString,
  normalizeCompassForUi,
  professionalApiRequest,
} from "./data";

type ActiveTab = "compass" | "daily" | "portfolio";

interface DailyLogFormState {
  id: string | null;
  date: string;
  energyLevel: number;
  mood: MoodLevel;
  learnedToday: string;
  smallWin: string;
  hardMoment: string;
  improvementTomorrow: string;
}

interface AchievementFormState {
  id: string | null;
  title: string;
  roleOrContext: string;
  date: string;
  skillsInput: string;
  measurableResult: string;
  link: string;
}

function createEmptyDailyLogForm(defaultDate = ""): DailyLogFormState {
  return {
    id: null,
    date: defaultDate,
    energyLevel: 3,
    mood: "GOOD",
    learnedToday: "",
    smallWin: "",
    hardMoment: "",
    improvementTomorrow: "",
  };
}

function createEmptyAchievementForm(defaultDate = ""): AchievementFormState {
  return {
    id: null,
    title: "",
    roleOrContext: "",
    date: defaultDate,
    skillsInput: "",
    measurableResult: "",
    link: "",
  };
}

export default function ProfessionalPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("compass");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [today, setToday] = useState("");
  const lastTodayRef = useRef("");

  // State utama dari REST API (/api/professional/*)
  const [compass, setCompass] = useState<ProfessionalCompass>(() =>
    createEmptyCompass()
  );
  const [dailyLogs, setDailyLogs] = useState<ProfessionalDailyLog[]>([]);
  const [achievements, setAchievements] = useState<PortfolioAchievement[]>([]);

  const updateCompass = (
    updater: React.SetStateAction<ProfessionalCompass>
  ) => {
    setCompass(updater);
  };

  // Form state untuk Log Harian
  const [dailyForm, setDailyForm] = useState<DailyLogFormState>(() =>
    createEmptyDailyLogForm("")
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<MoodLevel | "ALL">("ALL");
  const [monthFilter, setMonthFilter] = useState<string>("ALL");

  // Form state untuk Portofolio & Pencapaian
  const [achievementForm, setAchievementForm] = useState<AchievementFormState>(
    () => createEmptyAchievementForm("")
  );
  const [portfolioSearch, setPortfolioSearch] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  const loadAllData = useCallback(async () => {
    setSyncStatus("loading");
    setErrorMessage(null);

    const currentToday = getTodayDateString();
    lastTodayRef.current = currentToday;
    setToday(currentToday);
    setDailyForm((prev) =>
      prev.id || prev.date ? prev : { ...prev, date: currentToday }
    );
    setAchievementForm((prev) =>
      prev.id || prev.date ? prev : { ...prev, date: currentToday }
    );

    const [compassRes, logsRes, achievementsRes] = await Promise.all([
      professionalApiRequest<ProfessionalCompass[]>(
        "/api/professional/compass"
      ),
      professionalApiRequest<ProfessionalDailyLog[]>("/api/professional/logs"),
      professionalApiRequest<PortfolioAchievement[]>(
        "/api/professional/achievements"
      ),
    ]);

    if (
      (!compassRes.ok && compassRes.unauthorized) ||
      (!logsRes.ok && logsRes.unauthorized) ||
      (!achievementsRes.ok && achievementsRes.unauthorized)
    ) {
      router.replace("/login");
      return;
    }

    const errors: string[] = [];

    if (compassRes.ok) {
      const activeCompass =
        compassRes.data.find((c) => c.isActive) ?? compassRes.data[0] ?? null;
      setCompass(
        activeCompass
          ? normalizeCompassForUi(activeCompass)
          : createEmptyCompass(currentToday)
      );
    } else {
      errors.push(compassRes.error);
    }

    if (logsRes.ok) {
      setDailyLogs(logsRes.data);
    } else {
      errors.push(logsRes.error);
    }

    if (achievementsRes.ok) {
      setAchievements(achievementsRes.data);
    } else {
      errors.push(achievementsRes.error);
    }

    if (errors.length > 0) {
      setSyncStatus("error");
      setErrorMessage(errors[0]);
    } else {
      setSyncStatus("saved");
    }
  }, [router]);

  // Muat data awal dari REST API
  useEffect(() => {
    let active = true;

    async function init() {
      await Promise.resolve();
      if (!active) return;
      await loadAllData();
    }

    void init();

    return () => {
      active = false;
    };
  }, [loadAllData]);

  // Perbarui tanggal `today` jika tab dibiarkan terbuka melewati tengah malam WIB
  useEffect(() => {
    const syncToday = () => {
      const current = getTodayDateString();
      const prevToday = lastTodayRef.current;
      if (current === prevToday) return;
      lastTodayRef.current = current;
      setToday(current);
      setDailyForm((prev) =>
        !prev.id && (!prev.date || prev.date === prevToday)
          ? { ...prev, date: current }
          : prev
      );
      setAchievementForm((prev) =>
        !prev.id && (!prev.date || prev.date === prevToday)
          ? { ...prev, date: current }
          : prev
      );
    };

    const interval = window.setInterval(syncToday, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") syncToday();
    };
    window.addEventListener("focus", syncToday);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncToday);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  // Hilangkan notifikasi toast otomatis
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  // Kalkulasi progres kompas 30 hari
  const compassProgress = useMemo(
    () => calculateCompassProgress(compass.startDate, compass.endDate, today),
    [compass.startDate, compass.endDate, today]
  );

  // Daftar bulan unik untuk filter log harian
  const availableMonths = useMemo(() => {
    const months = new Set(dailyLogs.map((log) => log.date.slice(0, 7)));
    return Array.from(months).sort((a, b) => b.localeCompare(a));
  }, [dailyLogs]);

  // Reset filter bulan otomatis bila bulan terpilih sudah tidak ada
  const activeMonthFilter =
    monthFilter !== "ALL" && availableMonths.includes(monthFilter)
      ? monthFilter
      : "ALL";

  // Filter & urutkan log harian
  const filteredDailyLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...dailyLogs]
      .filter((log) => {
        if (moodFilter !== "ALL" && log.mood !== moodFilter) return false;
        if (activeMonthFilter !== "ALL" && !log.date.startsWith(activeMonthFilter))
          return false;
        if (!q) return true;
        return [
          log.date,
          log.learnedToday,
          log.smallWin,
          log.hardMoment,
          log.improvementTomorrow,
        ].some((field) => field.toLowerCase().includes(q));
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [dailyLogs, searchQuery, moodFilter, activeMonthFilter]);

  // Filter & urutkan pencapaian portofolio
  const filteredAchievements = useMemo(() => {
    const q = portfolioSearch.trim().toLowerCase();
    return [...achievements]
      .filter((item) => {
        if (!q) return true;
        return [
          item.title,
          item.roleOrContext ?? "",
          item.measurableResult,
          item.skillsUsed.join(" "),
          item.date,
        ].some((field) => field.toLowerCase().includes(q));
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [achievements, portfolioSearch]);

  // === Handlers: Kompas 30 Hari ===
  const handleCompassSkillChange = (index: number, value: string) => {
    updateCompass((prev) => {
      const next = [...prev.technicalSkills];
      next[index] = value;
      return { ...prev, technicalSkills: next, updatedAt: new Date().toISOString() };
    });
  };

  const handleCompassAttitudeChange = (index: number, value: string) => {
    updateCompass((prev) => {
      const next = [...prev.workAttitudes];
      next[index] = value;
      return { ...prev, workAttitudes: next, updatedAt: new Date().toISOString() };
    });
  };

  const handleCompassStartDateChange = (newStart: string) => {
    if (!isValidDateString(newStart)) return;
    updateCompass((prev) => ({
      ...prev,
      startDate: newStart,
      endDate: addDays(newStart, 29),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleSaveCompass = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = compass.title.trim();
    if (title.length < 2) {
      showToast("Judul kompas minimal 2 karakter.");
      return;
    }

    const startDate = compass.startDate || today || getTodayDateString();
    const endDate =
      compass.endDate && isValidDateString(compass.endDate)
        ? compass.endDate
        : addDays(startDate, 29);

    if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
      showToast("Format tanggal kompas tidak valid.");
      return;
    }

    const technicalSkills = compass.technicalSkills
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
    const workAttitudes = compass.workAttitudes
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

    setSyncStatus("saving");
    setErrorMessage(null);

    const hasExisting = Boolean(compass.id);
    const res = await professionalApiRequest<ProfessionalCompass>(
      "/api/professional/compass",
      {
        method: hasExisting ? "PATCH" : "POST",
        body: JSON.stringify({
          ...(hasExisting ? { id: compass.id } : {}),
          title,
          startDate,
          endDate,
          isActive: true,
          technicalSkills,
          workAttitudes,
          initialFears: compass.initialFears.trim(),
          closingLetter: compass.closingLetter?.trim() || null,
        }),
      }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    setCompass(normalizeCompassForUi(res.data));
    setSyncStatus("saved");
    showToast(res.message ?? "Kompas 30 Hari berhasil disimpan.");
  };

  // === Handlers: Log Harian Profesional ===
  const handleSaveDailyLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !dailyForm.learnedToday.trim() &&
      !dailyForm.smallWin.trim() &&
      !dailyForm.hardMoment.trim() &&
      !dailyForm.improvementTomorrow.trim()
    ) {
      showToast("Isi minimal satu catatan refleksi terlebih dahulu.");
      return;
    }

    const logDate = dailyForm.date || today || getTodayDateString();
    if (!isValidDateString(logDate)) {
      showToast("Format tanggal log harian tidak valid.");
      return;
    }

    setSyncStatus("saving");
    setErrorMessage(null);

    const payload = {
      date: logDate,
      energyLevel: dailyForm.energyLevel,
      mood: dailyForm.mood,
      learnedToday: dailyForm.learnedToday.trim(),
      smallWin: dailyForm.smallWin.trim(),
      hardMoment: dailyForm.hardMoment.trim(),
      improvementTomorrow: dailyForm.improvementTomorrow.trim(),
    };

    const res = dailyForm.id
      ? await professionalApiRequest<ProfessionalDailyLog>(
          `/api/professional/logs/${encodeURIComponent(dailyForm.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        )
      : await professionalApiRequest<ProfessionalDailyLog>(
          "/api/professional/logs",
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const saved = res.data;
    setDailyLogs((prev) => {
      const exists = prev.some((l) => l.id === saved.id);
      return exists
        ? prev.map((l) => (l.id === saved.id ? saved : l))
        : [saved, ...prev];
    });
    setSyncStatus("saved");
    showToast(res.message ?? "Log harian berhasil disimpan.");
    setDailyForm(createEmptyDailyLogForm(today || getTodayDateString()));
  };

  const handleEditDailyLog = (log: ProfessionalDailyLog) => {
    setDailyForm({
      id: log.id,
      date: log.date,
      energyLevel: log.energyLevel,
      mood: log.mood,
      learnedToday: log.learnedToday,
      smallWin: log.smallWin,
      hardMoment: log.hardMoment,
      improvementTomorrow: log.improvementTomorrow,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteDailyLog = async (id: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await professionalApiRequest<{ id: string }>(
      `/api/professional/logs/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const nextLogs = dailyLogs.filter((log) => log.id !== id);
    setDailyLogs(nextLogs);
    if (
      monthFilter !== "ALL" &&
      !nextLogs.some((log) => log.date.startsWith(monthFilter))
    ) {
      setMonthFilter("ALL");
    }
    if (dailyForm.id === id) {
      setDailyForm(createEmptyDailyLogForm(today || getTodayDateString()));
    }
    setSyncStatus("saved");
    showToast(res.message ?? "Log harian dihapus.");
  };

  // === Handlers: Portofolio & Pencapaian ===
  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);

    if (
      achievementForm.title.trim().length < 2 ||
      achievementForm.measurableResult.trim().length < 2
    ) {
      showToast("Judul pencapaian dan hasil terukur minimal 2 karakter.");
      return;
    }

    const achDate = achievementForm.date || today || getTodayDateString();
    if (!isValidDateString(achDate)) {
      showToast("Format tanggal pencapaian tidak valid.");
      return;
    }

    const trimmedLink = achievementForm.link.trim();
    if (trimmedLink && !isSafeHttpUrl(trimmedLink)) {
      setLinkError("Gunakan tautan valid yang diawali https:// atau http://");
      return;
    }

    const parsedSkills = achievementForm.skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);

    setSyncStatus("saving");
    setErrorMessage(null);

    const payload = {
      title: achievementForm.title.trim(),
      roleOrContext: achievementForm.roleOrContext.trim() || null,
      date: achDate,
      skillsUsed: parsedSkills,
      measurableResult: achievementForm.measurableResult.trim(),
      link: trimmedLink || null,
    };

    const res = achievementForm.id
      ? await professionalApiRequest<PortfolioAchievement>(
          `/api/professional/achievements/${encodeURIComponent(achievementForm.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        )
      : await professionalApiRequest<PortfolioAchievement>(
          "/api/professional/achievements",
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const saved = res.data;
    setAchievements((prev) =>
      achievementForm.id
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev]
    );
    setSyncStatus("saved");
    showToast(
      res.message ??
        (achievementForm.id
          ? "Pencapaian diperbarui."
          : "Pencapaian ditambahkan ke portofolio.")
    );

    setAchievementForm(
      createEmptyAchievementForm(today || getTodayDateString())
    );
  };

  const handleEditAchievement = (item: PortfolioAchievement) => {
    setLinkError(null);
    setAchievementForm({
      id: item.id,
      title: item.title,
      roleOrContext: item.roleOrContext ?? "",
      date: item.date,
      skillsInput: item.skillsUsed.join(", "),
      measurableResult: item.measurableResult,
      link: item.link ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteAchievement = async (id: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await professionalApiRequest<{ id: string }>(
      `/api/professional/achievements/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    setAchievements((prev) => prev.filter((item) => item.id !== id));
    if (achievementForm.id === id) {
      setAchievementForm(
        createEmptyAchievementForm(today || getTodayDateString())
      );
    }
    setSyncStatus("saved");
    showToast(res.message ?? "Pencapaian dihapus.");
  };

  const copyTextToClipboard = async (text: string, successMessage: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        try {
          textarea.select();
          const ok = document.execCommand("copy");
          if (!ok) {
            throw new Error("execCommand copy returned false");
          }
        } finally {
          document.body.removeChild(textarea);
        }
      }
      showToast(successMessage);
    } catch {
      showToast("Gagal menyalin ke clipboard.");
    }
  };

  const handleCopyAllCv = () => {
    if (filteredAchievements.length === 0) {
      showToast("Belum ada pencapaian untuk disalin.");
      return;
    }
    const text = formatAchievementsForCv(filteredAchievements);
    void copyTextToClipboard(
      text,
      `${filteredAchievements.length} bullet point CV disalin ke clipboard.`
    );
  };

  const handleCopySingleCv = (item: PortfolioAchievement) => {
    const text = formatAchievementAsCvBullet(item);
    void copyTextToClipboard(text, "1 bullet point CV disalin.");
  };

  const handleExportCsv = () => {
    if (filteredAchievements.length === 0) {
      showToast("Belum ada data untuk diekspor ke CSV.");
      return;
    }
    const csvContent = buildAchievementsCsv(filteredAchievements);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `selaras-portofolio-${today || getTodayDateString()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("File CSV portofolio berhasil diunduh.");
  };

  const getMoodLabel = (mood: MoodLevel) =>
    MOOD_OPTIONS.find((opt) => opt.value === mood)?.label ?? mood;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 dark:bg-stone-950 dark:text-stone-100">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Toast Notifikasi */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-24 right-5 z-50 rounded-xl border border-stone-200 bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 shadow-lg dark:border-stone-700 dark:bg-stone-100 dark:text-stone-900 md:bottom-5"
          >
            {toast}
          </div>
        )}

        {/* Header Modul */}
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-stone-500 dark:text-stone-400">
              Selaras · Ruang Karier &amp; Karya
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">
              Jurnal Profesional
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              Arahkan 30 hari pertamamu, catat refleksi kerja 5–10 menit setiap
              hari, dan kumpulkan bukti portofolio siap CV.
            </p>
          </div>

          {/* Ringkasan Singkat & Status Sinkronisasi */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full border px-3 py-1.5 font-medium ${
                syncStatus === "saving" || syncStatus === "loading"
                  ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                  : syncStatus === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              }`}
            >
              {syncStatus === "loading"
                ? "Memuat..."
                : syncStatus === "saving"
                  ? "Saving..."
                  : syncStatus === "error"
                    ? "Error"
                    : "Saved"}
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              Kompas: Hari {compassProgress.currentDay}/{compassProgress.totalDays}
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              {dailyLogs.length} Log Harian
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              {achievements.length} Pencapaian
            </span>
          </div>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => void loadAllData()}
              className="rounded-lg border border-rose-300 bg-white px-3 py-1 font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-stone-900 dark:text-rose-300 dark:hover:bg-rose-950"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Tab Navigasi */}
        <nav
          aria-label="Bagian Jurnal Profesional"
          className="mb-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-1.5 dark:border-stone-800 dark:bg-stone-900/70"
        >
          {(
            [
              { id: "compass", label: "Kompas Awal 30 Hari" },
              { id: "daily", label: "Log Harian (5–10 Menit)" },
              { id: "portfolio", label: "Pencapaian & Portofolio" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-stone-900 text-stone-50 shadow-sm dark:bg-stone-100 dark:text-stone-900"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* ================================================================= */}
        {/* TAB 1: KOMPAS AWAL 30 HARI                                        */}
        {/* ================================================================= */}
        {activeTab === "compass" && (
          <section className="space-y-6">
            <form
              onSubmit={handleSaveCompass}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-7"
            >
              <div className="flex flex-col gap-4 border-b border-stone-100 pb-5 dark:border-stone-800 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <label
                    htmlFor="compass-title"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400"
                  >
                    Judul Kompas 30 Hari
                  </label>
                  <input
                    id="compass-title"
                    type="text"
                    value={compass.title}
                    onChange={(e) =>
                      updateCompass((prev) => ({
                        ...prev,
                        title: e.target.value,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    placeholder="Contoh: Kompas 30 Hari — Adaptasi Peran Baru"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-base font-medium text-stone-900 outline-none transition focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 dark:focus:border-stone-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label
                      htmlFor="compass-start"
                      className="block text-xs font-medium text-stone-500 dark:text-stone-400"
                    >
                      Tanggal Mulai
                    </label>
                    <input
                      id="compass-start"
                      type="date"
                      value={compass.startDate}
                      onChange={(e) =>
                        handleCompassStartDateChange(e.target.value)
                      }
                      className="mt-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-stone-500 dark:text-stone-400">
                      Target Selesai (30 Hari)
                    </span>
                    <div className="mt-1 rounded-xl border border-stone-200/70 bg-stone-100/70 px-3 py-2 text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-800/50 dark:text-stone-300">
                      {compass.endDate ? formatDisplayDate(compass.endDate) : "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bar Progres 30 Hari */}
              <div className="mt-5 rounded-xl bg-stone-50 p-4 dark:bg-stone-950/50">
                <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                  <span>
                    Perjalanan 30 Hari: Hari ke-{compassProgress.currentDay} dari{" "}
                    {compassProgress.totalDays}
                  </span>
                  <span className="font-medium text-stone-800 dark:text-stone-200">
                    {compassProgress.percent}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                    style={{ width: `${compassProgress.percent}%` }}
                  />
                </div>
              </div>

              {/* Grid 3 Skill Teknis & 3 Sikap Kerja */}
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      3 Target Skill Teknis
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Keahlian konkret yang ingin diasah selama 30 hari ini.
                    </p>
                  </div>
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={compass.technicalSkills[idx] ?? ""}
                        onChange={(e) =>
                          handleCompassSkillChange(idx, e.target.value)
                        }
                        placeholder={`Skill teknis #${idx + 1}`}
                        className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-800 outline-none transition focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 dark:focus:border-stone-500"
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      3 Target Sikap Kerja
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Etos, komunikasi, dan kebiasaan kerja yang ingin dijaga.
                    </p>
                  </div>
                  {[0, 1, 2].map((idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={compass.workAttitudes[idx] ?? ""}
                        onChange={(e) =>
                          handleCompassAttitudeChange(idx, e.target.value)
                        }
                        placeholder={`Sikap kerja #${idx + 1}`}
                        className="w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-800 outline-none transition focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 dark:focus:border-stone-500"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Kekhawatiran Awal & Surat Refleksi */}
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="initial-fears"
                    className="block text-sm font-semibold text-stone-900 dark:text-stone-100"
                  >
                    Kekhawatiran Awal
                  </label>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    Tuliskan rasa ragu di awal agar lebih mudah diamati dan
                    dilepaskan.
                  </p>
                  <textarea
                    id="initial-fears"
                    rows={4}
                    value={compass.initialFears}
                    onChange={(e) =>
                      updateCompass((prev) => ({
                        ...prev,
                        initialFears: e.target.value,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    placeholder="Apa hal yang paling membuatmu cemas di awal perjalanan 30 hari ini?"
                    className="mt-2 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm leading-relaxed text-stone-800 outline-none transition focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 dark:focus:border-stone-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="closing-letter"
                    className="block text-sm font-semibold text-stone-900 dark:text-stone-100"
                  >
                    Surat Refleksi (Penutup 30 Hari)
                  </label>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    Pesan untuk dirimu sendiri atau refleksi setelah melewati 30
                    hari.
                  </p>
                  <textarea
                    id="closing-letter"
                    rows={4}
                    value={compass.closingLetter ?? ""}
                    onChange={(e) =>
                      updateCompass((prev) => ({
                        ...prev,
                        closingLetter: e.target.value || null,
                        updatedAt: new Date().toISOString(),
                      }))
                    }
                    placeholder="Tulis surat singkat yang jujur dan menenangkan untuk dirimu..."
                    className="mt-2 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm leading-relaxed text-stone-800 outline-none transition focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 dark:focus:border-stone-500"
                  />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-stone-100 pt-4 dark:border-stone-800">
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Klik &ldquo;Simpan Kompas&rdquo; untuk menyimpan perubahan ke server.
                </p>
                <button
                  type="submit"
                  disabled={syncStatus === "saving"}
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                >
                  {syncStatus === "saving" ? "Menyimpan..." : "Simpan Kompas"}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 2: LOG HARIAN PROFESIONAL (5-10 MENIT)                        */}
        {/* ================================================================= */}
        {activeTab === "daily" && (
          <section className="space-y-6">
            {/* Form Input Log Harian */}
            <form
              onSubmit={handleSaveDailyLog}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4 dark:border-stone-800">
                <div>
                  <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {dailyForm.id
                      ? "Edit Log Harian Profesional"
                      : "Refleksi Harian 5–10 Menit"}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Tutup hari kerja dengan jernih tanpa perlu menulis panjang.
                  </p>
                </div>
                {dailyForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setDailyForm(
                        createEmptyDailyLogForm(today || getTodayDateString())
                      )
                    }
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              {/* Baris Tanggal, Mood, dan Energi */}
              <div className="mt-5 grid gap-5 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="daily-date"
                    className="block text-xs font-medium text-stone-600 dark:text-stone-400"
                  >
                    Tanggal
                  </label>
                  <input
                    id="daily-date"
                    type="date"
                    required
                    value={dailyForm.date}
                    onChange={(e) =>
                      setDailyForm((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-stone-600 dark:text-stone-400">
                    Suasana Hati (Mood)
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {MOOD_OPTIONS.map((opt) => {
                      const selected = dailyForm.mood === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setDailyForm((prev) => ({
                              ...prev,
                              mood: opt.value,
                            }))
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                            selected
                              ? "border-stone-900 bg-stone-900 text-stone-50 dark:border-stone-100 dark:bg-stone-100 dark:text-stone-900"
                              : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300 dark:hover:bg-stone-800"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-stone-600 dark:text-stone-400">
                    <span>Level Energi</span>
                    <span className="text-stone-800 dark:text-stone-200">
                      {dailyForm.energyLevel}/5 ·{" "}
                      {ENERGY_LABELS[dailyForm.energyLevel]}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((level) => {
                      const active = dailyForm.energyLevel === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() =>
                            setDailyForm((prev) => ({
                              ...prev,
                              energyLevel: level,
                            }))
                          }
                          className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-stone-950"
                              : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300 dark:hover:bg-stone-800"
                          }`}
                        >
                          {level}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 4 Pertanyaan Inti */}
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="learned-today"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    1 Hal yang Dipelajari Hari Ini
                  </label>
                  <textarea
                    id="learned-today"
                    rows={3}
                    value={dailyForm.learnedToday}
                    onChange={(e) =>
                      setDailyForm((prev) => ({
                        ...prev,
                        learnedToday: e.target.value,
                      }))
                    }
                    placeholder="Wawasan teknis, cara kerja, atau pelajaran baru..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="small-win"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Small Win Hari Ini
                  </label>
                  <textarea
                    id="small-win"
                    rows={3}
                    value={dailyForm.smallWin}
                    onChange={(e) =>
                      setDailyForm((prev) => ({
                        ...prev,
                        smallWin: e.target.value,
                      }))
                    }
                    placeholder="Kemenangan kecil yang patut diapresiasi..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hard-moment"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Momen Sulit / Tantangan
                  </label>
                  <textarea
                    id="hard-moment"
                    rows={3}
                    value={dailyForm.hardMoment}
                    onChange={(e) =>
                      setDailyForm((prev) => ({
                        ...prev,
                        hardMoment: e.target.value,
                      }))
                    }
                    placeholder="Hambatan, kebingungan, atau hal yang menguras tenaga..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="improvement-tomorrow"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    1 Perbaikan untuk Besok
                  </label>
                  <textarea
                    id="improvement-tomorrow"
                    rows={3}
                    value={dailyForm.improvementTomorrow}
                    onChange={(e) =>
                      setDailyForm((prev) => ({
                        ...prev,
                        improvementTomorrow: e.target.value,
                      }))
                    }
                    placeholder="Satu langkah kecil yang realistis untuk hari esok..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                >
                  {dailyForm.id ? "Simpan Perubahan" : "Simpan Log Harian"}
                </button>
              </div>
            </form>

            {/* Filter & Pencarian Riwayat */}
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/70">
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari catatan, small win, atau pelajaran..."
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                />

                <select
                  aria-label="Filter berdasarkan mood"
                  value={moodFilter}
                  onChange={(e) =>
                    setMoodFilter(e.target.value as MoodLevel | "ALL")
                  }
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                >
                  <option value="ALL">Semua Mood</option>
                  {MOOD_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      Mood: {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter berdasarkan bulan"
                  value={activeMonthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                >
                  <option value="ALL">Semua Bulan</option>
                  {availableMonths.map((month) => (
                    <option key={month} value={month}>
                      Bulan: {month}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Daftar Riwayat Log */}
            <div className="space-y-4">
              {filteredDailyLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-400">
                  Belum ada log harian yang cocok dengan pencarian atau filter.
                </div>
              ) : (
                filteredDailyLogs.map((log) => (
                  <article
                    key={log.id}
                    className="rounded-2xl border border-stone-200/80 bg-white p-5 transition hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/70 dark:hover:border-stone-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <time className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {formatDisplayDate(log.date)}
                        </time>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${MOOD_BADGE_STYLES[log.mood]}`}
                        >
                          {getMoodLabel(log.mood)}
                        </span>
                        <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                          Energi {log.energyLevel}/5
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditDailyLog(log)}
                          className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDailyLog(log.id)}
                          className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                          1 Hal Dipelajari
                        </p>
                        <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                          {log.learnedToday || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Small Win
                        </p>
                        <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                          {log.smallWin || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                          Momen Sulit
                        </p>
                        <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                          {log.hardMoment || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                          1 Perbaikan Besok
                        </p>
                        <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                          {log.improvementTomorrow || "—"}
                        </p>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 3: TABEL PENCAPAIAN & PORTOFOLIO                              */}
        {/* ================================================================= */}
        {activeTab === "portfolio" && (
          <section className="space-y-6">
            {/* Form Tambah / Edit Pencapaian */}
            <form
              onSubmit={handleSaveAchievement}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4 dark:border-stone-800">
                <div>
                  <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {achievementForm.id
                      ? "Edit Pencapaian Portofolio"
                      : "Catat Pencapaian & Bukti Karya"}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Simpan hasil kerja terukur agar siap disalin ke CV atau
                    diekspor ke CSV kapan saja.
                  </p>
                </div>
                {achievementForm.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkError(null);
                      setAchievementForm(
                        createEmptyAchievementForm(
                          today || getTodayDateString()
                        )
                      );
                    }}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="ach-title"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Judul Pencapaian / Proyek *
                  </label>
                  <input
                    id="ach-title"
                    type="text"
                    required
                    value={achievementForm.title}
                    onChange={(e) =>
                      setAchievementForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Membangun Halaman Jurnal Profesional Selaras"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ach-role"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Peran / Konteks
                  </label>
                  <input
                    id="ach-role"
                    type="text"
                    value={achievementForm.roleOrContext}
                    onChange={(e) =>
                      setAchievementForm((prev) => ({
                        ...prev,
                        roleOrContext: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Frontend Developer · Proyek Tim"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ach-date"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Tanggal
                  </label>
                  <input
                    id="ach-date"
                    type="date"
                    required
                    value={achievementForm.date}
                    onChange={(e) =>
                      setAchievementForm((prev) => ({
                        ...prev,
                        date: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ach-skills"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Skill yang Digunakan (pisahkan dengan koma)
                  </label>
                  <input
                    id="ach-skills"
                    type="text"
                    value={achievementForm.skillsInput}
                    onChange={(e) =>
                      setAchievementForm((prev) => ({
                        ...prev,
                        skillsInput: e.target.value,
                      }))
                    }
                    placeholder="Next.js, TypeScript, Tailwind CSS"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="ach-result"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Hasil Terukur / Dampak *
                  </label>
                  <textarea
                    id="ach-result"
                    rows={2}
                    required
                    value={achievementForm.measurableResult}
                    onChange={(e) =>
                      setAchievementForm((prev) => ({
                        ...prev,
                        measurableResult: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Mempercepat waktu muat halaman 35% dan memangkas langkah input pengguna..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="ach-link"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Tautan Bukti / Demo / Repo (opsional)
                  </label>
                  <input
                    id="ach-link"
                    type="url"
                    value={achievementForm.link}
                    onChange={(e) => {
                      setLinkError(null);
                      setAchievementForm((prev) => ({
                        ...prev,
                        link: e.target.value,
                      }));
                    }}
                    placeholder="https://github.com/username/project"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                  {linkError && (
                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                      {linkError}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                >
                  {achievementForm.id
                    ? "Simpan Perubahan"
                    : "Tambah Pencapaian"}
                </button>
              </div>
            </form>

            {/* Toolbar Pencarian + Tombol Copy Format CV & Export CSV */}
            <div className="flex flex-col gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/70 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="search"
                value={portfolioSearch}
                onChange={(e) => setPortfolioSearch(e.target.value)}
                placeholder="Cari pencapaian, peran, atau skill..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 sm:max-w-xs"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyAllCv}
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-800 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100 dark:hover:bg-stone-800"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  Copy Format CV
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  Export CSV
                </button>
              </div>
            </div>

            {/* Tabel Desktop & Kartu Mobile */}
            {filteredAchievements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-400">
                Belum ada pencapaian portofolio yang tersimpan.
              </div>
            ) : (
              <>
                {/* Tampilan Tabel (Desktop / Tablet) */}
                <div className="hidden overflow-hidden rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-stone-900/70 md:block">
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-stone-100 bg-stone-50/80 text-xs uppercase tracking-wider text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                          <th className="px-4 py-3 font-medium">Tanggal</th>
                          <th className="px-4 py-3 font-medium">
                            Pencapaian &amp; Peran
                          </th>
                          <th className="px-4 py-3 font-medium">
                            Hasil Terukur
                          </th>
                          <th className="px-4 py-3 font-medium">Skill</th>
                          <th className="px-4 py-3 text-right font-medium">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                        {filteredAchievements.map((item) => (
                          <tr
                            key={item.id}
                            className="align-top transition hover:bg-stone-50/70 dark:hover:bg-stone-800/30"
                          >
                            <td className="whitespace-nowrap px-4 py-4 text-xs text-stone-500 dark:text-stone-400">
                              {formatDisplayDate(item.date)}
                            </td>
                            <td className="px-4 py-4">
                              <p className="font-medium text-stone-900 dark:text-stone-100">
                                {item.title}
                              </p>
                              {item.roleOrContext && (
                                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                                  {item.roleOrContext}
                                </p>
                              )}
                              {item.link && isSafeHttpUrl(item.link) && (
                                <a
                                  href={item.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mt-1 inline-block text-xs font-medium text-emerald-700 underline decoration-emerald-700/30 underline-offset-2 hover:text-emerald-800 dark:text-emerald-400"
                                >
                                  Lihat bukti ↗
                                </a>
                              )}
                            </td>
                            <td className="max-w-xs px-4 py-4 leading-relaxed text-stone-700 dark:text-stone-300">
                              {item.measurableResult}
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-1">
                                {item.skillsUsed.map((skill) => (
                                  <span
                                    key={skill}
                                    className="rounded-md bg-stone-100 px-2 py-0.5 text-xs text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                                  >
                                    {skill}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-4 text-right">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopySingleCv(item)}
                                  className="rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                                >
                                  Copy CV
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleEditAchievement(item)}
                                  className="rounded-lg px-2 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteAchievement(item.id)
                                  }
                                  className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Tampilan Kartu (Mobile) */}
                <div className="space-y-3 md:hidden">
                  {filteredAchievements.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/70"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs text-stone-500 dark:text-stone-400">
                            {formatDisplayDate(item.date)}
                          </p>
                          <h3 className="mt-0.5 font-semibold text-stone-900 dark:text-stone-100">
                            {item.title}
                          </h3>
                          {item.roleOrContext && (
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              {item.roleOrContext}
                            </p>
                          )}
                        </div>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                        {item.measurableResult}
                      </p>

                      {item.skillsUsed.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {item.skillsUsed.map((skill) => (
                            <span
                              key={skill}
                              className="rounded-md bg-stone-100 px-2 py-0.5 text-xs text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                            >
                              {skill}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-stone-800">
                        {item.link && isSafeHttpUrl(item.link) ? (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-medium text-emerald-700 underline dark:text-emerald-400"
                          >
                            Lihat bukti ↗
                          </a>
                        ) : (
                          <span />
                        )}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopySingleCv(item)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                          >
                            Copy CV
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditAchievement(item)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAchievement(item.id)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
