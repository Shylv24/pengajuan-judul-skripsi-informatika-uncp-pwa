---
version: alpha
name: UNCP Skripsi Proposal
description: Mobile-first academic PWA for thesis title submission — Program Studi Informatika, Universitas Cokroaminoto Palopo.
source_palette: "https://colorhunt.co/palette/ffbf00fff78d467235283f24"
colors:
  primary: "#283F24"
  secondary: "#467235"
  accent: "#FFBF00"
  neutral: "#FFF78D"
  surface: "#FFFFFF"
  border: "#467235"
  error: "#B91C1C"
  success: "#467235"
  warning: "#FFBF00"
typography:
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: 600
    lineHeight: 1.25
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.04em
rounded:
  sm: 6px
  md: 10px
  lg: 14px
  full: 9999px
spacing:
  base: 16px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 16px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 12
  button-accent:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    padding: 12
  button-destructive:
    backgroundColor: "{colors.error}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: 12
---

# UNCP Skripsi Proposal — Design System

## Overview

This PWA serves Informatics students and Kaprodi at Universitas Cokroaminoto Palopo during thesis title submission — often on mid-range Android phones with uneven connectivity. The tone is **formal, calm, and trustworthy** (government/education document), not startup-playful. Users write long academic text (Temuan Masalah, Usulan Solusi) and need clarity on eligibility status and submission deadlines.

Palette source: [Color Hunt — #FFBF00 #FFF78D #467235 #283F24](https://colorhunt.co/palette/ffbf00fff78d467235283f24).

**Principles**

- Mobile-first always — touch targets ≥ 44px; primary actions reachable with one thumb.
- Clarity over decoration — this is an administrative tool, not a marketing site.
- Status is visible — every screen shows proposal state or eligibility checklist; never hide blocking reasons.
- Long text is first-class — Temuan Masalah / Usulan Solusi use generous line-height and word-count feedback.
- Earth-tone palette — dark green for structure, gold for emphasis sparingly; never default AI indigo/violet.
- Motion is minimal — transitions ≤ 200ms; no decorative animation.
- All UI copy in **Bahasa Indonesia**.

## Colors

| Token | Hex | Role |
|---|---|---|
| **Primary** | `#283F24` | Headings, primary buttons (white text), body text on light backgrounds |
| **Secondary** | `#467235` | Success / Disetujui states, borders at 25% opacity, concentration badges |
| **Accent** | `#FFBF00` | Single highlight CTA or active nav indicator — max one per screen |
| **Neutral** | `#FFF78D` | Page background (warm light yellow) |
| **Surface** | `#FFFFFF` | Cards, form panels, modals — sit on neutral background |
| **Error** | `#B91C1C` | Ditolak, validation errors (semantic; not in palette — required for a11y) |

## Typography

Inter for all text (system-ui fallback). Max **2 font weights per screen** (400 + 600). Headlines sentence case, never ALL CAPS.

## Layout

- Max content width **480px** on mobile; **768px** on tablet+ for Kaprodi.
- Page background **`#FFF78D`**; content cards **`#FFFFFF`** with border `rgba(70, 114, 53, 0.25)`.
- Bottom-fixed action bar on form screens with safe-area padding.
- Sticky eligibility banner when student is blocked.
- Student bottom nav: Beranda, Pengajuan, Notifikasi, Profil (≤4 items).

## Elevation & Depth

Flat design — hierarchy via border and background contrast, not box-shadow. Modal backdrop `rgba(40, 63, 36, 0.4)`.

## Shapes

Interactive elements: **rounded-md (10px)**. Status chips: **rounded-full**.

## Components

**Status chips:** Draf, Terkirim, Sedang Ditinjau, Perlu Revisi (accent), Disetujui (green), Ditolak (red).

**Eligibility checklist:** SKS 130, Semester 7, PDK selesai, Registrasi aktif — show current vs required.

**Word count fields:** Temuan Masalah ≥300 kata, Usulan Solusi ≥200 kata.

**Offline bar:** "Mode offline — draf tersimpan di perangkat" on accent background.

## Do's and Don'ts

**Do:** WCAG AA contrast, Bahasa Indonesia, Lucide icons 20px stroke 1.75.

**Don't:** Gradients, glassmorphism, indigo/violet AI palette, emoji, full-page gold background.

## Screens (Stitch redesign targets)

| ID | Screen | Vue file |
|----|--------|----------|
| S-01 | Login | `src/features/auth/LoginView.vue` |
| S-02 | Register | `src/features/auth/RegisterView.vue` |
| S-03 | Student Dashboard + bottom nav | `src/features/proposals/StudentDashboard.vue` |
| S-04 | Proposal Form (Lampiran 1) | `src/features/proposals/ProposalForm.vue` |
| S-05 | Kaprodi Queue | `src/features/kaprodi/KaprodiDashboard.vue` |
| S-06 | Kaprodi Review Detail | `src/features/kaprodi/ReviewDetail.vue` |
| S-07 | Admin tabs | `src/features/admin/AdminDashboard.vue` |

## Redesign prompt

> Mobile-first academic PWA for Indonesian university thesis submission. Palette #FFF78D background, #283F24 text, white cards, #FFBF00 accent sparingly. Formal education tone. Bahasa Indonesia. Flat design, no gradients, no indigo. Touch targets 44px+.
