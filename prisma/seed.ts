// =============================================================================
// Selaras — Idempotent Seeder (30 Hari Dummy Data Realistis untuk Demo)
// Jalankan: npx prisma db seed
//
// Catatan:
// - Aman dijalankan berulang kali (pakai ID deterministik + upsert / skipDuplicates).
// - Mengisi seluruh 7 modul agar 5 GitHub Heatmap, strip Mood 7 hari, tren
//   Battery 14 hari, dan perbandingan Radar Chart langsung penuh saat demo.
// =============================================================================

import { config } from 'dotenv'
import { PrismaNeon } from '@prisma/adapter-neon'
import {
  PrismaClient,
  type CharacterTrait,
  type MoodLevel,
} from '../src/generated/prisma/client'
import {
  addDays,
  getISOWeekKey,
  getLastNDates,
  getMonthKey,
  getTodayDateString,
} from '../src/lib/dates'

config({ path: ['.env.local', '.env'] })

const connectionString = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL_UNPOOLED / DATABASE_URL belum ditemukan di .env.local atau .env')
}

const adapter = new PrismaNeon({ connectionString })
const prisma = new PrismaClient({ adapter })

const DEMO_USER_ID = 'demo-user-selaras'
const DEMO_USER_EMAIL = 'demo@selaras.app'

const ALL_TRAITS: CharacterTrait[] = [
  'DISCIPLINE',
  'EMPATHY',
  'PATIENCE',
  'HONESTY',
  'FOCUS',
  'GRATITUDE',
  'RESILIENCE',
  'HUMILITY',
  'RESPONSIBILITY',
]

const SAMPLE_TRAIT_ACTIONS: Record<CharacterTrait, string[]> = {
  DISCIPLINE: [
    'Mulai sesi kerja tepat jam 08.30 tanpa menunda',
    'Menutup tab hiburan selama 2 jam blok fokus',
  ],
  EMPATHY: [
    'Menanyakan kabar teman kelompok yang terlihat lelah',
    'Mendengarkan keluhan rekan tanpa langsung menghakimi',
  ],
  PATIENCE: [
    'Tetap tenang saat menghadapi bug berulang di local dev',
    'Menunggu giliran bicara saat diskusi tim',
  ],
  HONESTY: [
    'Menyampaikan progres sebenarnya saat stand-up harian',
    'Mengakui kesalahan estimasi waktu dan langsung memperbaiki',
  ],
  FOCUS: [
    'Menyelesaikan 1 fitur utama sebelum pindah ke tugas lain',
    'Menaruh HP di ruangan lain selama sesi koding',
  ],
  GRATITUDE: [
    'Menulis 3 hal kecil yang berjalan baik hari ini',
    'Berterima kasih ke teman yang membantu review PR',
  ],
  RESILIENCE: [
    'Tetap melanjutkan tugas setelah istirahat singkat saat buntu',
    'Mencari solusi lain saat pendekatan pertama gagal',
  ],
  HUMILITY: [
    'Menerima masukan desain dengan terbuka saat review',
    'Tidak ragu bertanya saat belum memahami konsep Prisma',
  ],
  RESPONSIBILITY: [
    'Mengirim pembaruan branch sebelum tenggat waktu tim',
    'Membereskan sisa catatan dan dokumentasi API setelah selesai',
  ],
}

const BATTERY_WAVE: number[] = [
  68, 72, 60, 48, 55, 78, 84, 70, 62, 42,
  50, 66, 74, 80, 58, 45, 38, 52, 69, 76,
  82, 64, 54, 46, 61, 73, 79, 67, 74, 81,
]

function batteryToMood(level: number): MoodLevel {
  if (level >= 78) return 'GREAT'
  if (level >= 64) return 'GOOD'
  if (level >= 50) return 'OKAY'
  if (level >= 40) return 'LOW'
  return 'DRAINED'
}

async function main() {
  const today = getTodayDateString()
  const dates30 = getLastNDates(30, today)
  const startDate = dates30[0]

  console.log(`Seeding data demo "Selaras" untuk ${startDate} s.d. ${today}...`)

  // 1. Demo User & Settings
  await prisma.user.upsert({
    where: { id: DEMO_USER_ID },
    update: { name: 'Tamu Demo Selaras', isGuest: true },
    create: {
      id: DEMO_USER_ID,
      email: DEMO_USER_EMAIL,
      name: 'Tamu Demo Selaras',
      passwordHash: null,
      isGuest: true,
    },
  })

  await prisma.userSettings.upsert({
    where: { userId: DEMO_USER_ID },
    update: {},
    create: {
      userId: DEMO_USER_ID,
      theme: 'system',
      modProfessional: true,
      modSelfGrowth: true,
      modCoding: true,
      modHabits: true,
      modCharacter: true,
      modMindfulness: true,
    },
  })

  // 2. Modul Profesional & Portofolio
  await prisma.professionalCompass.upsert({
    where: { id: 'demo-compass-30d' },
    update: { startDate, endDate: addDays(startDate, 29), isActive: true },
    create: {
      id: 'demo-compass-30d',
      userId: DEMO_USER_ID,
      title: 'Kompas 30 Hari — Backend & Kolaborasi Tim',
      startDate,
      endDate: addDays(startDate, 29),
      isActive: true,
      technicalSkills: [
        'Next.js App Router & REST API Route Handlers',
        'Prisma ORM + PostgreSQL (relasi & indexing)',
        'Validasi input aman dengan Zod',
      ],
      workAttitudes: [
        'Komunikasi progres jujur & tepat waktu di grup',
        'Review PR dengan bahasa yang membangun',
        'Berani istirahat sejenak sebelum kelelahan',
      ],
      initialFears:
        'Takut desain skema database berubah di tengah jalan dan membuat 3 teman frontend ikut terhambat.',
      closingLetter: null,
    },
  })

  const learnedPool = [
    'Memahami perbedaan pooled vs direct connection di Neon',
    'Merapikan kontrak ApiResponse agar konsisten di semua route',
    'Menghindari pergeseran timezone dengan string YYYY-MM-DD',
    'Membuat query agregasi Prisma tanpa N+1',
    'Memvalidasi payload JSON import dengan schema Zod',
    'Mengatur cascade delete yang aman di skema relasional',
  ]
  const smallWinPool = [
    'Skema database 7 modul selesai dan disepakati tim',
    'Berhasil push seed.ts idempotent tanpa error',
    'Membantu teman frontend debug tipe props RadarChart',
    'Menutup 2 bug autentikasi sebelum jadwal rapat',
    'Dokumentasi README lokal mudah diikuti anggota baru',
  ]
  const hardMomentPool = [
    'Sempat bingung dengan konfigurasi baru Prisma 7',
    'Energi turun setelah rapat diskusi fitur cukup panjang',
    'Terjebak 1 jam karena lupa menjalankan prisma generate',
    'Merasa kewalahan membagi waktu antara kuliah dan proyek',
  ]
  const improvementPool = [
    'Cek dokumentasi resmi lebih dulu sebelum menebak konfigurasi',
    'Sisakan jeda 15 menit antar sesi fokus panjang',
    'Catat keputusan teknis kecil di komentar PR',
    'Mulai hari dari tugas tersulit selama 45 menit pertama',
  ]

  for (let i = 0; i < dates30.length; i++) {
    // Sisakan 4 hari istirahat agar pola heatmap terlihat alami
    if (i === 5 || i === 12 || i === 19 || i === 24) continue
    const date = dates30[i]
    const battery = BATTERY_WAVE[i]
    await prisma.professionalDailyLog.upsert({
      where: { userId_date: { userId: DEMO_USER_ID, date } },
      update: {},
      create: {
        userId: DEMO_USER_ID,
        date,
        energyLevel: Math.min(5, Math.max(1, Math.round(battery / 20))),
        mood: batteryToMood(battery),
        learnedToday: learnedPool[i % learnedPool.length],
        smallWin: smallWinPool[i % smallWinPool.length],
        hardMoment: hardMomentPool[i % hardMomentPool.length],
        improvementTomorrow: improvementPool[i % improvementPool.length],
      },
    })
  }

  const achievements = [
    {
      id: 'demo-ach-1',
      title: 'Arsitektur Database Relasional Selaras',
      roleOrContext: 'Lead Backend — Proyek Tim 4 Orang',
      date: addDays(today, -21),
      skillsUsed: ['PostgreSQL', 'Prisma ORM', 'TypeScript'],
      measurableResult: 'Merancang 25 tabel ternormalisasi untuk 7 modul dengan 0 konflik kontrak API.',
      link: null,
    },
    {
      id: 'demo-ach-2',
      title: 'Migrasi & Seeder Otomatis 30 Hari',
      roleOrContext: 'Lead Backend — Neon Serverless',
      date: addDays(today, -14),
      skillsUsed: ['Neon', 'Prisma 7', 'Node.js'],
      measurableResult: 'Menyiapkan seed.ts idempotent yang mengisi 500+ baris data demo dalam < 5 detik.',
      link: null,
    },
    {
      id: 'demo-ach-3',
      title: 'Standarisasi Validasi REST API',
      roleOrContext: 'Backend Engineer',
      date: addDays(today, -7),
      skillsUsed: ['Next.js Route Handlers', 'Zod'],
      measurableResult: 'Mengurangi error input invalid dari frontend dengan skema validasi terpusat.',
      link: null,
    },
    {
      id: 'demo-ach-4',
      title: 'Presentasi & Demo Prototipe Tengah Semester',
      roleOrContext: 'Anggota Tim Capstone',
      date: addDays(today, -2),
      skillsUsed: ['Komunikasi Teknis', 'System Design'],
      measurableResult: 'Mendemonstrasikan alur Dashboard Read-Only dan 5 Heatmap secara langsung di HP & laptop.',
      link: null,
    },
  ]

  for (const a of achievements) {
    await prisma.portfolioAchievement.upsert({
      where: { id: a.id },
      update: { date: a.date },
      create: { ...a, userId: DEMO_USER_ID },
    })
  }

  // 3. Modul Pengembangan Diri (5-in-1) & Refleksi Berkala
  const focusTemplates = [
    'Selesaikan endpoint CRUD modul coding',
    'Review PR branch fitur teman',
    'Jalan sore 15 menit tanpa HP',
  ]

  for (let i = 0; i < dates30.length; i++) {
    if (i === 3 || i === 10 || i === 17 || i === 23) continue
    const date = dates30[i]
    const isToday = i === dates30.length - 1
    const log = await prisma.selfGrowthDailyLog.upsert({
      where: { userId_date: { userId: DEMO_USER_ID, date } },
      update: {},
      create: {
        userId: DEMO_USER_ID,
        date,
        morningPages: 'Bangun dengan pikiran lebih jernih. Fokus menyelesaikan prioritas utama satu per satu.',
        futureSelfVisualization: 'Diriku 6 bulan lagi lebih tenang, konsisten mencatat progres, dan berani menjaga batasan energi.',
        emotionReflection: 'Sedikit cemas soal tenggat waktu, tapi reda setelah tugas dipecah jadi langkah kecil.',
        gratitudeClosing: 'Bersyukur atas tim yang kooperatif, waktu istirahat yang cukup, dan progres hari ini.',
      },
    })

    for (let order = 1; order <= 3; order++) {
      await prisma.selfGrowthFocusItem.upsert({
        where: { dailyLogId_order: { dailyLogId: log.id, order } },
        update: {},
        create: {
          dailyLogId: log.id,
          order,
          text: focusTemplates[order - 1],
          // Hari ini: 2 selesai, 1 belum (biar kelihatan hidup di Dashboard)
          isDone: isToday ? order <= 2 : (i + order) % 4 !== 0,
        },
      })
    }
  }

  const currentWeek = getISOWeekKey(today)
  const prevWeek = getISOWeekKey(addDays(today, -7))
  const currentMonth = getMonthKey(today)

  const reflections = [
    {
      periodType: 'WEEKLY' as const,
      periodKey: prevWeek,
      growthSummary: 'Skema database & pembagian kontrak tipe data dengan tim berjalan lancar.',
      emotionalLessons: 'Belajar menerima kalau revisi awal adalah bagian wajar dari kerja tim.',
      skillProgress: 'Semakin lancar memakai Prisma 7 dan Neon connection pooler.',
      nextPeriodTarget: 'Menyelesaikan API CRUD modul coding + integrasi awal Dashboard.',
    },
    {
      periodType: 'WEEKLY' as const,
      periodKey: currentWeek,
      growthSummary: 'Data demo 30 hari siap dipakai untuk mengetes semua grafik & heatmap.',
      emotionalLessons: 'Social battery tetap terjaga karena konsisten memberi jeda setelah rapat.',
      skillProgress: 'Meningkat di perancangan validasi Zod dan keamanan isolasi userId.',
      nextPeriodTarget: 'Rampungkan Auth.js, Guest Demo Mode, dan deploy preview di Vercel.',
    },
    {
      periodType: 'MONTHLY' as const,
      periodKey: currentMonth,
      growthSummary: 'Dari ide terpisah di banyak aplikasi menjadi satu sistem jurnal terintegrasi.',
      emotionalLessons: 'Konsistensi kecil setiap hari jauh lebih ampuh dibanding mengejar sempurna.',
      skillProgress: 'Fullstack TypeScript, PostgreSQL relasional, dan alur Git kolaboratif.',
      nextPeriodTarget: 'Uji coba pemakaian rutin di HP bersama 4 anggota tim dan tambahkan fitur PWA.',
    },
  ]

  for (const r of reflections) {
    await prisma.periodicReflection.upsert({
      where: {
        userId_periodType_periodKey: {
          userId: DEMO_USER_ID,
          periodType: r.periodType,
          periodKey: r.periodKey,
        },
      },
      update: {},
      create: { ...r, userId: DEMO_USER_ID },
    })
  }

  // 4. Modul Jurnal Koding
  const projects = [
    {
      id: 'demo-proj-selaras',
      title: 'Selaras — Web App Jurnal Terpadu',
      description: 'Aplikasi 7 modul untuk produktivitas, koding, habit, baterai sosial, dan refleksi.',
      techStack: ['Next.js', 'TypeScript', 'Tailwind', 'Prisma', 'PostgreSQL'],
      status: 'IN_PROGRESS' as const,
      progress: 75,
      repoUrl: 'https://github.com/example/selaras',
      demoUrl: null,
      targetDate: addDays(today, 14),
    },
    {
      id: 'demo-proj-portfolio',
      title: 'Portofolio Pribadi & Blog Teknis',
      description: 'Website statis menampilkan proyek kuliah dan catatan belajar developer.',
      techStack: ['Next.js', 'MDX', 'Tailwind'],
      status: 'IN_PROGRESS' as const,
      progress: 45,
      repoUrl: null,
      demoUrl: null,
      targetDate: addDays(today, 30),
    },
    {
      id: 'demo-proj-cli-notes',
      title: 'Mini CLI Pengingat Belajar',
      description: 'Skrip ringan untuk mencatat progres harian dari terminal.',
      techStack: ['TypeScript', 'Node.js'],
      status: 'COMPLETED' as const,
      progress: 100,
      repoUrl: null,
      demoUrl: null,
      targetDate: addDays(today, -10),
    },
  ]

  for (const p of projects) {
    await prisma.codingProject.upsert({
      where: { id: p.id },
      update: { targetDate: p.targetDate },
      create: { ...p, userId: DEMO_USER_ID },
    })
  }

  const codingNotes = [
    'Setup struktur folder app/(dashboard) dan kontrak src/types/index.ts.',
    'Finalisasi relasi 25 tabel di schema.prisma untuk 7 modul.',
    'Integrasi @prisma/adapter-neon dengan singleton globalThis.',
    'Menulis seed.ts idempotent untuk 30 hari data demo.',
    'Menambahkan helper tanggal aman timezone Asia/Jakarta.',
    'Diskusi props RadarChart dengan Lead Frontend.',
    'Merancang format ExportPayload JSON versi 1.0.',
  ]

  for (let i = 0; i < dates30.length; i++) {
    if (i % 4 === 1) continue // 22-23 hari aktif di Heatmap Koding
    const noteId = `demo-cnote-${i}`
    const projectId = i % 3 === 0 ? 'demo-proj-portfolio' : 'demo-proj-selaras'
    const content = codingNotes[i % codingNotes.length]
    await prisma.codingProjectNote.upsert({
      where: { id: noteId },
      update: { projectId, date: dates30[i], content },
      create: {
        id: noteId,
        userId: DEMO_USER_ID,
        projectId,
        date: dates30[i],
        content,
      },
    })
  }

  const tagNames = ['Next.js', 'Prisma', 'TypeScript', 'PostgreSQL', 'Tailwind', 'Auth.js']
  const tagMap = new Map<string, string>()

  for (const name of tagNames) {
    const tag = await prisma.tag.upsert({
      where: { userId_name: { userId: DEMO_USER_ID, name } },
      update: {},
      create: { userId: DEMO_USER_ID, name },
    })
    tagMap.set(name, tag.id)
  }

  const bugLogs = [
    {
      id: 'demo-bug-1',
      projectId: 'demo-proj-selaras',
      date: addDays(today, -20),
      title: 'Prisma Migrate macet di Neon pooled URL',
      errorMessage: 'Error: P1001 or advisory lock timeout on pooler endpoint',
      rootCause: 'Menggunakan connection string berakhiran -pooler untuk Prisma CLI.',
      solution: 'Gunakan DATABASE_URL_UNPOOLED (direct connection) pada prisma.config.ts.',
      codeSnippet: `datasource: {\n  url: env('DATABASE_URL_UNPOOLED'),\n}`,
      codeLanguage: 'typescript',
      tags: ['Prisma', 'PostgreSQL'],
    },
    {
      id: 'demo-bug-2',
      projectId: 'demo-proj-selaras',
      date: addDays(today, -15),
      title: 'Hydration mismatch saat baca tema Dark Mode',
      errorMessage: 'Warning: Extra attributes from the server: class',
      rootCause: 'Class dark disuntikkan ke tag html oleh next-themes sebelum hydration.',
      solution: 'Tambahkan suppressHydrationWarning pada elemen <html> di layout.tsx.',
      codeSnippet: `<html lang="id" suppressHydrationWarning>`,
      codeLanguage: 'tsx',
      tags: ['Next.js', 'Tailwind'],
    },
    {
      id: 'demo-bug-3',
      projectId: 'demo-proj-selaras',
      date: addDays(today, -11),
      title: 'Streak bergeser 1 hari saat pakai toISOString()',
      errorMessage: 'Log jam 01:00 WIB tercatat sebagai tanggal kemarin',
      rootCause: 'toISOString() mengonversi waktu lokal ke UTC.',
      solution: 'Gunakan Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).',
      codeSnippet: `new Intl.DateTimeFormat('en-CA', {\n  timeZone: 'Asia/Jakarta',\n}).format(new Date())`,
      codeLanguage: 'typescript',
      tags: ['TypeScript'],
    },
    {
      id: 'demo-bug-4',
      projectId: 'demo-proj-selaras',
      date: addDays(today, -6),
      title: 'Koneksi database menumpuk saat HMR dev mode',
      errorMessage: 'Too many clients connected to PostgreSQL',
      rootCause: 'Instance PrismaClient baru dibuat ulang setiap file disimpan.',
      solution: 'Simpan instance ke globalThis pada environment non-production.',
      codeSnippet: `export const prisma = globalForPrisma.prisma ?? createPrismaClient()`,
      codeLanguage: 'typescript',
      tags: ['Prisma', 'Next.js'],
    },
    {
      id: 'demo-bug-5',
      projectId: 'demo-proj-portfolio',
      date: addDays(today, -3),
      title: 'Cuplikan kode HTML dieksekusi langsung di preview',
      errorMessage: 'Potensi XSS saat menampilkan raw string code snippet',
      rootCause: 'Menggunakan dangerouslySetInnerHTML tanpa sanitasi.',
      solution: 'Render teks kode sebagai React text node di dalam <pre><code>.',
      codeSnippet: `<pre><code>{bug.codeSnippet}</code></pre>`,
      codeLanguage: 'tsx',
      tags: ['Next.js', 'TypeScript'],
    },
    {
      id: 'demo-bug-6',
      projectId: 'demo-proj-selaras',
      date: addDays(today, -1),
      title: 'Endpoint mengembalikan 200 padahal user belum login',
      errorMessage: 'Data sensitif dapat diakses tanpa session valid',
      rootCause: 'Handler lupa memanggil guard session di baris paling awal.',
      solution: 'Buat helper requireUserId() yang langsung mengembalikan 401 jika kosong.',
      codeSnippet: `const session = await auth()\nif (!session?.user?.id) return unauthorized()`,
      codeLanguage: 'typescript',
      tags: ['Auth.js', 'Next.js'],
    },
  ]

  for (const b of bugLogs) {
    const { tags, ...bugData } = b
    await prisma.bugLog.upsert({
      where: { id: bugData.id },
      update: { date: bugData.date, codeLanguage: bugData.codeLanguage },
      create: { ...bugData, userId: DEMO_USER_ID },
    })
    for (const tagName of tags) {
      const tagId = tagMap.get(tagName)
      if (!tagId) continue
      await prisma.bugLogTag.upsert({
        where: { bugLogId_tagId: { bugLogId: bugData.id, tagId } },
        update: {},
        create: { bugLogId: bugData.id, tagId },
      })
    }
  }

  // 5. Modul Habit & Battery Tracker
  const sbEndDate = addDays(startDate, 29)
  await prisma.socialButterflyChallenge.upsert({
    where: { id: 'demo-sb-30d' },
    update: { startDate, endDate: sbEndDate, isActive: true },
    create: {
      id: 'demo-sb-30d',
      userId: DEMO_USER_ID,
      title: 'Social Butterfly 30 Hari',
      startDate,
      endDate: sbEndDate,
      isActive: true,
    },
  })

  // Bersihkan log di luar rentang 30 hari terbaru agar idempotent saat seed ulang beda hari
  await prisma.socialButterflyLog.deleteMany({
    where: {
      challengeId: 'demo-sb-30d',
      OR: [{ date: { lt: startDate } }, { date: { gt: sbEndDate } }],
    },
  })

  for (let i = 0; i < dates30.length; i++) {
    const date = dates30[i]
    await prisma.socialButterflyLog.upsert({
      where: { challengeId_date: { challengeId: 'demo-sb-30d', date } },
      update: {},
      create: {
        challengeId: 'demo-sb-30d',
        date,
        greetFirst: i % 5 !== 0,
        askOpenQuestion: i % 3 !== 0,
        activeListening: i % 7 !== 0,
        stayCalmEnergy: i % 4 !== 0,
        note: i % 3 === 0 ? 'Obrolan singkat di kampus terasa nyaman dan tidak menguras energi.' : null,
      },
    })
  }

  const atomicHabits = [
    { id: 'demo-hab-1', name: 'Baca dokumentasi 20 menit', category: 'Belajar', color: 'sky', sortOrder: 1 },
    { id: 'demo-hab-2', name: 'Minum air minimal 2L', category: 'Kesehatan', color: 'emerald', sortOrder: 2 },
    { id: 'demo-hab-3', name: 'Jalan pagi / peregangan 15 menit', category: 'Energi', color: 'amber', sortOrder: 3 },
    { id: 'demo-hab-4', name: 'Tutup hari dengan 3 menit refleksi', category: 'Mindfulness', color: 'indigo', sortOrder: 4 },
  ]

  for (const h of atomicHabits) {
    await prisma.atomicHabit.upsert({
      where: { id: h.id },
      update: { color: h.color },
      create: { ...h, userId: DEMO_USER_ID },
    })
  }

  for (let i = 0; i < dates30.length; i++) {
    const date = dates30[i]
    const isRecentStreak = i >= 22 // Pastikan streak aktif 8 hari terakhir
    for (let hIdx = 0; hIdx < atomicHabits.length; hIdx++) {
      const habit = atomicHabits[hIdx]
      const completed = isRecentStreak
        ? !(i === 29 && hIdx === 3) // Hari ini 3/4 selesai (75%)
        : (i + hIdx) % 3 !== 0
      await prisma.atomicHabitLog.upsert({
        where: { habitId_date: { habitId: habit.id, date } },
        update: {},
        create: {
          userId: DEMO_USER_ID,
          habitId: habit.id,
          date,
          completed,
        },
      })
    }
  }

  for (let i = 0; i < dates30.length; i++) {
    const date = dates30[i]
    const batteryLevel = BATTERY_WAVE[i]
    await prisma.socialBatteryLog.upsert({
      where: { userId_date: { userId: DEMO_USER_ID, date } },
      update: {},
      create: {
        userId: DEMO_USER_ID,
        date,
        batteryLevel,
        mood: batteryToMood(batteryLevel),
        energyDrainers: batteryLevel < 55 ? 'Rapat beruntun dan notifikasi grup yang padat' : 'Sedikit kelelahan layar di sore hari',
        energyGainers: 'Jalan santai, musik tenang, dan waktu sendiri tanpa gangguan',
        boundaryKept: 'Mematikan notifikasi setelah pukul 21.30',
        note: i === dates30.length - 1 ? 'Energi stabil dan siap menyelesaikan integrasi API besok.' : null,
      },
    })
  }

  // 6. Modul Evaluasi & Radar Karakter (2 snapshot siap dibanding)
  const snapshots = [
    {
      id: 'demo-snap-before',
      label: 'Baseline 30 Hari Lalu',
      date: startDate,
      note: 'Kondisi awal sebelum rutin mencatat di Selaras.',
      scores: {
        DISCIPLINE: 5,
        EMPATHY: 6,
        PATIENCE: 5,
        HONESTY: 7,
        FOCUS: 4,
        GRATITUDE: 6,
        RESILIENCE: 5,
        HUMILITY: 7,
        RESPONSIBILITY: 6,
      } satisfies Record<CharacterTrait, number>,
    },
    {
      id: 'demo-snap-now',
      label: 'Evaluasi Hari Ini',
      date: today,
      note: 'Peningkatan paling terasa ada di Fokus, Disiplin, dan Ketangguhan.',
      scores: {
        DISCIPLINE: 8,
        EMPATHY: 8,
        PATIENCE: 7,
        HONESTY: 8,
        FOCUS: 7,
        GRATITUDE: 8,
        RESILIENCE: 8,
        HUMILITY: 8,
        RESPONSIBILITY: 9,
      } satisfies Record<CharacterTrait, number>,
    },
  ]

  for (const s of snapshots) {
    await prisma.characterSnapshot.upsert({
      where: { id: s.id },
      update: { date: s.date },
      create: {
        id: s.id,
        userId: DEMO_USER_ID,
        label: s.label,
        date: s.date,
        note: s.note,
      },
    })
    for (const trait of ALL_TRAITS) {
      await prisma.characterSnapshotScore.upsert({
        where: { snapshotId_trait: { snapshotId: s.id, trait } },
        update: { score: s.scores[trait] },
        create: {
          snapshotId: s.id,
          trait,
          score: s.scores[trait],
        },
      })
    }
  }

  // 7. Modul Karakter & Mindfulness
  const quotes = [
    'Konsistensi kecil yang jujur mengalahkan ambisi besar yang hanya sesekali.',
    'Tenang dalam merespons adalah bentuk kekuatan yang paling tahan lama.',
    'Selesaikan satu hal dengan utuh sebelum mengejar hal berikutnya.',
    'Jaga energimu seperti menjaga waktu — keduanya sama-sama terbatas.',
  ]

  for (let i = 0; i < dates30.length; i++) {
    if (i === 4 || i === 13 || i === 21) continue
    const date = dates30[i]
    await prisma.morningIntention.upsert({
      where: { userId_date: { userId: DEMO_USER_ID, date } },
      update: {},
      create: {
        userId: DEMO_USER_ID,
        date,
        quoteOrPrinciple: quotes[i % quotes.length],
        morningNote: 'Mengawali hari dengan napas tenang dan niat hadir penuh dalam setiap percakapan.',
        concreteApplication: 'Mendengarkan rekan hingga selesai sebelum menyampaikan pendapat.',
      },
    })
  }

  for (let i = 0; i < dates30.length; i++) {
    const date = dates30[i]
    const isToday = i === dates30.length - 1
    for (let tIdx = 0; tIdx < ALL_TRAITS.length; tIdx++) {
      const trait = ALL_TRAITS[tIdx]
      const completed = isToday ? tIdx < 7 : (i + tIdx) % 3 !== 0
      const actions = SAMPLE_TRAIT_ACTIONS[trait]
      await prisma.characterHabitLog.upsert({
        where: { userId_date_trait: { userId: DEMO_USER_ID, date, trait } },
        update: {},
        create: {
          userId: DEMO_USER_ID,
          date,
          trait,
          completed,
          actionNote: completed ? actions[i % actions.length] : '',
        },
      })
    }
  }

  console.log('Seed selesai! Akun demo:', DEMO_USER_EMAIL)
}

main()
  .catch((error) => {
    console.error('Seed gagal:', error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
