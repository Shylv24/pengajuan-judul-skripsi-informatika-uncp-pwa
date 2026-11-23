# Konteks Akademik — Pengajuan Judul Skripsi UNCP

> **Catatan:** Dokumen ini adalah konteks akademik (Bahasa Indonesia) untuk penulisan skripsi — **bukan** kontrak untuk AI agent.
> Kontrak teknis/produk ada di [`PRD.md`](../PRD.md), [`ARCHITECTURE.md`](../ARCHITECTURE.md), dan [`DESIGN.md`](../DESIGN.md).
> Isi dipindahkan dari `docs/PLANNING.md` v0.3.1 (2026-08-12) saat migrasi dokumentasi 2026-11-23.

## Abstrak

Mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo mengajukan judul skripsi melalui alur manual berbasis cetak formulir (Lampiran 1 & 2) yang diisi tangan dan diserahkan langsung kepada Ketua Program Studi (Kaprodi). Alur ini menimbulkan antrean yang tidak menentu, biaya cetak dan perjalanan, ketiadaan pelacakan status, serta arsip fisik yang rapuh. Penelitian ini merancang dan membangun sebuah **Progressive Web App (PWA)** *mobile-first* dan *offline-first* yang menggantikan alur kertas dengan formulir digital terstruktur yang selaras dengan template resmi. Sistem menekankan pengisian **Temuan Masalah** (≥ 300 kata) dan **Usulan Solusi** (≥ 200 kata), unggah referensi jurnal, verifikasi kelayakan, serta persetujuan Kaprodi secara asinkron dengan notifikasi *Web Push*. Arsitektur menganut pola *thin client, fat RLS*: seluruh aturan bisnis dan keamanan ditegakkan pada lapisan basis data (PostgreSQL + Row Level Security) melalui Supabase, sementara klien memperlakukan dirinya sebagai pihak tak-tepercaya.

## Rumusan Masalah

1. Bagaimana merancang sistem pengajuan judul skripsi digital yang selaras dengan template resmi (Lampiran 1 & 2) namun tetap fleksibel terhadap perubahan formulir?
2. Bagaimana menjamin integritas aturan kelayakan dan transisi status pengajuan meskipun klien tidak tepercaya?
3. Bagaimana menghadirkan pengalaman *mobile-first* yang tetap berfungsi pada koneksi tidak stabil (offline-first) dengan biaya kuota rendah?

## Tujuan

1. Mendigitalkan formulir Lampiran 1 secara terstruktur dan dapat dikonfigurasi admin.
2. Menegakkan kelayakan dan alur persetujuan pada lapisan basis data.
3. Menyediakan penyimpanan draf offline yang tahan kehilangan koneksi.
4. Memberi notifikasi status secara asinkron.
5. Mengekspor Lampiran 2 (Form Judul) setelah disetujui.

## Manfaat

- **Bagi mahasiswa:** pengajuan dan pelacakan dari ponsel kapan saja, dengan draf yang tidak hilang saat sinyal putus.
- **Bagi Kaprodi:** peninjauan asinkron dengan notifikasi dan riwayat keputusan.
- **Bagi admin/prodi:** rekap dan arsip digital yang terlacak dan tersimpan aman.

## Batasan Penelitian

Sistem ini adalah **platform pengajuan judul skripsi saja**, bukan alat siklus skripsi penuh. Di luar cakupan: integrasi SIAKAD, login dosen, kuota bimbingan, progres bimbingan, dan pengelolaan bab/sidang.

## Glosarium

| Istilah | Makna |
| :--- | :--- |
| **PDK** | Praktek Dunia Kerja (semester 6); syarat kelayakan. |
| **Kaprodi** | Ketua Program Studi — pemegang otoritas persetujuan judul. |
| **Lampiran 1** | Formulir pengajuan judul (identitas + isi proposal). |
| **Lampiran 2** | Form Judul yang dicetak setelah disetujui. |
| **RLS** | Row Level Security (PostgreSQL) — penegak aturan bisnis. |
| **Pipeline aktif** | Proposal berstatus draft/submitted/under_review/revision_required. |
| **`client_id`** | UUID draf untuk idempotensi replay offline. |
| **Tab shell** | `TabShellLayout` — shell persisten dengan keep-alive. |
