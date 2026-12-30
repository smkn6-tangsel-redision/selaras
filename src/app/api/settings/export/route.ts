// =============================================================================
// REST API — Export Data JSON (ExportPayload v1.0)
// Endpoint: /api/settings/export
// =============================================================================

import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { toCharacterScoreMap } from '@/lib/validators/character-mindfulness'
import type { ExportPayload } from '@/types'

export async function GET() {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  try {
    const [
      settingsRow,
      compasses,
      profDailyLogs,
      achievements,
      selfGrowthLogs,
      periodicReflections,
      codingProjects,
      tags,
      bugLogs,
      butterflyChallenges,
      atomicHabits,
      atomicHabitLogs,
      socialBatteryLogs,
      characterSnapshots,
      morningIntentions,
      characterHabitLogs,
    ] = await Promise.all([
      prisma.userSettings.upsert({
        where: { userId },
        update: {},
        create: { userId },
      }),
      prisma.professionalCompass.findMany({
        where: { userId },
        orderBy: { startDate: 'desc' },
      }),
      prisma.professionalDailyLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
      }),
      prisma.portfolioAchievement.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
      }),
      prisma.selfGrowthDailyLog.findMany({
        where: { userId },
        include: {
          focusItems: { orderBy: { order: 'asc' } },
        },
        orderBy: { date: 'desc' },
      }),
      prisma.periodicReflection.findMany({
        where: { userId },
        orderBy: [{ periodType: 'asc' }, { periodKey: 'desc' }],
      }),
      prisma.codingProject.findMany({
        where: { userId },
        include: {
          notes: {
            where: { userId },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.tag.findMany({
        where: { userId },
        orderBy: { name: 'asc' },
      }),
      prisma.bugLog.findMany({
        where: { userId },
        include: {
          tags: {
            include: { tag: { select: { name: true } } },
          },
        },
        orderBy: { date: 'desc' },
      }),
      prisma.socialButterflyChallenge.findMany({
        where: { userId },
        include: {
          logs: { orderBy: { date: 'asc' } },
        },
        orderBy: { startDate: 'desc' },
      }),
      prisma.atomicHabit.findMany({
        where: { userId },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.atomicHabitLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
      }),
      prisma.socialBatteryLog.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
      }),
      prisma.characterSnapshot.findMany({
        where: { userId },
        include: {
          scores: { select: { trait: true, score: true } },
        },
        orderBy: { date: 'desc' },
      }),
      prisma.morningIntention.findMany({
        where: { userId },
        orderBy: { date: 'desc' },
      }),
      prisma.characterHabitLog.findMany({
        where: { userId },
        orderBy: [{ date: 'desc' }, { trait: 'asc' }],
      }),
    ])

    const payload: ExportPayload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      settings: {
        theme: settingsRow.theme,
        enabledModules: {
          professional: settingsRow.modProfessional,
          selfGrowth: settingsRow.modSelfGrowth,
          coding: settingsRow.modCoding,
          habits: settingsRow.modHabits,
          character: settingsRow.modCharacter,
          mindfulness: settingsRow.modMindfulness,
        },
      },
      professional: {
        compasses: compasses.map((c) => ({
          id: c.id,
          title: c.title,
          startDate: c.startDate,
          endDate: c.endDate,
          isActive: c.isActive,
          technicalSkills: c.technicalSkills,
          workAttitudes: c.workAttitudes,
          initialFears: c.initialFears,
          closingLetter: c.closingLetter,
        })),
        dailyLogs: profDailyLogs.map((l) => ({
          id: l.id,
          date: l.date,
          energyLevel: l.energyLevel,
          mood: l.mood,
          learnedToday: l.learnedToday,
          smallWin: l.smallWin,
          hardMoment: l.hardMoment,
          improvementTomorrow: l.improvementTomorrow,
        })),
        achievements: achievements.map((a) => ({
          id: a.id,
          title: a.title,
          roleOrContext: a.roleOrContext,
          date: a.date,
          skillsUsed: a.skillsUsed,
          measurableResult: a.measurableResult,
          link: a.link,
        })),
      },
      selfGrowth: {
        dailyLogs: selfGrowthLogs.map((l) => ({
          id: l.id,
          date: l.date,
          morningPages: l.morningPages,
          futureSelfVisualization: l.futureSelfVisualization,
          focusItems: l.focusItems.map((fi) => ({
            id: fi.id,
            order: fi.order,
            text: fi.text,
            isDone: fi.isDone,
          })),
          emotionReflection: l.emotionReflection,
          gratitudeClosing: l.gratitudeClosing,
        })),
        periodicReflections: periodicReflections.map((r) => ({
          id: r.id,
          periodType: r.periodType,
          periodKey: r.periodKey,
          growthSummary: r.growthSummary,
          emotionalLessons: r.emotionalLessons,
          skillProgress: r.skillProgress,
          nextPeriodTarget: r.nextPeriodTarget,
        })),
      },
      coding: {
        projects: codingProjects.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          techStack: p.techStack,
          status: p.status,
          progress: p.progress,
          repoUrl: p.repoUrl,
          demoUrl: p.demoUrl,
          targetDate: p.targetDate,
          notes: p.notes.map((n) => ({
            id: n.id,
            projectId: n.projectId,
            date: n.date,
            content: n.content,
          })),
        })),
        tags: tags.map((t) => ({
          id: t.id,
          name: t.name,
          color: t.color,
        })),
        bugLogs: bugLogs.map((b) => ({
          id: b.id,
          projectId: b.projectId,
          date: b.date,
          title: b.title,
          errorMessage: b.errorMessage,
          rootCause: b.rootCause,
          solution: b.solution,
          codeSnippet: b.codeSnippet,
          codeLanguage: b.codeLanguage,
          tagNames: b.tags.map((bt) => bt.tag.name),
        })),
      },
      habits: {
        socialButterflyChallenges: butterflyChallenges.map((c) => ({
          id: c.id,
          title: c.title,
          startDate: c.startDate,
          endDate: c.endDate,
          isActive: c.isActive,
          logs: c.logs.map((l) => ({
            id: l.id,
            challengeId: l.challengeId,
            date: l.date,
            greetFirst: l.greetFirst,
            askOpenQuestion: l.askOpenQuestion,
            activeListening: l.activeListening,
            stayCalmEnergy: l.stayCalmEnergy,
            note: l.note,
          })),
        })),
        atomicHabits: atomicHabits.map((h) => ({
          id: h.id,
          name: h.name,
          description: h.description,
          category: h.category,
          color: h.color,
          sortOrder: h.sortOrder,
          isArchived: h.isArchived,
        })),
        atomicHabitLogs: atomicHabitLogs.map((l) => ({
          id: l.id,
          habitId: l.habitId,
          date: l.date,
          completed: l.completed,
          note: l.note,
        })),
        socialBatteryLogs: socialBatteryLogs.map((l) => ({
          id: l.id,
          date: l.date,
          batteryLevel: l.batteryLevel,
          mood: l.mood,
          energyDrainers: l.energyDrainers,
          energyGainers: l.energyGainers,
          boundaryKept: l.boundaryKept,
          note: l.note,
        })),
      },
      character: {
        snapshots: characterSnapshots.map((s) => ({
          id: s.id,
          label: s.label,
          date: s.date,
          note: s.note,
          scores: toCharacterScoreMap(s.scores),
        })),
      },
      mindfulness: {
        morningIntentions: morningIntentions.map((m) => ({
          id: m.id,
          date: m.date,
          quoteOrPrinciple: m.quoteOrPrinciple,
          morningNote: m.morningNote,
          concreteApplication: m.concreteApplication,
        })),
        characterHabitLogs: characterHabitLogs.map((l) => ({
          id: l.id,
          date: l.date,
          trait: l.trait,
          completed: l.completed,
          actionNote: l.actionNote,
        })),
      },
    }

    return ok(payload)
  } catch (error) {
    console.error('[GET /api/settings/export]', error)
    return apiError.internal()
  }
}
