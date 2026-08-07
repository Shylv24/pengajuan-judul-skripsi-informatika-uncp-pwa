# Stitch MCP Setup — UNCP Skripsi Proposal PWA

Panduan setup **Metode 2**: Cursor + Stitch MCP + Stitch Skills untuk redesign dan apply desain ke proyek Vue.

---

## Yang sudah disiapkan di repo

| Item | Lokasi | Status |
|------|--------|--------|
| Stitch Skills (14 skills) | `.agents/skills/` | ✅ Terinstall |
| Design brief Stitch | `.stitch/DESIGN.md` | ✅ |
| Metadata project | `.stitch/metadata.json` | ✅ Project ID terisi — isi `screens[]` dari canvas Stitch |
| MCP config template | `.cursor/mcp.json.example` | ✅ |
| MCP config aktif | `.cursor/mcp.json` | ⚠️ Isi API key kamu |

---

## Project Stitch (redesign existing)

**URL:** https://stitch.withgoogle.com/projects/14817262903391037357  
**Project ID:** `14817262903391037357`

Ini adalah project redesign yang sudah dibuat user di Stitch UI — **jangan buat project baru**. Semua workflow MCP mengacu ke ID ini.

---

## Langkah 1 — Dapatkan Stitch API Key

1. Buka [stitch.withgoogle.com](https://stitch.withgoogle.com/) → login Google
2. Buka **Settings** (ikon gear) atau menu profil
3. Salin **API Key** (format biasanya `AIza...`)
4. Salin **Project ID** dari URL project — untuk PWA ini gunakan **project yang sudah ada** (lihat bagian "Project Stitch" di atas), jangan buat project baru. Contoh format Project ID dari URL:
   ```
   https://stitch.withgoogle.com/projects/9004493556380081097
   → projectId = 9004493556380081097
   ```

---

## Langkah 2 — Isi konfigurasi MCP di Cursor

Edit file:

```
.cursor/mcp.json
```

Ganti placeholder:

```json
"STITCH_API_KEY": "PASTE_YOUR_STITCH_API_KEY_HERE"
```

menjadi API key asli kamu.

> **Keamanan:** File `.cursor/mcp.json` sudah di-`.gitignore` — jangan commit API key.

**Alternatif (global, semua project):** tambahkan block `stitch` yang sama ke `~/.cursor/mcp.json` di samping headroom/hermes/graphify yang sudah ada.

---

## Langkah 3 — Reload Cursor

1. `Ctrl + Shift + P` → ketik **"Reload Window"** → Enter
2. Buka **Cursor Settings → MCP** (atau panel MCP di sidebar)
3. Pastikan server **`stitch`** status **hijau / connected**
4. Jika merah: cek API key, pastikan Node.js terinstall, coba jalankan manual:
   ```powershell
   $env:STITCH_API_KEY="your-key"
   npx -y stitch-mcp-server@latest
   ```

---

## Langkah 4 — Isi metadata Stitch project

Edit `.stitch/metadata.json`:

```json
"projectId": "PASTE_STITCH_PROJECT_ID_HERE"
```

Ganti dengan Project ID dari Stitch.

Opsional — salin credentials ke file lokal:

```powershell
Copy-Item .stitch\local.env.example .stitch\local.env
# Edit .stitch\local.env dengan API key + project ID
```

---

## Langkah 5 — Upload design system ke Stitch

Di chat Cursor baru, kirim prompt:

```
Upload design system ke Stitch:
- Baca .stitch/DESIGN.md
- Project ID dari .stitch/metadata.json
- Gunakan skill stitch::upload-to-stitch lalu create_design_system_from_design_md
- Tunggu konfirmasi saya sebelum upload
```

Atau upload manual di Stitch UI: import file `.stitch/DESIGN.md`.

---

## Langkah 6 — Generate / redesign layar di Stitch

Prompt contoh (setelah design system aktif):

```
Generate S-01 Login screen untuk UNCP Skripsi Proposal.
Mobile 360px, Bahasa Indonesia, ikuti .stitch/DESIGN.md.
```

```
Generate S-03 Student Dashboard dengan bottom nav 4 tab,
sticky eligibility checklist, dan daftar pengajuan.
```

---

## Langkah 7 — Apply desain Stitch ke kode Vue

Setelah layar final di Stitch, prompt di Cursor:

```
Sync desain Stitch ke Vue:
1. list_projects / get_screen untuk project di .stitch/metadata.json
2. Download HTML layar Login dari Stitch
3. Convert ke src/features/auth/LoginView.vue
   - HANYA ubah <template> dan class Tailwind
   - PERTAHANKAN <script setup>, Pinia, Supabase logic
   - Pakai komponen existing: AppButton, AppShell, StatusChip
4. Update src/style.css @theme jika DESIGN.md Stitch berubah
5. Jalankan bun run typecheck && bun run lint
```

**Urutan apply (disarankan):**

1. `src/style.css` — tokens
2. `src/components/AppButton.vue`, `StatusChip.vue`, `AppShell.vue`
3. `LoginView.vue` → `RegisterView.vue`
4. `StudentDashboard.vue` → `ProposalForm.vue`
5. `KaprodiDashboard.vue` → `ReviewDetail.vue`
6. `AdminDashboard.vue` + sub-views

---

## Skills yang tersedia

| Skill | Kegunaan untuk proyek ini |
|-------|---------------------------|
| `stitch::manage-design-system` | Upload/apply DESIGN.md |
| `stitch::generate-design` | Generate/edit layar di Stitch |
| `stitch::upload-to-stitch` | Upload file ke Stitch |
| `stitch::extract-design-md` | Tarik DESIGN.md dari kode Vue |
| `stitch::code-to-design` | Push kode Vue ke Stitch sebagai referensi |
| `design-md` | Generate/analyze DESIGN.md |
| `stitch::react-components` | ⚠️ React — untuk Vue, convert manual |

> Proyek ini **Vue 3**, bukan React. Skill `react-components` tidak dipakai langsung — gunakan HTML export + convert manual ke `.vue`.

---

## Prompt siap pakai (copy-paste)

### Upload kode existing ke Stitch (referensi)

```
Gunakan stitch::code-to-design:
Upload frontend Vue di D:\Shylv Projects\Website\My-Web-Skripsi-PWA
ke Stitch project [PROJECT_ID] sebagai referensi desain existing.
```

### Pull desain terbaru dari Stitch

```
Untuk Stitch project [PROJECT_ID]:
1. list_screens
2. get_screen untuk layar "Login" dan "Student Dashboard"
3. Bandingkan HTML dengan LoginView.vue dan StudentDashboard.vue
4. Apply perubahan visual saja ke Vue
```

### Full redesign flow

```
Redesign flow UNCP Skripsi PWA:
1. Baca .stitch/DESIGN.md dan DESIGN.md
2. Apply design system ke semua layar di Stitch project [PROJECT_ID]
3. Setelah saya approve desain di Stitch, sync ke Vue:
   - components dulu, lalu auth, student, kaprodi, admin
   - keep all Supabase/Pinia/router logic
   - run typecheck + lint
```

---

## Troubleshooting

| Masalah | Solusi |
|---------|--------|
| MCP `stitch` tidak muncul | Reload Window; cek JSON valid di `.cursor/mcp.json` |
| MCP merah / disconnect | API key salah; coba `npx -y stitch-mcp-server@latest` di terminal |
| Tools Stitch tidak muncul di chat | Cursor limit ~40 tools total — kamu sudah punya headroom+hermes+graphify; disable MCP yang tidak dipakai sementara |
| Remote URL MCP gagal | Jangan pakai `url: https://stitch.googleapis.com/mcp` — pakai `npx stitch-mcp-server` (local wrapper) |
| Upload DESIGN.md gagal | File besar → gunakan script Python di `.agents/skills/stitch-upload-to-stitch/scripts/upload_to_stitch.py` |
| Desain Stitch tidak match Vue | Convert manual; jangan replace seluruh `.vue` file |

---

## File terkait

- `.stitch/DESIGN.md` — design system + screen inventory untuk Stitch
- `.agents/skills/` — Stitch skills (jangan edit manual)

---

*Setup selesai setelah Langkah 1–3 (API key + MCP connected). Langkah 4–7 dilakukan saat mulai redesign.*
