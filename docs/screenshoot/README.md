# Screenshoot Antarmuka — Pengajuan Judul Skripsi

Dokumentasi visual ini memuat tampilan desktop dan mobile untuk seluruh halaman utama layanan pengajuan judul skripsi. Gambar disusun per peran, menggunakan data contoh, dan diberi nama sesuai urutan penggunaan.

## Struktur

| Folder | Isi | Dokumentasi |
| :--- | :--- | :--- |
| `umum/` | 4 halaman akses awal | [Dokumentasi Umum](./umum/dokumentasi-umum.md) |
| `mahasiswa/` | 7 halaman mahasiswa | [Dokumentasi Mahasiswa](./mahasiswa/dokumentasi-mahasiswa.md) |
| `kaprodi/` | 4 halaman Ketua Program Studi | [Dokumentasi Kaprodi](./kaprodi/dokumentasi-kaprodi.md) |
| `admin/` | 12 halaman admin | [Dokumentasi Admin](./admin/dokumentasi-admin.md) |
| `_samples/` | Contoh tata letak gabungan | [Sample Dashboard](./_samples/00-sample-dashboard-mahasiswa.png) |
| `manifest.json` | Daftar halaman, rute, ukuran, dan tata letak | — |

Setiap halaman memiliki satu berkas gambar gabungan desktop + mobile. Nama berkas menggunakan urutan dua digit, nama halaman, dan peran, misalnya `01-dashboard-mahasiswa.png`.

## Spesifikasi gambar

- Tampilan desktop: lebar 1440 px; tampilan mobile: lebar 390 px.
- Pengambilan gambar dilakukan dua kali kerapatan piksel (2×), lalu disusun pada kanvas 3980 px.
- Resolusi akhir 300 DPI, latar putih, dengan bingkai tipis dan label perangkat.
- Gambar diambil satu halaman penuh; header, isi, dan navigasi bawah berada pada posisi wajar.
- Tata letak gabungan menggunakan desktop di kiri dan mobile di kanan agar mudah disisipkan pada dokumen Word atau PDF.

## Catatan data

Seluruh tampilan menggunakan data demonstrasi dengan nama, NIM, surel, dan judul fiktif. Tidak ada data mahasiswa, dosen, atau pembayaran dari lingkungan produksi yang ditampilkan.

Gambar diambil pada 25 November 2026. Rincian teknis setiap berkas tersedia di [`manifest.json`](./manifest.json).
