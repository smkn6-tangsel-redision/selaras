"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addDays, getLastNDates, getTodayDateString } from "@/lib/dates";
import {
  MOOD_OPTIONS,
  type AtomicHabit,
  type AtomicHabitLog,
  type MoodLevel,
  type SocialBatteryLog,
  type SocialButterflyChallenge,
  type SocialButterflyLog,
} from "@/types";
import {
  BUTTERFLY_HABIT_COLUMNS,
  HABIT_COLOR_OPTIONS,
  MOOD_BADGE_STYLES,
  type ButterflyHabitKey,
  type HabitColorName,
  type SyncStatus,
  buildChallengeDates,
  calculateButterflyStats,
  createEmptyButterflyChallenge,
  formatDisplayDate,
  formatShortDayLabel,
  getBatteryTone,
  getHabitColorStyles,
  habitsApiRequest,
  isValidDateString,
} from "./data";

type ActiveTab = "butterfly" | "atomic" | "battery";

interface BatteryFormState {
  id: string | null;
  date: string;
  batteryLevel: number;
  mood: MoodLevel;
  energyDrainers: string;
  energyGainers: string;
  boundaryKept: string;
  note: string;
}

function createEmptyBatteryForm(defaultDate = ""): BatteryFormState {
  return {
    id: null,
    date: defaultDate,
    batteryLevel: 70,
    mood: "GOOD",
    energyDrainers: "",
    energyGainers: "",
    boundaryKept: "",
    note: "",
  };
}

export default function HabitsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("butterfly");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [today, setToday] = useState("");

  const lastTodayRef = useRef("");
  const butterflyNoteTimerRef = useRef<number | null>(null);

  const last7Dates = useMemo(
    () => (today ? getLastNDates(7, today) : []),
    [today]
  );

  // State utama dari REST API (/api/habits/*)
  const [challenge, setChallenge] = useState<SocialButterflyChallenge>(() =>
    createEmptyButterflyChallenge()
  );
  const [atomicHabits, setAtomicHabits] = useState<AtomicHabit[]>([]);
  const [batteryLogs, setBatteryLogs] = useState<SocialBatteryLog[]>([]);

  // State lokal: catatan hari terpilih pada Matriks Social Butterfly
  const [selectedButterflyDate, setSelectedButterflyDate] = useState<string>("");

  // State lokal: tambah kebiasaan Atomic Habits (warna memakai nama Tailwind)
  const [newHabitName, setNewHabitName] = useState("");
  const [newHabitCategory, setNewHabitCategory] = useState("");
  const [newHabitDesc, setNewHabitDesc] = useState("");
  const [newHabitColor, setNewHabitColor] = useState<HabitColorName>("emerald");

  // State lokal: form Social Battery & Boundary Log
  const [batteryForm, setBatteryForm] = useState<BatteryFormState>(() =>
    createEmptyBatteryForm("")
  );

  const loadAllData = useCallback(async () => {
    setSyncStatus("loading");
    setErrorMessage(null);

    const currentToday = getTodayDateString();
    lastTodayRef.current = currentToday;
    setToday(currentToday);
    setSelectedButterflyDate((prev) => prev || currentToday);
    setBatteryForm((prev) =>
      prev.id || prev.date ? prev : { ...prev, date: currentToday }
    );

    const [butterflyRes, atomicRes, batteryRes] = await Promise.all([
      habitsApiRequest<SocialButterflyChallenge[]>("/api/habits/butterfly"),
      habitsApiRequest<AtomicHabit[]>("/api/habits/atomic"),
      habitsApiRequest<SocialBatteryLog[]>("/api/habits/battery"),
    ]);

    if (
      (!butterflyRes.ok && butterflyRes.unauthorized) ||
      (!atomicRes.ok && atomicRes.unauthorized) ||
      (!batteryRes.ok && batteryRes.unauthorized)
    ) {
      router.replace("/login");
      return;
    }

    const errors: string[] = [];

    if (butterflyRes.ok) {
      const activeChallenge =
        butterflyRes.data.find((c) => c.isActive) ??
        butterflyRes.data[0] ??
        null;
      setChallenge(
        activeChallenge ?? createEmptyButterflyChallenge(currentToday)
      );
    } else {
      errors.push(butterflyRes.error);
    }

    if (atomicRes.ok) {
      setAtomicHabits(atomicRes.data);
    } else {
      errors.push(atomicRes.error);
    }

    if (batteryRes.ok) {
      setBatteryLogs(batteryRes.data);
    } else {
      errors.push(batteryRes.error);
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

  // Bersihkan timer debounce catatan Social Butterfly saat unmount
  useEffect(() => {
    return () => {
      if (butterflyNoteTimerRef.current) {
        window.clearTimeout(butterflyNoteTimerRef.current);
      }
    };
  }, []);

  // Perbarui tanggal `today` jika tab dibiarkan terbuka melewati tengah malam WIB
  useEffect(() => {
    const syncToday = () => {
      const current = getTodayDateString();
      const prevToday = lastTodayRef.current;
      if (current === prevToday) return;
      lastTodayRef.current = current;
      setToday(current);
      setBatteryForm((prev) =>
        !prev.id && (!prev.date || prev.date === prevToday)
          ? { ...prev, date: current }
          : prev
      );
      setSelectedButterflyDate((prev) =>
        !prev || prev === prevToday ? current : prev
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

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  // Kalkulasi Social Butterfly 30 Hari
  const challengeDates = useMemo(
    () => buildChallengeDates(challenge.startDate, 30),
    [challenge.startDate]
  );

  const butterflyLogByDate = useMemo(() => {
    const map = new Map<string, SocialButterflyLog>();
    for (const log of challenge.logs) {
      map.set(log.date, log);
    }
    return map;
  }, [challenge.logs]);

  const butterflyStats = useMemo(
    () => calculateButterflyStats(challenge),
    [challenge]
  );

  const activeSelectedButterflyDate = challengeDates.includes(
    selectedButterflyDate
  )
    ? selectedButterflyDate
    : (challengeDates[0] ?? "");

  const selectedButterflyLog = activeSelectedButterflyDate
    ? butterflyLogByDate.get(activeSelectedButterflyDate)
    : undefined;

  // Filter Atomic Habits aktif (non-arsip) untuk ringkasan & daftar
  const activeAtomicHabits = useMemo(
    () => atomicHabits.filter((habit) => !habit.isArchived),
    [atomicHabits]
  );

  // Kalkulasi ringkasan Atomic Habits hari ini (dari last7Days milik API)
  const atomicTodaySummary = useMemo(() => {
    const total = activeAtomicHabits.length;
    const completed = activeAtomicHabits.filter((habit) =>
      habit.last7Days?.some((day) => day.date === today && day.completed)
    ).length;
    return { total, completed };
  }, [activeAtomicHabits, today]);

  // Baterai terbaru untuk header
  const latestBattery = useMemo(() => {
    if (batteryLogs.length === 0) return null;
    return [...batteryLogs].sort((a, b) => b.date.localeCompare(a.date))[0];
  }, [batteryLogs]);

  // === Handlers: Social Butterfly 30 Hari ===
  const ensureChallengePersisted = async (
    current: SocialButterflyChallenge
  ): Promise<string | null> => {
    if (current.id) return current.id;

    const startDate = current.startDate || today || getTodayDateString();
    const endDate =
      current.endDate && isValidDateString(current.endDate)
        ? current.endDate
        : addDays(startDate, 29);

    const createdRes = await habitsApiRequest<SocialButterflyChallenge>(
      "/api/habits/butterfly",
      {
        method: "POST",
        body: JSON.stringify({
          title: current.title.trim() || "Tantangan Social Butterfly 30 Hari",
          startDate,
          endDate,
          isActive: true,
        }),
      }
    );

    if (!createdRes.ok) {
      if (createdRes.unauthorized) {
        router.replace("/login");
        return null;
      }
      setSyncStatus("error");
      setErrorMessage(createdRes.error);
      showToast(createdRes.error);
      return null;
    }

    setChallenge(createdRes.data);
    return createdRes.data.id;
  };

  const persistButterflyLog = async (
    challengeId: string,
    payload: {
      date: string;
      greetFirst: boolean;
      askOpenQuestion: boolean;
      activeListening: boolean;
      stayCalmEnergy: boolean;
      note: string | null;
    }
  ) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<SocialButterflyLog>(
      "/api/habits/butterfly",
      {
        method: "PUT",
        body: JSON.stringify({
          challengeId,
          ...payload,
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

    const savedLog = res.data;
    setChallenge((prev) => {
      const exists = prev.logs.some((l) => l.date === savedLog.date);
      return {
        ...prev,
        id: challengeId,
        logs: exists
          ? prev.logs.map((l) => (l.date === savedLog.date ? savedLog : l))
          : [...prev.logs, savedLog],
        updatedAt: new Date().toISOString(),
      };
    });
    setSyncStatus("saved");
  };

  const handleToggleButterflyCell = async (
    date: string,
    key: ButterflyHabitKey
  ) => {
    if (!isValidDateString(date)) return;
    const existing = challenge.logs.find((l) => l.date === date);
    const nextPayload = {
      date,
      greetFirst:
        key === "greetFirst"
          ? !(existing?.greetFirst ?? false)
          : (existing?.greetFirst ?? false),
      askOpenQuestion:
        key === "askOpenQuestion"
          ? !(existing?.askOpenQuestion ?? false)
          : (existing?.askOpenQuestion ?? false),
      activeListening:
        key === "activeListening"
          ? !(existing?.activeListening ?? false)
          : (existing?.activeListening ?? false),
      stayCalmEnergy:
        key === "stayCalmEnergy"
          ? !(existing?.stayCalmEnergy ?? false)
          : (existing?.stayCalmEnergy ?? false),
      note: existing?.note ?? null,
    };

    // Optimistic update
    setChallenge((prev) => {
      const optimistic: SocialButterflyLog = {
        id: existing?.id ?? `temp-${date}`,
        challengeId: prev.id,
        ...nextPayload,
      };
      const exists = prev.logs.some((l) => l.date === date);
      return {
        ...prev,
        logs: exists
          ? prev.logs.map((l) => (l.date === date ? optimistic : l))
          : [...prev.logs, optimistic],
      };
    });

    setSyncStatus("saving");
    const challengeId = await ensureChallengePersisted(challenge);
    if (!challengeId) return;
    await persistButterflyLog(challengeId, nextPayload);
  };

  const handleUpdateButterflyNote = (date: string, note: string) => {
    if (!isValidDateString(date)) return;
    const existing = challenge.logs.find((l) => l.date === date);
    const nextPayload = {
      date,
      greetFirst: existing?.greetFirst ?? false,
      askOpenQuestion: existing?.askOpenQuestion ?? false,
      activeListening: existing?.activeListening ?? false,
      stayCalmEnergy: existing?.stayCalmEnergy ?? false,
      note: note || null,
    };

    setChallenge((prev) => {
      const optimistic: SocialButterflyLog = {
        id: existing?.id ?? `temp-${date}`,
        challengeId: prev.id,
        ...nextPayload,
      };
      const exists = prev.logs.some((l) => l.date === date);
      return {
        ...prev,
        logs: exists
          ? prev.logs.map((l) => (l.date === date ? optimistic : l))
          : [...prev.logs, optimistic],
      };
    });

    if (butterflyNoteTimerRef.current) {
      window.clearTimeout(butterflyNoteTimerRef.current);
    }
    butterflyNoteTimerRef.current = window.setTimeout(() => {
      void (async () => {
        const challengeId = await ensureChallengePersisted(challenge);
        if (!challengeId) return;
        await persistButterflyLog(challengeId, nextPayload);
      })();
    }, 500);
  };

  const handleCreateNewChallenge = async () => {
    const title = challenge.title.trim();
    if (title.length < 2) {
      showToast("Judul tantangan minimal 2 karakter.");
      return;
    }

    const startDate = challenge.startDate || today || getTodayDateString();
    if (!isValidDateString(startDate)) {
      showToast("Tanggal mulai tidak valid.");
      return;
    }

    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<SocialButterflyChallenge>(
      "/api/habits/butterfly",
      {
        method: "POST",
        body: JSON.stringify({
          title,
          startDate,
          endDate: addDays(startDate, 29),
          isActive: true,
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

    setChallenge(res.data);
    setSelectedButterflyDate(res.data.startDate);
    setSyncStatus("saved");
    showToast(res.message ?? "Tantangan Social Butterfly baru dibuat.");
  };

  // === Handlers: Atomic Habits Tracker ===
  const handleAddAtomicHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitName.trim()) {
      showToast("Nama kebiasaan wajib diisi.");
      return;
    }

    const nextSortOrder =
      Math.max(0, ...atomicHabits.map((h) => h.sortOrder)) + 1;

    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<AtomicHabit>("/api/habits/atomic", {
      method: "POST",
      body: JSON.stringify({
        name: newHabitName.trim(),
        description: newHabitDesc.trim() || null,
        category: newHabitCategory.trim() || null,
        color: newHabitColor,
        sortOrder: nextSortOrder,
        isArchived: false,
      }),
    });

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

    setAtomicHabits((prev) => [...prev, res.data]);
    setNewHabitName("");
    setNewHabitCategory("");
    setNewHabitDesc("");
    setSyncStatus("saved");
    showToast(res.message ?? "Kebiasaan baru ditambahkan.");
  };

  const handleDeleteAtomicHabit = async (habitId: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<{ id: string }>(
      `/api/habits/atomic/${encodeURIComponent(habitId)}`,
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

    setAtomicHabits((prev) => prev.filter((h) => h.id !== habitId));
    setSyncStatus("saved");
    showToast(res.message ?? "Kebiasaan dihapus.");
  };

  const handleToggleAtomicDay = async (habitId: string, date: string) => {
    if (!isValidDateString(date)) return;
    const habit = atomicHabits.find((h) => h.id === habitId);
    const currentDone = Boolean(
      habit?.last7Days?.some((d) => d.date === date && d.completed)
    );
    const nextCompleted = !currentDone;

    // Optimistic update pada last7Days
    setAtomicHabits((prev) =>
      prev.map((h) => {
        if (h.id !== habitId) return h;
        const baseDays =
          h.last7Days && h.last7Days.length > 0
            ? h.last7Days
            : last7Dates.map((d) => ({ date: d, completed: false }));
        const nextDays = baseDays.map((d) =>
          d.date === date ? { ...d, completed: nextCompleted } : d
        );
        return { ...h, last7Days: nextDays };
      })
    );

    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<AtomicHabitLog>(
      "/api/habits/atomic/logs",
      {
        method: "PUT",
        body: JSON.stringify({
          habitId,
          date,
          completed: nextCompleted,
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
      await loadAllData();
      return;
    }

    // Ambil ulang streak & last7Days terbaru dari server agar akurat >7 hari
    const refreshRes = await habitsApiRequest<AtomicHabit[]>(
      "/api/habits/atomic"
    );
    if (refreshRes.ok) {
      setAtomicHabits(refreshRes.data);
    } else if (refreshRes.unauthorized) {
      router.replace("/login");
      return;
    }

    setSyncStatus("saved");
  };

  // === Handlers: Social Battery & Boundary Log ===
  const handleSaveBatteryLog = async (e: React.FormEvent) => {
    e.preventDefault();
    const logDate = batteryForm.date || today || getTodayDateString();
    if (!isValidDateString(logDate)) {
      showToast("Format tanggal tidak valid.");
      return;
    }

    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<SocialBatteryLog>("/api/habits/battery", {
      method: "PUT",
      body: JSON.stringify({
        date: logDate,
        batteryLevel: Math.min(
          100,
          Math.max(0, Math.round(batteryForm.batteryLevel))
        ),
        mood: batteryForm.mood,
        energyDrainers: batteryForm.energyDrainers.trim(),
        energyGainers: batteryForm.energyGainers.trim(),
        boundaryKept: batteryForm.boundaryKept.trim(),
        note: batteryForm.note.trim() || null,
      }),
    });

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
    setBatteryLogs((prev) => {
      const exists = prev.some((l) => l.id === saved.id || l.date === saved.date);
      return exists
        ? prev.map((l) =>
            l.id === saved.id || l.date === saved.date ? saved : l
          )
        : [saved, ...prev];
    });
    setSyncStatus("saved");
    showToast(res.message ?? "Check-in Social Battery tersimpan.");
    setBatteryForm(createEmptyBatteryForm(today || getTodayDateString()));
  };

  const handleEditBatteryLog = (log: SocialBatteryLog) => {
    setBatteryForm({
      id: log.id,
      date: log.date,
      batteryLevel: log.batteryLevel,
      mood: log.mood,
      energyDrainers: log.energyDrainers,
      energyGainers: log.energyGainers,
      boundaryKept: log.boundaryKept,
      note: log.note ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteBatteryLog = async (id: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await habitsApiRequest<{ id: string }>(
      `/api/habits/battery?id=${encodeURIComponent(id)}`,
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

    setBatteryLogs((prev) => prev.filter((l) => l.id !== id));
    if (batteryForm.id === id) {
      setBatteryForm(createEmptyBatteryForm(today || getTodayDateString()));
    }
    setSyncStatus("saved");
    showToast(res.message ?? "Check-in dihapus.");
  };

  const sortedBatteryLogs = useMemo(
    () => [...batteryLogs].sort((a, b) => b.date.localeCompare(a.date)),
    [batteryLogs]
  );

  const getMoodLabel = (mood: MoodLevel) =>
    MOOD_OPTIONS.find((opt) => opt.value === mood)?.label ?? mood;

  const formBatteryTone = getBatteryTone(batteryForm.batteryLevel);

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
              Selaras · Ritme &amp; Energi Harian
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">
              Habit &amp; Battery Tracker
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              Latih kebiasaan kecil secara konsisten sambil tetap peka terhadap
              baterai sosial dan batasan energimu.
            </p>
          </div>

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
              Butterfly: {butterflyStats.successRatePercent}%
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              Hari ini: {atomicTodaySummary.completed}/{atomicTodaySummary.total}{" "}
              Habit
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              Baterai:{" "}
              {latestBattery ? `${latestBattery.batteryLevel}%` : "Belum diisi"}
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
          aria-label="Bagian Habit dan Battery Tracker"
          className="mb-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-stone-200/80 bg-white p-1.5 dark:border-stone-800 dark:bg-stone-900/70"
        >
          {(
            [
              { id: "butterfly", label: "Social Butterfly 30 Hari" },
              { id: "atomic", label: "Atomic Habits" },
              { id: "battery", label: "Social Battery & Boundary" },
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
        {/* TAB 1: MATRIKS SOCIAL BUTTERFLY 30 HARI                           */}
        {/* ================================================================= */}
        {activeTab === "butterfly" && (
          <section className="space-y-6">
            {/* Ringkasan & Pengaturan Tantangan */}
            <div className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex-1">
                  <label
                    htmlFor="sb-title"
                    className="block text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400"
                  >
                    Judul Tantangan 30 Hari
                  </label>
                  <input
                    id="sb-title"
                    type="text"
                    value={challenge.title}
                    onChange={(e) =>
                      setChallenge((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2 text-base font-medium text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label
                      htmlFor="sb-start"
                      className="block text-xs font-medium text-stone-500 dark:text-stone-400"
                    >
                      Tanggal Mulai (30 Hari)
                    </label>
                    <input
                      id="sb-start"
                      type="date"
                      value={challenge.startDate}
                      onChange={(e) => {
                        const nextStart = e.target.value;
                        if (!isValidDateString(nextStart)) return;
                        setChallenge((prev) => ({
                          ...prev,
                          startDate: nextStart,
                          endDate: addDays(nextStart, 29),
                        }));
                        setSelectedButterflyDate(nextStart);
                      }}
                      className="mt-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={syncStatus === "saving"}
                    onClick={() => void handleCreateNewChallenge()}
                    className="rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-medium text-stone-50 transition hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                  >
                    {challenge.id ? "Mulai Siklus Baru" : "Simpan Tantangan"}
                  </button>
                </div>
              </div>

              {/* Success Rate Otomatis */}
              <div className="mt-5 grid gap-4 rounded-xl bg-stone-50 p-4 dark:bg-stone-950/50 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Success Rate Otomatis
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
                    {butterflyStats.successRatePercent}%
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Total Centang Interaksi
                  </p>
                  <p className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-100">
                    {butterflyStats.totalChecked} /{" "}
                    {butterflyStats.totalPossible}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Hari Aktif Tercatat
                  </p>
                  <p className="mt-1 text-lg font-semibold text-stone-900 dark:text-stone-100">
                    {butterflyStats.activeDays} / 30 hari
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all duration-300 dark:bg-emerald-500"
                      style={{ width: `${butterflyStats.successRatePercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Catatan Harian untuk Tanggal Terpilih */}
            <div className="rounded-2xl border border-stone-200/80 bg-white p-5 dark:border-stone-800 dark:bg-stone-900/70">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    Catatan Interaksi ·{" "}
                    {activeSelectedButterflyDate
                      ? formatDisplayDate(activeSelectedButterflyDate)
                      : "—"}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Klik baris tanggal di matriks bawah untuk berpindah hari dan
                    menulis refleksi singkat.
                  </p>
                </div>
              </div>
              <textarea
                rows={2}
                disabled={!activeSelectedButterflyDate}
                value={selectedButterflyLog?.note ?? ""}
                onChange={(e) =>
                  handleUpdateButterflyNote(
                    activeSelectedButterflyDate,
                    e.target.value
                  )
                }
                placeholder="Bagaimana rasanya berinteraksi hari ini? Ada momen hangat atau pelajaran kecil?"
                className="mt-3 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
              />
            </div>

            {/* Tabel Matriks 30 Hari */}
            <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white dark:border-stone-800 dark:bg-stone-900/70">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-100 bg-stone-50/90 text-xs text-stone-500 dark:border-stone-800 dark:bg-stone-950/60 dark:text-stone-400">
                      <th className="px-4 py-3 font-medium">Hari / Tanggal</th>
                      {BUTTERFLY_HABIT_COLUMNS.map((col) => (
                        <th
                          key={col.key}
                          className="px-3 py-3 text-center font-medium"
                        >
                          <span className="hidden sm:inline">{col.label}</span>
                          <span className="sm:hidden">{col.short}</span>
                        </th>
                      ))}
                      <th className="px-3 py-3 text-right font-medium">
                        Catatan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {challengeDates.map((date, idx) => {
                      const log = butterflyLogByDate.get(date);
                      const isToday = date === today;
                      const isSelected = date === activeSelectedButterflyDate;
                      const hasNote = Boolean(log?.note?.trim());

                      return (
                        <tr
                          key={date}
                          onClick={() => setSelectedButterflyDate(date)}
                          className={`cursor-pointer transition ${
                            isSelected
                              ? "bg-emerald-50/50 dark:bg-emerald-950/20"
                              : "hover:bg-stone-50/70 dark:hover:bg-stone-800/30"
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-stone-100 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                {idx + 1}
                              </span>
                              <span className="text-xs font-medium text-stone-800 dark:text-stone-200">
                                {formatDisplayDate(date)}
                              </span>
                              {isToday && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                                  Hari Ini
                                </span>
                              )}
                            </div>
                          </td>

                          {BUTTERFLY_HABIT_COLUMNS.map((col) => {
                            const checked = Boolean(log?.[col.key]);
                            return (
                              <td
                                key={col.key}
                                className="px-3 py-2.5 text-center"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  aria-label={`${col.label} pada ${date}`}
                                  aria-pressed={checked}
                                  onClick={() => {
                                    setSelectedButterflyDate(date);
                                    handleToggleButterflyCell(date, col.key);
                                  }}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-semibold transition ${
                                    checked
                                      ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-stone-950"
                                      : "border-stone-200 bg-stone-50 text-transparent hover:border-stone-400 dark:border-stone-700 dark:bg-stone-950 dark:hover:border-stone-500"
                                  }`}
                                >
                                  ✓
                                </button>
                              </td>
                            );
                          })}

                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs">
                            <span
                              className={
                                hasNote
                                  ? "font-medium text-emerald-700 dark:text-emerald-400"
                                  : "text-stone-400 dark:text-stone-500"
                              }
                            >
                              {hasNote ? "Ada catatan" : "Tambah"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 2: ATOMIC HABITS TRACKER                                      */}
        {/* ================================================================= */}
        {activeTab === "atomic" && (
          <section className="space-y-6">
            {/* Form Tambah Kebiasaan Kustom */}
            <form
              onSubmit={handleAddAtomicHabit}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-6"
            >
              <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                Tambah Kebiasaan Kustom
              </h2>
              <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                Mulai dari kebiasaan mikro yang sangat ringan agar mudah dijaga
                setiap hari.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  placeholder="Nama kebiasaan (mis. Baca 5 halaman) *"
                  className="rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 sm:col-span-2"
                />
                <input
                  type="text"
                  value={newHabitCategory}
                  onChange={(e) => setNewHabitCategory(e.target.value)}
                  placeholder="Kategori (opsional, mis. Fokus)"
                  className="rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                />
                <input
                  type="text"
                  value={newHabitDesc}
                  onChange={(e) => setNewHabitDesc(e.target.value)}
                  placeholder="Pemicu atau catatan singkat (opsional)"
                  className="rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100 sm:col-span-2"
                />
                <div className="flex items-center gap-1.5">
                  {HABIT_COLOR_OPTIONS.map((opt) => {
                    const selected = newHabitColor === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-label={`Warna ${opt.label}`}
                        aria-pressed={selected}
                        onClick={() => setNewHabitColor(opt.value)}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                          selected
                            ? "border-stone-900 ring-2 ring-stone-400 dark:border-stone-100 dark:ring-stone-600"
                            : "border-stone-200 dark:border-stone-700"
                        }`}
                      >
                        <span
                          className={`h-4 w-4 rounded-full ${opt.dotClass}`}
                        />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="submit"
                  disabled={syncStatus === "saving"}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-medium text-stone-50 transition hover:bg-stone-800 disabled:opacity-60 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200 sm:col-span-3 sm:justify-self-end"
                >
                  + Tambah Kebiasaan
                </button>
              </div>
            </form>

            {/* Daftar Kebiasaan + Streak & Indikator 7 Hari Terakhir */}
            <div className="space-y-3">
              {activeAtomicHabits.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-400">
                  Belum ada kebiasaan yang dilacak. Tambahkan satu kebiasaan
                  kecil di atas.
                </div>
              ) : (
                activeAtomicHabits.map((habit) => {
                  const streak = habit.currentStreak ?? 0;
                  const colorStyles = getHabitColorStyles(habit.color);
                  const daysToRender =
                    habit.last7Days && habit.last7Days.length > 0
                      ? habit.last7Days
                      : last7Dates.map((d) => ({ date: d, completed: false }));

                  return (
                    <article
                      key={habit.id}
                      className="rounded-2xl border border-stone-200/80 bg-white p-5 transition hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/70 dark:hover:border-stone-700"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${colorStyles.dotClass}`}
                              aria-hidden="true"
                            />
                            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                              {habit.name}
                            </h3>
                            {habit.category && (
                              <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                {habit.category}
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${colorStyles.badgeClass}`}
                            >
                              Streak {streak} hari
                            </span>
                          </div>
                          {habit.description && (
                            <p className="text-xs text-stone-500 dark:text-stone-400">
                              {habit.description}
                            </p>
                          )}
                        </div>

                        {/* Indikator 7 Hari Terakhir */}
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center gap-1.5">
                            {daysToRender.map((day) => {
                              const { date, completed: done } = day;
                              const { weekday, dayNum } =
                                formatShortDayLabel(date);
                              const isToday = date === today;

                              return (
                                <button
                                  key={date}
                                  type="button"
                                  onClick={() =>
                                    void handleToggleAtomicDay(habit.id, date)
                                  }
                                  aria-label={`${habit.name} pada ${date}`}
                                  aria-pressed={done}
                                  className={`flex w-10 flex-col items-center rounded-xl border py-1.5 text-[11px] transition ${
                                    done
                                      ? colorStyles.activeDayClass
                                      : isToday
                                        ? "border-stone-400 bg-stone-100 text-stone-800 dark:border-stone-500 dark:bg-stone-800 dark:text-stone-100"
                                        : "border-stone-200 bg-stone-50 text-stone-500 hover:border-stone-400 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-400"
                                  }`}
                                >
                                  <span className="leading-none opacity-80">
                                    {weekday}
                                  </span>
                                  <span className="mt-1 font-semibold leading-none">
                                    {done ? "✓" : dayNum}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleDeleteAtomicHabit(habit.id)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 3: SOCIAL BATTERY, MOOD & BOUNDARY LOG                        */}
        {/* ================================================================= */}
        {activeTab === "battery" && (
          <section className="space-y-6">
            {/* Form Check-in Social Battery */}
            <form
              onSubmit={handleSaveBatteryLog}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4 dark:border-stone-800">
                <div>
                  <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {batteryForm.id
                      ? "Edit Check-in Social Battery"
                      : "Check-in Social Battery & Boundary Log"}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Kenali kapasitas energi sosialmu, apa yang menguras atau
                    mengisinya, serta batasan sehat yang kamu jaga.
                  </p>
                </div>
                {batteryForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setBatteryForm(
                        createEmptyBatteryForm(today || getTodayDateString())
                      )
                    }
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="mt-5 grid gap-5 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="bat-date"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Tanggal
                  </label>
                  <input
                    id="bat-date"
                    type="date"
                    required
                    value={batteryForm.date}
                    onChange={(e) =>
                      setBatteryForm((prev) => ({
                        ...prev,
                        date: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                  />
                </div>

                {/* Slider Social Battery 0-100% */}
                <div className="md:col-span-2">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <label
                      htmlFor="bat-level"
                      className="text-stone-700 dark:text-stone-300"
                    >
                      Social Battery (0–100%)
                    </label>
                    <span className={`font-semibold ${formBatteryTone.textClass}`}>
                      {batteryForm.batteryLevel}% · {formBatteryTone.label}
                    </span>
                  </div>
                  <input
                    id="bat-level"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={batteryForm.batteryLevel}
                    onChange={(e) =>
                      setBatteryForm((prev) => ({
                        ...prev,
                        batteryLevel: Number(e.target.value),
                      }))
                    }
                    className="mt-3 w-full accent-emerald-600 dark:accent-emerald-500"
                  />
                </div>
              </div>

              {/* Pilihan Mood */}
              <div className="mt-5">
                <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                  Suasana Hati (Mood)
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((opt) => {
                    const selected = batteryForm.mood === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setBatteryForm((prev) => ({
                            ...prev,
                            mood: opt.value,
                          }))
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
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

              {/* Penguras, Pengisi Energi, Boundary Log & Catatan */}
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="bat-drainers"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Penguras Energi (Energy Drainers)
                  </label>
                  <textarea
                    id="bat-drainers"
                    rows={3}
                    value={batteryForm.energyDrainers}
                    onChange={(e) =>
                      setBatteryForm((prev) => ({
                        ...prev,
                        energyDrainers: e.target.value,
                      }))
                    }
                    placeholder="Aktivitas, situasi, atau interaksi apa yang menguras energimu?"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bat-gainers"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Pengisi Energi (Energy Gainers)
                  </label>
                  <textarea
                    id="bat-gainers"
                    rows={3}
                    value={batteryForm.energyGainers}
                    onChange={(e) =>
                      setBatteryForm((prev) => ({
                        ...prev,
                        energyGainers: e.target.value,
                      }))
                    }
                    placeholder="Apa yang membantumu kembali tenang dan terisi?"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bat-boundary"
                    className="block text-xs font-medium text-emerald-700 dark:text-emerald-400"
                  >
                    Boundary Log (Batasan Sehat yang Dijaga)
                  </label>
                  <textarea
                    id="bat-boundary"
                    rows={3}
                    value={batteryForm.boundaryKept}
                    onChange={(e) =>
                      setBatteryForm((prev) => ({
                        ...prev,
                        boundaryKept: e.target.value,
                      }))
                    }
                    placeholder="Batasan apa yang berhasil kamu terapkan atau ingin kamu jaga?"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bat-note"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Catatan Tambahan (opsional)
                  </label>
                  <textarea
                    id="bat-note"
                    rows={3}
                    value={batteryForm.note}
                    onChange={(e) =>
                      setBatteryForm((prev) => ({
                        ...prev,
                        note: e.target.value,
                      }))
                    }
                    placeholder="Pola tidur, jam istirahat, atau pengingat lembut lainnya..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                >
                  {batteryForm.id ? "Simpan Perubahan" : "Simpan Check-in"}
                </button>
              </div>
            </form>

            {/* Riwayat Social Battery & Boundary Log */}
            <div className="space-y-4">
              {sortedBatteryLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-400">
                  Belum ada riwayat check-in Social Battery.
                </div>
              ) : (
                sortedBatteryLogs.map((log) => {
                  const tone = getBatteryTone(log.batteryLevel);
                  return (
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
                          <span
                            className={`text-xs font-semibold ${tone.textClass}`}
                          >
                            Baterai {log.batteryLevel}%
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditBatteryLog(log)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBatteryLog(log.id)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>

                      {/* Bar Level Baterai */}
                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                        <div
                          className={`h-full rounded-full transition-all ${tone.barClass}`}
                          style={{ width: `${log.batteryLevel}%` }}
                        />
                      </div>

                      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
                        <div>
                          <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                            Penguras Energi
                          </p>
                          <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                            {log.energyDrainers || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Pengisi Energi
                          </p>
                          <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                            {log.energyGainers || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
                            Boundary Log
                          </p>
                          <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                            {log.boundaryKept || "—"}
                          </p>
                        </div>
                      </div>

                      {log.note && (
                        <p className="mt-3 border-t border-stone-100 pt-2.5 text-xs italic text-stone-500 dark:border-stone-800 dark:text-stone-400">
                          Catatan: {log.note}
                        </p>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
