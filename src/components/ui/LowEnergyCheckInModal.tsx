"use client";

import React, { useEffect, useRef, useState } from "react";
import { MOOD_OPTIONS, type MoodLevel } from "@/types";
import {
  loadDashboardSummaryFromStorage,
  saveDashboardCheckIn,
} from "./dashboardMockData";
import { IconClose } from "./NavIcons";

function LowEnergyCheckInDialog({ onClose }: { onClose: () => void }) {
  // Mount hanya saat `open` true sehingga nilai awal selalu segar dari storage
  const [mood, setMood] = useState<MoodLevel>(
    () => loadDashboardSummaryFromStorage().summary.todayProgress.mood ?? "OKAY"
  );
  const [battery, setBattery] = useState<number>(
    () =>
      loadDashboardSummaryFromStorage().summary.todayProgress.socialBattery ?? 60
  );
  const [note, setNote] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (savedNotice) return;
    saveDashboardCheckIn({
      mood,
      socialBattery: battery,
      shortNote: note.trim() || undefined,
    });
    setSavedNotice(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 550);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Check-in Ringkas Low-Energy"
    >
      <button
        type="button"
        aria-label="Tutup check-in ringkas"
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
      />

      <form
        onSubmit={handleSubmit}
        className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:rounded-2xl dark:border-emerald-950/70 dark:bg-[#141b18]"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Mode Ringkas (10 Detik)
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-stone-900 dark:text-stone-100">
              Check-In Low-Energy
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Lagi lelah? Cukup catat mood &amp; baterai sosialmu hari ini.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-full p-1.5 text-stone-400 hover:bg-stone-100 dark:hover:bg-emerald-950/50"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-medium text-stone-700 dark:text-stone-300">
              Bagaimana perasaanmu sekarang?
            </label>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {MOOD_OPTIONS.map((option) => {
                const selected = mood === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setMood(option.value)}
                    aria-pressed={selected}
                    className={`rounded-xl border px-2 py-2 text-center text-[11px] font-medium transition-colors ${
                      selected
                        ? "border-emerald-600 bg-emerald-600/12 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200"
                        : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-emerald-950/60 dark:bg-[#101613] dark:text-stone-300"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label
                htmlFor="low-energy-battery"
                className="font-medium text-stone-700 dark:text-stone-300"
              >
                Social Battery
              </label>
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                {battery}%
              </span>
            </div>
            <input
              id="low-energy-battery"
              type="range"
              min={0}
              max={100}
              step={5}
              value={battery}
              onChange={(e) => setBattery(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-emerald-600 dark:accent-emerald-400"
            />
            <div className="mt-1 flex justify-between text-[10px] text-stone-400">
              <span>0% (Habis)</span>
              <span>50% (Cukup)</span>
              <span>100% (Penuh)</span>
            </div>
          </div>

          <div>
            <label
              htmlFor="low-energy-note"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Catatan 1 kalimat (opsional)
            </label>
            <input
              id="low-energy-note"
              type="text"
              maxLength={140}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Butuh waktu tenang 30 menit sore ini..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none dark:border-emerald-950/70 dark:bg-[#101613] dark:text-stone-100 dark:placeholder:text-stone-500"
            />
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-emerald-950/40"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={savedNotice}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-75 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400"
          >
            {savedNotice ? "Tersimpan ✓" : "Simpan Check-In"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function LowEnergyCheckInModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return <LowEnergyCheckInDialog onClose={onClose} />;
}
