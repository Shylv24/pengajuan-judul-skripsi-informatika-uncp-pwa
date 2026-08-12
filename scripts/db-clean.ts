/**
 * Interactive Database & User Management CLI Tool for UNCP Skripsi Proposal PWA.
 * Features automatic self-healing, cross-checking between Supabase Auth and Profiles,
 * persistent CLI session loop, staff portal path management, and anti-human-error safeguards.
 * 
 * Works for both local and production Supabase environments depending on
 * VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY configured in .env.local
 * or entered interactively.
 * 
 * Run: bun run superadmin (atau bun run db:clean)
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createInterface, type Interface as ReadlineInterface } from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'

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

function updateEnvLocalStaffPath(newSegment: string): void {
  const envPath = resolve(process.cwd(), '.env.local')
  let content = existsSync(envPath) ? readFileSync(envPath, 'utf8') : ''
  const regex = /^VITE_STAFF_LOGIN_PATH=.*$/m
  if (regex.test(content)) {
    content = content.replace(regex, `VITE_STAFF_LOGIN_PATH=${newSegment}`)
  } else {
    content += `\nVITE_STAFF_LOGIN_PATH=${newSegment}\n`
  }
  writeFileSync(envPath, content, 'utf8')
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

function formatErr(err: any): string {
  if (!err) return 'Unknown error'
  if (typeof err === 'string') return err
  return err.message || err.error_description || JSON.stringify(err)
}

async function pause(rl: ReadlineInterface): Promise<void> {
  await rl.question('\n⏎ Tekan Enter untuk kembali ke Menu Utama...')
}

/**
 * Self-Healing System:
 * - Scans auth.users and public.profiles for desynchronized accounts
 * - Restores missing profiles for auth users
 * - Heals profile roles that mismatch auth user metadata (e.g. interrupted staff creation)
 * - Removes orphaned proposal records
 */
async function runSelfHealingSystem(supabase: SupabaseClient, quiet = false): Promise<{ healed: number; issues: string[] }> {
  const issues: string[] = []
  let healed = 0

  if (!quiet) console.log('⏳ Menjalankan Self-Healing & Diagnostic System (Auth ↔ Profiles)...')

  try {
    const { data: usersData, error: usersErr } = await supabase.auth.admin.listUsers()
    if (usersErr) throw usersErr

    const { data: profiles, error: profErr } = await supabase.from('profiles').select('*')
    if (profErr) throw profErr

    const authUsers = usersData?.users || []
    const profileMap = new Map((profiles || []).map((p) => [p.id, p]))

    for (const u of authUsers) {
      const p = profileMap.get(u.id)
      const metaRole = u.user_metadata?.role as string | undefined
      const fullName = u.user_metadata?.full_name || ''

      // Case A: Auth user exists but profile row is missing
      if (!p) {
        const targetRole = (metaRole && ['student', 'kaprodi', 'admin'].includes(metaRole)) ? metaRole : 'student'
        const { error: insErr } = await supabase.from('profiles').upsert({
          id: u.id,
          email: u.email || null,
          full_name: fullName,
          role: targetRole,
          created_at: u.created_at,
          updated_at: new Date().toISOString(),
        })

        if (!insErr) {
          healed++
          issues.push(`Restored missing profile for user: ${u.email || u.id} [role: ${targetRole}]`)
        }
      } 
      // Case B: Profile exists but role desynced (e.g. metadata says admin/kaprodi, profile says student)
      else if (metaRole && ['admin', 'kaprodi'].includes(metaRole) && p.role !== metaRole) {
        const { error: upErr } = await supabase
          .from('profiles')
          .update({ role: metaRole, updated_at: new Date().toISOString() })
          .eq('id', u.id)

        if (!upErr) {
          healed++
          issues.push(`Healed role desync for ${u.email}: ${p.role} -> ${metaRole}`)
        }
      }
    }

    // Case C: Clean orphaned proposals with no valid student profile
    const validProfileIds = new Set(authUsers.map((u) => u.id))
    const { data: proposals } = await supabase.from('proposals').select('id, student_id')
    
    if (proposals) {
      for (const prop of proposals) {
        if (!validProfileIds.has(prop.student_id)) {
          await supabase.from('approval_logs').delete().eq('proposal_id', prop.id)
          await supabase.from('proposal_references').delete().eq('proposal_id', prop.id)
          await supabase.from('proposals').delete().eq('id', prop.id)
          healed++
          issues.push(`Purged orphaned proposal ID: ${prop.id}`)
        }
      }
    }

  } catch (err: any) {
    if (!quiet) console.error('  ⚠️ Self-healing warning:', formatErr(err))
  }

  if (!quiet) {
    if (healed > 0) {
      console.log(`✅ Self-Healing Selesai! ${healed} masalah berhasil diperbaiki secara otomatis.`)
      issues.forEach((is) => console.log(`   └─ ${is}`))
    } else {
      console.log('✅ Diagnostic Selesai: Database & User Auth berada dalam kondisi 100% sinkron.')
    }
  }

  return { healed, issues }
}

interface UnifiedStaffUser {
  id: string
  email: string
  fullName: string
  role: 'admin' | 'kaprodi'
  isDesynced: boolean
}

/**
 * Robustly fetch all staff accounts by combining auth.users metadata & public.profiles
 */
async function fetchUnifiedStaff(supabase: SupabaseClient): Promise<UnifiedStaffUser[]> {
  const { data: usersData } = await supabase.auth.admin.listUsers()
  const { data: profiles } = await supabase.from('profiles').select('*')

  const profileMap = new Map((profiles || []).map((p) => [p.id, p]))
  const staffList: UnifiedStaffUser[] = []

  const users = usersData?.users || []
  for (const u of users) {
    const p = profileMap.get(u.id)
    const metaRole = u.user_metadata?.role as string | undefined
    const email = u.email || p?.email || ''
    const fullName = u.user_metadata?.full_name || p?.full_name || '-'

    const isStaffByProfile = p && (p.role === 'admin' || p.role === 'kaprodi')
    const isStaffByMeta = metaRole === 'admin' || metaRole === 'kaprodi'
    const isStaffByEmail = email.toLowerCase().includes('admin') || email.toLowerCase().includes('kaprodi')

    if (isStaffByProfile || isStaffByMeta || isStaffByEmail) {
      const finalRole: 'admin' | 'kaprodi' =
        p?.role === 'admin' || metaRole === 'admin' || email.toLowerCase().includes('admin')
          ? 'admin'
          : 'kaprodi'

      const isDesynced = Boolean(p && p.role !== finalRole)

      staffList.push({
        id: u.id,
        email,
        fullName,
        role: finalRole,
        isDesynced,
      })
    }
  }

  return staffList
}

async function main() {
  const rl = createInterface({ input, output })
  let env = loadEnv()

  const supabaseUrl = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL
  let serviceRoleKey =
    env.SUPABASE_SERVICE_ROLE_KEY ||
    env.VITE_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_SERVICE_ROLE_KEY

  console.log('\n=================================================================')
  console.log(' 👑 UNCP SKRIPSI PWA - SUPERADMIN CLI CONTROL CENTER')
  console.log('=================================================================\n')

  if (!supabaseUrl) {
    console.error('❌ Error: VITE_SUPABASE_URL tidak ditemukan di .env.local!')
    rl.close()
    process.exit(1)
  }

  const isProduction = !supabaseUrl.includes('localhost') && !supabaseUrl.includes('127.0.0.1')
  console.log(`🌐 Target Database URL: ${supabaseUrl}`)

  if (isProduction) {
    console.log('\n🚨 PERINGATAN KETAT: Terhubung ke DATABASE CLOUD / PRODUKSI!')
    console.log('   Seluruh tindakan penghapusan data bersifat PERMANEN dan BERDAMPAK LANGSUNG ke aplikasi.\n')
  }

  if (!serviceRoleKey) {
    console.log('\n🔑 Service Role Key dibutuhkan untuk melakukan tindakan administratif bypass RLS.')
    console.log('💡 Tip: Kunci ini dapat dilihat di Supabase Dashboard -> Project Settings -> API -> service_role secret.')
    const keyInput = await rl.question('\nMasukkan SUPABASE_SERVICE_ROLE_KEY: ')
    serviceRoleKey = keyInput.trim()
    if (!serviceRoleKey) {
      console.error('❌ Kunci Service Role dibutuhkan untuk menjalankan operasi ini.')
      rl.close()
      process.exit(1)
    }
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Run initial background scan to heal any desyncs
  await runSelfHealingSystem(supabase, true)

  // Helper to purge proposal tables first to prevent Foreign Key constraint blocks on profile deletion
  const purgeProposalsAndLogs = async () => {
    await supabase.from('approval_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    await supabase.from('proposal_references').delete().neq('id', '00000000-0000-0000-0000-000000000000')
    await supabase.from('proposals').delete().neq('id', '00000000-0000-0000-0000-000000000000')
  }

  // Helper to safely unlink staff references before deleting staff user
  const unlinkStaffReferences = async (staffId: string) => {
    await supabase.from('proposals').update({ approved_by: null }).eq('approved_by', staffId)
    await supabase.from('approval_logs').update({ actor_id: null }).eq('actor_id', staffId)
    await supabase.from('announcements').update({ created_by: null }).eq('created_by', staffId)
  }

  // Client-side diagnosis fallback (service role): auth.users + identities +
  // profiles, so the CLI never depends on RPC guards.
  const diagnoseGoogleIntegrityClientSide = async (): Promise<{ rows: any[] }> => {
    const { data: usersData, error: usersErr } = await supabase.auth.admin.listUsers({ perPage: 1000 })
    if (usersErr) throw usersErr

    const { data: profiles, error: profErr } = await supabase
      .from('profiles')
      .select('id, full_name, nim, email, google_email')
    if (profErr) throw profErr

    const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]))
    const rows: any[] = []
    for (const u of usersData?.users ?? []) {
      const google = (u.identities ?? []).find((i: any) => i.provider === 'google')
      const p = profileMap.get(u.id)
      if (!google && !p?.google_email) continue
      const identityEmail: string | null = google?.identity_data?.email ?? null
      let issue = 'ok'
      if (!p || !p.nim) issue = 'ghost-no-nim'
      else if (!p.google_email && identityEmail) issue = 'unsynced'
      else if (p.google_email && identityEmail && p.google_email.toLowerCase() !== identityEmail.toLowerCase()) issue = 'mismatch'
      rows.push({
        user_id: u.id,
        full_name: p?.full_name ?? null,
        nim: p?.nim ?? null,
        profile_email: p?.email ?? u.email ?? null,
        google_email: p?.google_email ?? null,
        identity_email: identityEmail,
        issue,
      })
    }
    return { rows }
  }

  // Master CLI loop for continuous navigation without re-entering keys or restarting
  let sessionActive = true

  while (sessionActive) {
    env = loadEnv() // Refresh env
    console.clear?.() || console.log('\n-----------------------------------------------------------------')
    console.log(' 👑 SUPERADMIN CLI CONTROL CENTER - MENU UTAMA')
    console.log('-----------------------------------------------------------------')
    if (isProduction) {
      console.log(' ⚠️ DATABASE PRODUKSI TERHUBUNG — TINGKATKAN KEWASPADAAN')
    }
    console.log('\n ─── PEMBERSIHAN DATA & PROPOSAL ───')
    console.log(' [1] Hapus SEMUA Data Pengajuan Proposal')
    console.log('     └─ Menghapus proposals, references, & logs. Semua akun user TETAP ADA.')
    console.log(' [2] Hapus Hanya Proposal Berstatus DRAFT')
    console.log('     └─ Menghapus proposal draf. Proposal yang dikirim/disetujui TETAP ADA.')
    
    console.log('\n ─── MANAJEMEN MAHASISWA ───')
    console.log(' [3] Hapus SEMUA User Mahasiswa & Pengajuannya (Kecuali Staf)')
    console.log('     └─ Menghapus akun mahasiswa & proposalnya. Akun Admin & Kaprodi TETAP TERJAGA.')

    console.log('\n ─── MANAJEMEN AKUN STAF (ADMIN & KAPRODI) ───')
    console.log(' [4] Buat / Tambahkan Akun Staf Baru (Admin atau Kaprodi)')
    console.log('     └─ Membuat akun Admin/Kaprodi baru langsung aktif (dengan auto-rollback).')
    console.log(' [5] Kelola / Hapus Akun Staf (Admin & Kaprodi)')
    console.log('     └─ Menampilkan daftar Admin/Kaprodi via Auth ↔ Profiles & menghapus per-orang atau per-role.')

    console.log('\n ─── MANAJEMEN PORTAL STAF & HASIL URL ───')
    console.log(' [6] Pengaturan Portal Staf & Link URL Login')
    console.log('     └─ Mengubah path URL login staf (VITE_STAFF_LOGIN_PATH) & mengunci/membuka akses portal.')

    console.log('\n ─── DIAGNOSTIK & SELF-HEALING ───')
    console.log(' [7] Diagnosa & Self-Healing Sistem (Sinkronisasi Auth ↔ Profiles & Bersihkan Data Yatim)')
    console.log('     └─ Memindai & memulihkan desinkronisasi role, profil hilang, atau data tidak konsisten.')

    console.log('\n ─── INTEGRITAS AKUN (1 NIM ↔ 1 GMAIL) ───')
    console.log(' [8] Kelola Integritas Akun Mahasiswa (Ghost / Mismatch / NIM Ganda)')
    console.log('     └─ Diagnosa akun ghost tanpa NIM, gmail tidak sinkron, & perbaiki.')

    console.log('\n ─── RESET TOTAL ───')
    console.log(' [9] RESET TOTAL PROYEK (HAPUS SEMUA PROPOSAL + MAHASISWA + STAF)')
    console.log('     └─ ⚠️ AWAS: Menghapus SELURUH data database untuk reset pabrik total.')

    console.log('\n [0] Keluar dari CLI / Exit Session\n')

    const choice = (await rl.question('Pilihan Anda [0-9]: ')).trim()

    if (choice === '0') {
      console.log('\n👋 Terima kasih! Sesi Superadmin CLI telah selesai.')
      sessionActive = false
      break
    }

    if (!['1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(choice)) {
      console.log('\n⚠️ Pilihan tidak valid. Silakan masukkan nomor [0-9].')
      await pause(rl)
      continue
    }

    try {
      // -----------------------------------------------------------------
      // Opsi 1: Hapus Semua Proposal (dengan Preview Dampak & Verifikasi)
      // -----------------------------------------------------------------
      if (choice === '1') {
        console.log('\n🗑️ --- HAPUS SEMUA PROPOSAL ---')
        console.log('⏳ Menghitung estimasi dampak data...')
        
        const { count: proposalCount } = await supabase.from('proposals').select('*', { count: 'exact', head: true })
        const { count: refCount } = await supabase.from('proposal_references').select('*', { count: 'exact', head: true })
        const { count: logCount } = await supabase.from('approval_logs').select('*', { count: 'exact', head: true })

        console.log(`\n📊 ESTIMASI DAMPAK HAPUS:`)
        console.log(` 💥 ${proposalCount ?? 0} Pengajuan Proposal akan DIHAPUS PERMANEN.`)
        console.log(` 💥 ${refCount ?? 0} Referensi/Lampiran akan DIHAPUS.`)
        console.log(` 💥 ${logCount ?? 0} Log Approval akan DIHAPUS.`)
        console.log(` 👥 Semua Akun User (Mahasiswa & Staf) TETAP AMAN.`)

        if ((proposalCount ?? 0) === 0) {
          console.log('\nℹ️ Tidak ada proposal yang tersimpan di database.')
          await pause(rl)
          continue
        }

        const confirmText = (await rl.question('\nKetik "HAPUS PROPOSAL" untuk menghapus permanen: ')).trim()
        if (confirmText !== 'HAPUS PROPOSAL') {
          console.log('🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan demi keamanan.')
        } else {
          await purgeProposalsAndLogs()
          console.log(`\n✅ BERHASIL MENGHAPUS SELURUH PROPOSAL (${proposalCount} proposal dibersihkan).`)
        }
        await pause(rl)
      }

      // -----------------------------------------------------------------
      // Opsi 2: Hapus Proposal Draft Saja (dengan Preview Dampak)
      // -----------------------------------------------------------------
      else if (choice === '2') {
        console.log('\n🗑️ --- HAPUS PROPOSAL DRAFT ---')
        console.log('⏳ Menghitung proposal berstatus DRAFT...')

        const { count: draftCount } = await supabase
          .from('proposals')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'draft')

        console.log(`\n📊 ESTIMASI DAMPAK:`)
        console.log(` 💥 ${draftCount ?? 0} proposal berstatus DRAFT akan DIHAPUS PERMANEN.`)
        console.log(` 🛡️ Proposal yang sudah dikirim / disetujui TETAP AMAN.`)

        if ((draftCount ?? 0) === 0) {
          console.log('\nℹ️ Tidak ada proposal berstatus DRAFT.')
          await pause(rl)
          continue
        }

        const confirm = (await rl.question('\nKetik "HAPUS DRAFT" untuk melanjutkan: ')).trim()
        if (confirm !== 'HAPUS DRAFT') {
          console.log('🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan.')
        } else {
          const { data, error } = await supabase
            .from('proposals')
            .delete()
            .eq('status', 'draft')
            .select('id')

          if (error) throw error
          console.log(`\n✅ Berhasil menghapus ${data?.length ?? 0} proposal berstatus DRAFT.`)
        }
        await pause(rl)
      }

      // -----------------------------------------------------------------
      // Opsi 3: Hapus Semua Mahasiswa & Pengajuannya (dengan Preview Dampak)
      // -----------------------------------------------------------------
      else if (choice === '3') {
        console.log('\n🧹 --- HAPUS MAHASISWA & PENGAJUAN ---')
        console.log('⏳ Mengambil daftar & menghitung user mahasiswa...')

        const { data: studentProfiles, error: fetchErr } = await supabase
          .from('profiles')
          .select('id, nim, full_name, email')
          .eq('role', 'student')

        if (fetchErr) throw fetchErr

        const studentCount = studentProfiles?.length ?? 0
        console.log(`\n📊 ESTIMASI DAMPAK HAPUS:`)
        console.log(` 💥 ${studentCount} Akun User Mahasiswa akan DIHAPUS PERMANEN.`)
        console.log(` 💥 Seluruh Proposal Pengajuan milik mahasiswa akan dibersihkan.`)
        console.log(` 🛡️ Akun Admin & Kaprodi TETAP AMAN.`)

        if (studentCount === 0) {
          console.log('\nℹ️ Tidak ditemukan user mahasiswa (role = student).')
          await pause(rl)
          continue
        }

        const confirmText = (await rl.question('\nKetik "HAPUS MAHASISWA" untuk melanjutkan penghapusan: ')).trim()
        if (confirmText !== 'HAPUS MAHASISWA') {
          console.log('🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan demi keamanan.')
        } else {
          let deletedCount = 0
          for (const student of studentProfiles!) {
            const { error: delErr } = await supabase.auth.admin.deleteUser(student.id)
            if (delErr) {
              console.error(`  ❌ Gagal menghapus student ${student.email || student.nim}: ${formatErr(delErr)}`)
            } else {
              deletedCount++
            }
          }
          console.log(`✅ Berhasil menghapus ${deletedCount} dari ${studentCount} user mahasiswa. Akun Staf tetap aman.`)
        }
        await pause(rl)
      }

      // -----------------------------------------------------------------
      // Opsi 4: Buat / Tambahkan Akun Staf Baru dengan Transaksional Rollback
      // -----------------------------------------------------------------
      else if (choice === '4') {
        console.log('\n➕ --- BUAT AKUN STAF BARU (ADMIN / KAPRODI) ---')
        console.log('Pilih Peran / Role Staf:')
        console.log(' [1] Admin (Pengelola Jadwal, Mahasiswa, Dosen, & Form)')
        console.log(' [2] Kaprodi (Peninjau & Pemutus Judul Proposal)')
        console.log(' [B] Kembali ke Menu Utama\n')

        const roleChoice = (await rl.question('Pilihan Role [1/2/B]: ')).trim().toUpperCase()
        if (roleChoice === 'B' || (roleChoice !== '1' && roleChoice !== '2')) {
          console.log('🚫 Kembali ke Menu Utama.')
          await pause(rl)
          continue
        }

        const targetRole = roleChoice === '1' ? 'admin' : 'kaprodi'
        const roleLabel = targetRole === 'admin' ? 'Admin' : 'Kaprodi'

        const emailInput = (await rl.question(`\nEmail ${roleLabel} (contoh: ${targetRole}@uncp.ac.id): `)).trim()
        if (!isValidEmail(emailInput)) {
          console.error('❌ Format email tidak valid.')
          await pause(rl)
          continue
        }

        const fullNameInput = (await rl.question(`Nama Lengkap ${roleLabel}: `)).trim()
        if (!fullNameInput) {
          console.error('❌ Nama lengkap tidak boleh kosong.')
          await pause(rl)
          continue
        }

        const passwordInput = (await rl.question('Kata Sandi (minimal 8 karakter): ')).trim()
        if (passwordInput.length < 8) {
          console.error('❌ Kata sandi minimal 8 karakter demi keamanan.')
          await pause(rl)
          continue
        }

        const phoneInput = (await rl.question('Nomor Telepon (opsional, tekan Enter jika kosong): ')).trim()

        console.log(`\n⏳ Membuat akun ${roleLabel} di Supabase Auth...`)

        // 1. Create auth user with service role & explicit role metadata
        const { data: authUser, error: createErr } = await supabase.auth.admin.createUser({
          email: emailInput,
          password: passwordInput,
          email_confirm: true,
          user_metadata: { full_name: fullNameInput, role: targetRole },
        })

        let userId = authUser?.user?.id

        if (createErr) {
          if (createErr.message?.toLowerCase().includes('already registered')) {
            console.log(`⚠️ User dengan email "${emailInput}" sudah terdaftar di Supabase Auth. Meng-upgrade role ke ${roleLabel}...`)
            const { data: existingProfile } = await supabase
              .from('profiles')
              .select('id')
              .eq('email', emailInput)
              .maybeSingle()
            
            if (existingProfile) {
              userId = existingProfile.id
              await supabase.auth.admin.updateUserById(userId, {
                password: passwordInput,
                user_metadata: { full_name: fullNameInput, role: targetRole },
              })
            } else {
              throw createErr
            }
          } else {
            throw createErr
          }
        }

        if (!userId) {
          throw new Error('Gagal mendapatkan ID user baru.')
        }

        // 2. Synchronize profile row
        const { error: profileErr } = await supabase
          .from('profiles')
          .upsert({
            id: userId,
            role: targetRole,
            email: emailInput,
            full_name: fullNameInput,
            phone: phoneInput || null,
            updated_at: new Date().toISOString(),
          })

        if (profileErr) {
          // Rollback created user on profile update failure to prevent orphaned accounts
          console.error(`\n❌ Pembuatan profil gagal: ${formatErr(profileErr)}`)
          console.log('🔄 Melakukan Auto-Rollback: Menghapus user auth sementara agar database tetap konsisten...')
          await supabase.auth.admin.deleteUser(userId)
          
          if (profileErr.message?.includes('Hanya admin yang dapat mengubah role')) {
            console.error('\n💡 Solusi: Jalankan `bunx supabase db push` (migrasi 0017) agar service_role dapat mengubah role user secara otomatis.\n')
          }
          await pause(rl)
          continue
        }

        console.log(`\n✅ BERHASIL MEMBUAT AKUN ${roleLabel.toUpperCase()}!`)
        console.log(` 📧 Email    : ${emailInput}`)
        console.log(` 🔑 Password : ${passwordInput}`)
        console.log(` 👤 Nama     : ${fullNameInput}`)
        console.log(` 👑 Role     : ${targetRole}`)
        console.log(' 🌐 Login di : /portal-staf')
        await pause(rl)
      }

      // -----------------------------------------------------------------
      // Opsi 5: Kelola / Hapus Akun Staf dengan Smart Unified Sync & Verifikasi
      // -----------------------------------------------------------------
      else if (choice === '5') {
        console.log('\n👑 --- KELOLA / HAPUS AKUN STAF (ADMIN & KAPRODI) ---')
        console.log('⏳ Memindai seluruh akun Staf via Auth ↔ Profiles...')

        const allStaff = await fetchUnifiedStaff(supabase)

        if (allStaff.length === 0) {
          console.log('ℹ️ Tidak ditemukan akun staf (Admin atau Kaprodi) di basis data.')
          await pause(rl)
          continue
        }

        console.log(`\nDitemukan ${allStaff.length} akun Staf:`)
        allStaff.forEach((stf, idx) => {
          const badge = stf.role.toUpperCase()
          const status = stf.isDesynced ? ' ⚠️ [Perlu Sinkronisasi Role]' : ''
          console.log(` [${idx + 1}] [${badge}] ${stf.email || 'Tanpa Email'} (Nama: ${stf.fullName}, ID: ${stf.id})${status}`)
        })
        console.log(' [A] Hapus SEMUA Staf Di Atas')
        console.log(' [B] Kembali ke Menu Utama\n')

        const staffChoice = (await rl.question('Pilih nomor Staf yang akan dihapus [1-N / A / B]: ')).trim().toUpperCase()

        if (staffChoice === 'B' || staffChoice === '0' || !staffChoice) {
          console.log('🚫 Kembali ke Menu Utama.')
          await pause(rl)
          continue
        }

        if (staffChoice === 'A') {
          console.log(`\n🚨 PERINGATAN: Anda memilih menghapus SEMUA ${allStaff.length} akun Staf di atas!`)
          const confirmBulk = (await rl.question('Ketik "HAPUS STAF" untuk melanjutkan: ')).trim()
          if (confirmBulk !== 'HAPUS STAF') {
            console.log('🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan demi keamanan.')
          } else {
            let delStaffCount = 0
            for (const stf of allStaff) {
              await unlinkStaffReferences(stf.id)
              const { error: delErr } = await supabase.auth.admin.deleteUser(stf.id)
              if (delErr) {
                console.error(` ❌ Gagal menghapus staf ${stf.email}: ${formatErr(delErr)}`)
              } else {
                delStaffCount++
              }
            }
            console.log(`✅ Berhasil menghapus ${delStaffCount} akun Staf.`)
          }
          await pause(rl)

        } else {
          const selectedIdx = parseInt(staffChoice, 10) - 1
          if (isNaN(selectedIdx) || selectedIdx < 0 || selectedIdx >= allStaff.length) {
            console.error('❌ Pilihan nomor tidak valid.')
            await pause(rl)
            continue
          }

          const targetStaff = allStaff[selectedIdx]
          console.log(`\n📊 DETAIL STAF YANG DIPIIH:`)
          console.log(` 👤 Nama  : ${targetStaff.fullName}`)
          console.log(` 📧 Email : ${targetStaff.email}`)
          console.log(` 👑 Role  : ${targetStaff.role.toUpperCase()}`)

          const confirmSingle = (await rl.question(`\nKetik "HAPUS ${targetStaff.role.toUpperCase()}" untuk mengonfirmasi penghapusan: `)).trim().toUpperCase()
          if (confirmSingle !== `HAPUS ${targetStaff.role.toUpperCase()}`) {
            console.log('🚫 Konfirmasi tidak sesuai. Operasi dibatalkan.')
          } else {
            await unlinkStaffReferences(targetStaff.id)
            const { error: singleDelErr } = await supabase.auth.admin.deleteUser(targetStaff.id)
            if (singleDelErr) {
              console.error(`❌ Gagal menghapus staf ${targetStaff.email}: ${formatErr(singleDelErr)}`)
            } else {
              console.log(`✅ Berhasil menghapus ${targetStaff.role.toUpperCase()} "${targetStaff.email}".`)
            }
          }
          await pause(rl)
        }
      }

      // -----------------------------------------------------------------
      // Opsi 6: Pengaturan Portal Staf & Link URL Login
      // -----------------------------------------------------------------
      else if (choice === '6') {
        console.log('\n⚙️ --- PENGATURAN PORTAL STAF & LINK URL LOGIN ---')

        const { data: dbPathRule } = await supabase
          .from('eligibility_rules')
          .select('rule_value')
          .eq('rule_key', 'staff_login_path')
          .maybeSingle()

        const { data: dbStatusRule } = await supabase
          .from('eligibility_rules')
          .select('rule_value')
          .eq('rule_key', 'staff_portal_enabled')
          .maybeSingle()

        const currentEnvPath = (env.VITE_STAFF_LOGIN_PATH || 'portal-staf').replace(/^\/+/, '').replace(/\/+$/, '')
        const currentDbPath = dbPathRule?.rule_value || currentEnvPath
        const isPortalActive = dbStatusRule?.rule_value !== 'false'

        console.log(`\n 🌐 Path URL Portal Staf (.env.local) : /${currentEnvPath}`)
        console.log(` 🌐 Path URL Portal Staf (Database)   : /${currentDbPath}`)
        console.log(` 🔒 Status Akses Portal Staf          : ${isPortalActive ? '🟢 TERBUKA / AKTIF' : '🔴 DITUTUP (Mode Pemeliharaan)'}`)
        
        console.log('\nPilih Tindakan:')
        console.log(' [1] Ubah URL Path Segment Login Staf (VITE_STAFF_LOGIN_PATH)')
        console.log(` [2] ${isPortalActive ? '🔒 KUNCI / TUTUP Akses Portal Staf (Mode Pemeliharaan)' : '🔓 BUKA Kembali Akses Portal Staf'}`)
        console.log(' [B] Kembali ke Menu Utama\n')

        const staffOpt = (await rl.question('Pilihan Anda [1/2/B]: ')).trim().toUpperCase()
        if (staffOpt === 'B' || (staffOpt !== '1' && staffOpt !== '2')) {
          await pause(rl)
          continue
        }

        if (staffOpt === '1') {
          const newPathInput = (await rl.question('\nMasukkan Path Segment Baru (contoh: portal-staf-rahasia atau masuk-staf): ')).trim()
          const sanitizedSegment = newPathInput.replace(/^\/+/, '').replace(/\/+$/, '')
          
          if (!sanitizedSegment || !/^[a-zA-Z0-9_-]+$/.test(sanitizedSegment)) {
            console.error('❌ Segment URL tidak valid! Gunakan hanya huruf, angka, tanda strip (-), atau garis bawah (_).')
            await pause(rl)
            continue
          }

          // 1. Update .env.local
          updateEnvLocalStaffPath(sanitizedSegment)

          // 2. Update database
          await supabase.from('eligibility_rules').upsert({
            rule_key: 'staff_login_path',
            rule_value: sanitizedSegment,
            is_active: true,
          })

          console.log(`\n✅ URL Path Portal Staf berhasil diperbarui menjadi: /${sanitizedSegment}`)
          console.log(' 📝 File .env.local dan database telah disinkronkan.')
          console.log(' 💡 Catatan: Jika Vite dev server sedang berjalan, restart (`bun run dev`) atau update Vercel Environment Variables jika di produksi.')
          await pause(rl)

        } else if (staffOpt === '2') {
          const nextStatus = !isPortalActive
          const nextVal = nextStatus ? 'true' : 'false'

          await supabase.from('eligibility_rules').upsert({
            rule_key: 'staff_portal_enabled',
            rule_value: nextVal,
            is_active: true,
          })

          console.log(`\n✅ Status Akses Portal Staf berhasil diubah menjadi: ${nextStatus ? '🟢 TERBUKA / AKTIF' : '🔴 DITUTUP (Mode Pemeliharaan)'}`)
          await pause(rl)
        }
      }

      // -----------------------------------------------------------------
      // Opsi 7: Diagnosa & Self-Healing Sistem
      // -----------------------------------------------------------------
      else if (choice === '7') {
        console.log('\n🩺 --- DIAGNOSA & SELF-HEALING SISTEM ---')
        await runSelfHealingSystem(supabase, false)
        await pause(rl)
      }

      // -----------------------------------------------------------------
      // Opsi 9: Reset Total Proyek (Double Verification Safeguard)
      // -----------------------------------------------------------------
      else if (choice === '9') {
        console.log('\n🚨 PERINGATAN KERAS MAKSIMAL: Anda memilih RESET TOTAL PROYEK!')
        console.log('⏳ Menghitung total seluruh data yang akan dimusnahkan...')

        const { data: allUsers } = await supabase.auth.admin.listUsers()
        const { count: totalProposals } = await supabase.from('proposals').select('*', { count: 'exact', head: true })

        const totalUserCount = allUsers?.users?.length ?? 0

        console.log(`\n🔥 DAMPAK KEHANCURAN DATA FACTORY RESET:`)
        console.log(` 💥 ${totalUserCount} Akun User (Mahasiswa, Admin, & Kaprodi) akan DIHAPUS TOTAL.`)
        console.log(` 💥 ${totalProposals ?? 0} Proposal Pengajuan akan DIMUSNAHKAN.`)
        console.log(` 💥 Seluruh tabel pendukung (logs, referensi, pengumuman) akan DIBERSIHKAN.`)

        console.log('\n⚠️ Langkah 1 dari 2 Konfirmasi Keamanan:')
        const step1 = (await rl.question('Apakah Anda BENAR-BENAR YAKIN? (y/N): ')).trim().toLowerCase()
        if (step1 !== 'y' && step1 !== 'ya') {
          console.log('🚫 Operasi dibatalkan.')
          await pause(rl)
          continue
        }

        console.log('\n⚠️ Langkah 2 dari 2 Konfirmasi Keamanan:')
        const confirmText = (await rl.question('Ketik tepat "RESET TOTAL PROYEK" untuk mengeksekusi: ')).trim()
        
        if (confirmText !== 'RESET TOTAL PROYEK') {
          console.log('🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan demi keamanan.')
        } else {
          console.log('\n⏳ Membersihkan seluruh tabel proposal, logs, & referensi lebih dulu...')
          await purgeProposalsAndLogs()
          await supabase.from('announcements').delete().neq('id', '00000000-0000-0000-0000-000000000000')

          console.log('⏳ Menghapus semua user dari Supabase Auth...')
          const { data: usersData, error: listErr } = await supabase.auth.admin.listUsers()
          if (listErr) throw listErr

          let deletedUsers = 0
          for (const u of usersData.users) {
            const { error: delErr } = await supabase.auth.admin.deleteUser(u.id)
            if (delErr) {
              console.error(`  ❌ Gagal menghapus user ${u.email}: ${formatErr(delErr)}`)
            } else {
              deletedUsers++
            }
          }

          console.log(`\n✅ RESET TOTAL SELESAI: ${deletedUsers} user dan seluruh proposal telah dibersihkan. Database kembali kosong seperti baru.`)
        }
        await pause(rl)
      }

      // -----------------------------------------------------------------
      // Opsi 8: Integritas Akun (1 NIM ↔ 1 Gmail)
      // -----------------------------------------------------------------
      else if (choice === '8') {
        console.log('\n🔐 --- INTEGRITAS AKUN (1 NIM ↔ 1 GMAIL) ---')
        console.log('   Menjalankan diagnosa ketidaksesuaian Google identity...\n')

        let rows: any[] = []
        try {
          const { data: issues, error: issuesErr } = await supabase.rpc('list_google_identity_issues')
          if (issuesErr) throw issuesErr
          rows = (issues ?? []) as any[]
        } catch (issuesErr) {
          console.log('   ⚠️  RPC list_google_identity_issues gagal — memakai diagnosa client-side:')
          console.log(`       ${formatErr(issuesErr)}\n`)
          const fallback = await diagnoseGoogleIntegrityClientSide()
          rows = fallback.rows
        }
        if (rows.length === 0) {
          console.log('   ✅ Tidak ada akun dengan identitas Google. Sistem bersih.')
          await pause(rl)
          continue
        }

        const ghost = rows.filter((r) => r.issue === 'ghost-no-nim')
        const mismatch = rows.filter((r) => r.issue === 'mismatch')
        const unsynced = rows.filter((r) => r.issue === 'unsynced')
        const ok = rows.filter((r) => r.issue === 'ok')

        console.log(`   📊 Ringkasan: ${rows.length} akun terhubung Google (${ok.length} OK, ${ghost.length} ghost, ${mismatch.length} mismatch, ${unsynced.length} unsync)\n`)

        const issueLabel = (issue: string) =>
          issue === 'ghost-no-nim' ? 'GHOST' : issue === 'mismatch' ? 'MISMATCH' : issue === 'unsynced' ? 'UNSYNC' : 'OK'

        rows.forEach((r, i) => {
          const details =
            r.issue === 'mismatch'
              ? ` google_email=${r.google_email} ≠ identitas=${r.identity_email}`
              : r.issue === 'unsynced'
                ? ` identitas=${r.identity_email} (belum disimpan)`
                : ''
          console.log(
            `   ${String(i + 1).padStart(2)}. [${issueLabel(r.issue)}] ${r.full_name || '(tanpa nama)'} | NIM: ${r.nim || '—'}${details}`,
          )
        })
        console.log()

        const printRow = (r: any, i: number) =>
          console.log(
            `   ${String(i).padStart(2)}. ${r.full_name || '(tanpa nama)'} | NIM: ${r.nim || '—'} | profil: ${r.profile_email || '—'} | identitas: ${r.identity_email || '—'}`,
          )

        console.log('   ─── MENU INTEGRITAS ───')
        console.log('   [A] Hapus akun ghost (tanpa NIM — aman, tanpa proposal)')
        console.log('   [B] Perbaiki mismatch: sinkronkan google_email dari identitas Google')
        console.log('   [C] Bersihkan google_email user tertentu (nomor daftar di atas)')
        console.log('   [X] Kembali ke Menu Utama')

        const sub = (await rl.question('\nPilihan Anda [A/B/C/X]: ')).trim().toUpperCase()

        if (sub === 'A' && ghost.length) {
          console.log('\n   Daftar akun ghost yang akan dihapus (Auth + Profiles):')
          ghost.forEach((r, i) => printRow(r, i + 1))
          const confirmGhost = (await rl.question('\nKetik "HAPUS GHOST" untuk menghapus SEMUA akun ghost di atas: ')).trim().toUpperCase()
          if (confirmGhost !== 'HAPUS GHOST') {
            console.log('   🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan.')
          } else {
            let deleted = 0
            for (const g of ghost) {
              const { error: delErr } = await supabase.auth.admin.deleteUser(g.user_id)
              if (delErr) {
                console.error(`   ❌ Gagal menghapus ${g.profile_email || g.user_id}: ${formatErr(delErr)}`)
              } else {
                deleted++
              }
            }
            console.log(`   ✅ ${deleted}/${ghost.length} akun ghost dihapus.`)
          }
        } else if (sub === 'B' && mismatch.length) {
          console.log('\n   Perbaikan: profiles.google_email akan di-set sama dengan identitas Google terbaru.')
          for (const m of mismatch) {
            const { error: fixErr } = await supabase.rpc('resolve_google_identity', {
              p_user_id: m.user_id,
              p_action: 'sync_from_identity',
            })
            if (fixErr) console.error(`   ❌ ${m.profile_email || m.user_id}: ${formatErr(fixErr)}`)
            else console.log(`   ✅ ${m.profile_email || m.user_id}: google_email → ${m.identity_email}`)
          }
        } else if (sub === 'C') {
          console.log('\n   Pilih user yang ingin diputus tautan Gmail-nya (urutan daftar di atas):')
          const idx = parseInt((await rl.question('   Nomor user [1-N]: ')).trim(), 10)
          const target = rows[idx - 1]
          if (!target) {
            console.log('   ⚠️ Nomor tidak valid.')
          } else {
            const confirmUnlink = (await rl.question(`Ketik "PUTUS ${target.user_id.slice(0, 8).toUpperCase()}" untuk konfirmasi: `)).trim().toUpperCase()
            if (confirmUnlink !== `PUTUS ${target.user_id.slice(0, 8).toUpperCase()}`) {
              console.log('   🚫 Frasa konfirmasi tidak sesuai. Operasi dibatalkan.')
            } else {
              const { error: fixErr } = await supabase.rpc('resolve_google_identity', {
                p_user_id: target.user_id,
                p_action: 'clear_google',
              })
              if (fixErr) console.error('   ❌ Gagal:', formatErr(fixErr))
              else console.log(`   ✅ google_email dikosongkan untuk ${target.profile_email || target.user_id}.`)
            }
          }
        } else {
          console.log('   ℹ️  Tidak ada aksi dipilih / tidak valid.')
        }
        await pause(rl)
      }

    } catch (err: any) {
      console.error('\n❌ Terjadi kesalahan saat memproses:', formatErr(err))
      await pause(rl)
    }
  }

  rl.close()
  process.exit(0)
}

main()
