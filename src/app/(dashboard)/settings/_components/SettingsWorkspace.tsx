"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  SETTINGS_UPDATED_EVENT,
  useSelarasShell,
} from "@/components/ui/ThemeProvider";
import { getTodayDateString } from "@/lib/dates";
import type {
  ExportPayload,
  ModuleKey,
  ThemePreference,
  UserProfile,
  UserSettings,
} from "@/types";
import {
  MODULE_METADATA,
  exportBackupFromServer,
  fetchCurrentUser,
  fetchUserSettings,
  formatTimeShort,
  importBackupToServer,
  patchUserSettings,
  summarizeExportPayload,
  summarizeImportedCounts,
  validateExportPayload,
  type SaveStatus,
  type ServerDataSummary,
} from "../_lib/settings-storage";

interface FeedbackNotice {
  tone: "success" | "error" | "info";
  text: string;
}

interface PendingImportState {
  fileName: string;
  payload: ExportPayload;
  summary: ServerDataSummary;
}

const THEME_CHOICES: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  description: string;
}> = [
  {
    value: "light",
    label: "Terang",
    description: "Latar lembut terang untuk pencahayaan siang hari.",
  },
  {
    value: "dark",
    label: "Gelap",
    description: "Tampilan gelap tenang untuk mengurangi silau mata.",
  },
  {
    value: "system",
    label: "Ikuti Sistem",
    description: "Menyesuaikan otomatis dengan preferensi perangkat.",
  },
];

export function SettingsWorkspace() {
  const router = useRouter();
  const {
    theme,
    resolvedTheme,
    setTheme,
    enabledModules,
    setEnabledModules,
    mounted,
  } = useSelarasShell();

  const shellActionsRef = useRef({ setTheme, setEnabledModules });
  useEffect(() => {
    shellActionsRef.current = { setTheme, setEnabledModules };
  }, [setTheme, setEnabledModules]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mutationSeqRef = useRef(0);

  const [isLoading, setIsLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);

  const [today, setToday] = useState("");
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [summary, setSummary] = useState<ServerDataSummary | null>(null);
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(
    null
  );

  const syncShellWithSettings = useCallback(
    (next: Pick<UserSettings, "theme" | "enabledModules">) => {
      shellActionsRef.current.setTheme(next.theme);
      shellActionsRef.current.setEnabledModules(next.enabledModules);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(SETTINGS_UPDATED_EVENT));
      }
    },
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    const todayStr = getTodayDateString();

    async function loadSettingsAndSummary() {
      const [settingsRes, userRes] = await Promise.all([
        fetchUserSettings(controller.signal),
        fetchCurrentUser(controller.signal),
      ]);

      if (controller.signal.aborted) return;

      setToday(todayStr);

      if (!settingsRes.ok) {
        if (settingsRes.unauthorized) {
          setUnauthorized(true);
          setLoadError(null);
        } else {
          setUnauthorized(false);
          setLoadError(settingsRes.message);
        }
        setIsLoading(false);
        return;
      }

      syncShellWithSettings(settingsRes.data);
      setUserProfile(userRes.ok ? userRes.data : null);
      setUnauthorized(false);
      setSessionExpired(false);
      setLoadError(null);
      setSaveStatus("idle");
      setIsLoading(false);

      // Muat ringkasan jumlah item server dari /api/settings/export di latar belakang
      setIsSummaryLoading(true);
      const exportRes = await exportBackupFromServer(controller.signal);
      if (controller.signal.aborted) return;
      setIsSummaryLoading(false);
      if (exportRes.ok) {
        setSummary(summarizeExportPayload(exportRes.data));
      }
    }

    void loadSettingsAndSummary();

    return () => {
      controller.abort();
    };
  }, [reloadNonce, syncShellWithSettings]);

  useEffect(() => {
    if (!pendingImport || isImporting) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPendingImport(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingImport, isImporting]);

  function handleRetryLoad() {
    setIsLoading(true);
    setLoadError(null);
    setUnauthorized(false);
    setReloadNonce((n) => n + 1);
  }

  async function handleToggleModule(moduleKey: ModuleKey) {
    const prevModules = { ...enabledModules };
    const nextValue = !enabledModules[moduleKey];
    const nextModules = {
      ...enabledModules,
      [moduleKey]: nextValue,
    };

    const reqId = ++mutationSeqRef.current;
    setEnabledModules(nextModules);
    setSaveStatus("saving");
    setNotice(null);

    const res = await patchUserSettings({
      enabledModules: { [moduleKey]: nextValue },
    });

    if (!res.ok) {
      if (mutationSeqRef.current === reqId) {
        setEnabledModules(prevModules);
      }
      setSaveStatus("error");
      if (res.unauthorized) {
        setSessionExpired(true);
      }
      setNotice({
        tone: "error",
        text: res.message,
      });
      return;
    }

    if (mutationSeqRef.current === reqId) {
      syncShellWithSettings(res.data);
      setSaveStatus("saved");
      setLastSavedAt(formatTimeShort(new Date()));
    }

    setNotice({
      tone: "success",
      text: `Visibilitas modul "${
        MODULE_METADATA.find((m) => m.key === moduleKey)?.label ?? moduleKey
      }" diperbarui di server.`,
    });
  }

  async function handleSelectTheme(nextTheme: ThemePreference) {
    const prevTheme = theme;
    const reqId = ++mutationSeqRef.current;
    setTheme(nextTheme);
    setSaveStatus("saving");
    setNotice(null);

    const res = await patchUserSettings({ theme: nextTheme });

    if (!res.ok) {
      if (mutationSeqRef.current === reqId) {
        setTheme(prevTheme);
      }
      setSaveStatus("error");
      if (res.unauthorized) {
        setSessionExpired(true);
      }
      setNotice({
        tone: "error",
        text: res.message,
      });
      return;
    }

    if (mutationSeqRef.current === reqId) {
      syncShellWithSettings(res.data);
      setSaveStatus("saved");
      setLastSavedAt(formatTimeShort(new Date()));
    }

    setNotice({
      tone: "success",
      text: `Tema diubah ke "${
        THEME_CHOICES.find((t) => t.value === nextTheme)?.label ?? nextTheme
      }" dan tersimpan di server.`,
    });
  }

  async function handleExportJson() {
    setIsExporting(true);
    setSaveStatus("saving");
    setNotice(null);

    const res = await exportBackupFromServer();
    setIsExporting(false);

    if (!res.ok) {
      setSaveStatus("error");
      if (res.unauthorized) {
        setSessionExpired(true);
      }
      setNotice({
        tone: "error",
        text: res.message,
      });
      return;
    }

    try {
      const dateStamp = today || getTodayDateString();
      const payload = res.data;
      setSummary(summarizeExportPayload(payload));

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `selaras-backup-${dateStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      setSaveStatus("saved");
      setLastSavedAt(formatTimeShort(new Date()));
      setNotice({
        tone: "success",
        text: `Backup JSON dari server berhasil diunduh (selaras-backup-${dateStamp}.json, versi ${payload.version}).`,
      });
    } catch {
      setSaveStatus("error");
      setNotice({
        tone: "error",
        text: "Gagal mengunduh file backup JSON di browser.",
      });
    }
  }

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        setNotice({
          tone: "error",
          text: "File tidak dapat dibaca sebagai JSON yang valid.",
        });
        return;
      }

      const result = validateExportPayload(parsed);
      if (!result.valid) {
        setNotice({
          tone: "error",
          text: `Validasi backup gagal: ${result.error}`,
        });
        return;
      }

      setPendingImport({
        fileName: file.name,
        payload: result.payload,
        summary: result.summary,
      });
      setNotice(null);
    } catch {
      setNotice({
        tone: "error",
        text: "Terjadi kesalahan saat membaca file yang dipilih.",
      });
    }
  }

  async function handleConfirmImport() {
    if (!pendingImport || isImporting) return;
    const importTarget = pendingImport;

    setIsImporting(true);
    setSaveStatus("saving");
    setNotice(null);

    const importRes = await importBackupToServer(importTarget.payload);

    if (!importRes.ok) {
      setIsImporting(false);
      setPendingImport(null);
      setSaveStatus("error");
      if (importRes.unauthorized) {
        setSessionExpired(true);
      }
      setNotice({
        tone: "error",
        text: `Import gagal: ${importRes.message}`,
      });
      return;
    }

    // Refresh settings dari server lalu sinkronkan useSelarasShell()
    const freshSettingsRes = await fetchUserSettings();
    if (freshSettingsRes.ok) {
      syncShellWithSettings(freshSettingsRes.data);
    } else {
      syncShellWithSettings(importTarget.payload.settings);
    }

    const updatedSummary = summarizeImportedCounts(
      importRes.data.importedCounts
    );
    setSummary(updatedSummary);
    setPendingImport(null);
    setIsImporting(false);
    setSaveStatus("saved");
    setLastSavedAt(formatTimeShort(new Date()));
    setNotice({
      tone: "success",
      text:
        importRes.message ??
        `Data backup "${importTarget.fileName}" (${updatedSummary.total} item) berhasil diimpor ke server.`,
    });
    router.refresh();
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
        <div className="h-44 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
        <div className="h-80 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
      </div>
    );
  }

  if (unauthorized) {
    return (
      <section className="rounded-2xl border border-stone-200/90 bg-white p-6 text-center shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-8">
        <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60">
          Autentikasi Diperlukan (401)
        </span>
        <h1 className="mt-3 text-xl font-semibold text-stone-900 dark:text-stone-50">
          Masuk untuk Mengelola Pengaturan &amp; Backup
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-stone-600 dark:text-stone-400">
          Preferensi tema, modul aktif, serta ekspor dan impor data JSON tersambung ke akunmu di server. Silakan masuk atau aktifkan Mode Demo.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700"
          >
            Masuk / Mode Demo
          </Link>
          <button
            type="button"
            onClick={handleRetryLoad}
            className="inline-flex items-center rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-200 dark:hover:bg-emerald-950/50"
          >
            Coba Muat Ulang
          </button>
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center shadow-xs dark:border-rose-900/60 dark:bg-rose-950/30 sm:p-8"
      >
        <h1 className="text-lg font-semibold text-rose-900 dark:text-rose-200">
          Gagal Memuat Pengaturan
        </h1>
        <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">
          {loadError}
        </p>
        <button
          type="button"
          onClick={handleRetryLoad}
          className="mt-4 inline-flex items-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700"
        >
          Muat Ulang
        </button>
      </section>
    );
  }

  const activeModuleCount = MODULE_METADATA.filter(
    (item) => enabledModules[item.key]
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
                Preferensi &amp; Data
              </span>
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  saveStatus === "saving"
                    ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60"
                    : saveStatus === "saved"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60"
                      : saveStatus === "error"
                        ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800/60"
                        : "bg-stone-100 text-stone-600 dark:bg-[#101613] dark:text-stone-300"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    saveStatus === "saving"
                      ? "animate-pulse bg-amber-500"
                      : saveStatus === "saved"
                        ? "bg-emerald-500"
                        : saveStatus === "error"
                          ? "bg-rose-500"
                          : "bg-emerald-500"
                  }`}
                />
                {saveStatus === "saving"
                  ? "Saving... (Menyimpan)"
                  : saveStatus === "saved"
                    ? `Saved${lastSavedAt ? ` · ${lastSavedAt}` : ""}`
                    : saveStatus === "error"
                      ? "Error · Gagal menyimpan"
                      : "Tersinkron ke Server"}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">
              Pengaturan
            </h1>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Atur tampilan tema, aktifkan modul yang ingin dipakai di navigasi, serta cadangkan atau pulihkan seluruh data jurnalmu dari server dalam format JSON.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRetryLoad}
            className="shrink-0 self-start rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-200 dark:hover:bg-emerald-950/50"
          >
            Muat Ulang
          </button>
        </div>
      </header>

      {/* Banner Sesi Berakhir */}
      {sessionExpired ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          <span>
            Sesi login berakhir (401). Silakan masuk kembali untuk menyimpan perubahan atau mengelola backup.
          </span>
          <Link
            href="/login"
            className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
          >
            Masuk ke /login
          </Link>
        </div>
      ) : null}

      {/* Notifikasi */}
      {notice ? (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            notice.tone === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
              : notice.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
                : "border-stone-200 bg-white text-stone-800 dark:border-emerald-950/60 dark:bg-[#141b18] dark:text-stone-200"
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 rounded-md px-2 py-0.5 text-xs opacity-70 hover:opacity-100"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {/* Tema */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Tema Tampilan
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Tersimpan di server dan langsung tersinkron ke sidebar serta navigasi seluler.
            </p>
          </div>
          {mounted ? (
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Aktif sekarang:{" "}
              <span className="text-stone-800 dark:text-stone-200">
                {resolvedTheme === "dark" ? "Gelap" : "Terang"}
              </span>
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {THEME_CHOICES.map((option) => {
            const selected = mounted && theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() => handleSelectTheme(option.value)}
                className={`rounded-xl border p-4 text-left transition ${
                  selected
                    ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/30 dark:border-emerald-500/70 dark:bg-emerald-950/40"
                    : "border-stone-200/80 bg-stone-50/60 hover:bg-stone-100/80 dark:border-emerald-950/60 dark:bg-[#101613] dark:hover:bg-emerald-950/30"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {option.label}
                  </span>
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      selected
                        ? "bg-emerald-600 dark:bg-emerald-400"
                        : "bg-stone-300 dark:bg-stone-700"
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                  {option.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Enabled Modules */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Modul Jurnal Aktif
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Sembunyikan modul yang belum dipakai agar navigasi tetap fokus. Data modul di server tidak dihapus saat dinonaktifkan.
            </p>
          </div>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium tabular-nums text-stone-700 dark:bg-[#101613] dark:text-stone-300">
            {activeModuleCount}/6 modul aktif
          </span>
        </div>

        <div className="divide-y divide-stone-100 rounded-xl border border-stone-200/80 dark:divide-emerald-950/50 dark:border-emerald-950/60">
          {/* Dashboard always active */}
          <div className="flex items-center justify-between gap-4 bg-stone-50/70 px-4 py-3.5 dark:bg-[#101613]">
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                Dashboard Utama
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Ringkasan harian, heatmap gabungan, dan navigasi utama.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              Selalu aktif
            </span>
          </div>

          {MODULE_METADATA.map((mod) => {
            const checked = mounted ? enabledModules[mod.key] : true;
            return (
              <div
                key={mod.key}
                className="flex items-center justify-between gap-4 bg-white px-4 py-3.5 dark:bg-[#141b18]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                    {mod.label}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {mod.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={`Aktifkan modul ${mod.label}`}
                  onClick={() => handleToggleModule(mod.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    checked
                      ? "bg-emerald-600 dark:bg-emerald-500"
                      : "bg-stone-300 dark:bg-stone-700"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                      checked ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Export / Import JSON */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
          Backup &amp; Pemulihan Data (JSON)
        </h2>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
          Ekspor seluruh data jurnal dari database server ke satu file{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-700 dark:bg-[#101613] dark:text-stone-300">
            ExportPayload v1.0
          </code>
          , atau pulihkan dari file backup sebelumnya melalui{" "}
          <code className="font-mono text-[11px]">/api/settings/import</code>.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={isExporting || isImporting}
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isExporting ? "Mengekspor JSON..." : "Export Backup JSON"}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            disabled={isExporting || isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-100 dark:hover:bg-emerald-950/50"
          >
            Import Backup JSON
          </button>
        </div>

        <p className="mt-3 text-[11px] text-stone-500 dark:text-stone-400">
          Import akan memvalidasi struktur file terlebih dahulu dengan skema{" "}
          <code className="font-mono">ExportPayload v1.0</code> dan meminta konfirmasi eksplisit sebelum menimpa seluruh data di akunmu pada server.
        </p>
      </section>

      {/* Status Akun & Penyimpanan Server */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Status Akun &amp; Penyimpanan Server
            </h2>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              {userProfile ? (
                <>
                  Masuk sebagai{" "}
                  <strong className="text-stone-900 dark:text-stone-100">
                    {userProfile.name || userProfile.email}
                  </strong>{" "}
                  ({userProfile.email})
                  {userProfile.isGuest ? " • Mode Demo / Guest" : ""}. Seluruh
                  perubahan tersimpan langsung ke database server melalui REST API.
                </>
              ) : (
                "Seluruh perubahan pengaturan dan data jurnal tersimpan di database server melalui REST API."
              )}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
            <span
              className="h-2 w-2 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            {userProfile?.isGuest ? "Mode Demo (Server)" : "Database Server Aktif"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Profesional", count: summary?.professional ?? null },
            { label: "5-in-1", count: summary?.selfGrowth ?? null },
            { label: "Koding", count: summary?.coding ?? null },
            { label: "Habit", count: summary?.habits ?? null },
            { label: "Karakter", count: summary?.character ?? null },
            { label: "Mindfulness", count: summary?.mindfulness ?? null },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-stone-50/90 px-3 py-2.5 dark:bg-[#101613]"
            >
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {stat.label}
              </p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                {isSummaryLoading
                  ? "…"
                  : stat.count !== null
                    ? stat.count
                    : "—"}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 dark:border-emerald-950/50">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Total item tersimpan di server:{" "}
            <strong className="tabular-nums text-stone-800 dark:text-stone-200">
              {isSummaryLoading
                ? "Memuat..."
                : summary !== null
                  ? summary.total
                  : "—"}
            </strong>
            {today ? ` • ${today}` : ""}
          </p>

          <Link
            href="/login"
            className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-200 dark:hover:bg-emerald-950/50"
          >
            Halaman Login / Ganti Akun
          </Link>
        </div>
      </section>

      {/* Dialog Konfirmasi Import JSON */}
      {pendingImport ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-confirm-title"
        >
          <button
            type="button"
            aria-label="Tutup dialog konfirmasi"
            disabled={isImporting}
            onClick={() => {
              if (!isImporting) setPendingImport(null);
            }}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <div className="relative w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl dark:border-emerald-950/70 dark:bg-[#141b18]">
            <h3
              id="import-confirm-title"
              className="text-base font-semibold text-stone-900 dark:text-stone-50"
            >
              Konfirmasi Import Data Backup
            </h3>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              File{" "}
              <span className="font-medium text-stone-900 dark:text-stone-100">
                {pendingImport.fileName}
              </span>{" "}
              valid (versi {pendingImport.payload.version}). Melanjutkan akan{" "}
              <strong className="text-rose-600 dark:text-rose-400">
                menimpa seluruh data di akun server saat ini
              </strong>{" "}
              dengan isi backup berikut:
            </p>

            <ul className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-stone-50 p-3 text-xs text-stone-700 dark:bg-[#101613] dark:text-stone-300">
              <li>Profesional: {pendingImport.summary.professional}</li>
              <li>5-in-1: {pendingImport.summary.selfGrowth}</li>
              <li>Koding: {pendingImport.summary.coding}</li>
              <li>Habit: {pendingImport.summary.habits}</li>
              <li>Karakter: {pendingImport.summary.character}</li>
              <li>Mindfulness: {pendingImport.summary.mindfulness}</li>
            </ul>

            <p className="mt-3 text-[11px] text-stone-500 dark:text-stone-400">
              Total {pendingImport.summary.total} item beserta preferensi tema &amp; modul akan dikirim ke server. Pertimbangkan untuk Export backup terlebih dahulu jika masih ingin menyimpan data saat ini.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isImporting}
                onClick={() => setPendingImport(null)}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-900/60 dark:text-stone-200 dark:hover:bg-emerald-950/50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isImporting}
                onClick={handleConfirmImport}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isImporting ? "Mengimpor ke Server..." : "Ya, Timpa & Import"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
