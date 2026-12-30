# Selaras

Aplikasi web jurnal terpadu (7 modul) untuk menggabungkan refleksi harian, pelacak kebiasaan, manajemen energi sosial (*social battery*), catatan koding, portofolio karier, dan pengembangan karakter dalam satu tempat yang tenang dan responsif.

## Status Saat Ini
- **8 halaman dashboard lengkap:** `/`, `/self-growth`, `/habits`, `/coding`, `/mindfulness`, `/character`, `/professional`, `/settings`
- **Halaman auth:** `/login` (email/password + tombol **Coba Demo (30 Hari)**) & `/register`
- **30 REST API Route Handlers** (`src/app/api/`) tervalidasi Zod v4 & terisolasi per `userId`:
  - Auth: `/api/auth/[...nextauth]`, `/api/auth/register`, `/api/auth/me`, `/api/auth/demo`
  - Dashboard & Settings: `/api/dashboard`, `/api/settings`, `/api/settings/export`, `/api/settings/import`
  - Modul: `/api/professional/{compass,logs,logs/[id],achievements,achievements/[id]}`, `/api/self-growth/{daily,reflections}`, `/api/coding/{projects,projects/[id],projects/[id]/notes,bugs,bugs/[id],tags}`, `/api/habits/{butterfly,atomic,atomic/[id],atomic/logs,battery}`, `/api/character/{snapshots,snapshots/[id]}`, `/api/mindfulness/{intentions,habits}`
- **Auth.js v5 (Credentials + JWT)** aktif di `src/auth.ts` dengan fallback **Mode Demo** eksplisit (`ALLOW_DEMO_MODE="true"` + cookie `selaras_demo_mode=1`). Akun demo (`isGuest: true`, `passwordHash: null`) diblokir dari login password.

## Tech Stack
- **Frontend & Backend:** Next.js 16.5.3 (App Router, `cacheComponents: true`) + React 19.3.1 + TypeScript (`strict`) + Tailwind CSS v4
- **Database:** PostgreSQL (**Neon Serverless**)
- **ORM:** Prisma **v7.10.1** (`@prisma/adapter-neon`) — *jangan upgrade ke Prisma v8 tanpa koordinasi tim*
- **Auth & Validasi:** Auth.js v5 (`next-auth@beta`), `bcryptjs`, Zod v4

---

## Setup Lokal

1. Install dependencies: `npm install`
2. Salin `.env.example` → `.env.local` dan isi variabel berikut (jangan commit `.env.local`):
   - `DATABASE_URL` (pooled, berisi `-pooler`)
   - `DATABASE_URL_UNPOOLED` (direct/unpooled, untuk Prisma CLI)
   - `AUTH_SECRET` (generate: `npx auth secret`)
   - `ALLOW_DEMO_MODE` (`"true"` jika ingin tombol **Coba Demo** aktif)
3. Generate Prisma Client: `npx prisma generate`
4. Jalankan server dev: `npm run dev` → [http://localhost:3000](http://localhost:3000)

*(Lead Backend — migrasi & seed:)*
```bash
npx prisma migrate dev --name nama_perubahan
npx prisma db seed
```

---

## Environment Variables di Vercel
Set ke-4 variabel berikut di **Project Settings → Environment Variables**:

| Variable | Keterangan |
|---|---|
| `DATABASE_URL` | Pooled Neon connection string (runtime aplikasi) |
| `DATABASE_URL_UNPOOLED` | Direct/unpooled Neon connection string (migrasi Prisma CLI) |
| `AUTH_SECRET` | Secret acak untuk enkripsi JWT Auth.js v5 (`npx auth secret`) |
| `ALLOW_DEMO_MODE` | `"true"` untuk mengaktifkan tombol **Coba Demo (30 Hari)**, atau `"false"` untuk menonaktifkan |

---

## Checklist Handoff Tim (Orang 1–3)
- [ ] **Orang 1 (`src/app/layout.tsx`, `src/components/**`, `/`):** Pindahkan `AppShell` dari `src/app/layout.tsx` ke `src/app/(dashboard)/layout.tsx` agar `/login` dan `/register` tampil tanpa sidebar/bottom bar; ganti `dashboardMockData` dengan `GET /api/dashboard`; tambahkan tombol logout (`signOut()` / `DELETE /api/auth/demo`).
- [ ] **Orang 2 (`self-growth`, `character`, `mindfulness`, `settings`):** Sambungkan state `localStorage` ke `/api/self-growth/*`, `/api/character/*`, `/api/mindfulness/*`, dan `/api/settings{,/export,/import}`.
- [ ] **Orang 3 (`professional`, `coding`, `habits`):** Sambungkan state `localStorage` ke `/api/professional/*`, `/api/coding/*`, dan `/api/habits/*`.

---

## Aturan Wajib & Kontrak
1. Mulai branch fitur (`feat/...`) dari `dev`, lalu PR ke `dev`. Branch `main` khusus versi stabil/deploy.
2. Patuhi kontrak bersama di [`src/types/index.ts`](src/types/index.ts) (tanggal harian wajib `"YYYY-MM-DD"`, balasan API mengikuti `ApiResponse<T>`).
3. `userId` wajib diambil dari `requireUserId()` di `src/lib/auth.ts`, bukan dari body/query request.
4. Akun seed demo (30 hari): `demo@selaras.app` (akses lewat tombol **Coba Demo** saat `ALLOW_DEMO_MODE="true"`).
