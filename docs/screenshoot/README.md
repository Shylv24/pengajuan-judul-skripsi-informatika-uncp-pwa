# Tangkapan Layar Portal Pengajuan Judul Skripsi

## Tampilan terbaru

Pratinjau 26 November 2026 diambil dari build lokal dengan data uji fiktif pada lebar 1440 px dan 390 px. Enam tampilan ini mencakup halaman masuk dan daftar terbaru, dashboard, formulir, tinjauan Kaprodi, dan navigasi Admin.

| Tampilan | Desktop | Mobile |
| --- | --- | --- |
| Login mahasiswa | [1440 px](terbaru/login-1440.png) | [390 px](terbaru/login-390.png) |
| Daftar mahasiswa | [1440 px](terbaru/register-1440.png) | [390 px](terbaru/register-390.png) |
| Dashboard mahasiswa | [1440 px](terbaru/mahasiswa-1440.png) | [390 px](terbaru/mahasiswa-390.png) |
| Formulir pengajuan | [1440 px](terbaru/formulir-1440.png) | [390 px](terbaru/formulir-390.png) |
| Tinjauan Kaprodi | [1440 px](terbaru/kaprodi-1440.png) | [390 px](terbaru/kaprodi-390.png) |
| Ringkasan Admin | [1440 px](terbaru/admin-1440.png) | [390 px](terbaru/admin-390.png) |

Versi gabungan desktop dan mobile tersedia untuk [Masuk mahasiswa](terbaru/login-desktop-mobile.png) dan [Daftar mahasiswa](terbaru/register-desktop-mobile.png). Kedua gambar menggunakan kanvas 3980 × 2152 px dan 300 DPI, dengan viewport desktop 1440 × 900 px dan mobile 390 × 844 px. Bagian formulir di luar viewport dapat dilihat pada gambar mobile terpisah.

## Arsip 25 November 2026

Arsip memuat 27 tampilan desktop dan mobile sebelum modernisasi UI. Gambar disusun per peran dan menggunakan data contoh. Spesifikasi serta manifest di bawah berlaku untuk arsip ini.

### Struktur

| Folder | Isi | Dokumentasi |
| :--- | :--- | :--- |
| `umum/` | 4 halaman akses awal | [Dokumentasi Umum](./umum/dokumentasi-umum.md) |
| `mahasiswa/` | 7 halaman mahasiswa | [Dokumentasi Mahasiswa](./mahasiswa/dokumentasi-mahasiswa.md) |
| `kaprodi/` | 4 halaman Ketua Program Studi | [Dokumentasi Kaprodi](./kaprodi/dokumentasi-kaprodi.md) |
| `admin/` | 12 halaman admin | [Dokumentasi Admin](./admin/dokumentasi-admin.md) |
| `_samples/` | Contoh tata letak gabungan | [Sample Halaman Utama](./_samples/00-sample-dashboard-mahasiswa.png) |
| `manifest.json` | Daftar halaman, rute, ukuran, dan tata letak | — |

Setiap halaman memiliki satu berkas gambar gabungan desktop + mobile. Nama berkas menggunakan urutan dua digit, nama halaman, dan peran, misalnya `01-dashboard-mahasiswa.png`.

### Spesifikasi gambar

- Tampilan desktop: **1440×900 px**; tampilan mobile: **390×844 px**.
- Gambar hanya mengambil area yang terlihat pada ukuran layar standar, bukan seluruh halaman.
- Pengambilan gambar dilakukan dua kali kerapatan piksel (2×), lalu disusun pada kanvas **3980×2152 px**.
- Resolusi akhir **300 DPI**, latar putih, dengan bingkai tipis dan label perangkat.
- Bagian halaman yang berada di luar layar tidak disertakan; fitur tersebut dijelaskan pada dokumentasi role dan akan ditunjukkan melalui demo langsung.
- Tata letak gabungan menggunakan desktop di kiri dan mobile di kanan agar mudah disisipkan pada dokumen Word atau PDF.

### Catatan data

Seluruh tampilan menggunakan data demonstrasi dengan nama, NIM, surel, dan judul fiktif. Tidak ada data mahasiswa, dosen, atau pembayaran dari lingkungan produksi yang ditampilkan.

Gambar diambil pada 25 November 2026. Rincian teknis setiap berkas tersedia di [`manifest.json`](./manifest.json).
