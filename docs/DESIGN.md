---
version: beta
name: UNCP Skripsi Proposal
description: Mobile-first academic PWA for thesis title submission — Program Studi Informatika, Universitas Cokroaminoto Palopo.
source_palette: "https://colorhunt.co/palette/ffbf00fff78d467235283f24"
last_updated: 2026-08-12
colors:
  primary: "#132910"
  primary_container: "#283F24"
  secondary: "#3D692D"
  secondary_container: "#BEF1A5"
  tertiary_fixed_dim: "#FBBC00"
  on_tertiary_fixed: "#261A00"
  background: "#FFFADE"
  surface: "#FFFFFF"
  error: "#B91C1C"
typography:
  headline-lg: { fontFamily: Inter, fontSize: 24px, fontWeight: 600 }
  headline-md: { fontFamily: Inter, fontSize: 20px, fontWeight: 600 }
  body-md: { fontFamily: Inter, fontSize: 16px, fontWeight: 400 }
  body-sm: { fontFamily: Inter, fontSize: 14px, fontWeight: 400 }
  label-sm: { fontFamily: Inter, fontSize: 12px, fontWeight: 500 }
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  xl: 12px
  full: 9999px
spacing:
  base: 16px
  section: 24px
  gutter: 16px
---

# UNCP Skripsi Proposal — Design System

## Overview

PWA pengajuan judul skripsi Prodi Informatika Universitas Cokroaminoto Palopo. Dipakai mahasiswa (ponsel, koneksi tidak stabil) dan staf (Kaprodi/Admin). Nada visual: **formal, tenang, terpercaya** — alat administrasi akademik, bukan landing page startup.

Palette: [Color Hunt #FFBF00 #FFF78D #467235 #283F24](https://colorhunt.co/palette/ffbf00fff78d467235283f24). Token implementasi di `src/style.css` (Material Design 3–inspired).

### Prinsip

| Prinsip | Aplikasi |
|--------|----------|
| Mobile-first | Target sentuh ≥ 44px; aksi utama di jangkauan ibu jari |
| Kejelasan | Status kelayakan & pengajuan selalu terlihat; alasan blokir tidak disembunyikan |
| Teks panjang | Temuan Masalah / Usulan Solusi: line-height 1.6, hitung kata live |
| Hierarki datar | Kontras border + surface, bukan tumpukan shadow |
| Satu aksen emas | `#FBBC00` / `tertiary-fixed-dim` — maksimal satu elemen menonjol per layar |
| Motion ringan | Transisi ≤ 280ms; hormati `prefers-reduced-motion` |
| App-like scroll | Scrollbar disembunyikan global; scroll tetap berfungsi (touch/roda) |
| Responsif | Mahasiswa: bottom nav + FAB (mobile) / sidebar (desktop); staf: layout khusus per peran |

## Colors

| Token CSS | Hex (approx) | Peran |
|-----------|--------------|-------|
| `--color-primary` | `#132910` | Teks utama, tombol primer, FAB aktif |
| `--color-primary-container` | `#283F24` | Header icon, badge institusi |
| `--color-secondary` | `#3D692D` | Link, border, sukses, toggle aktif |
| `--color-secondary-container` | `#BEF1A5` | Chip aktif nav, tonal button |
| `--color-tertiary-fixed-dim` | `#FBBC00` | Revisi, highlight tunggal, halo FAB |
| `--color-on-tertiary-fixed` | `#261A00` | Teks/ikon di atas amber (`accent`, chip Revisi) |
| `--color-on-tertiary-container` | `#CF9B00` | Aksen pada surface gelap/kontainer — **bukan** di atas `tertiary-fixed-dim` |
| `--color-background` | `#FFFADE` | Latar halaman (krem hangat) |
| `--color-surface` | `#FFFFFF` | Kartu, form, modal |
| `--color-error` | `#B91C1C` | Ditolak, validasi gagal |

- Teks body di `background` atau `surface`: `--color-on-surface` (`#1E1C00`) — WCAG AA.
- Tombol/chip amber: selalu `text-on-tertiary-fixed` di atas `bg-tertiary-fixed-dim` (kontras gelap di kuning).
- Jangan pakai indigo/violet default AI; jangan full-page emas.

## Dark mode (mode gelap)

Tema dikendalikan **seluruhnya lewat token**: blok `html.dark { --color-*: … }` di `src/style.css` menimpa variabel `@theme`, sehingga utility Tailwind (yang merujuk `var(--color-*)`) ikut berganti tanpa mengubah komponen. Kelas `dark` dikelola `src/stores/theme.ts` + skrip anti-FOUC di `index.html`.

| Token (kunci) | Light | Dark |
|---|---|---|
| `background` / `on-background` | `#FFFADE` / `#1E1C00` | `#161510` / `#EDE9DB` |
| `surface` / `on-surface` | `#FFFFFF` / `#1E1C00` | `#201F19` / `#ECE8DA` |
| `surface-container-lowest` → `highest` | putih → `#EEE67E` | `#13120D` → `#4B483E` |
| `primary` / `on-primary` | `#132910` / `#fff` | `#AED0A1` / `#13270E` |
| `secondary` / `on-secondary` | `#3D692D` / `#fff` | `#A5D693` / `#15300D` |
| `secondary-container` / on | `#BEF1A5` / `#436F32` | `#3F6932` / `#CAECB7` |
| `tertiary-fixed-dim` / `on-tertiary-fixed` | `#FBBC00` / `#261A00` | **tetap** (amber cocok di gelap) |
| `error` / `on-error` | `#B91C1C` / `#fff` | `#FFB4AB` / `#690005` |
| `error-container` / on | `#FFDAD6` / `#93000A` | `#93000A` / `#FFDAD6` |
| `success` / `on-success` | `#467235` / `#FFFFFF` | `#67A155` / `#0E2109` |

> **Prinsip palet dark (audit 2026-08-12):** netral hangat zaitun yang lebih terang & bersih (bukan hitam murni), tangga elevasi `container-lowest → container-highest` berjenjang jelas (L ±0,6% → 6,5%) agar kartu terlihat mengambang, teks krem `#ECE8DA` (bukan putih murni), aksen amber `#FBBC00` dipertahankan. **Container fill (panel aktif/nav/tonal button) sengaja diterangkan** (`primary-container #3A622D`, `secondary-container #3F6932`, `tertiary-container #6F5800`, `surface-variant #57534A` — L ±9-11%) agar tidak nyaru dengan `background`/`surface` (separasi ≥ 2:1) sambil menjaga teks di atasnya ≥ 4.5:1. Semua pasangan diverifikasi kalkulasi WCAG. Meta `theme-color` dark = `#201F19`.

Aturan dark mode:

- **Mode default = Terang** (`light`); pengguna bisa pilih **Terang** / **Gelap** / **Sistem** via segmented control **Mode Tampilan** di halaman Profil (semua role). Pilihan tersimpan di `localStorage['uncp-theme']`; hanya saat memilih `system` perubahan tema OS diterapkan langsung live (listener `prefers-color-scheme`).
- **Anti-FOUC:** skrip inline di `index.html` menerapkan kelas `dark` + `color-scheme` sebelum paint pertama; `theme.init()` menyinkronkan state setelah mount.
- **`color-scheme`:** `:root { color-scheme: light }` / `html.dark { color-scheme: dark }` — scrollbar, checkbox, dan kontrol native ikut gelap.
- **Browser chrome:** `<meta name="theme-color">` diperbarui saat ganti tema (light `#283F24`, dark `#201F19`).
- **Transisi seamless:** JS menambah kelas `html.theme-transition` selama ±350ms saat ganti tema (transisi warna 260ms, di dalam `prefers-reduced-motion: no-preference`); tidak mengganggu transisi nav/route yang sudah ada.
- **Tetap terang:** lembar Lampiran (`lampiran-sheet`, preview layar = hasil cetak) — `html.dark .lampiran-sheet` memaksa putih + teks hitam; logo Google; splash screen brand.
- **Kontras wajib:** jangan pakai `text-white` di atas `bg-success` (dark: hijau terang) — pakai `text-on-success`; jangan `text-primary` di atas `bg-primary-fixed` (pakai `text-primary-container`); jangan `text-on-tertiary-container` di atas `bg-tertiary-fixed`. Overlay modal memakai `dark:bg-black/60`.
- **JANGAN pakai token gelap di atas container di dark mode:** `text-on-primary` (`#13270E`) dan `text-on-secondary` (`#15300D`) hanya boleh di atas fill **terang** (`bg-primary` / `bg-secondary` / `bg-*-fixed`). Di atas `bg-*-container` pada dark mode, teks/ikon hijau gelap itu nyaru (≈1.6–1.9:1) — wajib pakai `text-on-*-container` (hijau terang). Untuk **logo / avatar / ikon** gunakan pola *mode-aware*: `bg-*-container text-on-primary dark:text-on-primary-container` (putih di mode terang, hijau terang di gelap). Pasangan container-on-container selalu ≥ 4.5:1 di kedua mode.
- Utility `dark:` tersedia via `@custom-variant dark` untuk pengecualian.

## Typography

**Inter** + `system-ui`. Maks **2 bobot per layar** (400 + 600). Judul sentence case — bukan ALL CAPS. Skala: `text-headline-lg`, `text-headline-md`, `text-body-md`, `text-body-sm`, `text-label-sm`, `text-caption`. Gunakan `text-balance` pada judul sambutan.

## Auth desktop (lg+)

Halaman **Login**, **Daftar**, dan **Buat Akun Mahasiswa** (`/lengkapi-profil`) memakai komposisi *split-screen* khusus desktop (`≥ lg`); di bawah `lg` (mobile/PWA) tampilan tetap kartu terpusat seperti sebelumnya — hanya varian `lg:` yang ditambahkan, tidak ada markup mobile yang berubah.

| Aspek | Implementasi |
|--------|--------------|
| Grid | `lg:grid lg:h-dvh lg:grid-cols-[1.05fr_1fr]` — panel kiri + kolom form kanan |
| Panel brand | `AuthDesktopPanel.vue`: latar `bg-primary-container` (light) / `dark:bg-surface-container-low`; tekstur titik statis; logo mark + wordmark **UNCP Skripsi**; headline `text-4xl/5xl` (`text-primary-fixed` / `dark:text-on-surface`) dengan **kata aksen amber** (prop `accent-word`, bukan gradient); baris aksen amber; 3 langkah (chip amber `bg-tertiary-fixed-dim` + `text-on-tertiary-fixed`, spine penghubung, chip pertama ber-pulse); dekorasi radial + watermark ikon (tanpa aset gambar); **ikuti tema otomatis** |
| Kolom form | **Double-Bezel** (desktop): shell luar `rounded-[2rem]` tinted ring + inti `rounded-[1.625rem]` `bg-surface/95` + `lg:backdrop-blur-sm` + inner highlight + ambient shadow ber-tint; `lg:max-w-xl`, scroll aman; heading ringkas; hero mobile disembunyikan (`lg:hidden`) |
| Mobile | Blob dekoratif `lg:hidden`; hero logo + judul tetap seperti semula |
| Kontras | Semua pasangan token mode-aware (aturan §Dark mode): tanpa dark-on-dark, pasangan amber `#FBBC00`/`#261A00` dipertahankan |
| Motion | **Desktop-only & LCP-safe (audit Lighthouse 2026-08-13):** dekorasi = gradient radial + tekstur titik **statis** (tanpa `filter: blur`); koreografi entrance terbatas — headline **statis** (LCP), brand mark/subtitle/langkah/footer slide-in stagger ≤0.6s (`animate-auth-slide`), kartu form `animate-auth-rise` 80ms; satu pulse amber lembut (3.2s) di chip langkah pertama; shine-sweep tombol Google saat hover. Semua `lg:` (mobile tak berubah), transform/opacity murni, dinetralkan `prefers-reduced-motion`. Hasil: desktop 100 (SI 1.1s) |

## Layout & breakpoints

| Breakpoint | Mahasiswa | Staf (Kaprodi/Admin) |
|------------|-----------|----------------------|
| `< lg` (< 1024px) | Bottom nav 5-slot (2 + FAB + 2), `pb-[5.75rem]` pada main | Bottom nav 3-tab (Beranda · Notifikasi · Profil) + sliding highlight; Admin: tab strip scroll horizontal (`AdminMobileTabs`) di konten |
| `≥ lg` | Sidebar kiri rail ikon (~76px), expand ke 240px saat hover/`focus-within` **mendorong konten utama** (fluid); label fade-in; konten `max-w-4xl` | Admin: pola sama; Kaprodi: `max-w-5xl`; bottom nav disembunyikan; Notifikasi / Profil / Keluar di **footer sidebar** |

- Padding horizontal konten: `16px` (`px-4`).
- Jarak antar section: `20–24px` (`space-y-5` / `space-y-6`).
- Form pengajuan: **tanpa** bottom nav (mode fokus); action bar tetap di atas safe area.
- **Overflow horizontal**: `overflow-x: clip` pada `html` / `body` / root `App.vue`; `overflow-x-clip` pada `main` di `AppShell`. **Jangan** `overflow-x-hidden` pada ancestor header sticky (memutus `position: sticky`).

### Header sticky

| Aturan | Implementasi |
|--------|----------------|
| Chrome halaman | `AppShell` `<header class="sticky top-0 z-30 …">` — tetap di atas saat scroll (mahasiswa, admin, kaprodi, halaman tinjau) |
| Latar header | `bg-surface` solid (+ `supports-[backdrop-filter]:bg-surface/95` blur opsional) agar konten tidak tembus |
| Cetak Lampiran | Toolbar `LampiranSatu` / `LampiranDua`: `sticky top-0 z-30 shrink-0` |
| Isi header | Judul + tombol kembali (jika `back`) + slot `header-actions` opsional — **bukan** Notifikasi/Profil/Keluar |

### Scroll & scrollbar

| Aturan | Implementasi |
|--------|----------------|
| Scrollbar global | Disembunyikan di `html` / `body` (`scrollbar-width: none`) |
| Area scroll lokal | Kelas `scrollbar-hide` pada tabel, modal, textarea panjang |
| Scroll tetap aktif | Touch swipe, mouse wheel, keyboard — hanya UI bar yang hilang |

## Form controls — `AppSelect`

Ganti `<select>` native dengan **`AppSelect.vue`** (Headless UI Listbox + Teleport) di seluruh admin form, jadwal, filter penugasan, dan `ProposalForm`.

- Label pakai elemen HTML `<label>` (bukan `ListboxLabel` di luar tree).
- `ref` pada wrapper tombol, bukan pada `ListboxButton` langsung.
- Dropdown di-teleport ke `body`; posisi dihitung ulang saat scroll/resize.
- Opsi panjang: truncate + `title` tooltip.

## Mobile keyboard chrome

Composable **`useMobileKeyboard`** (di `App.vue`) menambahkan kelas `keyboard-open` pada `<html>` saat input/textarea fokus di viewport mobile. **`BottomNav`** dan action bar shell disembunyikan agar field tidak tertutup keyboard.

- `index.html`: `viewport-fit=cover` + `interactive-widget=resizes-content`.
- Layar auth (`LoginView`, `RegisterView`, `StaffLoginView`) scrollable penuh saat keyboard terbuka.
| Jangan | Scrollbar default OS pada tab nav; panah scroll Windows pada strip horizontal; `overflow-x-hidden` di parent sticky header |

```html
<!-- Contoh: tabel lebar desktop -->
<div class="scrollbar-hide overflow-x-auto">…</div>
```

### Z-index

| Lapisan | Kelas | Nilai |
|---------|-------|-------|
| Header sticky | `z-30` | 30 |
| Nav sliding indicator | `z-[1]` (host `isolate`) | 1 |
| Item nav / konten interaktif | `z-10` | 10 |
| Badge notifikasi | `z-20` | 20 |
| Action bar / bottom nav | `z-40` | 40 |
| PWA prompt (install / update) | `z-[65]` | 65 |
| Toast FAB feedback | di atas nav | absolute `-top-11` |

## Navigation — sliding highlight

Semua nav dengan state aktif memakai **`NavSlidingHighlight`** + atribut `data-nav-key` pada setiap item.

| Komponen | Orientasi | Varian indikator |
|----------|-----------|------------------|
| `BottomNav.vue` | Horizontal grid 5-col (mahasiswa) / 3-col (staf) | `secondary` (hijau solid), sel penuh `rounded-2xl` |
| `StudentSidebar.vue` | Vertikal | `secondary`, `rounded-xl` |
| `AdminSidebar.vue` | Vertikal | `secondary-container` |
| `KaprodiSidebar.vue` | Vertikal | `secondary` |
| `SidebarAccountNav.vue` | Vertikal (footer) | `secondary-container` |
| `AdminMobileTabs.vue` | Grid 3×2 di area konten | `secondary` (hijau solid) |
| Segmented filter (Kaprodi, Pengajuan) | Horizontal | `primary` |

- Item aktif: **hanya** ubah warna teks + font-weight; background dari indikator mengambang.
- Transisi indikator: `.nav-sliding-indicator` di `style.css` (~320ms spring); **terpisah** dari transisi halaman.
- Composable: `useSlidingHighlight.ts` — `ResizeObserver`, `IntersectionObserver`, double `rAF`, remeasure on `lg` breakpoint.
- **Tab shell** (`TabShellLayout.vue`): navbar + sidebar **tidak** ikut `route-fade`; konten tab di-**`keep-alive`** + fade ringan `shell-content-fade` (opacity saja, ~180ms); motion indikator tetap di bottom nav.

## Navigation — Staf (Admin / Kaprodi)

Admin dan Kaprodi berbagi **TabShellLayout** dengan mahasiswa untuk tab Beranda / Notifikasi / Profil — bottom nav persisten + `keep-alive` + fade konten (tanpa remount data).

| Peran | Mobile | Desktop (`lg+`) |
|-------|--------|-----------------|
| **Admin** | Bottom nav 3-tab + tab strip scroll horizontal (`AdminMobileTabs`) + wayfinder prev/next di konten | Sidebar kiri (tab admin + Notifikasi / Profil / Keluar di footer); header hanya judul |
| **Kaprodi** | Bottom nav 3-tab + wayfinder Antrian/Semua + kartu proposal | Sidebar kiri (Antrian + Notifikasi / Profil / Keluar); header hanya judul; konten `max-w-5xl` |

Tab pengaturan admin disinkron ke URL: `/admin?tab=students` atau `/admin?tab=form`. Navigasi antar tab: sidebar desktop, strip horizontal mobile, dan **`SectionWayfinder`** (Sebelumnya / Selanjutnya). Tab **Formulir** mengelola `form_fields` (label, min kata, wajib, urutan drag-and-drop ala Google Form, aktif) dan **Tema penelitian** (`research_themes` per tahun akademik + konsentrasi). Mahasiswa memilih tema lewat dropdown `theme_select`. Tab **Notifikasi** mengirim pengumuman manual ke mahasiswa dan mengatur aturan otomatis (hari pengajuan buka/tutup, pengingat verifikasi tanpa pengajuan) dengan on/off, jam, dan interval.

Tab admin saat ini (urutan nav): **Ringkasan · Verifikasi · Jadwal · Mahasiswa · Dosen · Formulir · Notifikasi · Pembayaran · Panduan · Kriteria**.

- **Pembayaran** (`AdminPayments`): upload CSV keuangan (`nim` wajib, `paid_at` opsional) → import massal registrasi + auto-approve verifikasi; riwayat batch di `payment_imports`. Kolom penting: NIM, status hasil import, tombol pilih file CSV (input `accept=".csv"`).
- **Panduan** (`AdminWritingGuides`): CRUD panduan PDF — kartu judul/deskripsi/kategori, toggle `visible_after_approval` & aktif, sort order; delete dengan konfirmasi frase `HAPUS PANDUAN <title>`; pratinjau URL publik bucket `guides`.
- **Kriteria** (`AdminRules`): tiap rule kelayakan punya toggle `AppToggle` (aktif/nonaktif) + input numerik untuk rule SKS/semester; rule boolean (`require_pdk`, `require_registration`, `use_payment_import`) **tanpa** sub-toggle nilai — enforcement ditentukan `is_active` saja (migrasi 0026). Perubahan langsung memengaruhi checklist mahasiswa.

### Admin — tab default `Ringkasan`

Saat masuk dashboard admin, tampil **AdminStatsOverview**:

- Grid 4 metrik: total pengajuan, disetujui, ditolak, menunggu review
- Kartu mahasiswa terdaftar & antrian verifikasi (tap → navigasi tab)
- Tren 6 bulan: bar chart CSS — track `h-44`, batang `%` relatif ke track (bukan parent tinggi auto); angka di atas batang
- Distribusi konsentrasi + status peninjauan + aktivitas terbaru (tabel desktop / daftar mobile)

Tab **Mahasiswa**: tab gelombang **Semester berjalan** / **Semua mahasiswa** / per tahun Ganjil–Genap; tabel desktop sortable (klik header) + pencarian nama/NIM/telepon/email/angkatan + kolom pembimbing; mobile daftar kompak tap-to-edit.
Tab **Dosen**: sub-tab **Kelola Dosen** (CRUD) + **Penugasan**; filter periode gelombang; panel penugasan dengan filter Belum/Sudah/Semua + cari; beban dosen sortable.

## Navigation — Mahasiswa

Konfigurasi nav terpusat: `src/features/proposals/studentNav.ts` (`STUDENT_NAV_ITEMS`, `resolveStudentNavKey`).

### Mobile (`BottomNav.vue`)

```
[ Beranda ] [ Pengajuan ]  ( ● Ajukan )  [ Notifikasi ] [ Profil ]
```

- Layout **grid 5 kolom** — indikator meluncur pada **sel penuh** (ikon + label).
- `data-nav-key` pada `RouterLink`, bukan span ikon dalamnya.
- **FAB tengah** (`z-20`): lingkaran 56px, `bg-primary`, ring `ring-surface`, naik `-mt-5`.
- Nonaktif: tap FAB → toast alasan (3,2s) di atas bar.
- Item aktif: sliding pill `secondary` + teks putih (`text-on-secondary`), label bold.
- Tinggi bar: `4.75rem` + `pb-safe`; main `pb-[6.5rem]` saat FAB aktif.

### Desktop (`StudentSidebar.vue` / `AdminSidebar.vue` / `KaprodiSidebar.vue`, `lg+`)

- **Fixed** `inset-y-0 left-0` full viewport height (tetap terlihat saat scroll).
- Layout: sidebar sticky in-flow; hover melebar `4.75rem` → `15rem` dan **mendorong** kolom konten + header. Label di dalam layout 15rem, diungkap oleh clip (bukan overlay tetap).
- Brand row `h-16` sejajar header; footer akun (`SidebarAccountNav`: Notifikasi / Profil / Keluar) di bawah — **bukan** di header.
- Mahasiswa: Notifikasi & Profil tetap di nav utama; footer hanya **Keluar** (+ FAB jika ada).
- Hover / `focus-within`: width + label fade ~380ms.

### Filter pengajuan (`ProposalListView`)

Segmented Semua / Berjalan / Riwayat — `NavSlidingHighlight` varian `primary`.

### Form pengajuan (`ProposalForm.vue`)

Tanpa bottom nav; route `proposal-form` tetap menyorot tab Pengajuan saat kembali.

### Hierarki & kartu

- Beranda: judul `Halo, {nama}` di header `AppShell` — tanpa duplikasi h2 di konten.
- Kartu pengajuan: judul `min-w-0 flex-1`, `StatusChip` `shrink-0`.

State FAB: `AppShell` + `useStudentProposalFab`.

## Components

### Tombol (`AppButton`)

Varian: `primary`, `tonal`, `accent`, `danger`, `ghost`. Ukuran: `sm` (min-h-9), `md` (min-h-11), `lg` (min-h-12). Radius `rounded-xl`.

| Varian | Fill | Teks |
|--------|------|------|
| `primary` | `bg-primary` | `text-on-primary` |
| `tonal` | `bg-secondary-container` | `text-on-secondary-container` |
| `accent` | `bg-tertiary-fixed-dim` | `text-on-tertiary-fixed` (cokelat gelap — wajib untuk Revisi Kaprodi) |
| `danger` | `bg-error` | `text-on-error` |
| `ghost` | border `secondary` | `text-secondary` |

- Gunakan `sm` untuk aksi dalam baris list (mis. Aktifkan/Nonaktifkan dosen).
- Jangan pakai teks link polos untuk aksi destruktif — gunakan `danger` atau `ghost` dengan border.
- **Jangan** `accent` dengan `text-on-tertiary-container` — kuning di kuning, label “nyaru”.

### Toggle (`AppToggle`)

- Track: `h-7 w-12`, `rounded-full`, `p-0.5`, `shrink-0`.
- Thumb: `h-6 w-6` putih, `translate-x-0` / `translate-x-5` — **selalu** di dalam track (jangan clip).
- Baris list: label `flex-1 min-w-0`, toggle `shrink-0 ml-auto` dengan `gap-3`.
- Aktif: `bg-secondary`; nonaktif: `bg-outline-variant/70`.

### Status chip (`StatusChip`)

`Draft`, `Sedang Ditinjau`, `Revisi` (`bg-tertiary-fixed-dim` + `text-on-tertiary-fixed`), `Disetujui` (hijau), `Ditolak` (merah). Radius `rounded-full`.

### Segmented control (filter/tab konten)

Pola: wrapper `rounded-xl border border-outline-variant bg-surface-container-low p-1` + `NavSlidingHighlight` varian `primary`.

Contoh: Kaprodi Antrian/Semua, Pengajuan Semua/Berjalan/Riwayat.

### Eligibility checklist (`EligibilityChecklist`)

- **grid**: 2×2 mobile, 4 kolom `sm+` — SKS, Semester, PDK, Registrasi.
- **list**: baris vertikal untuk detail.
- Gagal: `border-error/30 bg-error-container/40`; lulus: `secondary-container`.

### Kartu pengajuan / admin

`rounded-2xl border border-secondary/25 bg-surface` — **tanpa** `shadow-sm` pada kartu konten. Hover: `border-secondary/60`.

### Offline bar

Slim bar emas: "Mode offline — draft tersimpan di perangkat".

### PWA install & update (`PwaPrompt.vue`)

Banner fixed di bawah layar, di atas bottom nav pada mobile (`max-lg:bottom-[5.75rem]`).

| Prioritas | Banner | Aksi |
|-----------|--------|------|
| 1 | Versi baru tersedia | Muat Ulang |
| 2 | Pasang Aplikasi | Pasang / Cara Pasang (iOS) |
| 3 | Siap offline | Auto-dismiss ~6s |

- Card: ikon app 44px, judul `text-body-sm font-semibold`, tombol **Nanti** (snooze 3 hari) + **Pasang**.
- Android/Chrome: `beforeinstallprompt` via `stores/pwa.ts`.
- iOS Safari: panduan Share → Tambahkan ke Layar Utama (tanpa native prompt).
- Penjadwalan: `usePwaInstallPrompt` — 4s setelah buka app, 2s setelah login; skip halaman auth.
- Fallback manual: menu **Profil** → Pasang Aplikasi / Cara Pasang di Layar Utama.

### Auth

- Login mahasiswa: Google + NIM, dekorasi blur halus (bukan hero illustration).
- Portal staf: minimal, `noindex`, tanpa branding pengajuan skripsi.

## Forms

- Input: tinggi `h-11` / `h-12`, `rounded-xl`, border `secondary` atau `outline-variant`.
- Action bar form: Simpan Draf (ghost) + Kirim (primary), fixed di bawah layar.
- Word count Temuan (≥300) / Solusi (≥200) dengan feedback on blur.
- Textarea panjang: `scrollbar-hide` (bukan scrollbar terlihat).

## Pencetakan & Ekspor Lampiran

- **Font Klasik Resmi**: Seluruh form cetak (`LampiranSatu` dan `LampiranDua`) harus menggunakan gaya cetak formal dengan font **Times New Roman** (diset melalui inline style `font-family: 'Times New Roman', Times, serif`), teks berwarna hitam legam (`text-black`), dan tata letak paragraf *justify*.
- **Kop Surat (Grid 3-Kolom)**: Header institusi dengan logo harus ditata menggunakan `grid-cols-[6rem_1fr_6rem]`. Ini menjaga teks tetap presisi di tengah tanpa saling tumpang-tindih (overlap) atau terdorong oleh logo saat teks panjang (contoh: teks alamat).
- **Tata Letak Penilaian/Cetak**: Poin-poin penilaian atau isi lampiran menggunakan kotak border solid (`border border-black`). Blok tanda tangan ditandai dengan kelas `break-inside-avoid` agar tidak terpotong (orphaned) ke halaman baru sendirian.

## Drag and Drop (DND) UX

- Elemen *Drop Zone* (seperti unggah CSV Pembayaran atau unggah PDF Panduan) **harus memakai `<div>`** ber-atribut `role="button" tabindex="0"` dilengkapi dengan aksi klik yang memicu (*trigger*) `<input type="file" class="hidden">` secara programatik (lewat `ref.click()`).
- **Jangan pernah** memakai tag `<label>` sebagai *drop zone* utama! Perilaku bawaan `<label>` di beberapa peramban meneruskan *event drop* ke `<input>`, yang justru mengganggu fungsi DND (seperti memicu event *change* dengan *file* kosong dan menimpa *file* hasil DND).
- Semua elemen anak (seperti teks instruksi dan ikon) di dalam zona seret harus diberi kelas `pointer-events-none` untuk mencegah efek berkedip (*flicker* `dragleave`) saat menyeret file tepat di atas teks.

## Motion

- Entrances: `animate-fade-in-up`, stagger list (`.stagger`).
- Nav indicator: `.nav-sliding-indicator` ~320ms spring (transform/width).
- Tab content: `keep-alive` + `.shell-content-fade` (opacity) di `TabShellLayout`; navbar tetap.
- Full page: `.route-fade` untuk login, form fokus, kaprodi/admin.

## Do's and Don'ts

**Do**

- Kontras AA; copy Bahasa Indonesia; ikon Lucide 20–24px stroke 1.75–2.25.
- Satu FAB / satu tombol emas per layar mahasiswa.
- Beri alasan saat aksi dinonaktifkan (toast atau banner `lg:hidden` di konten).
- `shrink-0` pada kontrol interaktif di ujung baris (toggle, tombol aksi).
- Tab admin mobile: strip scroll horizontal (`AdminMobileTabs`) — kini 10 tab; hindari grid penuh yang memakan ruang vertikal.
- `min-w-0` + `shrink-0` pada baris judul + chip status di kartu pengajuan.

**Don't**

- Tab login staf di halaman publik mahasiswa.
- Action bar + bottom nav dobel untuk CTA yang sama (overlap visual).
- `shadow-sm` pada kartu daftar/konten — gunakan border saja.
- Scrollbar terlihat pada nav atau halaman utama.
- Toggle atau tombol yang terpotong di tepi kartu (kurang `gap` / `shrink-0`).
- Teks link polos untuk aksi penting yang mudah "nyaru" dengan label.
- `text-on-tertiary-container` di atas `bg-tertiary-fixed-dim` (tombol Revisi / chip).
- `overflow-x-hidden` pada ancestor header sticky.
- Emoji di status/error; sidebar penuh di mobile mahasiswa.

## File referensi

| File | Isi |
|------|-----|
| `src/style.css` | Token `@theme`, animasi, `pb-safe`, `scrollbar-hide`, sidebar desktop, reduced motion |
| `src/components/NavSlidingHighlight.vue` | Floating indicator wrapper |
| `src/composables/useSlidingHighlight.ts` | Posisi indikator nav |
| `src/components/AppShell.vue` | Layout responsive, sticky header, provide FAB context |
| `src/components/AppButton.vue` | Varian tombol termasuk `accent` (revisi) |
| `src/components/BottomNav.vue` | Nav mobile + FAB |
| `src/components/StudentSidebar.vue` | Nav desktop mahasiswa |
| `src/components/KaprodiSidebar.vue` | Nav desktop Kaprodi |
| `src/features/admin/AdminSidebar.vue` | Nav desktop admin + sync tab ke route |
| `src/components/SidebarAccountNav.vue` | Footer Notifikasi / Profil / Keluar |
| `src/components/AppToggle.vue` | Switch on/off konsisten |
| `src/features/proposals/studentNav.ts` | Konfigurasi nav mahasiswa |
| `src/components/NavSubmitFab.vue` | FAB lingkaran tengah |
| `src/components/PwaPrompt.vue` | Banner install / update / offline-ready |
| `src/components/ThemeModeSelect.vue` | Segmented control Terang / Gelap / Sistem (Profil) |
| `src/stores/theme.ts` | State tema (`system`/`light`/`dark`), persist, meta theme-color |
| `src/composables/usePwaInstallPrompt.ts` | Penjadwalan popup install |
| `src/lib/pwaInstall.ts` | Snooze, deteksi iOS/standalone |
| `src/layouts/TabShellLayout.vue` | Shell persisten + keep-alive tab |
| `src/composables/useShellChrome.ts` | Judul/header dinamis di tab shell |
| `src/stores/pwa.ts` | State `beforeinstallprompt` & visibility |
| `DESIGN.md` | Dokumen ini |
