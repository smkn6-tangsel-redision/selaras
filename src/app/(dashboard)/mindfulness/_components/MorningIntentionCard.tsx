'use client'

import { useId, useState, type FormEvent } from 'react'
import type { DateString, MorningIntention } from '@/types'
import { QUOTE_PRESETS, formatDateShort } from '../_lib/mindfulness-storage'

interface MorningIntentionCardProps {
  selectedDate: DateString
  isToday: boolean
  savedIntention: MorningIntention | null
  isSaving: boolean
  onSave: (input: {
    quoteOrPrinciple: string
    morningNote: string
    concreteApplication: string
  }) => void
}

export function MorningIntentionCard({
  selectedDate,
  isToday,
  savedIntention,
  isSaving,
  onSave,
}: MorningIntentionCardProps) {
  const quoteId = useId()
  const noteId = useId()
  const appId = useId()

  const [quoteOrPrinciple, setQuoteOrPrinciple] = useState(
    savedIntention?.quoteOrPrinciple ?? ''
  )
  const [morningNote, setMorningNote] = useState(
    savedIntention?.morningNote ?? ''
  )
  const [concreteApplication, setConcreteApplication] = useState(
    savedIntention?.concreteApplication ?? ''
  )
  const [showPresets, setShowPresets] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const hasSavedRecord = savedIntention !== null
  const isDirty =
    quoteOrPrinciple.trim() !== (savedIntention?.quoteOrPrinciple ?? '') ||
    morningNote.trim() !== (savedIntention?.morningNote ?? '') ||
    concreteApplication.trim() !== (savedIntention?.concreteApplication ?? '')

  const hasAnyInput =
    quoteOrPrinciple.trim().length > 0 ||
    morningNote.trim().length > 0 ||
    concreteApplication.trim().length > 0

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasAnyInput) {
      setValidationError(
        'Isi minimal satu bagian (kutipan/prinsip, niat pagi, atau aplikasi nyata) sebelum menyimpan.'
      )
      return
    }
    setValidationError(null)
    onSave({
      quoteOrPrinciple,
      morningNote,
      concreteApplication,
    })
  }

  function handleResetChanges() {
    setQuoteOrPrinciple(savedIntention?.quoteOrPrinciple ?? '')
    setMorningNote(savedIntention?.morningNote ?? '')
    setConcreteApplication(savedIntention?.concreteApplication ?? '')
    setValidationError(null)
  }

  return (
    <section
      aria-labelledby={`${quoteId}-heading`}
      className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4 dark:border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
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
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" />
                <path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" />
                <path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" />
                <path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" />
                <path d="m19.07 4.93-1.41 1.41" />
              </svg>
            </span>
            <h2
              id={`${quoteId}-heading`}
              className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-lg"
            >
              Morning Intention
            </h2>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Tetapkan prinsip, niat pagi, dan langkah konkret untuk{' '}
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              {isToday ? 'hari ini' : formatDateShort(selectedDate)}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSaving ? (
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60">
              Menyimpan...
            </span>
          ) : isDirty ? (
            <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800/60">
              Belum disimpan
            </span>
          ) : hasSavedRecord ? (
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60">
              Tersimpan
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              Belum diisi
            </span>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={quoteId}
              className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Kutipan atau Prinsip Harian
            </label>
            <button
              type="button"
              onClick={() => setShowPresets((prev) => !prev)}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
            >
              {showPresets ? 'Tutup inspirasi' : 'Pilih inspirasi prinsip'}
            </button>
          </div>

          {showPresets && (
            <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-stone-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
              {QUOTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setQuoteOrPrinciple(preset)
                    setValidationError(null)
                    setShowPresets(false)
                  }}
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-left text-xs text-zinc-700 transition hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40"
                >
                  “{preset}”
                </button>
              ))}
            </div>
          )}

          <input
            id={quoteId}
            type="text"
            maxLength={1000}
            value={quoteOrPrinciple}
            onChange={(e) => {
              setQuoteOrPrinciple(e.target.value)
              if (validationError) setValidationError(null)
            }}
            placeholder="Mis. Tenang dalam merespons adalah bentuk kekuatan yang paling tahan lama."
            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        <div>
          <label
            htmlFor={noteId}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Niat Pagi
          </label>
          <textarea
            id={noteId}
            rows={3}
            maxLength={5000}
            value={morningNote}
            onChange={(e) => {
              setMorningNote(e.target.value)
              if (validationError) setValidationError(null)
            }}
            placeholder="Sikap batin apa yang ingin dijaga sepanjang hari ini?"
            className="mt-1.5 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        <div>
          <label
            htmlFor={appId}
            className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
          >
            Aplikasi Nyata
          </label>
          <textarea
            id={appId}
            rows={2}
            maxLength={5000}
            value={concreteApplication}
            onChange={(e) => {
              setConcreteApplication(e.target.value)
              if (validationError) setValidationError(null)
            }}
            placeholder="Langkah konkret apa yang bisa membuktikan niat pagi ini hari ini?"
            className="mt-1.5 w-full resize-y rounded-xl border border-stone-200 bg-stone-50/50 px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-900"
          />
        </div>

        {validationError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {validationError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Data tersimpan ke server per tanggal ({selectedDate}).
          </p>
          <div className="flex items-center gap-2">
            {isDirty && !isSaving && (
              <button
                type="button"
                onClick={handleResetChanges}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-sm font-medium text-zinc-700 transition hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Batalkan
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-600 dark:hover:bg-emerald-500 dark:focus:ring-offset-zinc-900"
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
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
              {isSaving ? 'Menyimpan...' : 'Simpan Niat Pagi'}
            </button>
          </div>
        </div>
      </form>
    </section>
  )
}
