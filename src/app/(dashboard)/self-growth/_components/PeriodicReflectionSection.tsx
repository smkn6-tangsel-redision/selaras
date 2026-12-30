'use client'

import { useId, useState } from 'react'
import type {
  PeriodKey,
  PeriodicReflection,
  ReflectionPeriodType,
  SelfGrowthDailyLog,
} from '@/types'
import {
  computePeriodDailyStats,
  createEmptyPeriodicDraft,
  formatMonthLabel,
  formatWeekRangeLabel,
  getPeriodicReflection,
  isValidMonthKey,
  isValidWeekKey,
  shiftISOWeekKey,
  shiftMonthKey,
  type PeriodicDraftInput,
} from '../_lib/self-growth-storage'

interface PeriodicReflectionSectionProps {
  periodType: ReflectionPeriodType
  currentPeriodKey: PeriodKey
  selectedPeriodKey: PeriodKey
  savedReflection: PeriodicReflection | null
  allReflectionsOfType: PeriodicReflection[]
  allReflectionsStore: PeriodicReflection[]
  dailyLogs: SelfGrowthDailyLog[]
  onChangePeriodKey: (key: PeriodKey) => void
  onUpdateDraft: (
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey,
    updater: (prev: PeriodicDraftInput) => PeriodicDraftInput,
    immediate: boolean
  ) => void
  onExplicitSave: (
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey,
    input: PeriodicDraftInput
  ) => void
  onBlurFlush: () => void
  onDeleteReflection: (
    periodType: ReflectionPeriodType,
    periodKey: PeriodKey
  ) => void
  onLoadSampleData: () => void
}

export function PeriodicReflectionSection({
  periodType,
  currentPeriodKey,
  selectedPeriodKey,
  savedReflection,
  allReflectionsOfType,
  allReflectionsStore,
  dailyLogs,
  onChangePeriodKey,
  onUpdateDraft,
  onExplicitSave,
  onBlurFlush,
  onDeleteReflection,
  onLoadSampleData,
}: PeriodicReflectionSectionProps) {
  const pickerId = useId()
  const growthId = useId()
  const emotionalId = useId()
  const skillId = useId()
  const targetId = useId()

  const [confirmDeleteKey, setConfirmDeleteKey] = useState<PeriodKey | null>(
    null
  )

  const isWeekly = periodType === 'WEEKLY'
  const previousPeriodKey = isWeekly
    ? shiftISOWeekKey(selectedPeriodKey, -1)
    : shiftMonthKey(selectedPeriodKey, -1)

  const previousReflection = getPeriodicReflection(
    { dailyLogs, periodicReflections: allReflectionsStore },
    periodType,
    previousPeriodKey
  )

  const periodStats = computePeriodDailyStats(
    dailyLogs,
    periodType,
    selectedPeriodKey
  )

  const draft: PeriodicDraftInput = savedReflection
    ? {
        growthSummary: savedReflection.growthSummary,
        emotionalLessons: savedReflection.emotionalLessons,
        skillProgress: savedReflection.skillProgress,
        nextPeriodTarget: savedReflection.nextPeriodTarget,
      }
    : createEmptyPeriodicDraft()

  const periodTitle = isWeekly ? 'Refleksi Mingguan' : 'Refleksi Bulanan'
  const formattedLabel = isWeekly
    ? formatWeekRangeLabel(selectedPeriodKey)
    : formatMonthLabel(selectedPeriodKey)
  const isCurrentPeriod = selectedPeriodKey === currentPeriodKey

  function updateField<K extends keyof PeriodicDraftInput>(
    field: K,
    value: PeriodicDraftInput[K]
  ) {
    onUpdateDraft(
      periodType,
      selectedPeriodKey,
      (prev) => ({
        ...prev,
        [field]: value,
      }),
      false
    )
  }

  function handleShift(delta: number) {
    const next = isWeekly
      ? shiftISOWeekKey(selectedPeriodKey, delta)
      : shiftMonthKey(selectedPeriodKey, delta)
    onChangePeriodKey(next)
  }

  return (
    <div className="space-y-6">
      {/* Pemilih Periode & Statistik Konteks */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {periodTitle}
            </h2>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                {selectedPeriodKey}
              </span>{' '}
              • {formattedLabel}
              {isCurrentPeriod
                ? isWeekly
                  ? ' • Minggu Ini'
                  : ' • Bulan Ini'
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleShift(-1)}
              aria-label={isWeekly ? 'Minggu sebelumnya' : 'Bulan sebelumnya'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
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
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <label htmlFor={pickerId} className="sr-only">
              Pilih periode {isWeekly ? 'minggu' : 'bulan'}
            </label>
            <input
              id={pickerId}
              type={isWeekly ? 'week' : 'month'}
              value={selectedPeriodKey}
              onChange={(e) => {
                const value = e.target.value
                if (isWeekly ? isValidWeekKey(value) : isValidMonthKey(value)) {
                  onChangePeriodKey(value)
                }
              }}
              className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-zinc-800 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:bg-zinc-900"
            />

            <button
              type="button"
              onClick={() => handleShift(1)}
              aria-label={isWeekly ? 'Minggu berikutnya' : 'Bulan berikutnya'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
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
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>

            {!isCurrentPeriod && (
              <button
                type="button"
                onClick={() => onChangePeriodKey(currentPeriodKey)}
                className="h-10 rounded-xl bg-emerald-600 px-3.5 text-xs font-medium text-white transition hover:bg-emerald-700"
              >
                {isWeekly ? 'Minggu Ini' : 'Bulan Ini'}
              </button>
            )}
          </div>
        </div>

        {/* Ringkasan Jejak Harian pada Periode Ini */}
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-stone-50 px-4 py-3 text-xs dark:bg-zinc-950/60">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Catatan harian pada periode ini:{' '}
            <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">
              {periodStats.daysLogged} hari 5-in-1
            </strong>
          </span>
          <span className="text-zinc-300 dark:text-zinc-700">•</span>
          <span className="font-medium text-zinc-700 dark:text-zinc-300">
            Fokus utama selesai:{' '}
            <strong className="tabular-nums text-zinc-900 dark:text-zinc-100">
              {periodStats.focusCompleted}/{periodStats.focusTotal}
            </strong>
          </span>
        </div>

        {previousReflection?.nextPeriodTarget.trim() && (
          <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-semibold">
              Target yang kamu tetapkan di periode sebelumnya ({previousPeriodKey}):
            </p>
            <p className="mt-1 leading-relaxed opacity-90">
              {previousReflection.nextPeriodTarget}
            </p>
          </div>
        )}
      </section>

      {/* Form Refleksi Periode */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onExplicitSave(periodType, selectedPeriodKey, draft)
        }}
        className="space-y-4 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
      >
        <div>
          <label
            htmlFor={growthId}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Ringkasan Pertumbuhan
          </label>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Apa perubahan atau kemajuan paling terasa selama{' '}
            {isWeekly ? 'minggu' : 'bulan'} ini?
          </p>
          <textarea
            id={growthId}
            rows={3}
            value={draft.growthSummary}
            onChange={(e) => updateField('growthSummary', e.target.value)}
            onBlur={onBlurFlush}
            placeholder="Mis. Ritme pagi mulai konsisten dan prioritas harian terasa lebih terkendali..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        <div>
          <label
            htmlFor={emotionalId}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Pelajaran Emosional
          </label>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Pola emosi atau shadow work apa yang paling banyak mengajarkanmu sesuatu?
          </p>
          <textarea
            id={emotionalId}
            rows={3}
            value={draft.emotionalLessons}
            onChange={(e) => updateField('emotionalLessons', e.target.value)}
            onBlur={onBlurFlush}
            placeholder="Mis. Belajar tidak memaksakan kesempurnaan di awal, melainkan menjaga konsistensi langkah kecil..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        <div>
          <label
            htmlFor={skillId}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Progres Skill & Kebiasaan
          </label>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Keterampilan teknis, komunikasi, atau kebiasaan apa yang berkembang?
          </p>
          <textarea
            id={skillId}
            rows={3}
            value={draft.skillProgress}
            onChange={(e) => updateField('skillProgress', e.target.value)}
            onBlur={onBlurFlush}
            placeholder="Mis. Lebih mahir memecah pekerjaan besar menjadi target 45–60 menit tanpa terdistraksi..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        <div>
          <label
            htmlFor={targetId}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Target {isWeekly ? 'Minggu Depan' : 'Bulan Depan'}
          </label>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Satu fokus utama yang ingin dibawa ke periode berikutnya.
          </p>
          <textarea
            id={targetId}
            rows={2}
            value={draft.nextPeriodTarget}
            onChange={(e) => updateField('nextPeriodTarget', e.target.value)}
            onBlur={onBlurFlush}
            placeholder={
              isWeekly
                ? 'Mis. Menuntaskan jurnal 5-in-1 minimal 5 hari dalam minggu depan.'
                : 'Mis. Menjaga ritual syukur penutup hari dan evaluasi mingguan tanpa terlewat.'
            }
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 dark:border-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Tersimpan untuk kunci periode{' '}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
              {selectedPeriodKey}
            </code>
            .
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 dark:focus:ring-offset-zinc-900"
          >
            Simpan {periodTitle}
          </button>
        </div>
      </form>

      {/* Arsip Refleksi Periode */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Arsip {periodTitle}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Daftar catatan {isWeekly ? 'mingguan' : 'bulanan'} yang pernah disimpan.
            </p>
          </div>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {allReflectionsOfType.length} periode
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {allReflectionsOfType.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-6 text-center dark:border-zinc-700 dark:bg-zinc-950/50">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Belum ada arsip {periodTitle.toLowerCase()}.
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Tulis refleksi periode di atas, atau muat contoh data demo untuk melihat arsip mingguan dan bulanan.
              </p>
              <button
                type="button"
                onClick={onLoadSampleData}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Muat Contoh Data Demo
              </button>
            </div>
          ) : (
            allReflectionsOfType.map((item) => {
              const isSelected = item.periodKey === selectedPeriodKey
              const isConfirming = confirmDeleteKey === item.periodKey
              const label = isWeekly
                ? formatWeekRangeLabel(item.periodKey)
                : formatMonthLabel(item.periodKey)

              return (
                <article
                  key={item.id}
                  className={`rounded-xl border p-4 transition ${
                    isSelected
                      ? 'border-emerald-300 bg-emerald-50/30 dark:border-emerald-800/70 dark:bg-emerald-950/20'
                      : 'border-stone-200/80 bg-stone-50/40 dark:border-zinc-800 dark:bg-zinc-950/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold text-zinc-800 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-zinc-200 dark:ring-zinc-700">
                        {item.periodKey}
                      </span>
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {label}
                      </span>
                      {item.periodKey === currentPeriodKey && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                          {isWeekly ? 'Minggu Ini' : 'Bulan Ini'}
                        </span>
                      )}
                      {isSelected && (
                        <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
                          Sedang Dibuka
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => onChangePeriodKey(item.periodKey)}
                          className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-50 dark:bg-zinc-900 dark:text-emerald-400 dark:ring-emerald-800/70 dark:hover:bg-emerald-950/50"
                        >
                          Buka Periode
                        </button>
                      )}

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteReflection(periodType, item.periodKey)
                              setConfirmDeleteKey(null)
                            }}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
                          >
                            Yakin hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(item.periodKey)}
                          className="rounded-lg px-2 py-1 text-xs text-zinc-500 transition hover:bg-rose-50 hover:text-rose-700 dark:text-zinc-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    {item.growthSummary.trim() && (
                      <p>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          Pertumbuhan:{' '}
                        </span>
                        {item.growthSummary}
                      </p>
                    )}
                    {item.nextPeriodTarget.trim() && (
                      <p>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          Target berikutnya:{' '}
                        </span>
                        {item.nextPeriodTarget}
                      </p>
                    )}
                  </div>
                </article>
              )
            })
          )}
        </div>
      </section>
    </div>
  )
}
