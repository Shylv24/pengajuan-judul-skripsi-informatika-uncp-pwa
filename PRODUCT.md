# PRODUCT.md — UNCP Skripsi Proposal

## Product

**UNCP Skripsi Proposal** — PWA pengajuan judul skripsi untuk mahasiswa Program Studi Informatika Universitas Cokroaminoto Palopo. Menggantikan alur kertas (Lampiran 1 & 2 dicetak & diserahkan manual) dengan formulir digital terstruktur, verifikasi kelayakan, persetujuan Kaprodi, penugasan pembimbing, notifikasi, dan ekspor Lampiran.

## Audience & scene

- **Mahasiswa** (semester 7+) — mengisi & mengajukan judul dari ponsel (koneksi tidak stabil, kuota terbatas), melacak status, mencetak Lampiran.
- **Kaprodi** — menyetujui/merevisi/menolak judul secara asinkron.
- **Admin prodi** — jadwal, kelayakan, mahasiswa, pembimbing, keuangan (import CSV), panduan.
- Scene: kampus tanpa akun email — login Google (utama) + NIM (opsi). Formal, akademik, terpercaya.

## Job / proof

- Mahasiswa menyelesaikan pengajuan judul dengan kata kunci (Temuan Masalah ≥300, Usulan Solusi ≥200), referensi jurnal, dan kelayakan — ditegakkan server-side (RLS).
- Bukti: status terlacak, keputusan terdokumentasi di log, Lampiran siap cetak.

## Constraints

- Mobile-first PWA (offline drafts, iOS Safari, installable); desktop adalah layar sekunder (staf & pengisian panjang).
- Tiga role; Kaprodi hanya tinjau judul; admin pegang penugasan pembimbing (tanpa kuota keras).
- Bahasa UI: Indonesia; kode/komentar: Inggris.
- Tema: light (default) + dark (opsi Sistem), token Material-inspired olive/amber.
- Tidak ada SIAKAD, tanpa akun email kampus, tanpa bimbingan/kuota dosen.

## Modes

- Dashboard/forms staf & mahasiswa: **Operate**.
- Halaman auth (login/daftar/onboarding): **Operate** — tugas: masuk/buat akun dengan cepat; ekspresi brand hidup di detail presisi, bukan dekorasi.
