"use client";

import React, { startTransition, useEffect, useId, useMemo, useState } from "react";
import { RadarChart } from "@/components/charts/RadarChart";
import { getTodayDateString } from "@/lib/dates";
import {
  CHARACTER_TRAITS,
  type CharacterScoreMap,
  type CharacterSnapshot,
  type CharacterTrait,
  type DateString,
} from "@/types";
import {
  DEFAULT_CHARACTER_SCORES,
  clampScore,
  createSnapshotId,
  formatDateShort,
  formatDelta,
  getAverageScore,
  getTopTrait,
  isValidDateString,
  readCharacterDraftScores,
  readCharacterSnapshots,
  sortSnapshotsNewestFirst,
  writeCharacterDraftScores,
  writeCharacterSnapshots,
} from "../_lib/character-storage";

interface FeedbackNotice {
  tone: "success" | "error" | "info";
  text: string;
}

const TRAIT_DESCRIPTIONS: Record<CharacterTrait, string> = {
  DISCIPLINE: "Konsistensi menepati jadwal & komitmen harian.",
  EMPATHY: "Kepekaan memahami sudut pandang dan perasaan orang lain.",
  PATIENCE: "Ketenangan saat menghadapi proses lambat atau hambatan.",
  HONESTY: "Keterbukaan dan keselarasan antara pikiran, ucapan, dan tindakan.",
  FOCUS: "Kemampuan menjaga perhatian penuh pada satu prioritas.",
  GRATITUDE: "Kebiasaan menyadari dan menghargai hal baik setiap hari.",
  RESILIENCE: "Daya bangkit kembali secara sehat setelah mengalami kendala.",
  HUMILITY: "Kesediaan menerima masukan dan terus belajar hal baru.",
  RESPONSIBILITY: "Komitmen menuntaskan amanah dan menerima dampaknya.",
};

export function CharacterWorkspace() {
  const labelInputId = useId();
  const dateInputId = useId();
  const noteInputId = useId();
  const compareSelectId = useId();

  const [isReady, setIsReady] = useState(false);
  const [today, setToday] = useState<DateString>("");
  const [scores, setScores] = useState<CharacterScoreMap>(() => ({
    ...DEFAULT_CHARACTER_SCORES,
  }));
  const [snapshots, setSnapshots] = useState<CharacterSnapshot[]>([]);
  const [compareId, setCompareId] = useState<string>("");

  const [label, setLabel] = useState("");
  const [snapshotDate, setSnapshotDate] = useState<DateString>("");
  const [note, setNote] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<FeedbackNotice | null>(null);

  useEffect(() => {
    const todayStr = getTodayDateString();
    const loadedSnapshots = readCharacterSnapshots();
    const loadedDraft = readCharacterDraftScores();

    startTransition(() => {
      setToday(todayStr);
      setSnapshotDate(todayStr);
      setSnapshots(loadedSnapshots.snapshots);
      setScores(loadedDraft);
      if (loadedSnapshots.snapshots.length > 0) {
        setCompareId(loadedSnapshots.snapshots[0].id);
      }
      if (loadedSnapshots.corrupt) {
        setNotice({
          tone: "info",
          text: "Sebagian data snapshot lokal sebelumnya tidak terbaca dan telah diabaikan.",
        });
      }
      setIsReady(true);
    });
  }, []);

  const compareSnapshot = useMemo(
    () => snapshots.find((s) => s.id === compareId) ?? null,
    [snapshots, compareId]
  );

  const avgScore = useMemo(() => getAverageScore(scores), [scores]);
  const topTrait = useMemo(() => getTopTrait(scores), [scores]);
  const compareAvg = useMemo(
    () => (compareSnapshot ? getAverageScore(compareSnapshot.scores) : null),
    [compareSnapshot]
  );

  function handleScoreChange(trait: CharacterTrait, rawScore: number) {
    const nextScore = clampScore(rawScore);
    setScores((prev) => {
      const next: CharacterScoreMap = { ...prev, [trait]: nextScore };
      writeCharacterDraftScores(next);
      return next;
    });
  }

  function handleResetSliders() {
    const neutral = { ...DEFAULT_CHARACTER_SCORES };
    setScores(neutral);
    const saved = writeCharacterDraftScores(neutral);
    setNotice(
      saved
        ? { tone: "info", text: "Semua slider dikembalikan ke nilai netral (5/10)." }
        : {
            tone: "error",
            text: "Slider direset di layar, tetapi gagal menyimpan draf ke localStorage.",
          }
    );
  }

  function handleSaveSnapshot(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      setNotice({
        tone: "error",
        text: "Label snapshot wajib diisi (contoh: Evaluasi Akhir Bulan).",
      });
      return;
    }
    if (!isValidDateString(snapshotDate)) {
      setNotice({
        tone: "error",
        text: "Format tanggal snapshot tidak valid (gunakan YYYY-MM-DD).",
      });
      return;
    }

    const newSnapshot: CharacterSnapshot = {
      id: createSnapshotId(),
      label: trimmedLabel.slice(0, 100),
      date: snapshotDate,
      note: note.trim().slice(0, 500) || null,
      scores: { ...scores },
      createdAt: new Date().toISOString(),
    };

    const nextSnapshots = sortSnapshotsNewestFirst([newSnapshot, ...snapshots]);
    const saved = writeCharacterSnapshots(nextSnapshots);
    if (!saved) {
      setNotice({
        tone: "error",
        text: "Gagal menyimpan snapshot ke penyimpanan lokal browser (periksa kuota atau mode privat).",
      });
      return;
    }

    setSnapshots(nextSnapshots);
    setCompareId(newSnapshot.id);
    setLabel("");
    setNote("");
    setNotice({
      tone: "success",
      text: `Snapshot "${newSnapshot.label}" (${formatDateShort(newSnapshot.date)}) berhasil disimpan.`,
    });
  }

  function handleDeleteSnapshot(id: string) {
    const target = snapshots.find((s) => s.id === id);
    const nextSnapshots = snapshots.filter((s) => s.id !== id);
    const saved = writeCharacterSnapshots(nextSnapshots);
    if (!saved) {
      setNotice({
        tone: "error",
        text: "Gagal menghapus snapshot dari penyimpanan lokal browser.",
      });
      return;
    }

    setSnapshots(nextSnapshots);
    setConfirmDeleteId(null);
    if (compareId === id) {
      setCompareId(nextSnapshots[0]?.id ?? "");
    }
    setNotice({
      tone: "info",
      text: target
        ? `Snapshot "${target.label}" telah dihapus.`
        : "Snapshot telah dihapus.",
    });
  }

  function handleLoadIntoSliders(snapshot: CharacterSnapshot) {
    const next = { ...snapshot.scores };
    setScores(next);
    writeCharacterDraftScores(next);
    setNotice({
      tone: "info",
      text: `Nilai dari "${snapshot.label}" dimuat ke slider saat ini.`,
    });
  }

  if (!isReady) {
    return (
      <div className="space-y-6">
        <div className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[440px] animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18] lg:col-span-6" />
          <div className="h-[440px] animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18] lg:col-span-6" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60">
                Modul Evaluasi Karakter
              </span>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                Mode Penyimpanan Lokal
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">
              Evaluasi &amp; Radar Karakter
            </h1>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Nilai 9 karakter universal pada skala 1–10, simpan snapshot berkala, dan bandingkan perkembangannya secara visual.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetSliders}
            className="shrink-0 self-start rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-200 dark:hover:bg-emerald-950/50"
          >
            Reset Slider ke 5
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4 dark:border-emerald-950/50 sm:grid-cols-4">
          <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 dark:bg-[#101613]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              Rata-rata Saat Ini
            </p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900 dark:text-stone-100">
              {avgScore}
              <span className="text-xs font-normal text-stone-500">/10</span>
            </p>
          </div>
          <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 dark:bg-[#101613]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              Nilai Tertinggi
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-emerald-700 dark:text-emerald-300">
              {topTrait.label} ({topTrait.score})
            </p>
          </div>
          <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 dark:bg-[#101613]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              Snapshot Tersimpan
            </p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-stone-900 dark:text-stone-100">
              {snapshots.length}
            </p>
          </div>
          <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 dark:bg-[#101613]">
            <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
              Selisih Rata-rata
            </p>
            <p
              className={`mt-0.5 text-lg font-semibold tabular-nums ${
                compareAvg === null
                  ? "text-stone-400 dark:text-stone-500"
                  : avgScore - compareAvg > 0
                    ? "text-emerald-700 dark:text-emerald-300"
                    : avgScore - compareAvg < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-stone-700 dark:text-stone-300"
              }`}
            >
              {compareAvg === null
                ? "—"
                : formatDelta(Number((avgScore - compareAvg).toFixed(1)))}
            </p>
          </div>
        </div>
      </header>

      {/* Feedback Banner */}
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

      {/* Radar Preview + 9 Trait Sliders */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6 lg:col-span-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Pratinjau Radar Karakter
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Berubah langsung saat slider atau titik grafik digeser.
              </p>
            </div>
            {snapshots.length > 0 ? (
              <div className="sm:max-w-[200px]">
                <label htmlFor={compareSelectId} className="sr-only">
                  Pilih snapshot pembanding
                </label>
                <select
                  id={compareSelectId}
                  value={compareId}
                  onChange={(e) => setCompareId(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-200"
                >
                  <option value="">Tanpa pembanding</option>
                  {snapshots.map((snap) => (
                    <option key={snap.id} value={snap.id}>
                      {snap.label} ({formatDateShort(snap.date)})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-center py-2">
            <RadarChart
              values={scores}
              primaryLabel="Saat ini"
              compareValues={compareSnapshot ? compareSnapshot.scores : null}
              compareLabel={
                compareSnapshot
                  ? `${compareSnapshot.label} (${formatDateShort(compareSnapshot.date)})`
                  : undefined
              }
              interactive
              onChange={handleScoreChange}
              className="w-full"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6 lg:col-span-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Skor 9 Nilai Karakter (1–10)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Sesuaikan tingkat penguasaan tiap nilai secara jujur hari ini.
            </p>
          </div>

          <div className="space-y-3.5">
            {CHARACTER_TRAITS.map((trait) => {
              const value = clampScore(scores[trait.key]);
              const compareVal = compareSnapshot
                ? clampScore(compareSnapshot.scores[trait.key])
                : null;
              const delta = compareVal !== null ? value - compareVal : null;
              const sliderId = `trait-slider-${trait.key}`;

              return (
                <div
                  key={trait.key}
                  className="rounded-xl border border-stone-100 bg-stone-50/70 px-3.5 py-2.5 dark:border-emerald-950/50 dark:bg-[#101613]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={sliderId}
                      className="text-sm font-medium text-stone-800 dark:text-stone-100"
                    >
                      {trait.label}
                    </label>
                    <div className="flex items-center gap-2">
                      {delta !== null ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                            delta > 0
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : delta < 0
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                : "bg-stone-200/70 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                          }`}
                        >
                          {formatDelta(delta)}
                        </span>
                      ) : null}
                      <span className="min-w-[2.5rem] text-right text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {value}/10
                      </span>
                    </div>
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                    {TRAIT_DESCRIPTIONS[trait.key]}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-[10px] tabular-nums text-stone-400">1</span>
                    <input
                      id={sliderId}
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={value}
                      onChange={(e) =>
                        handleScoreChange(trait.key, Number(e.target.value))
                      }
                      aria-label={`${trait.label} dari 1 sampai 10`}
                      className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 accent-emerald-600 dark:bg-stone-800 dark:accent-emerald-400"
                    />
                    <span className="text-[10px] tabular-nums text-stone-400">10</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Save Snapshot Form + Snapshot List & Delta Table */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6 lg:col-span-5">
          <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Simpan Snapshot Evaluasi
          </h2>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            Rekam skor saat ini untuk dibandingkan dengan bulan atau minggu berikutnya.
          </p>

          <form onSubmit={handleSaveSnapshot} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor={labelInputId}
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Label Snapshot <span className="text-rose-500">*</span>
              </label>
              <input
                id={labelInputId}
                type="text"
                maxLength={100}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Contoh: Awal Semester / Desember 2026"
                className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-emerald-900/60 dark:bg-[#101613] dark:text-stone-100 dark:focus:bg-[#141b18]"
                required
              />
            </div>

            <div>
              <label
                htmlFor={dateInputId}
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Tanggal Snapshot
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id={dateInputId}
                  type="date"
                  value={snapshotDate}
                  onChange={(e) => setSnapshotDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-emerald-900/60 dark:bg-[#101613] dark:text-stone-100 dark:focus:bg-[#141b18]"
                  required
                />
                {snapshotDate !== today && today ? (
                  <button
                    type="button"
                    onClick={() => setSnapshotDate(today)}
                    className="shrink-0 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-emerald-900/60 dark:text-stone-200 dark:hover:bg-emerald-950/50"
                  >
                    Hari Ini
                  </button>
                ) : null}
              </div>
            </div>

            <div>
              <label
                htmlFor={noteInputId}
                className="block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Catatan Singkat (Opsional)
              </label>
              <textarea
                id={noteInputId}
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Apa konteks atau perubahan paling terasa di periode ini?"
                className="mt-1 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-emerald-900/60 dark:bg-[#101613] dark:text-stone-100 dark:focus:bg-[#141b18]"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              Simpan Snapshot ({avgScore}/10)
            </button>
          </form>
        </section>

        <section className="space-y-5 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-emerald-950/60 dark:bg-[#141b18] sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Riwayat Snapshot &amp; Tabel Perbandingan
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Pilih satu snapshot untuk menampilkan garis pembanding di RadarChart dan selisih per nilai.
              </p>
            </div>
            {compareSnapshot ? (
              <button
                type="button"
                onClick={() => setCompareId("")}
                className="rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-emerald-900/60 dark:text-stone-300 dark:hover:bg-emerald-950/50"
              >
                Hapus Pembanding
              </button>
            ) : null}
          </div>

          {snapshots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-6 text-center dark:border-emerald-950/60 dark:bg-[#101613]">
              <p className="text-sm font-medium text-stone-700 dark:text-stone-200">
                Belum ada snapshot tersimpan
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Atur skor 9 nilai karakter di atas lalu simpan snapshot pertamamu untuk mulai melacak perkembangan.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {snapshots.map((snap) => {
                const isSelected = compareId === snap.id;
                const snapAvg = getAverageScore(snap.scores);
                return (
                  <div
                    key={snap.id}
                    className={`flex flex-col gap-3 rounded-xl border p-3.5 transition sm:flex-row sm:items-center sm:justify-between ${
                      isSelected
                        ? "border-amber-300 bg-amber-50/60 dark:border-amber-700/70 dark:bg-amber-950/25"
                        : "border-stone-200/80 bg-stone-50/60 dark:border-emerald-950/50 dark:bg-[#101613]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {snap.label}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-stone-600 ring-1 ring-stone-200 dark:bg-[#141b18] dark:text-stone-300 dark:ring-emerald-900/60">
                          {formatDateShort(snap.date)}
                        </span>
                        <span className="text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-300">
                          Ø {snapAvg}
                        </span>
                      </div>
                      {snap.note ? (
                        <p className="mt-1 line-clamp-2 text-xs text-stone-600 dark:text-stone-400">
                          {snap.note}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCompareId(isSelected ? "" : snap.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                          isSelected
                            ? "bg-amber-500 text-white hover:bg-amber-600"
                            : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#141b18] dark:text-stone-200 dark:hover:bg-emerald-950/50"
                        }`}
                      >
                        {isSelected ? "Dibandingkan" : "Bandingkan"}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLoadIntoSliders(snap)}
                        className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#141b18] dark:text-stone-200 dark:hover:bg-emerald-950/50"
                      >
                        Muat
                      </button>

                      {confirmDeleteId === snap.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteSnapshot(snap.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-stone-200 px-2 py-1.5 text-xs text-stone-600 dark:border-emerald-900/60 dark:text-stone-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(snap.id)}
                          className="rounded-lg px-2 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tabel Delta per Trait */}
          <div className="border-t border-stone-100 pt-4 dark:border-emerald-950/50">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              {compareSnapshot
                ? `Selisih Saat Ini vs "${compareSnapshot.label}"`
                : "Ringkasan Skor Saat Ini (pilih snapshot untuk melihat selisih)"}
            </h3>
            <div className="overflow-x-auto rounded-xl border border-stone-200/80 dark:border-emerald-950/60">
              <table className="w-full min-w-[360px] text-left text-sm">
                <thead className="bg-stone-50 text-xs font-medium text-stone-600 dark:bg-[#101613] dark:text-stone-400">
                  <tr>
                    <th className="px-3.5 py-2">Nilai Karakter</th>
                    <th className="px-3.5 py-2 text-right">Saat Ini</th>
                    <th className="px-3.5 py-2 text-right">Pembanding</th>
                    <th className="px-3.5 py-2 text-right">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-emerald-950/40">
                  {CHARACTER_TRAITS.map((trait) => {
                    const current = clampScore(scores[trait.key]);
                    const baseline = compareSnapshot
                      ? clampScore(compareSnapshot.scores[trait.key])
                      : null;
                    const delta = baseline !== null ? current - baseline : null;

                    return (
                      <tr
                        key={trait.key}
                        className="bg-white dark:bg-[#141b18]"
                      >
                        <td className="px-3.5 py-2 font-medium text-stone-800 dark:text-stone-200">
                          {trait.label}
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums text-stone-900 dark:text-stone-100">
                          {current}
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums text-stone-500 dark:text-stone-400">
                          {baseline !== null ? baseline : "—"}
                        </td>
                        <td className="px-3.5 py-2 text-right tabular-nums">
                          {delta !== null ? (
                            <span
                              className={`inline-flex min-w-[2.25rem] justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                                delta > 0
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : delta < 0
                                    ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                    : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                              }`}
                            >
                              {formatDelta(delta)}
                            </span>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
