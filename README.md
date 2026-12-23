# Selaras

Aplikasi web jurnal terpadu (7 modul) untuk menggabungkan refleksi harian, pelacak kebiasaan, manajemen energi sosial (*social battery*), catatan koding, portofolio karier, dan pengembangan karakter dalam satu tempat yang tenang dan responsif.

## Tech Stack
- **Frontend & Backend:** Next.js 16 (App Router) + TypeScript (`strict`) + Tailwind CSS v4
- **Database:** PostgreSQL (**Neon Serverless**, region Singapore)
- **ORM:** Prisma **v7.10.1** (`@prisma/adapter-neon`) — *jangan upgrade ke Prisma v8 tanpa koordinasi tim*
- **Validasi:** Zod v4
- **API Pattern:** REST API Route Handlers (`src/app/api/`)

---

## Pembagian Tugas & Folder (Tim 4 Orang)

| Peran | Branch Disarankan | Folder Utama | Fokus Modul |
|---|---|---|---|
| **Orang 1** — Lead Frontend | `feat/dashboard` | `src/app/layout.tsx`, `src/components/ui/`, `src/components/charts/`, `src/app/(dashboard)/page.tsx` | UI Shell (sidebar + bottom bar HP), Dark/Light Mode, Dashboard Read-Only, SVG custom (5 Heatmap, Radar Chart, mood strip, battery trend) |
| **Orang 2** — Refleksi & Karakter | `feat/mindfulness` | `src/app/(dashboard)/{self-growth,character,mindfulness,settings}/` | Jurnal 5-in-1 + refleksi mingguan/bulanan, Radar Karakter (9 slider + snapshot), Karakter & Mindfulness, Pengaturan (Export/Import JSON & toggle modul) |
| **Orang 3** — Karier, Koding & Habit | `feat/coding-habits` | `src/app/(dashboard)/{professional,coding,habits}/` | Profesional & Portofolio (*Copy CV* & *Export CSV*), Jurnal Koding (roadmap + Bug Log aman XSS), Habit & Battery (*Social Butterfly*, *Atomic Habits*, *Boundary Log*) |
| **Orang 4** — Lead Backend | `feat/backend-db` | `prisma/`, `src/app/api/`, `src/lib/`, `src/types/` | Kontrak `src/types/index.ts`, skema DB & seeder 30 hari, REST API + validasi Zod, Auth + Demo Mode, deploy Vercel & Neon |

---

## Setup Lokal (Setelah Clone via GitHub Desktop)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Buat file `.env.local`:**
   Salin isi `.env.example` menjadi `.env.local`, lalu minta `DATABASE_URL` dan `DATABASE_URL_UNPOOLED` (Neon branch **`dev`**) kepada Lead Backend lewat jalur privat (**jangan pernah commit `.env.local`**).
3. **Generate Prisma Client:**
   ```bash
   npx prisma generate
   ```
4. **Jalankan server dev:**
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000).

*(Khusus Lead Backend — jalankan migrasi & seed saat skema berubah:)*
```bash
npx prisma migrate dev --name nama_perubahan
npx prisma db seed
npx prisma studio
```

---

## Aturan Wajib & Alur Git Tim

1. **Selalu mulai dari branch `dev`:** buat branch fitur (`feat/...`) dari `dev`, lalu gabungkan lewat **Pull Request → `dev`**. Branch `main` khusus versi stabil/deploy.
2. **Jangan install library baru diam-diam** di branch masing-masing agar `package-lock.json` tidak konflik. Kabari grup dulu kalau perlu package baru.
3. **Patuhi kontrak bersama di [`src/types/index.ts`](src/types/index.ts):**
   - Semua tanggal harian wajib format string **`"YYYY-MM-DD"`** (gunakan helper di `src/lib/dates.ts`).
   - Props `RadarChartProps` dipakai bersama oleh Orang 1 dan Orang 2.
   - Format balasan API mengikuti `ApiResponse<T>` (lihat helper `src/lib/api-response.ts`).
4. **Keamanan:** `userId` wajib diambil dari `requireUserId()` di server (`src/lib/auth.ts`), **bukan** dari body request.
5. **Contoh pola CRUD standar:** lihat `src/app/api/coding/projects/` dan `src/lib/validators/coding.ts`.
6. **Akun demo (30 hari data seed):** `demo@selaras.app` (`ALLOW_DEMO_MODE="true"`).
