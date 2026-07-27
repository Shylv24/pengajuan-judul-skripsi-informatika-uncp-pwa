/**
 * Reset Agent Student proposal to editable draft with valid word counts.
 * Run: bun run scripts/reset-agent-student-draft.ts
 */
import { createClient } from '@supabase/supabase-js'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const STUDENT_EMAIL = 'agent.student@student.uncp.ac.id'
const PASSWORD = 'AgentLiveTest123!'

function loadEnv(): Record<string, string> {
  const path = resolve(process.cwd(), '.env.local')
  if (!existsSync(path)) return {}
  const out: Record<string, string> = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i === -1) continue
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim()
  }
  return out
}

async function main() {
  const env = loadEnv()
  const sb = createClient(env.VITE_SUPABASE_URL!, env.VITE_SUPABASE_ANON_KEY!)
  const { data: auth, error: authErr } = await sb.auth.signInWithPassword({
    email: STUDENT_EMAIL,
    password: PASSWORD,
  })
  if (authErr) throw authErr

  const uid = auth.user!.id
  const problem = 'Masalah utama yang ditemukan adalah mahasiswa masih mengandalkan formulir kertas untuk pengajuan judul skripsi sehingga proses menjadi lambat dan rawan kehilangan dokumen. Banyak mahasiswa harus mengantre ke ruang prodi dan menunggu verifikasi manual oleh staf akademik. Kondisi ini menimbulkan ketidakpastian status pengajuan karena mahasiswa tidak mendapat umpan balik real time. Observasi di lapangan menunjukkan rata-rata waktu penyelesaian satu pengajuan mencapai beberapa hari kerja. Mahasiswa juga kesulitan melacak revisi dari Kaprodi karena komunikasi masih via WhatsApp yang tidak terstruktur. Dosen pembimbing sulit mengetahui antrean pengajuan secara terpusat. Sistem manual tidak mendukung validasi otomatis terhadap syarat kelayakan seperti SKS dan semester. Dokumen referensi jurnal sering tidak terlampirkan dengan rapi dalam format yang konsisten. Proses arsip judul yang disetujui masih tersebar di berkas fisik. Hal ini menghambat evaluasi capaian prodi setiap tahun akademik. Diperlukan sistem digital yang mobile-first agar mahasiswa dapat mengisi formulir sesuai template prodi kapan saja. Sistem harus mendukung penyimpanan draf offline dan sinkronisasi saat kembali online. Validasi jumlah kata pada bagian temuan masalah dan solusi harus konsisten antara klien dan server. Notifikasi status perubahan pengajuan diperlukan agar mahasiswa tidak perlu mengecek secara manual. Keamanan data akademik harus dijaga dengan autentikasi dan otorisasi berbasis peran. Integrasi dengan kalender pengajuan prodi diperlukan agar mahasiswa hanya dapat mengirim pada hari yang ditentukan. Dengan demikian masalah ini layak ditangani melalui rekayasa perangkat lunak berbasis PWA yang terintegrasi dengan basis data terpusat dan kebijakan keamanan row level security. Tambahan observasi menunjukkan beban administrasi meningkat setiap semester baru.'

  const solution =
    'Solusi yang diusulkan adalah membangun Progressive Web Application untuk pengajuan judul skripsi di Program Studi Informatika Universitas Cokroaminoto Palopo. Aplikasi menyediakan formulir digital sesuai Lampiran 1 dengan validasi kelayakan mahasiswa secara otomatis. Tahapan penelitian meliputi analisis kebutuhan pengguna, perancangan antarmuka mobile-first, implementasi frontend Vue dan backend Supabase, serta pengujian fungsional dan keamanan. Metode pengembangan menggunakan pendekatan iteratif dengan prototipe cepat dan umpan balik pengguna. Fitur inti meliputi penyimpanan draf offline, antrean review Kaprodi, dan panel admin untuk jadwal serta kriteria. Pengujian dilakukan pada peran mahasiswa, Kaprodi, dan admin dengan skenario alur status proposal. Evaluasi keberhasilan diukur dari waktu proses pengajuan, tingkat kesalahan data, dan kepuasan pengguna. Dokumentasi sistem dan panduan penggunaan disusun untuk mendukung operasional prodi. Implementasi kebijakan RLS memastikan setiap peran hanya mengakses data yang diizinkan. Integrasi notifikasi web push direncanakan untuk memberi tahu perubahan status secara proaktif. Deployment dilakukan pada hosting statis dengan CDN agar akses cepat di perangkat mobile mahasiswa. Uji coba dilakukan bertahap dengan akun peran berbeda untuk memastikan alur bisnis sesuai pedoman prodi.'

  const { data, error } = await sb
    .from('proposals')
    .update({
      status: 'draft',
      submitted_at: null,
      research_theme: 'E-Government / Pendidikan Tinggi',
      research_location: 'Universitas Cokroaminoto Palopo',
      proposed_title: 'Sistem Pengajuan Skripsi Berbasis PWA untuk Universitas Cokroaminoto Palopo',
      problem_statement: problem,
      proposed_solution: solution,
    })
    .eq('client_id', uid)
    .select('id, status')
    .single()

  if (error) throw error
  console.log('Reset OK:', data)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
