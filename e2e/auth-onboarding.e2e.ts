import { test } from '@e2e-dev/web'
import { expect } from 'e2e'
import { createDefaultState, installSupabaseMock } from './support/mockSupabase'

test.describe('Authentication and unified academic onboarding', () => {
  test('signs in an onboarded student with NIM and lands on the student dashboard', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState()
    await installSupabaseMock(browser, state)
    await app.open('/login')

    await screen.getByLabel('NIM').fill('2204411184')
    await screen.getByLabel('Kata Sandi').fill('password123')
    await screen.getByRole('button', 'Masuk dengan NIM').tap()
    await browser.waitForURL('**/mahasiswa')

    await expect(browser).toHaveURL(/\/mahasiswa$/)
    await expect(screen.getByText('Status Kelayakan')).toBeVisible()
  })

  test('routes newly registered NIM student to /lengkapi-profil with mandatory Konsentrasi and Angkatan', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState()
    await installSupabaseMock(browser, state)
    await app.open('/register')

    await screen.getByLabel('Nama Lengkap').fill('Siti Rahmawati')
    await screen.getByLabel('NIM').fill('2304411099')
    await screen.getByLabel('No. Telepon').fill('081355667788')
    await screen.getByLabel('Kata Sandi', { exact: true }).fill('password123')
    await screen.getByLabel('Konfirmasi Kata Sandi').fill('password123')
    await screen.getByRole('checkbox').tap()
    await screen.getByRole('button', 'Daftar').tap()
    await browser.waitForURL('**/lengkapi-profil')

    await screen.getByRole('button', 'Konsentrasi').tap()
    await screen.getByRole('option', 'Rekayasa Perangkat Lunak').tap()
    await screen.getByRole('button', 'Angkatan').tap()
    await screen.getByRole('option', /2023/).tap()
    await screen.getByRole('button', 'Simpan & Lanjutkan').tap()
    await browser.waitForURL('**/mahasiswa')

    const savedRpc = state.rpcCalls.find((c) => c.fn === 'complete_student_academic_profile')
    await expect(browser).toHaveURL(/\/mahasiswa$/)
    expect(savedRpc?.body).toMatchObject({
      p_concentration: 'rpl',
      p_cohort_year: 2023,
    })
  })

  test('provides a sign-out escape hatch on /lengkapi-profil for incomplete NIM accounts', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'student-incomplete', email: '2304411055@student.uncp.ac.id' },
    })
    state.profiles.push({
      id: 'student-incomplete',
      role: 'student',
      nim: '2304411055',
      full_name: 'Belum Lengkap',
      phone: '08123456789',
      email: '2304411055@student.uncp.ac.id',
      google_email: null,
      student_status: 'reguler',
      concentration: null,
      cohort_year: null,
      total_sks: 0,
      current_semester: 1,
      pdk_completed: false,
      is_registered_current_semester: false,
      eligibility_verified_at: null,
      created_at: '2026-12-10T08:00:00.000Z',
      updated_at: '2026-12-10T08:00:00.000Z',
    })
    await installSupabaseMock(browser, state)
    await app.open('/mahasiswa')
    await browser.waitForURL('**/lengkapi-profil')

    await screen.getByRole('button', 'Keluar / Ganti Akun').tap()
    await browser.waitForURL('**/login')

    await expect(browser).toHaveURL(/\/login$/)
    await expect(screen.getByRole('button', 'Masuk dengan NIM')).toBeVisible()
  })

  test('cancelling a Google ghost prompt on /login discards the ghost account and unlocks login', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: {
        id: 'ghost-1',
        email: 'ghost@gmail.com',
        provider: 'google',
        googleEmail: 'ghost@gmail.com',
      },
    })
    state.profiles.push({
      id: 'ghost-1',
      role: 'student',
      nim: null,
      full_name: 'Ghost User',
      phone: '',
      email: 'ghost@gmail.com',
      google_email: 'ghost@gmail.com',
      student_status: 'reguler',
      concentration: null,
      cohort_year: null,
      total_sks: 0,
      current_semester: 1,
      pdk_completed: false,
      is_registered_current_semester: false,
      eligibility_verified_at: null,
      created_at: '2026-12-10T08:00:00.000Z',
      updated_at: '2026-12-10T08:00:00.000Z',
    })
    await installSupabaseMock(browser, state)
    await app.open('/login')
    await screen.getByRole('heading', 'Akun belum terdaftar').waitFor()

    await screen.getByRole('button', 'Batal').tap()
    await screen.getByRole('button', 'Masuk dengan NIM').waitFor()

    await expect(screen.getByRole('heading', 'Akun belum terdaftar')).toBeHidden()
    expect(state.ghostDeletedIds).toContain('ghost-1')
  })

  test('blocks staff login submission when staff portal is disabled by Superadmin', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({ staffPortalEnabled: false })
    await installSupabaseMock(browser, state)
    const staffPath = (process.env.VITE_STAFF_LOGIN_PATH || 'portal-staf').replace(/^\/+/, '')
    await app.open(`/${staffPath}`)

    await expect(
      screen.getByRole('alert').filter({ hasText: /sedang ditutup/i }),
    ).toBeVisible()
    await expect(screen.getByRole('button', 'Masuk')).toBeDisabled()
  })
})
