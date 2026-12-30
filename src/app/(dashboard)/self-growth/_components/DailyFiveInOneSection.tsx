'use client'

import { useId, useState, type ReactNode } from 'react'
import type { DateString, SelfGrowthDailyLog } from '@/types'
import { addDays } from '@/lib/dates'
import {
  countFilledDailySections,
  countWords,
  createEmptyDailyDraft,
  formatDateLong,
  formatDateShort,
  type DailyDraftInput,
} from '../_lib/self-growth-storage'

type AccordionSectionKey =
  | 'morningPages'
  | 'futureSelf'
  | 'focusItems'
  | 'emotionReflection'
  | 'gratitudeClosing'

interface DailyFiveInOneSectionProps {
  today: DateString
  selectedDate: DateString
  savedLog: SelfGrowthDailyLog | null
  allDailyLogs: SelfGrowthDailyLog[]
  onChangeDate: (date: DateString) => void
  onUpdateDraft: (
    date: DateString,
    updater: (prev: DailyDraftInput) => DailyDraftInput,
    immediate: boolean
  ) => void
  onExplicitSave: (date: DateString, nextInput: DailyDraftInput) => void
  onBlurFlush: () => void
  onDeleteDate: (date: DateString) => void
  onLoadSampleData: () => void
}

interface AccordionItemProps {
  step: string
  title: string
  subtitle: string
  badgeText: string
  badgeActive: boolean
  isOpen: boolean
  onToggle: () => void
  icon: ReactNode
  children: ReactNode
}

function AccordionItem({
  step,
  title,
  subtitle,
  badgeText,
  badgeActive,
  isOpen,
  onToggle,
  icon,
  children,
}: AccordionItemProps) {
  const buttonId = useId()
  const panelId = useId()

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition ${
        isOpen
          ? 'border-emerald-200/90 bg-white shadow-xs dark:border-emerald-900/60 dark:bg-zinc-900'
          : 'border-stone-200/90 bg-white hover:border-stone-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
      }`}
    >
      <button
        id={buttonId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left transition hover:bg-stone-50/70 dark:hover:bg-zinc-800/40 sm:px-5"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            {icon}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold tabular-nums text-zinc-400 dark:text-zinc-500">
                {step}
              </span>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 sm:text-base">
                {title}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span
            className={`hidden rounded-full px-2.5 py-0.5 text-xs font-medium sm:inline-flex ${
              badgeActive
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60'
                : 'bg-stone-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
            }`}
          >
            {badgeText}
          </span>
          <svg
            className={`h-4 w-4 text-zinc-500 transition-transform duration-200 dark:text-zinc-400 ${
              isOpen ? 'rotate-180' : ''
            }`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className="border-t border-stone-100 px-4 py-4 dark:border-zinc-800 sm:px-5"
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function DailyFiveInOneSection({
  today,
  selectedDate,
  savedLog,
  allDailyLogs,
  onChangeDate,
  onUpdateDraft,
  onExplicitSave,
  onBlurFlush,
  onDeleteDate,
  onLoadSampleData,
}: DailyFiveInOneSectionProps) {
  const dateInputId = useId()
  const morningId = useId()
  const futureId = useId()
  const focusBaseId = useId()
  const emotionId = useId()
  const gratitudeId = useId()

  const [openSections, setOpenSections] = useState<
    Record<AccordionSectionKey, boolean>
  >({
    morningPages: true,
    futureSelf: false,
    focusItems: true,
    emotionReflection: false,
    gratitudeClosing: false,
  })
  const [confirmDeleteDate, setConfirmDeleteDate] = useState<DateString | null>(
    null
  )

  const draft: DailyDraftInput = savedLog
    ? {
        morningPages: savedLog.morningPages,
        futureSelfVisualization: savedLog.futureSelfVisualization,
        focusItems: savedLog.focusItems,
        emotionReflection: savedLog.emotionReflection,
        gratitudeClosing: savedLog.gratitudeClosing,
      }
    : createEmptyDailyDraft(selectedDate)

  const filledSections = countFilledDailySections(draft)
  const focusNamedItems = draft.focusItems.filter(
    (item) => item.text.trim().length > 0
  )
  const focusNamedCount = focusNamedItems.length
  const focusDoneCount = focusNamedItems.filter((item) => item.isDone).length
  const morningWordCount = countWords(draft.morningPages)
  const allOpen = Object.values(openSections).every(Boolean)
  const isViewingToday = selectedDate === today

  function toggleSection(key: AccordionSectionKey) {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  function handleToggleAllSections() {
    const nextValue = !allOpen
    setOpenSections({
      morningPages: nextValue,
      futureSelf: nextValue,
      focusItems: nextValue,
      emotionReflection: nextValue,
      gratitudeClosing: nextValue,
    })
  }

  function updateField<K extends keyof DailyDraftInput>(
    field: K,
    value: DailyDraftInput[K],
    immediate = false
  ) {
    onUpdateDraft(
      selectedDate,
      (prev) => ({
        ...prev,
        [field]: value,
      }),
      immediate
    )
  }

  function handleFocusItemChange(
    order: number,
    patch: { text?: string; isDone?: boolean },
    immediate: boolean
  ) {
    onUpdateDraft(
      selectedDate,
      (prev) => ({
        ...prev,
        focusItems: prev.focusItems.map((item) =>
          item.order === order ? { ...item, ...patch } : item
        ),
      }),
      immediate
    )
  }

  return (
    <div className="space-y-6">
      {/* Bar Tanggal & Ringkasan Harian 5-in-1 */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Jurnal Harian 5-in-1
            </h2>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
              {formatDateLong(selectedDate)}
              {isViewingToday ? ' • Hari Ini' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeDate(addDays(selectedDate, -1))}
              aria-label="Tanggal sebelumnya"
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

            <label htmlFor={dateInputId} className="sr-only">
              Pilih tanggal jurnal harian 5-in-1
            </label>
            <input
              id={dateInputId}
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onChangeDate(e.target.value)
              }}
              className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-zinc-800 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:focus:bg-zinc-900"
            />

            <button
              type="button"
              onClick={() => onChangeDate(addDays(selectedDate, 1))}
              aria-label="Tanggal berikutnya"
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

            {!isViewingToday && (
              <button
                type="button"
                onClick={() => onChangeDate(today)}
                className="h-10 rounded-xl bg-emerald-600 px-3.5 text-xs font-medium text-white transition hover:bg-emerald-700"
              >
                Hari Ini
              </button>
            )}
          </div>
        </div>

        {/* Progress & Kontrol Accordion */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3 dark:bg-zinc-950/60">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Kelengkapan hari ini:{' '}
              <strong className="tabular-nums text-emerald-700 dark:text-emerald-400">
                {filledSections}/5 bagian
              </strong>
            </span>
            <span className="text-zinc-300 dark:text-zinc-700">•</span>
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Fokus selesai:{' '}
              <strong className="tabular-nums text-zinc-900 dark:text-zinc-100">
                {focusDoneCount}/3
              </strong>
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleAllSections}
            className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            {allOpen ? 'Ringkas Semua Bagian' : 'Buka Semua Bagian'}
          </button>
        </div>
      </section>

      {/* Accordion Form 5-in-1 */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onExplicitSave(selectedDate, draft)
        }}
        className="space-y-3"
      >
        {/* 1. Morning Pages */}
        <AccordionItem
          step="01"
          title="Morning Pages"
          subtitle="Aliran pikiran bebas di pagi hari untuk menjernihkan kepala."
          badgeText={
            morningWordCount > 0 ? `${morningWordCount} kata` : 'Belum diisi'
          }
          badgeActive={morningWordCount > 0}
          isOpen={openSections.morningPages}
          onToggle={() => toggleSection('morningPages')}
          icon={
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
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          }
        >
          <label
            htmlFor={morningId}
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Tulis apa pun yang memenuhi pikiranmu saat ini tanpa perlu menghakimi.
          </label>
          <textarea
            id={morningId}
            rows={4}
            value={draft.morningPages}
            onChange={(e) => updateField('morningPages', e.target.value)}
            onBlur={onBlurFlush}
            placeholder="Mis. Bangun dengan pikiran lebih jernih. Hari ini ingin menyelesaikan satu prioritas dulu sebelum membuka pesan masuk..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
          <p className="mt-1.5 text-right text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
            {morningWordCount} kata
          </p>
        </AccordionItem>

        {/* 2. Visualisasi Future Self */}
        <AccordionItem
          step="02"
          title="Visualisasi Future Self"
          subtitle="Gambaran diri yang tenang dan bertumbuh 3–6 bulan ke depan."
          badgeText={
            draft.futureSelfVisualization.trim().length > 0
              ? 'Terisi'
              : 'Belum diisi'
          }
          badgeActive={draft.futureSelfVisualization.trim().length > 0}
          isOpen={openSections.futureSelf}
          onToggle={() => toggleSection('futureSelf')}
          icon={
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
              <circle cx="12" cy="12" r="10" />
              <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
            </svg>
          }
        >
          <label
            htmlFor={futureId}
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Bagaimana versi dirimu di masa depan bersikap dan merespons tantangan hari ini?
          </label>
          <textarea
            id={futureId}
            rows={3}
            value={draft.futureSelfVisualization}
            onChange={(e) =>
              updateField('futureSelfVisualization', e.target.value)
            }
            onBlur={onBlurFlush}
            placeholder="Mis. Diriku 6 bulan lagi lebih tenang, konsisten mencatat progres, dan berani menjaga batasan energi..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </AccordionItem>

        {/* 3. 3 Fokus Utama + Checklist */}
        <AccordionItem
          step="03"
          title="3 Fokus Utama + Checklist"
          subtitle="Tiga prioritas paling bermakna untuk dituntaskan hari ini."
          badgeText={
            focusNamedCount > 0 || focusDoneCount > 0
              ? `${focusDoneCount}/3 selesai`
              : 'Belum diisi'
          }
          badgeActive={focusDoneCount > 0 || focusNamedCount > 0}
          isOpen={openSections.focusItems}
          onToggle={() => toggleSection('focusItems')}
          icon={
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
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
          }
        >
          <div className="space-y-2.5">
            {draft.focusItems.map((item) => {
              const checkboxId = `${focusBaseId}-check-${item.order}`
              const inputId = `${focusBaseId}-text-${item.order}`

              return (
                <div
                  key={item.order}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 transition ${
                    item.isDone
                      ? 'border-emerald-200/90 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                      : 'border-stone-200/80 bg-stone-50/50 dark:border-zinc-800 dark:bg-zinc-950/50'
                  }`}
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={item.isDone}
                    aria-label={`Tandai fokus utama ${item.order} selesai`}
                    onChange={(e) =>
                      handleFocusItemChange(
                        item.order,
                        { isDone: e.target.checked },
                        true
                      )
                    }
                    className="h-5 w-5 shrink-0 cursor-pointer rounded-md border-stone-300 text-emerald-600 accent-emerald-600 focus:ring-2 focus:ring-emerald-500/30 dark:border-zinc-600 dark:bg-zinc-800"
                  />
                  <span className="w-5 shrink-0 text-xs font-semibold tabular-nums text-zinc-400 dark:text-zinc-500">
                    #{item.order}
                  </span>
                  <label htmlFor={inputId} className="sr-only">
                    Fokus utama {item.order}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    value={item.text}
                    onChange={(e) =>
                      handleFocusItemChange(
                        item.order,
                        { text: e.target.value },
                        false
                      )
                    }
                    onBlur={onBlurFlush}
                    placeholder={`Fokus utama #${item.order} hari ini...`}
                    className={`w-full bg-transparent text-sm placeholder:text-zinc-400 focus:outline-none dark:placeholder:text-zinc-500 ${
                      item.isDone
                        ? 'text-zinc-500 line-through dark:text-zinc-400'
                        : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  />
                </div>
              )
            })}
          </div>
          <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            Centang setiap fokus saat tuntas — progres otomatis tersinkron ke ringkasan harian.
          </p>
        </AccordionItem>

        {/* 4. Refleksi Emosi & Shadow Work */}
        <AccordionItem
          step="04"
          title="Refleksi Emosi & Shadow Work"
          subtitle="Kenali emosi yang muncul, pemicu batin, dan respons yang lebih sadar."
          badgeText={
            draft.emotionReflection.trim().length > 0
              ? 'Terisi'
              : 'Belum diisi'
          }
          badgeActive={draft.emotionReflection.trim().length > 0}
          isOpen={openSections.emotionReflection}
          onToggle={() => toggleSection('emotionReflection')}
          icon={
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
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
          }
        >
          <label
            htmlFor={emotionId}
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Emosi apa yang paling kuat terasa hari ini, bagian diri mana yang terpicu, dan apa yang ingin kamu pahami darinya?
          </label>
          <textarea
            id={emotionId}
            rows={3}
            value={draft.emotionReflection}
            onChange={(e) =>
              updateField('emotionReflection', e.target.value)
            }
            onBlur={onBlurFlush}
            placeholder="Mis. Sempat cemas soal tenggat waktu karena takut mengecewakan tim, tapi mereda setelah tugas dipecah jadi langkah kecil..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </AccordionItem>

        {/* 5. Syukur & Penutup Hari */}
        <AccordionItem
          step="05"
          title="Syukur & Penutup Hari"
          subtitle="Catat hal-hal yang disyukuri dan kalimat penutup sebelum beristirahat."
          badgeText={
            draft.gratitudeClosing.trim().length > 0
              ? 'Terisi'
              : 'Belum diisi'
          }
          badgeActive={draft.gratitudeClosing.trim().length > 0}
          isOpen={openSections.gratitudeClosing}
          onToggle={() => toggleSection('gratitudeClosing')}
          icon={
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
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          }
        >
          <label
            htmlFor={gratitudeId}
            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Tiga hal kecil yang patut disyukuri hari ini dan satu pelajaran yang ingin dibawa esok hari.
          </label>
          <textarea
            id={gratitudeId}
            rows={3}
            value={draft.gratitudeClosing}
            onChange={(e) =>
              updateField('gratitudeClosing', e.target.value)
            }
            onBlur={onBlurFlush}
            placeholder="Mis. Bersyukur atas rekan yang kooperatif, waktu istirahat yang cukup, dan progres kecil yang tetap jalan..."
            className="mt-2 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </AccordionItem>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-5 py-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Perubahan tersimpan otomatis di perangkat, atau klik simpan untuk konfirmasi.
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 dark:focus:ring-offset-zinc-900"
          >
            Simpan Jurnal 5-in-1
          </button>
        </div>
      </form>

      {/* Arsip Jurnal Harian 5-in-1 */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Riwayat Jurnal Harian 5-in-1
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Klik tanggal mana saja untuk meninjau atau memperbarui catatan 5-in-1.
            </p>
          </div>
          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium tabular-nums text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {allDailyLogs.length} hari tercatat
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {allDailyLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-6 text-center dark:border-zinc-700 dark:bg-zinc-950/50">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                Belum ada catatan harian 5-in-1 tersimpan.
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                Mulai isi salah satu bagian accordion di atas, atau muat contoh data demo untuk melihat struktur refleksi lengkap.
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
            allDailyLogs.map((log) => {
              const sectionsCount = countFilledDailySections(log)
              const namedFocus = log.focusItems.filter(
                (f) => f.text.trim().length > 0
              )
              const doneFocus = namedFocus.filter((f) => f.isDone).length
              const totalFocus = namedFocus.length
              const isSelected = log.date === selectedDate
              const isConfirming = confirmDeleteDate === log.date
              const previewText =
                log.morningPages.trim() ||
                log.gratitudeClosing.trim() ||
                log.emotionReflection.trim() ||
                log.futureSelfVisualization.trim()

              return (
                <article
                  key={log.id}
                  className={`rounded-xl border p-3.5 transition ${
                    isSelected
                      ? 'border-emerald-300 bg-emerald-50/30 dark:border-emerald-800/70 dark:bg-emerald-950/20'
                      : 'border-stone-200/80 bg-stone-50/40 dark:border-zinc-800 dark:bg-zinc-950/40'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {formatDateLong(log.date)}
                      </span>
                      {log.date === today && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                          Hari Ini
                        </span>
                      )}
                      {isSelected && (
                        <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900">
                          Sedang Dibuka
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-zinc-600 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700">
                        {sectionsCount}/5 bagian
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium tabular-nums text-zinc-600 ring-1 ring-stone-200 dark:bg-zinc-900 dark:text-zinc-300 dark:ring-zinc-700">
                        {doneFocus}/{Math.max(totalFocus, 3)} fokus
                      </span>

                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => onChangeDate(log.date)}
                          className="rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-50 dark:bg-zinc-900 dark:text-emerald-400 dark:ring-emerald-800/70 dark:hover:bg-emerald-950/50"
                        >
                          Buka {formatDateShort(log.date)}
                        </button>
                      )}

                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteDate(log.date)
                              setConfirmDeleteDate(null)
                            }}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700"
                          >
                            Yakin hapus?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDate(null)}
                            className="rounded-lg border border-stone-200 bg-white px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDate(log.date)}
                          className="rounded-lg px-2 py-1 text-xs text-zinc-500 transition hover:bg-rose-50 hover:text-rose-700 dark:text-zinc-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>

                  {previewText && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {previewText}
                    </p>
                  )}
                </article>
              )
            })
          )}
        </div>
      </section>
    </div>
  )
}
