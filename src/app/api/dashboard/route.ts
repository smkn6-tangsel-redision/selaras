// =============================================================================
// REST API — Dashboard Read-Only Summary Aggregation
// Endpoint: /api/dashboard (?days=180|365)
// =============================================================================

import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { addDays, getLastNDates, getTodayDateString } from '@/lib/dates'
import { toCharacterScoreMap } from '@/lib/validators/character-mindfulness'
import type {
  DashboardSummary,
  HeatmapDay,
  HeatmapModule,
  MoodLevel,
  RecentDailyNotePreview,
} from '@/types'

const dashboardQuerySchema = z.object({
  days: z.enum(['180', '365']).default('180'),
})

function toModuleLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (count === 1) return 1
  if (count <= 3) return 2
  if (count <= 5) return 3
  return 4
}

function toCombinedLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (count <= 3) return 1
  if (count <= 6) return 2
  if (count <= 8) return 3
  return 4
}

function incrementCount(map: Map<string, number>, date: string, by = 1) {
  map.set(date, (map.get(date) ?? 0) + by)
}

function excerptOf(text: string, maxLen = 120): string {
  const cleaned = text.replace(/\s+/g, ' ').trim()
  if (cleaned.length <= maxLen) return cleaned
  return `${cleaned.slice(0, maxLen - 1).trimEnd()}…`
}

export async function GET(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const { searchParams } = new URL(request.url)
    const queryParsed = dashboardQuerySchema.safeParse({
      days: searchParams.get('days') || undefined,
    })

    if (!queryParsed.success) {
      return apiError.validation({ days: ['Parameter days hanya menerima 180 atau 365.'] })
    }

    const daysCount = Number(queryParsed.data.days)
    const today = getTodayDateString()
    const heatmapDates = getLastNDates(daysCount, today)
    const startDate = heatmapDates[0]
    const last7 = getLastNDates(7, today)
    const last14 = getLastNDates(14, today)

    const [
      activeAtomicHabits,
      atomicLogsInRange,
      charHabitLogsInRange,
      morningIntentionsInRange,
      batteryLogsInRange,
      activeCompass,
      profLogsInRange,
      codingProjects,
      codingNotesInRange,
      bugLogsInRange,
      selfGrowthLogsInRange,
      periodicReflections,
      activeButterflyChallenge,
      butterflyLogsInRange,
      latestSnapshot,
    ] = await Promise.all([
      prisma.atomicHabit.findMany({
        where: { userId, isArchived: false },
        select: { id: true },
      }),
      prisma.atomicHabitLog.findMany({
        where: { userId, completed: true, date: { gte: startDate, lte: today } },
        select: { habitId: true, date: true },
      }),
      prisma.characterHabitLog.findMany({
        where: { userId, completed: true, date: { gte: startDate, lte: today } },
        select: { trait: true, date: true, actionNote: true },
      }),
      prisma.morningIntention.findMany({
        where: { userId, date: { gte: startDate, lte: today } },
        select: { date: true, quoteOrPrinciple: true, morningNote: true },
        orderBy: { date: 'desc' },
      }),
      prisma.socialBatteryLog.findMany({
        where: { userId, date: { gte: startDate, lte: today } },
        select: { date: true, batteryLevel: true, mood: true, note: true, energyGainers: true },
        orderBy: { date: 'desc' },
      }),
      prisma.professionalCompass.findFirst({
        where: { userId, isActive: true },
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          title: true,
          startDate: true,
          endDate: true,
          technicalSkills: true,
          workAttitudes: true,
        },
      }),
      prisma.professionalDailyLog.findMany({
        where: { userId, date: { gte: startDate, lte: today } },
        select: { date: true, mood: true, learnedToday: true, smallWin: true },
        orderBy: { date: 'desc' },
      }),
      prisma.codingProject.findMany({
        where: { userId },
        select: {
          id: true,
          title: true,
          status: true,
          progress: true,
          techStack: true,
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.codingProjectNote.findMany({
        where: { userId, date: { gte: startDate, lte: today } },
        select: { date: true, content: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.bugLog.findMany({
        where: { userId, date: { gte: startDate, lte: today } },
        select: { date: true, title: true, solution: true, errorMessage: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.selfGrowthDailyLog.findMany({
        where: { userId, date: { gte: startDate, lte: today } },
        select: {
          date: true,
          morningPages: true,
          gratitudeClosing: true,
          focusItems: {
            select: { id: true, order: true, text: true, isDone: true },
            orderBy: { order: 'asc' },
          },
        },
        orderBy: { date: 'desc' },
      }),
      prisma.periodicReflection.findMany({
        where: { userId },
        select: { periodType: true, periodKey: true, nextPeriodTarget: true },
        orderBy: { periodKey: 'desc' },
      }),
      prisma.socialButterflyChallenge.findFirst({
        where: { userId, isActive: true },
        orderBy: { updatedAt: 'desc' },
        include: {
          logs: {
            select: {
              date: true,
              greetFirst: true,
              askOpenQuestion: true,
              activeListening: true,
              stayCalmEnergy: true,
            },
          },
        },
      }),
      prisma.socialButterflyLog.findMany({
        where: {
          challenge: { userId },
          date: { gte: startDate, lte: today },
        },
        select: {
          date: true,
          greetFirst: true,
          askOpenQuestion: true,
          activeListening: true,
          stayCalmEnergy: true,
        },
      }),
      prisma.characterSnapshot.findFirst({
        where: { userId },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: {
          scores: { select: { trait: true, score: true } },
        },
      }),
    ])

    // Index cepat per tanggal
    const activeHabitIdSet = new Set(activeAtomicHabits.map((h) => h.id))
    const batteryByDate = new Map(batteryLogsInRange.map((b) => [b.date, b]))
    const profByDate = new Map(profLogsInRange.map((p) => [p.date, p]))
    const todaySelfGrowth = selfGrowthLogsInRange.find((s) => s.date === today)

    const todayAtomicDone = new Set(
      atomicLogsInRange
        .filter((l) => l.date === today && activeHabitIdSet.has(l.habitId))
        .map((l) => l.habitId)
    ).size
    const atomicHabitsTotal = activeAtomicHabits.length

    const todayCharDone = new Set(
      charHabitLogsInRange.filter((l) => l.date === today).map((l) => l.trait)
    ).size

    const todayBattery = batteryByDate.get(today)
    const todayMood: MoodLevel | null =
      todayBattery?.mood ?? profByDate.get(today)?.mood ?? null

    // Coding progress
    const totalProjects = codingProjects.length
    const completedProjects = codingProjects.filter((p) => p.status === 'COMPLETED').length
    const averageProgressPercent =
      totalProjects === 0
        ? 0
        : Math.round(
            codingProjects.reduce((sum, p) => sum + p.progress, 0) / totalProjects
          )
    const activeProjects = codingProjects
      .filter((p) => p.status !== 'COMPLETED')
      .slice(0, 5)

    // Periodic targets terbaru
    const latestWeekly = periodicReflections.find((r) => r.periodType === 'WEEKLY')
    const latestMonthly = periodicReflections.find((r) => r.periodType === 'MONTHLY')

    // Social Butterfly summary (deduplikasi per tanggal dalam jendela 30 hari)
    let socialButterflySummary: DashboardSummary['socialButterflySummary'] = null
    if (activeButterflyChallenge) {
      const challengeWindowDates = new Set(
        Array.from({ length: 30 }, (_, idx) =>
          addDays(activeButterflyChallenge.startDate, idx)
        )
      )
      const dedupedByDate = new Map(
        activeButterflyChallenge.logs
          .filter((l) => challengeWindowDates.has(l.date))
          .map((l) => [l.date, l])
      )
      let totalChecked = 0
      let daysCompleted = 0
      for (const l of dedupedByDate.values()) {
        const count =
          (l.greetFirst ? 1 : 0) +
          (l.askOpenQuestion ? 1 : 0) +
          (l.activeListening ? 1 : 0) +
          (l.stayCalmEnergy ? 1 : 0)
        totalChecked += count
        if (count > 0) daysCompleted += 1
      }
      socialButterflySummary = {
        challengeId: activeButterflyChallenge.id,
        title: activeButterflyChallenge.title,
        startDate: activeButterflyChallenge.startDate,
        endDate: activeButterflyChallenge.endDate,
        daysCompleted,
        totalDays: 30,
        successRatePercent: Math.round((totalChecked / (30 * 4)) * 100),
      }
    }

    // 5 Heatmaps (count & level 0–4)
    const codingCounts = new Map<string, number>()
    for (const n of codingNotesInRange) incrementCount(codingCounts, n.date)
    for (const b of bugLogsInRange) incrementCount(codingCounts, b.date)

    const mindfulnessCounts = new Map<string, number>()
    for (const m of morningIntentionsInRange) incrementCount(mindfulnessCounts, m.date)
    for (const c of charHabitLogsInRange) incrementCount(mindfulnessCounts, c.date)

    const habitsCounts = new Map<string, number>()
    for (const a of atomicLogsInRange) incrementCount(habitsCounts, a.date)
    for (const b of batteryLogsInRange) incrementCount(habitsCounts, b.date)
    for (const s of butterflyLogsInRange) {
      const checked =
        (s.greetFirst ? 1 : 0) +
        (s.askOpenQuestion ? 1 : 0) +
        (s.activeListening ? 1 : 0) +
        (s.stayCalmEnergy ? 1 : 0)
      if (checked > 0) incrementCount(habitsCounts, s.date, checked)
    }

    const profSgCounts = new Map<string, number>()
    for (const p of profLogsInRange) incrementCount(profSgCounts, p.date)
    for (const s of selfGrowthLogsInRange) incrementCount(profSgCounts, s.date)

    const heatmaps: Record<HeatmapModule, HeatmapDay[]> = {
      combined: [],
      coding: [],
      mindfulness: [],
      habits: [],
      professional_selfgrowth: [],
    }

    for (const date of heatmapDates) {
      const cCount = codingCounts.get(date) ?? 0
      const mCount = mindfulnessCounts.get(date) ?? 0
      const hCount = habitsCounts.get(date) ?? 0
      const pCount = profSgCounts.get(date) ?? 0
      const total = cCount + mCount + hCount + pCount

      heatmaps.coding.push({ date, count: cCount, level: toModuleLevel(cCount) })
      heatmaps.mindfulness.push({ date, count: mCount, level: toModuleLevel(mCount) })
      heatmaps.habits.push({ date, count: hCount, level: toModuleLevel(hCount) })
      heatmaps.professional_selfgrowth.push({
        date,
        count: pCount,
        level: toModuleLevel(pCount),
      })
      heatmaps.combined.push({ date, count: total, level: toCombinedLevel(total) })
    }

    // Mood strip 7 hari & battery trend 14 hari
    const moodStrip7Days = last7.map((date) => ({
      date,
      mood: batteryByDate.get(date)?.mood ?? profByDate.get(date)?.mood ?? null,
    }))

    const batteryTrend14Days = last14.map((date) => {
      const entry = batteryByDate.get(date)
      return {
        date,
        batteryLevel: entry?.batteryLevel ?? null,
        mood: entry?.mood ?? profByDate.get(date)?.mood ?? null,
      }
    })

    // Recent notes (maksimal 6 catatan terbaru lintas modul)
    const candidateNotes: RecentDailyNotePreview[] = []
    if (codingNotesInRange[0]) {
      candidateNotes.push({
        date: codingNotesInRange[0].date,
        source: 'coding',
        title: 'Catatan Proyek Koding',
        excerpt: excerptOf(codingNotesInRange[0].content),
      })
    }
    if (bugLogsInRange[0]) {
      candidateNotes.push({
        date: bugLogsInRange[0].date,
        source: 'coding',
        title: bugLogsInRange[0].title,
        excerpt: excerptOf(bugLogsInRange[0].solution || bugLogsInRange[0].errorMessage),
      })
    }
    if (morningIntentionsInRange[0]) {
      candidateNotes.push({
        date: morningIntentionsInRange[0].date,
        source: 'mindfulness',
        title: 'Niat Pagi',
        excerpt: excerptOf(
          morningIntentionsInRange[0].morningNote ||
            morningIntentionsInRange[0].quoteOrPrinciple
        ),
      })
    }
    if (batteryLogsInRange[0]) {
      candidateNotes.push({
        date: batteryLogsInRange[0].date,
        source: 'habits',
        title: `Social Battery ${batteryLogsInRange[0].batteryLevel}%`,
        excerpt: excerptOf(
          batteryLogsInRange[0].note || batteryLogsInRange[0].energyGainers
        ),
      })
    }
    if (profLogsInRange[0]) {
      candidateNotes.push({
        date: profLogsInRange[0].date,
        source: 'professional_selfgrowth',
        title: 'Jurnal Profesional',
        excerpt: excerptOf(
          profLogsInRange[0].smallWin || profLogsInRange[0].learnedToday
        ),
      })
    }
    if (selfGrowthLogsInRange[0]) {
      candidateNotes.push({
        date: selfGrowthLogsInRange[0].date,
        source: 'professional_selfgrowth',
        title: 'Refleksi 5-in-1',
        excerpt: excerptOf(
          selfGrowthLogsInRange[0].gratitudeClosing ||
            selfGrowthLogsInRange[0].morningPages
        ),
      })
    }

    const recentNotes = candidateNotes
      .filter((n) => n.excerpt.length > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6)

    const summary: DashboardSummary = {
      today,
      todayProgress: {
        atomicHabitsCompleted: todayAtomicDone,
        atomicHabitsTotal,
        atomicHabitsPercent:
          atomicHabitsTotal === 0
            ? 0
            : Math.round((todayAtomicDone / atomicHabitsTotal) * 100),
        characterHabitsCompleted: todayCharDone,
        characterHabitsTotal: 9,
        characterHabitsPercent: Math.round((todayCharDone / 9) * 100),
        mood: todayMood,
        socialBattery: todayBattery?.batteryLevel ?? null,
      },
      activeCompass,
      codingProgress: {
        totalProjects,
        completedProjects,
        averageProgressPercent,
        activeProjects,
      },
      todayFocusItems: todaySelfGrowth?.focusItems ?? [],
      periodicTargets: {
        nextWeekTarget: latestWeekly?.nextPeriodTarget || null,
        nextMonthTarget: latestMonthly?.nextPeriodTarget || null,
      },
      socialButterflySummary,
      heatmaps,
      moodStrip7Days,
      batteryTrend14Days,
      recentNotes,
      latestCharacterSnapshot: latestSnapshot
        ? {
            id: latestSnapshot.id,
            label: latestSnapshot.label,
            date: latestSnapshot.date,
            note: latestSnapshot.note,
            scores: toCharacterScoreMap(latestSnapshot.scores),
            createdAt: latestSnapshot.createdAt.toISOString(),
          }
        : null,
    }

    return ok(summary)
  } catch (error) {
    console.error('[GET /api/dashboard]', error)
    return apiError.internal()
  }
}
