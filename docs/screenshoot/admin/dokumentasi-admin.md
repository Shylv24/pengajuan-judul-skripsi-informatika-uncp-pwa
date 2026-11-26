# Dokumentasi Antarmuka — Role Admin

Arsip antarmuka per 25 November 2026. [Tampilan terbaru](../README.md#tampilan-terbaru)

Dokumentasi ini menjelaskan halaman pengelolaan yang digunakan admin program studi untuk memantau, memverifikasi, dan mengatur layanan pengajuan judul skripsi. Gambar menggunakan data contoh dengan identitas mahasiswa dan dosen fiktif. Gambar memperlihatkan bagian utama pada ukuran layar standar; bagian halaman yang tidak terlihat dijelaskan dalam uraian.

## 01 — Ringkasan

![Ringkasan](./01-ringkasan-admin.png)

Halaman ini memberikan gambaran menyeluruh mengenai aktivitas pengajuan judul di program studi. Bagian atas menampilkan jumlah total pengajuan, judul yang disetujui, judul yang ditolak, dan pengajuan yang menunggu tinjauan, disertai jumlah mahasiswa terdaftar, antrian verifikasi, dan tingkat penyelesaian peninjauan. Di bawahnya terdapat grafik tren pengajuan enam bulan, sebaran konsentrasi riset, status peninjauan, serta daftar aktivitas terbaru. Halaman ini membantu admin melihat kondisi layanan secara cepat dan menentukan tindakan yang perlu didahulukan.

## 02 — Verifikasi

![Verifikasi](./02-verifikasi-admin.png)

Halaman ini digunakan untuk memeriksa permintaan verifikasi kelayakan yang diajukan mahasiswa. Setiap permintaan menampilkan identitas mahasiswa, NIM, program studi, data SKS, semester, pemenuhan PDK, status registrasi, dan catatan yang disampaikan mahasiswa. Admin dapat menyetujui atau menolak permintaan disertai catatan sebagai penjelasan bagi mahasiswa. Hasil verifikasi akan memengaruhi status kelayakan mahasiswa pada halaman utama mereka.

## 03 — Pembayaran

![Pembayaran](./03-pembayaran-admin.png)

Halaman ini digunakan untuk memasukkan daftar pembayaran registrasi mahasiswa pada semester tertentu. Admin memilih periode akademik, mengunggah berkas daftar pembayaran, lalu sistem mencocokkan setiap NIM dengan data mahasiswa. Halaman menampilkan jumlah baris yang cocok, tidak ditemukan, dan verifikasi yang disetujui secara otomatis, serta riwayat pemasukan sebelumnya. Hasil pencocokan menjadi dasar pembaruan status pembayaran dan kelayakan mahasiswa.

## 04 — Jadwal

![Jadwal](./04-jadwal-admin.png)

Halaman ini digunakan untuk mengatur tahun ajaran, periode akademik, dan hari pengajuan judul. Admin dapat menambahkan tahun ajaran atau periode baru, memilih periode yang aktif, dan menentukan hari-hari ketika mahasiswa diperbolehkan mengirim pengajuan. Halaman ini juga menampilkan jumlah hari aktif dalam satu minggu serta peringatan mengenai dampak perubahan jadwal terhadap akses mahasiswa. Pengaturan pada halaman ini menjadi acuan utama dalam menentukan waktu pengajuan.

## 05 — Kriteria

![Kriteria](./05-kriteria-admin.png)

Halaman ini digunakan untuk menetapkan syarat kelayakan yang harus dipenuhi mahasiswa sebelum mengajukan judul. Kriteria yang dapat diatur meliputi jumlah SKS minimum, semester minimum, pemenuhan PDK, status registrasi, dan penggunaan data pembayaran. Setiap kriteria dapat diaktifkan atau dinonaktifkan sesuai kebijakan program studi. Perubahan pada halaman ini akan langsung memengaruhi hasil pemeriksaan kelayakan mahasiswa.

## 06 — Formulir

![Formulir](./06-formulir-admin.png)

Halaman ini digunakan untuk mengelola pertanyaan yang muncul pada formulir pengajuan judul. Admin dapat menambahkan, mengubah, dan mengurutkan pertanyaan, menentukan apakah suatu pertanyaan wajib diisi, serta menetapkan batas jumlah kata atau jumlah referensi. Halaman ini juga memuat pengaturan tema penelitian yang dapat dipilih mahasiswa sesuai bidang konsentrasi. Dengan pengaturan ini, isi formulir dapat disesuaikan dengan kebutuhan program studi tanpa mengubah tampilan utama layanan.

## 07 — Panduan

![Panduan](./07-panduan-admin.png)

Halaman ini digunakan untuk mengelola panduan penulisan yang ditampilkan kepada mahasiswa. Setiap panduan memiliki judul, kategori, deskripsi, berkas, dan pengaturan apakah panduan baru terlihat setelah judul disetujui. Admin dapat menambah, mengubah, mengaktifkan, atau menghapus panduan sesuai kebutuhan. Halaman ini membantu memastikan mahasiswa memperoleh acuan penulisan yang mutakhir dan sesuai dengan ketentuan program studi.

## 08 — Kelola Pemberitahuan

![Kelola Pemberitahuan](./08-kelola-notifikasi-admin.png)

Halaman ini digunakan untuk membuat dan mengirim pengumuman kepada mahasiswa. Admin mengisi judul dan isi pengumuman, kemudian mengirimkannya melalui tombol yang tersedia. Halaman ini juga menampilkan daftar pemberitahuan otomatis yang dapat diaktifkan atau dinonaktifkan, seperti pemberitahuan pembukaan pengajuan, penutupan pengajuan, dan pengingat bagi mahasiswa yang belum mengirim judul. Dengan demikian, informasi penting dapat tersampaikan secara terpusat dan tepat waktu.

## 09 — Mahasiswa

![Mahasiswa](./09-mahasiswa-admin.png)

Halaman ini menampilkan daftar mahasiswa yang terdaftar beserta informasi NIM, program studi, status akademik, dan status verifikasi kelayakan. Admin dapat mencari mahasiswa berdasarkan nama, NIM, atau program studi untuk menemukan data tertentu dengan cepat. Setiap baris menyediakan akses menuju rincian data mahasiswa dan tindakan yang diperlukan, seperti peninjauan verifikasi. Halaman ini menjadi pusat pemantauan data mahasiswa yang terhubung dengan proses pengajuan judul.

## 10 — Dosen

![Dosen](./10-dosen-admin.png)

Halaman ini digunakan untuk mengelola data dosen pembimbing dan menetapkan pembimbing pada judul yang telah disetujui. Pada tab penugasan, admin memilih Pembimbing I dan Pembimbing II untuk setiap mahasiswa, lalu menyimpan perubahan. Halaman ini juga menampilkan beban pembimbingan masing-masing dosen serta daftar dosen yang dapat ditambah atau diperbarui. Pengaturan ini membantu pembagian tugas pembimbingan agar lebih merata dan terdokumentasi.

## 11 — Pusat Pemberitahuan

![Pusat Pemberitahuan](./11-pusat-notifikasi-admin.png)

Halaman ini menghimpun pemberitahuan yang berkaitan dengan tugas admin, seperti permintaan verifikasi kelayakan dan penugasan pembimbing. Setiap pemberitahuan menampilkan judul, ringkasan, waktu, dan penanda belum dibaca. Admin dapat membuka pesan untuk melihat rincian atau menandai seluruh pemberitahuan sebagai sudah dibaca. Halaman ini membantu admin memantau pekerjaan yang masih menunggu tindak lanjut.

## 12 — Profil

![Profil](./12-profil-admin.png)

Halaman ini memuat informasi akun admin, termasuk nama, peran, dan alamat surel. Pengguna dapat mengatur tampilan terang atau gelap, mengaktifkan pemberitahuan, serta membuka pengaturan kata sandi. Pada bagian bawah tersedia bantuan penggunaan layanan, informasi versi, dan tombol keluar dari akun. Halaman ini berfungsi sebagai pusat pengaturan akun dan kenyamanan penggunaan layanan bagi admin program studi.
