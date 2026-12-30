"use client";

import React, {
  startTransition,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSelarasShell } from "@/components/ui/ThemeProvider";
import { getTodayDateString } from "@/lib/dates";
import type { ExportPayload, ModuleKey, ThemePreference } from "@/types";
import {
  MODULE_METADATA,
  applyImportedPayload,
  clearAllModuleLocalData,
  collectExportPayload,
  getLocalDataSummary,
  validateExportPayload,
  type LocalDataSummary,
} from "../_lib/settings-storage";

interface FeedbackNotice {
  tone: "success" | "error" | "info";
  text: string;
}

interface PendingImportState {
  fileName: string;
  payload: ExportPayload;
  summary: LocalDataSummary;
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

const EMPTY_SUMMARY: LocalDataSummary = {
  professional: 0,
  selfGrowth: 0,
  coding: 0,
  habits: 0,
  character: 0,
  mindfulness: 0,
  total: 0,
};

export function SettingsWorkspace() {
  const { theme, resolvedTheme, setTheme, enabledModules, setEnabledModules, mounted } =
    useSelarasShell();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [today, setToday] = useState("");
  const [summary, setSummary] = useState<LocalDataSummary>(EMPTY_SUMMARY);
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportState | null>(
    null
  );
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  useEffect(() => {
    const todayStr = getTodayDateString();
    const initialSummary = getLocalDataSummary();
    startTransition(() => {
      setToday(todayStr);
      setSummary(initialSummary);
    });
  }, []);

  useEffect(() => {
    if (!pendingImport) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPendingImport(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingImport]);

  function refreshSummary() {
    setSummary(getLocalDataSummary());
  }

  function handleToggleModule(moduleKey: ModuleKey) {
    const next = {
      ...enabledModules,
      [moduleKey]: !enabledModules[moduleKey],
    };
    try {
      setEnabledModules(next);
      setNotice({
        tone: "success",
        text: `Visibilitas modul "${
          MODULE_METADATA.find((m) => m.key === moduleKey)?.label ?? moduleKey
        }" diperbarui.`,
      });
    } catch {
      setNotice({
        tone: "error",
        text: "Gagal menyimpan preferensi modul ke penyimpanan lokal browser.",
      });
    }
  }

  function handleSelectTheme(nextTheme: ThemePreference) {
    try {
      setTheme(nextTheme);
      setNotice({
        tone: "success",
        text: `Tema diubah ke "${
          THEME_CHOICES.find((t) => t.value === nextTheme)?.label ?? nextTheme
        }".`,
      });
    } catch {
      setNotice({
        tone: "error",
        text: "Gagal menyimpan preferensi tema ke penyimpanan lokal browser.",
      });
    }
  }

  function handleExportJson() {
    try {
      const exportedAt = new Date().toISOString();
      const dateStamp = today || getTodayDateString();
      const { payload, warnings } = collectExportPayload(exportedAt, {
        theme,
        enabledModules,
      });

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

      setNotice(
        warnings.length > 0
          ? {
              tone: "info",
              text: `File backup diunduh (ExportPayload v1.0), tetapi ada catatan: ${warnings.join("; ")}.`,
            }
          : {
              tone: "success",
              text: `Backup JSON berhasil diunduh (selaras-backup-${dateStamp}.json, versi 1.0).`,
            }
      );
    } catch {
      setNotice({
        tone: "error",
        text: "Gagal membuat file backup JSON. Pastikan izin penyimpanan browser aktif.",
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

  function handleConfirmImport() {
    if (!pendingImport) return;
    const nowIso = new Date().toISOString();
    const result = applyImportedPayload(pendingImport.payload, nowIso);
    setPendingImport(null);
    refreshSummary();

    if (!result.ok) {
      setNotice({
        tone: "error",
        text: `Import tidak sepenuhnya tersimpan. Gagal menulis: ${result.failedKeys.join(", ")}.`,
      });
      return;
    }

    setNotice({
      tone: "success",
      text: `Data backup "${pendingImport.fileName}" (${pendingImport.summary.total} item) berhasil diimpor.`,
    });
  }

  function handleClearAllLocal() {
    const result = clearAllModuleLocalData();
    setConfirmClearAll(false);
    refreshSummary();

    if (!result.ok) {
      setNotice({
        tone: "error",
        text: "Gagal menghapus sebagian data lokal di browser.",
      });
      return;
    }

    setNotice({
      tone: "info",
      text: "Seluruh data jurnal lokal telah dikosongkan. Preferensi tema & modul tetap dipertahankan.",
    });
  }

  const activeModuleCount = MODULE_METADATA.filter(
    (item) => enabledModules[item.key]
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
            Preferensi &amp; Data
          </span>
          <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60">
            Mode Penyimpanan Lokal
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">
          Pengaturan
        </h1>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          Atur tampilan tema, aktifkan modul yang ingin dipakai di navigasi, serta cadangkan atau pulihkan seluruh data jurnalmu dalam format JSON.
        </p>
      </header>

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
              Tersinkron langsung dengan sidebar dan navigasi seluler.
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
              Sembunyikan modul yang belum dipakai agar navigasi tetap fokus. Data modul tidak dihapus saat dinonaktifkan.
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
          Ekspor seluruh data jurnal dari penyimpanan lokal browser ke satu file{" "}
          <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] text-stone-700 dark:bg-[#101613] dark:text-stone-300">
            ExportPayload v1.0
          </code>
          , atau pulihkan dari file backup sebelumnya.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          >
            Export Backup JSON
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
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm font-medium text-stone-800 transition hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-100 dark:hover:bg-emerald-950/50"
          >
            Import Backup JSON
          </button>
        </div>

        <p className="mt-3 text-[11px] text-stone-500 dark:text-stone-400">
          Import akan memvalidasi struktur file terlebih dahulu dan meminta konfirmasi eksplisit sebelum menimpa data lokal yang ada.
        </p>
      </section>

      {/* Status Penyimpanan & Demo Mode */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Status Penyimpanan &amp; Demo Mode
            </h2>
            <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
              Saat ini seluruh perubahan disimpan secara lokal di{" "}
              <code className="font-mono">localStorage</code> browser (belum terhubung ke database server aktif). Struktur payload sudah siap dipakai saat Auth &amp; Demo Mode (
              <code className="font-mono">ALLOW_DEMO_MODE=true</code>) diaktifkan.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700 dark:bg-[#101613] dark:text-stone-300">
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            Local Storage Aktif
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Profesional", count: summary.professional },
            { label: "5-in-1", count: summary.selfGrowth },
            { label: "Koding", count: summary.coding },
            { label: "Habit", count: summary.habits },
            { label: "Karakter", count: summary.character },
            { label: "Mindfulness", count: summary.mindfulness },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-stone-50/90 px-3 py-2.5 dark:bg-[#101613]"
            >
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {stat.label}
              </p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-stone-900 dark:text-stone-100">
                {stat.count}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 dark:border-emerald-950/50">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Total item tersimpan di browser ini:{" "}
            <strong className="tabular-nums text-stone-800 dark:text-stone-200">
              {summary.total}
            </strong>
            {today ? ` • ${today}` : ""}
          </p>

          {confirmClearAll ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                Yakin hapus semua data modul?
              </span>
              <button
                type="button"
                onClick={handleClearAllLocal}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
              >
                Ya, Hapus
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-stone-700 dark:border-emerald-900/60 dark:text-stone-300"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              Kosongkan Semua Data Modul
            </button>
          )}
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
            onClick={() => setPendingImport(null)}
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
                menimpa data lokal saat ini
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
              Total {pendingImport.summary.total} item akan ditulis ke penyimpanan lokal. Pertimbangkan untuk Export backup terlebih dahulu jika masih ingin menyimpan data saat ini.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-emerald-900/60 dark:text-stone-200 dark:hover:bg-emerald-950/50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Ya, Timpa &amp; Import
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
