---
version: alpha
name: UNCP Skripsi Proposal
description: Mobile-first academic PWA for thesis title submission at UNCP Palopo Informatics.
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

## Colors

| Token | Hex | Role |
|---|---|---|
| **Primary** | `#283F24` | Headings, primary buttons (white text), body text on light backgrounds |
| **Secondary** | `#467235` | Success / Disetujui states, borders at 25% opacity, concentration badges |
| **Accent** | `#FFBF00` | Single highlight CTA or active nav indicator — max one per screen |
| **Neutral** | `#FFF78D` | Page background (warm light yellow) |
| **Surface** | `#FFFFFF` | Cards, form panels, modals — sit on neutral background |
| **Error** | `#B91C1C` | Ditolak, validation errors (semantic; not in palette — required for a11y) |

- Primary button: `#283F24` background + `#FFFFFF` text.
- Accent button (optional alternate CTA): `#FFBF00` background + `#283F24` text.
- Body text on `#FFF78D` background: always `#283F24` (passes WCAG AA).

## Typography

Inter for all text (system-ui fallback). Max **2 font weights per screen** (400 + 600). Headlines sentence case, never ALL CAPS. Form labels use `label-sm` (12px medium). Long-form fields render with `@tailwindcss/typography` `prose prose-sm` for preview mode only — edit mode uses plain textarea styling for performance.

## Layout

- Max content width **480px** on mobile (full bleed); **768px** on tablet+ for Kaprodi review tables.
- Page background **`#FFF78D`**; content cards **`#FFFFFF`** with border `rgba(70, 114, 53, 0.25)`.
- Spacing base **16px**; section gaps **24px**.
- Bottom-fixed primary action bar on mobile form screens (Save draft / Submit) with safe-area padding.
- Sticky eligibility banner at top when student is blocked — lists each unmet criterion.

## Elevation & Depth

Flat design — hierarchy via **border** and background contrast (`#FFF78D` → `#FFFFFF`), not box-shadow. Modals (Headless UI) use backdrop `bg-[#283F24]/40` only.

## Shapes

Interactive elements use **`rounded-md` (10px)**. Status chips use **`rounded-full`**. No mixed radius on the same screen.

## Components

**Proposal status chip** — `Draft` (neutral border), `Sedang Ditinjau` (primary outline `#283F24`), `Revisi` (accent `#FFBF00` fill), `Disetujui` (secondary `#467235`), `Ditolak` (error red).

**Eligibility checklist** — vertical list with ✅/❌ per rule (SKS 130, Semester 7, PDK selesai, Registrasi aktif). Failed items show current vs required value.

**Long-text field** — label + live word count (`/300` or `/200`) + subtle progress; error state when below minimum on blur.

**Kaprodi review card** — white card on yellow page; student name, NIM, judul truncated, concentration badge in `#467235` outline.

**Offline indicator** — slim bar: "Mode offline — draft tersimpan di perangkat". Accent `#FFBF00` background, `#283F24` text.

A Card groups one proposal or one review item — never nest cards. If a screen needs >4 cards, use a list pattern instead.

## Do's and Don'ts

**Do**

- Maintain WCAG AA contrast (4.5:1 body text) — `#283F24` on `#FFF78D` or `#FFFFFF`
- Show word counts for Temuan Masalah (≥300) and Usulan Solusi (≥200)
- Use Lucide icons at 20px stroke 1.75 — one icon per list item max
- Use Bahasa Indonesia for all UI copy

**Don't — Banned patterns**

- Gradients, glassmorphism, hero illustrations
- Indigo/violet default AI palette (`#6366F1`, `#8B5CF6`)
- Box-shadow on every card
- More than one accent (`#FFBF00`) filled button per screen
- Uppercase button labels
- Emoji in status or error messages
- Generic SaaS dashboard sidebar for mobile student view — use bottom nav (≤4 items)
- Full-page `#FFBF00` background — gold is accent only, not a surface color
