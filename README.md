# Sistem Pengajuan Judul Proposal Skripsi — UNCP Palopo

Progressive Web App (PWA) untuk pengajuan judul proposal skripsi mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo. Menggantikan alur cetak-isi-serahkan manual dengan formulir digital yang cepat, hemat kuota, dan mendukung offline-first.

> Dokumen agen: [`AGENTS.md`](AGENTS.md) · Blueprint: [`PLANNING.md`](PLANNING.md) · Desain UI: [`DESIGN.md`](DESIGN.md)

## Tech Stack

- **Runtime & package manager:** Bun
- **Build:** Vite 6
- **Frontend:** Vue 3 (`<script setup lang="ts">`) + TypeScript + Vue Router + Pinia
- **CSS:** Tailwind CSS 4 (`@tailwindcss/forms`, `@tailwindcss/typography`)
- **UI:** `@headlessui/vue`, `lucide-vue-next`
- **Backend:** Supabase (PostgreSQL + Auth + Storage + Edge Functions)
- **Offline:** vite-plugin-pwa (Workbox) + Dexie (IndexedDB)
- **Validasi:** VeeValidate + Zod

## Prasyarat

- [Bun](https://bun.sh) ≥ 1.1
- Akun & project [Supabase](https://supabase.com) (atau Supabase CLI untuk lokal)

## Setup

```bash
bun install
cp .env.example .env.local   # isi kredensial Supabase
bun run dev                  # http://localhost:5173
```

Isi `.env.local`:

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

## Database (Supabase)

Terapkan skema & RLS dari folder `supabase/migrations/` melalui Supabase SQL editor atau CLI:

```bash
supabase db push
```

Migrasi `0002_seed.sql` mengisi aturan kelayakan default (SKS ≥ 130, semester ≥ 7, PDK lulus, registrasi aktif) dan jadwal hari pengajuan contoh.

### Membuat akun awal

1. Buat user via Supabase Auth (email/password).
2. Baris `profiles` dibuat otomatis oleh trigger `handle_new_user` dengan role default `student`.
3. Untuk menjadikan seseorang `kaprodi`/`admin`, ubah kolom `role` pada tabel `profiles` lewat SQL editor.

## Perintah

| Perintah | Fungsi |
|---|---|
| `bun run dev` | Dev server (port 5173) |
| `bun run build` | Typecheck + build produksi |
| `bun run preview` | Preview hasil build |
| `bun run test` | Unit test (Vitest) |
| `bun run lint` | ESLint |
| `bun run typecheck` | `vue-tsc --noEmit` |

## Struktur

```
src/
├── features/{auth,proposals,kaprodi,admin}/   # UI per domain
├── lib/supabase/                              # satu-satunya pintu ke Supabase
├── lib/db.ts                                  # Dexie (draft offline)
├── stores/                                    # Pinia (auth, draft, sync)
├── composables/                               # useEligibility, useOfflineSync
├── components/                                # komponen UI bersama
└── router/                                    # Vue Router + role guards
supabase/
├── migrations/                                # skema + RLS + seed
└── functions/push-notify/                     # Edge Function Web Push
```

## Catatan PWA & Offline

- Draft proposal disimpan di IndexedDB (Dexie) dan otomatis tersinkron saat online.
- **Background Sync** hanya didukung di Chrome/Android. Di iOS Safari, sinkronisasi memakai fallback event `online` / `visibilitychange` (lihat `PLANNING.md` ADR-002).

## Lisensi

Proyek skripsi — penggunaan akademik.
