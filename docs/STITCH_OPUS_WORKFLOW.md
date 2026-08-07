# Stitch → Vue Autonomous Apply Workflow (Opus)

Playbook untuk agent (Claude Opus 4.8 / Cursor) yang **secara otonom** menarik desain dari Stitch, mengaudit konsistensi visual, dan menerapkan peningkatan ke codebase Vue.

---

## Apakah memungkinkan?

**Ya — dengan tingkat otonomi ~80–90%.**

| Bisa otonom | Perlu gate manusia |
|-------------|-------------------|
| Tarik HTML/screenshot per layar (jika `screenId` diketahui) | Rotasi API key / credential |
| Audit konsistensi token vs `DESIGN.md` | Approve perubahan besar layout |
| Update `style.css` @theme | Merge konflik jika 2 layar Stitch bentrok |
| Refactor komponen shared (`AppButton`, `AppShell`, …) | UAT di device fisik |
| Apply template per layar Vue (visual only) | Perubahan schema DB / RLS |
| `typecheck` + `lint` + perbaikan error | Commit/push (kecuali diminta) |

**Bukan** "replace seluruh repo dengan export Stitch" — logic Supabase, Pinia, router, offline sync **tetap** di Vue.

---

## Prerequisites (cek sebelum jalankan Opus)

- [ ] MCP `stitch` hijau di Cursor (`.cursor/mcp.json`)
- [ ] Project ID: `14817262903391037357`
- [ ] `.stitch/metadata.json` → array `screens` terisi (lihat § Inventory)
- [ ] `.stitch/DESIGN.md` = source of truth visual
- [ ] `DESIGN.md` repo selaras dengan Stitch design system
- [ ] Model: **Claude Opus 4.8** (thinking) untuk pass audit + apply

---

## Fase otonom (urutan wajib)

```
F0 Inventory   → daftar layar Stitch + mapping Vue
F1 Extract     → HTML + screenshot per layar
F2 Audit       → konsistensi token, komponen, copy ID
F3 Tokens      → style.css + DESIGN.md
F4 Components  → AppButton, StatusChip, AppShell, …
F5 Screens     → auth → student → kaprodi → admin
F6 Verify      → typecheck, lint, test, visual diff mental
F7 Report      → ringkasan perubahan + sisa gap
```

---

## F0 — Inventory layar Stitch

MCP `stitch-mcp-server` saat ini **tidak** punya `list_screens`. Isi manual dari canvas Stitch:

1. Buka https://stitch.withgoogle.com/projects/14817262903391037357
2. Catat tiap layar: **nama**, **screenId** (dari detail layar / export)
3. Update `.stitch/metadata.json`:

```json
"screens": [
  {
    "stitchTitle": "Login",
    "screenId": "PASTE_SCREEN_ID",
    "vueFile": "src/features/auth/LoginView.vue",
    "deviceType": "MOBILE",
    "status": "pending"
  }
]
```

`status`: `pending` | `applied` | `skipped`

---

## F1 — Extract (per layar)

Untuk setiap entry di `screens` dengan `status: pending`:

1. `get_screen_code` — `projectId` + `screenId`
2. `get_screen_image` — verifikasi layout
3. Simpan referensi ke `.stitch/refs/{screenId}.html` (opsional, untuk diff)
4. Jangan overwrite `.vue` sebelum audit F2

---

## F2 — Audit konsistensi (checklist Opus)

### Visual tokens

| Cek | Sumber benar | Target kode |
|-----|--------------|-------------|
| Primary `#132910` (`primary_container` `#283F24`) | DESIGN.md | `style.css` `--color-primary`, class `text-primary` |
| Background `#FFFADE` (palet mentah `#FFF78D`) | DESIGN.md | body bg, `bg-background` |
| Accent `#FBBC00` (`tertiary-fixed-dim`, palet mentah `#FFBF00`) | DESIGN.md | max 1 filled CTA per layar; teks `on-tertiary-fixed` `#261A00` |
| Radius interaktif 12px | DESIGN.md | `rounded-xl` (`AppButton`, `AppSelect`, input form) |
| Chip `rounded-full` | DESIGN.md | `StatusChip.vue` |
| Touch ≥ 44px | DESIGN.md | `AppButton` `min-h-11` |

### Komponen (DRY)

- [ ] Tombol → `AppButton` (bukan `<button>` mentah kecuali logout icon)
- [ ] Status → `StatusChip`
- [ ] Layout auth → centered `max-w-md`, tanpa AppShell
- [ ] Layout app → `AppShell` + slot actions
- [ ] Form panjang → `WordCountField`
- [ ] Kelayakan → `EligibilityChecklist`

### Copy & a11y

- [ ] Semua string UI Bahasa Indonesia
- [ ] Kontras WCAG AA teks `#283F24` di `#FFF78D` / `#FFFFFF`
- [ ] Label form punya `for` + `id`
- [ ] Tidak ada ALL CAPS headline

### Logic (jangan rusak)

- [ ] `useAuthStore`, `useSyncStore` tetap dipakai
- [ ] `@click` / `v-model` / `router.push` tidak dihapus
- [ ] Supabase hanya via `lib/supabase/`
- [ ] OfflineBar tetap di `App.vue`

**Output F2:** daftar gap per layar (token / komponen / copy).

---

## F3 — Tokens (global, sekali)

1. Bandingkan tailwind config di HTML Stitch `<head>` vs `@theme` di `src/style.css`
2. Update hanya token yang **disengaja** berubah di redesign
3. Sync `DESIGN.md` + `.stitch/DESIGN.md` jika Stitch design system di-export ulang
4. Jalankan `bun run typecheck` — pastikan tidak ada class Tailwind invalid

---

## F4 — Shared components

Urutan apply (satu PR mental per komponen):

1. `AppButton.vue`
2. `StatusChip.vue`
3. `AppShell.vue` (+ bottom nav mahasiswa jika ada di Stitch)
4. `EligibilityChecklist.vue`
5. `WordCountField.vue`
6. `OfflineBar.vue`
7. `ConfirmModal.vue`

Setelah tiap file: `bun run typecheck`.

---

## F5 — Screens (per mapping)

Untuk setiap `screens[]` entry:

1. Baca `.vue` existing (script + template)
2. Apply perubahan **hanya** `<template>` dan class
3. Pertahankan `<script setup>` — tambah import komponen jika perlu
4. Map HTML Stitch → komponen Vue existing (bukan copy HTML mentah)
5. Set `status: applied` di metadata
6. `bun run typecheck && bun run lint`

**Urutan disarankan:** Login → Register → StudentDashboard → ProposalForm → Kaprodi* → Admin*

---

## F6 — Verify

```bash
bun run typecheck
bun run lint
bun run test
bun run build
```

Manual smoke (agent dokumentasikan):

- `/login` render
- Login → dashboard role student
- Form proposal buka + word count
- Kaprodi antrian (jika ada akun test)

---

## F7 — Report

Agent wajib keluarkan:

1. Tabel layar: Stitch title → Vue file → status
2. Token yang berubah
3. Komponen baru/diubah
4. Gap yang tidak bisa di-apply (dan alasannya)
5. Rekomendasi UAT manusia

---

## Prompt siap pakai (paste ke chat Opus 4.8)

```
Autonomous Stitch apply — UNCP Skripsi PWA

Project: 14817262903391037357
Playbook: STITCH_OPUS_WORKFLOW.md
Design truth: .stitch/DESIGN.md + DESIGN.md

Jalankan F0–F7:
1. Baca .stitch/metadata.json — jika screens kosong, minta saya isi screenId atau infer dari Stitch MCP sebisa mungkin
2. Extract tiap layar (get_screen_code + get_screen_image)
3. Audit konsistensi visual & komponen (F2 checklist)
4. Apply tokens → components → screens (Vue only, keep all Supabase/Pinia logic)
5. typecheck + lint + test
6. Laporkan per F7

Rules:
- Jangan create_project baru
- Jangan hapus stores/router/lib/supabase
- Minimize scope per file
- Bahasa Indonesia untuk UI copy
```

---

## Keterbatasan saat ini

1. **Inventory layar** — `screens[]` perlu diisi manual (atau export dari Stitch UI) karena MCP lokal tidak expose `list_screens` / `get_project`.
2. **Vue, bukan React** — skill `stitch::react-components` tidak dipakai; convert manual ke `.vue`.
3. **Tool budget Cursor** — banyak MCP (headroom, hermes, graphify, stitch); nonaktifkan sementara yang tidak dipakai saat pass besar.
4. **Desain ≠ behavior** — animasi/micro-interaction Stitch mungkin disederhanakan di Vue.

---

## Peningkatan sistem menyeluruh (yang Opus bisa lakukan)

Selain per-layar, Opus bisa menjalankan **system pass**:

| Area | Tindakan |
|------|----------|
| Design tokens | Satukan hardcoded hex → `@theme` |
| Komponen | Hilangkan duplikasi class di features |
| Spacing | Normalisasi `px-4 py-4`, `space-y-4/5` |
| Typography | Satukan skala heading per DESIGN.md |
| Empty/loading | Pola skeleton konsisten |
| Mobile | `max-w-md` auth, bottom nav student |
| Kaprodi | `max-w-3xl`, prose preview konsisten |

---

## Satu hal yang masih perlu kamu (sekali)

**Isi `screens` di `.stitch/metadata.json`** dengan screenId dari canvas Stitch. Tanpa ini, Opus tidak bisa tarik HTML per layar secara presisi.

Setelah diisi, workflow di atas bisa dijalankan hampir penuh otonom dengan Opus 4.8.
