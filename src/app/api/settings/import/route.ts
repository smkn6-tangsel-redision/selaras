// =============================================================================
// REST API — Import Data JSON (ExportPayload v1.0, Transactional & Tenant-Safe)
// Endpoint: /api/settings/import
// Seluruh record dibuat ulang dengan ID baru milik userId session sehingga
// tidak mungkin menimpa atau bentrok dengan ID milik user lain.
// =============================================================================

import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { requireUserId } from '@/lib/auth'
import { apiError, ok } from '@/lib/api-response'
import { ALL_CHARACTER_TRAITS } from '@/lib/validators/character-mindfulness'
import { exportPayloadSchema } from '@/lib/validators/settings'

function dedupeBy<T>(items: T[], getKey: (item: T) => string): T[] {
  const seen = new Map<string, T>()
  for (const item of items) {
    seen.set(getKey(item), item)
  }
  return Array.from(seen.values())
}

export async function POST(request: Request) {
  const { userId, errorResponse } = await requireUserId()
  if (errorResponse) return errorResponse

  let rawBody: unknown
  try {
    rawBody = await request.json()
  } catch {
    return apiError.badRequest('Body JSON tidak valid.')
  }

  const parsed = exportPayloadSchema.safeParse(rawBody)
  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error)
    return apiError.validation(
      flattened.fieldErrors,
      'Struktur file backup ExportPayload v1.0 tidak valid.'
    )
  }

  const payload = parsed.data

  try {
    const importedCounts = await prisma.$transaction(
      async (tx) => {
        // 1. Settings
        await tx.userSettings.upsert({
          where: { userId },
          update: {
            theme: payload.settings.theme,
            modProfessional: payload.settings.enabledModules.professional,
            modSelfGrowth: payload.settings.enabledModules.selfGrowth,
            modCoding: payload.settings.enabledModules.coding,
            modHabits: payload.settings.enabledModules.habits,
            modCharacter: payload.settings.enabledModules.character,
            modMindfulness: payload.settings.enabledModules.mindfulness,
          },
          create: {
            userId,
            theme: payload.settings.theme,
            modProfessional: payload.settings.enabledModules.professional,
            modSelfGrowth: payload.settings.enabledModules.selfGrowth,
            modCoding: payload.settings.enabledModules.coding,
            modHabits: payload.settings.enabledModules.habits,
            modCharacter: payload.settings.enabledModules.character,
            modMindfulness: payload.settings.enabledModules.mindfulness,
          },
        })

        // 2. Bersihkan data lama milik userId ini (cascade aman ke child tables)
        await tx.codingProjectNote.deleteMany({ where: { userId } })
        await tx.bugLog.deleteMany({ where: { userId } })
        await tx.tag.deleteMany({ where: { userId } })
        await tx.codingProject.deleteMany({ where: { userId } })

        await tx.professionalCompass.deleteMany({ where: { userId } })
        await tx.professionalDailyLog.deleteMany({ where: { userId } })
        await tx.portfolioAchievement.deleteMany({ where: { userId } })

        await tx.selfGrowthDailyLog.deleteMany({ where: { userId } })
        await tx.periodicReflection.deleteMany({ where: { userId } })

        await tx.socialButterflyChallenge.deleteMany({ where: { userId } })
        await tx.atomicHabitLog.deleteMany({ where: { userId } })
        await tx.atomicHabit.deleteMany({ where: { userId } })
        await tx.socialBatteryLog.deleteMany({ where: { userId } })

        await tx.characterSnapshot.deleteMany({ where: { userId } })
        await tx.morningIntention.deleteMany({ where: { userId } })
        await tx.characterHabitLog.deleteMany({ where: { userId } })

        // 3. Modul Professional
        if (payload.professional.compasses.length > 0) {
          await tx.professionalCompass.createMany({
            data: payload.professional.compasses.map((c) => ({
              userId,
              title: c.title,
              startDate: c.startDate,
              endDate: c.endDate,
              isActive: c.isActive,
              technicalSkills: c.technicalSkills,
              workAttitudes: c.workAttitudes,
              initialFears: c.initialFears,
              closingLetter: c.closingLetter,
            })),
          })
        }

        const profLogs = dedupeBy(payload.professional.dailyLogs, (l) => l.date)
        if (profLogs.length > 0) {
          await tx.professionalDailyLog.createMany({
            data: profLogs.map((l) => ({
              userId,
              date: l.date,
              energyLevel: l.energyLevel,
              mood: l.mood,
              learnedToday: l.learnedToday,
              smallWin: l.smallWin,
              hardMoment: l.hardMoment,
              improvementTomorrow: l.improvementTomorrow,
            })),
          })
        }

        if (payload.professional.achievements.length > 0) {
          await tx.portfolioAchievement.createMany({
            data: payload.professional.achievements.map((a) => ({
              userId,
              title: a.title,
              roleOrContext: a.roleOrContext,
              date: a.date,
              skillsUsed: a.skillsUsed,
              measurableResult: a.measurableResult,
              link: a.link,
            })),
          })
        }

        // 4. Modul SelfGrowth
        const sgLogs = dedupeBy(payload.selfGrowth.dailyLogs, (l) => l.date)
        for (const l of sgLogs) {
          const createdLog = await tx.selfGrowthDailyLog.create({
            data: {
              userId,
              date: l.date,
              morningPages: l.morningPages,
              futureSelfVisualization: l.futureSelfVisualization,
              emotionReflection: l.emotionReflection,
              gratitudeClosing: l.gratitudeClosing,
            },
            select: { id: true },
          })

          const focusItems = dedupeBy(l.focusItems, (fi) => String(fi.order))
          if (focusItems.length > 0) {
            await tx.selfGrowthFocusItem.createMany({
              data: focusItems.map((fi) => ({
                dailyLogId: createdLog.id,
                order: fi.order,
                text: fi.text,
                isDone: fi.isDone,
              })),
            })
          }
        }

        const reflections = dedupeBy(
          payload.selfGrowth.periodicReflections,
          (r) => `${r.periodType}:${r.periodKey}`
        )
        if (reflections.length > 0) {
          await tx.periodicReflection.createMany({
            data: reflections.map((r) => ({
              userId,
              periodType: r.periodType,
              periodKey: r.periodKey,
              growthSummary: r.growthSummary,
              emotionalLessons: r.emotionalLessons,
              skillProgress: r.skillProgress,
              nextPeriodTarget: r.nextPeriodTarget,
            })),
          })
        }

        // 5. Modul Coding (remap ID project & tag)
        const projectIdMap = new Map<string, string>()
        let projectNotesCount = 0
        for (const p of payload.coding.projects) {
          const createdProject = await tx.codingProject.create({
            data: {
              userId,
              title: p.title,
              description: p.description,
              techStack: p.techStack,
              status: p.status,
              progress: p.progress,
              repoUrl: p.repoUrl,
              demoUrl: p.demoUrl,
              targetDate: p.targetDate,
            },
            select: { id: true },
          })
          projectIdMap.set(p.id, createdProject.id)

          if (p.notes.length > 0) {
            await tx.codingProjectNote.createMany({
              data: p.notes.map((n) => ({
                userId,
                projectId: createdProject.id,
                date: n.date,
                content: n.content,
              })),
            })
            projectNotesCount += p.notes.length
          }
        }

        const tagIdMap = new Map<string, string>()
        const uniqueTags = dedupeBy(payload.coding.tags, (t) => t.name)
        for (const t of uniqueTags) {
          const createdTag = await tx.tag.create({
            data: { userId, name: t.name, color: t.color },
            select: { id: true },
          })
          tagIdMap.set(t.name, createdTag.id)
        }

        for (const b of payload.coding.bugLogs) {
          const uniqueTagNames = Array.from(new Set(b.tagNames))
          const linkedTagIds: string[] = []
          for (const tagName of uniqueTagNames) {
            let tagId = tagIdMap.get(tagName)
            if (!tagId) {
              const createdTag = await tx.tag.create({
                data: { userId, name: tagName },
                select: { id: true },
              })
              tagId = createdTag.id
              tagIdMap.set(tagName, tagId)
            }
            linkedTagIds.push(tagId)
          }

          await tx.bugLog.create({
            data: {
              userId,
              projectId: b.projectId ? (projectIdMap.get(b.projectId) ?? null) : null,
              date: b.date,
              title: b.title,
              errorMessage: b.errorMessage,
              rootCause: b.rootCause,
              solution: b.solution,
              codeSnippet: b.codeSnippet,
              codeLanguage: b.codeLanguage,
              tags: {
                create: linkedTagIds.map((tagId) => ({ tagId })),
              },
            },
          })
        }

        // 6. Modul Habits & Battery
        for (const c of payload.habits.socialButterflyChallenges) {
          const createdChallenge = await tx.socialButterflyChallenge.create({
            data: {
              userId,
              title: c.title,
              startDate: c.startDate,
              endDate: c.endDate,
              isActive: c.isActive,
            },
            select: { id: true },
          })

          const challengeLogs = dedupeBy(c.logs, (l) => l.date)
          if (challengeLogs.length > 0) {
            await tx.socialButterflyLog.createMany({
              data: challengeLogs.map((l) => ({
                challengeId: createdChallenge.id,
                date: l.date,
                greetFirst: l.greetFirst,
                askOpenQuestion: l.askOpenQuestion,
                activeListening: l.activeListening,
                stayCalmEnergy: l.stayCalmEnergy,
                note: l.note,
              })),
            })
          }
        }

        const habitIdMap = new Map<string, string>()
        for (const h of payload.habits.atomicHabits) {
          const createdHabit = await tx.atomicHabit.create({
            data: {
              userId,
              name: h.name,
              description: h.description,
              category: h.category,
              color: h.color,
              sortOrder: h.sortOrder,
              isArchived: h.isArchived,
            },
            select: { id: true },
          })
          habitIdMap.set(h.id, createdHabit.id)
        }

        const atomicLogs = dedupeBy(
          payload.habits.atomicHabitLogs.filter((l) => habitIdMap.has(l.habitId)),
          (l) => `${l.habitId}:${l.date}`
        )
        if (atomicLogs.length > 0) {
          await tx.atomicHabitLog.createMany({
            data: atomicLogs.map((l) => ({
              userId,
              habitId: habitIdMap.get(l.habitId)!,
              date: l.date,
              completed: l.completed,
              note: l.note,
            })),
          })
        }

        const batteryLogs = dedupeBy(payload.habits.socialBatteryLogs, (l) => l.date)
        if (batteryLogs.length > 0) {
          await tx.socialBatteryLog.createMany({
            data: batteryLogs.map((l) => ({
              userId,
              date: l.date,
              batteryLevel: l.batteryLevel,
              mood: l.mood,
              energyDrainers: l.energyDrainers,
              energyGainers: l.energyGainers,
              boundaryKept: l.boundaryKept,
              note: l.note,
            })),
          })
        }

        // 7. Modul Character
        for (const s of payload.character.snapshots) {
          const createdSnapshot = await tx.characterSnapshot.create({
            data: {
              userId,
              label: s.label,
              date: s.date,
              note: s.note,
            },
            select: { id: true },
          })

          await tx.characterSnapshotScore.createMany({
            data: ALL_CHARACTER_TRAITS.map((trait) => ({
              snapshotId: createdSnapshot.id,
              trait,
              score: s.scores[trait],
            })),
          })
        }

        // 8. Modul Mindfulness
        const intentions = dedupeBy(payload.mindfulness.morningIntentions, (m) => m.date)
        if (intentions.length > 0) {
          await tx.morningIntention.createMany({
            data: intentions.map((m) => ({
              userId,
              date: m.date,
              quoteOrPrinciple: m.quoteOrPrinciple,
              morningNote: m.morningNote,
              concreteApplication: m.concreteApplication,
            })),
          })
        }

        const charHabits = dedupeBy(
          payload.mindfulness.characterHabitLogs,
          (l) => `${l.date}:${l.trait}`
        )
        if (charHabits.length > 0) {
          await tx.characterHabitLog.createMany({
            data: charHabits.map((l) => ({
              userId,
              date: l.date,
              trait: l.trait,
              completed: l.completed,
              actionNote: l.actionNote,
            })),
          })
        }

        return {
          professionalCompasses: payload.professional.compasses.length,
          professionalDailyLogs: profLogs.length,
          portfolioAchievements: payload.professional.achievements.length,
          selfGrowthDailyLogs: sgLogs.length,
          periodicReflections: reflections.length,
          codingProjects: payload.coding.projects.length,
          codingProjectNotes: projectNotesCount,
          tags: tagIdMap.size,
          bugLogs: payload.coding.bugLogs.length,
          socialButterflyChallenges: payload.habits.socialButterflyChallenges.length,
          atomicHabits: payload.habits.atomicHabits.length,
          atomicHabitLogs: atomicLogs.length,
          socialBatteryLogs: batteryLogs.length,
          characterSnapshots: payload.character.snapshots.length,
          morningIntentions: intentions.length,
          characterHabitLogs: charHabits.length,
        }
      },
      { timeout: 30_000 }
    )

    return ok({ importedCounts }, 'Data backup berhasil diimpor.')
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return apiError.conflict('Terdapat data duplikat di dalam file backup.')
    }
    console.error('[POST /api/settings/import]', error)
    return apiError.internal()
  }
}
