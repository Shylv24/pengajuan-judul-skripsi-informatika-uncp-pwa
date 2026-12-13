import { test } from '@e2e-dev/web'
import { expect } from 'e2e'
import { createDefaultState, installSupabaseMock, PERIOD_CURRENT } from './support/mockSupabase'

test.describe('Student dashboard, proposal form, Lampiran, and profile flows', () => {
  test('shows always-visible writing guides before proposal approval while hiding post-approval guides', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'student-1', email: '2204411184@student.uncp.ac.id' },
      proposals: [],
    })
    await installSupabaseMock(browser, state)
    await app.open('/mahasiswa')
    await screen.getByText('Panduan Penulisan').waitFor()

    await expect(screen.getByText('Panduan Umum Pengajuan Judul')).toBeVisible()
    await expect(screen.getByText('Panduan Penulisan Skripsi Final')).toBeHidden()
  })

  test('allows optional long_text with min_words to stay empty when submitting a proposal', async ({
    app,
    browser,
    screen,
  }) => {
    const clientId = '11111111-1111-4111-8111-111111111111'
    const state = createDefaultState({
      currentUser: { id: 'student-1', email: '2204411184@student.uncp.ac.id' },
      proposals: [
        {
          id: 'prop-draft-1',
          client_id: clientId,
          student_id: 'student-1',
          academic_year_id: PERIOD_CURRENT.academic_year_id,
          academic_period_id: PERIOD_CURRENT.id,
          concentration: 'rpl',
          research_theme: 'Pengembangan Aplikasi Web Progresif (PWA)',
          research_location: 'Universitas Cokroaminoto Palopo',
          proposed_title: 'Sistem Pengajuan Judul Skripsi Berbasis Progressive Web App',
          problem_statement: 'Proses pengajuan judul masih manual sehingga sering terjadi keterlambatan verifikasi.',
          proposed_solution: 'Membangun aplikasi web progresif dengan sinkronisasi draf offline dan validasi otomatis.',
          extra_answers: {},
          status: 'draft',
          submission_stage: null,
          revision_notes: null,
          supervisor_1_id: null,
          supervisor_2_id: null,
          approved_by: null,
          approved_at: null,
          submitted_at: null,
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
        },
      ],
    })
    await installSupabaseMock(browser, state)
    await app.open(`/mahasiswa/proposal/${clientId}`)
    await screen.getByText('Formulir Pengajuan Judul').waitFor()

    await screen.getByRole('button', 'Periksa & Kirim').tap()
    await screen.getByRole('heading', 'Periksa Pengajuan').waitFor()

    await expect(screen.getByRole('heading', 'Periksa Pengajuan')).toBeVisible()
    await expect(screen.getByRole('heading', 'Lengkapi pengajuan')).toBeHidden()
  })

  test('renders fallback supervisor notice on Lampiran 2 when supervisors are not yet assigned', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'student-1', email: '2204411184@student.uncp.ac.id' },
      proposals: [
        {
          id: 'prop-approved-1',
          client_id: '22222222-2222-4222-8222-222222222222',
          student_id: 'student-1',
          academic_year_id: PERIOD_CURRENT.academic_year_id,
          academic_period_id: PERIOD_CURRENT.id,
          concentration: 'rpl',
          research_theme: 'Pengembangan Aplikasi Web Progresif (PWA)',
          research_location: 'UNCP',
          proposed_title: 'Judul Disetujui Tanpa Pembimbing',
          problem_statement: 'Masalah lengkap lima kata lebih.',
          proposed_solution: 'Solusi lengkap lima kata lebih.',
          extra_answers: {},
          status: 'approved',
          submission_stage: 'Tahap 1',
          revision_notes: null,
          supervisor_1_id: null,
          supervisor_2_id: null,
          approved_by: 'kaprodi-1',
          approved_at: '2026-12-10T08:00:00.000Z',
          submitted_at: '2026-12-09T08:00:00.000Z',
          created_at: '2026-12-09T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
        },
      ],
    })
    await installSupabaseMock(browser, state)
    await app.open('/lampiran/prop-approved-1')
    await screen.getByText('FORM JUDUL').waitFor()

    await expect(screen.getByText('(Dosen pembimbing belum ditentukan)').first()).toBeVisible()
  })

  test('displays linked=1 confirmation banner on Profile even after Google is linked and opens current-password modal for NIM accounts', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'student-1', email: '2204411184@student.uncp.ac.id' },
    })
    // Simulate Google already linked so canLinkGoogle is false.
    state.profiles[0]!.google_email = 'agung@gmail.com'
    await installSupabaseMock(browser, state)
    await app.open('/profil?linked=1')
    await screen.getByText(/Gmail berhasil dihubungkan/i).waitFor()

    await screen.getByRole('button', /Ganti Kata Sandi/i).tap()
    await screen.getByLabel('Kata Sandi Saat Ini').waitFor()

    await expect(screen.getByText(/Gmail berhasil dihubungkan/i)).toBeVisible()
    await expect(screen.getByLabel('Kata Sandi Saat Ini')).toBeVisible()
    await expect(screen.getByRole('button', 'Kirim Kode Verifikasi')).toBeHidden()
  })

  test('renders completed proposal notification in NotificationsView', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'student-1', email: '2204411184@student.uncp.ac.id' },
      proposals: [
        {
          id: 'prop-completed-1',
          client_id: '33333333-3333-4333-8333-333333333333',
          student_id: 'student-1',
          academic_year_id: PERIOD_CURRENT.academic_year_id,
          academic_period_id: PERIOD_CURRENT.id,
          concentration: 'rpl',
          research_theme: 'PWA',
          research_location: 'UNCP',
          proposed_title: 'Judul Dengan Pembimbing Lengkap',
          problem_statement: 'Masalah lengkap lima kata lebih.',
          proposed_solution: 'Solusi lengkap lima kata lebih.',
          extra_answers: {},
          status: 'completed',
          submission_stage: 'Tahap 1',
          revision_notes: null,
          supervisor_1_id: 'sup-1',
          supervisor_2_id: 'sup-2',
          approved_by: 'kaprodi-1',
          approved_at: '2026-12-10T08:00:00.000Z',
          submitted_at: '2026-12-09T08:00:00.000Z',
          created_at: '2026-12-09T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
        },
      ],
    })
    await installSupabaseMock(browser, state)
    await app.open('/notifikasi')
    await screen.getByText('Pembimbing Ditetapkan').waitFor()

    await expect(screen.getByText('Pembimbing Ditetapkan')).toBeVisible()
    await expect(screen.getByText(/Judul Dengan Pembimbing Lengkap/)).toBeVisible()
  })
})
