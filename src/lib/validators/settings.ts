// =============================================================================
// Selaras — Validasi Zod v4 untuk Settings & Export/Import Payload v1.0
// =============================================================================

import { z } from 'zod'
import { characterScoreMapSchema, characterTraitSchema } from '@/lib/validators/character-mindfulness'

const dateStringSchema = z.iso.date('Format tanggal harus YYYY-MM-DD.')

const safeHttpUrlSchema = z
  .string()
  .trim()
  .refine((value) => {
    try {
      const parsed = new URL(value)
      return parsed.protocol === 'http:' || parsed.protocol === 'https:'
    } catch {
      return false
    }
  }, 'URL harus diawali http:// atau https://')

const nullableUrlSchema = safeHttpUrlSchema.nullable()

const moodLevelSchema = z.enum(['GREAT', 'GOOD', 'OKAY', 'LOW', 'DRAINED'])
const projectStatusSchema = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'])
const periodTypeSchema = z.enum(['WEEKLY', 'MONTHLY'])
const periodKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(W(0[1-9]|[1-4]\d|5[0-3])|(0[1-9]|1[0-2]))$/, 'Format periodKey tidak valid.')

export const themePreferenceSchema = z.enum(['light', 'dark', 'system'])

export const enabledModulesSchema = z.object({
  professional: z.boolean(),
  selfGrowth: z.boolean(),
  coding: z.boolean(),
  habits: z.boolean(),
  character: z.boolean(),
  mindfulness: z.boolean(),
})

export const updateSettingsSchema = z
  .object({
    theme: themePreferenceSchema.optional(),
    enabledModules: enabledModulesSchema.partial().optional(),
  })
  .refine(
    (data) =>
      data.theme !== undefined ||
      (data.enabledModules !== undefined &&
        Object.values(data.enabledModules).some((v) => v !== undefined)),
    'Minimal ada 1 pengaturan yang diubah.'
  )

export const exportPayloadSchema = z.object({
  version: z.literal('1.0'),
  exportedAt: z.string().trim().min(1).max(64),
  settings: z.object({
    theme: themePreferenceSchema,
    enabledModules: enabledModulesSchema,
  }),
  professional: z.object({
    compasses: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          title: z.string().trim().min(1).max(160),
          startDate: dateStringSchema,
          endDate: dateStringSchema,
          isActive: z.boolean(),
          technicalSkills: z.array(z.string().max(200)).max(20),
          workAttitudes: z.array(z.string().max(200)).max(20),
          initialFears: z.string().max(5000),
          closingLetter: z.string().max(10000).nullable(),
        })
      )
      .max(500),
    dailyLogs: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          date: dateStringSchema,
          energyLevel: z.number().int().min(1).max(5),
          mood: moodLevelSchema,
          learnedToday: z.string().max(5000),
          smallWin: z.string().max(5000),
          hardMoment: z.string().max(5000),
          improvementTomorrow: z.string().max(5000),
        })
      )
      .max(5000),
    achievements: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          title: z.string().trim().min(1).max(200),
          roleOrContext: z.string().max(200).nullable(),
          date: dateStringSchema,
          skillsUsed: z.array(z.string().max(80)).max(30),
          measurableResult: z.string().max(5000),
          link: nullableUrlSchema,
        })
      )
      .max(1000),
  }),
  selfGrowth: z.object({
    dailyLogs: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          date: dateStringSchema,
          morningPages: z.string().max(20000),
          futureSelfVisualization: z.string().max(10000),
          focusItems: z
            .array(
              z.object({
                id: z.string().trim().min(1),
                order: z.number().int().min(1).max(3),
                text: z.string().max(500),
                isDone: z.boolean(),
              })
            )
            .max(3),
          emotionReflection: z.string().max(10000),
          gratitudeClosing: z.string().max(10000),
        })
      )
      .max(5000),
    periodicReflections: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          periodType: periodTypeSchema,
          periodKey: periodKeySchema,
          growthSummary: z.string().max(10000),
          emotionalLessons: z.string().max(10000),
          skillProgress: z.string().max(10000),
          nextPeriodTarget: z.string().max(10000),
        })
      )
      .max(1000),
  }),
  coding: z.object({
    projects: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          title: z.string().trim().min(1).max(120),
          description: z.string().max(1000).nullable(),
          techStack: z.array(z.string().max(40)).max(20),
          status: projectStatusSchema,
          progress: z.number().int().min(0).max(100),
          repoUrl: nullableUrlSchema,
          demoUrl: nullableUrlSchema,
          targetDate: dateStringSchema.nullable(),
          notes: z
            .array(
              z.object({
                id: z.string().trim().min(1),
                projectId: z.string().trim().min(1),
                date: dateStringSchema,
                content: z.string().max(5000),
              })
            )
            .max(5000),
        })
      )
      .max(500),
    tags: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          name: z.string().trim().min(1).max(40),
          color: z.string().max(30).nullable(),
        })
      )
      .max(500),
    bugLogs: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          projectId: z.string().trim().min(1).nullable(),
          date: dateStringSchema,
          title: z.string().trim().min(1).max(160),
          errorMessage: z.string().max(5000),
          rootCause: z.string().max(5000),
          solution: z.string().max(5000),
          codeSnippet: z.string().max(10000).nullable(),
          codeLanguage: z.string().max(40).nullable(),
          tagNames: z.array(z.string().trim().min(1).max(40)).max(15),
        })
      )
      .max(5000),
  }),
  habits: z.object({
    socialButterflyChallenges: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          title: z.string().trim().min(1).max(160),
          startDate: dateStringSchema,
          endDate: dateStringSchema,
          isActive: z.boolean(),
          logs: z
            .array(
              z.object({
                id: z.string().trim().min(1),
                challengeId: z.string().trim().min(1),
                date: dateStringSchema,
                greetFirst: z.boolean(),
                askOpenQuestion: z.boolean(),
                activeListening: z.boolean(),
                stayCalmEnergy: z.boolean(),
                note: z.string().max(2000).nullable(),
              })
            )
            .max(500),
        })
      )
      .max(200),
    atomicHabits: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          name: z.string().trim().min(1).max(160),
          description: z.string().max(500).nullable(),
          category: z.string().max(60).nullable(),
          color: z.string().max(30).nullable(),
          sortOrder: z.number().int().min(0).max(10000),
          isArchived: z.boolean(),
        })
      )
      .max(200),
    atomicHabitLogs: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          habitId: z.string().trim().min(1),
          date: dateStringSchema,
          completed: z.boolean(),
          note: z.string().max(1000).nullable(),
        })
      )
      .max(20000),
    socialBatteryLogs: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          date: dateStringSchema,
          batteryLevel: z.number().int().min(0).max(100),
          mood: moodLevelSchema,
          energyDrainers: z.string().max(5000),
          energyGainers: z.string().max(5000),
          boundaryKept: z.string().max(5000),
          note: z.string().max(2000).nullable(),
        })
      )
      .max(5000),
  }),
  character: z.object({
    snapshots: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          label: z.string().trim().min(1).max(120),
          date: dateStringSchema,
          note: z.string().max(2000).nullable(),
          scores: characterScoreMapSchema,
        })
      )
      .max(500),
  }),
  mindfulness: z.object({
    morningIntentions: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          date: dateStringSchema,
          quoteOrPrinciple: z.string().max(1000),
          morningNote: z.string().max(5000),
          concreteApplication: z.string().max(5000),
        })
      )
      .max(5000),
    characterHabitLogs: z
      .array(
        z.object({
          id: z.string().trim().min(1),
          date: dateStringSchema,
          trait: characterTraitSchema,
          completed: z.boolean(),
          actionNote: z.string().max(2000),
        })
      )
      .max(20000),
  }),
})
