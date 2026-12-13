import { test } from '@e2e-dev/web'
import { expect } from 'e2e'
import { createDefaultState, installSupabaseMock, PERIOD_CURRENT } from './support/mockSupabase'

test.describe('Admin verification, supervisor assignment, rules, and payments flows', () => {
  test('reviews verification request with prefilled Angkatan and Konsentrasi via atomic RPC', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'admin-1', email: 'admin@uncp.ac.id' },
      verificationRequests: [
        {
          id: 'verif-1',
          student_id: 'student-1',
          status: 'pending',
          admin_note: null,
          reviewed_by: null,
          reviewed_at: null,
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
        },
      ],
    })
    await installSupabaseMock(browser, state)
    await app.open('/admin?tab=verification')
    await screen.getByText('Agung Prasetyo').waitFor()

    await screen.getByRole('button', /Periksa Agung Prasetyo/).tap()
    const dialog = screen.getByRole('dialog')
    await dialog.waitFor()
    await dialog.getByRole('button', /Setujui/i).tap()
    await screen.getByText(/Tidak ada permintaan verifikasi/i).waitFor()

    const reviewCall = state.rpcCalls.find((c) => c.fn === 'review_eligibility_verification')
    await expect(screen.getByText(/Tidak ada permintaan verifikasi/i)).toBeVisible()
    expect(reviewCall?.body).toMatchObject({
      p_request_id: 'verif-1',
      p_status: 'approved',
      p_concentration: 'rpl',
      p_cohort_year: 2022,
    })
  })

  test('assigns Pembimbing I and II while showing student Angkatan and Konsentrasi', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'admin-1', email: 'admin@uncp.ac.id' },
      proposals: [
        {
          id: 'prop-assign-1',
          client_id: '66666666-6666-4666-8666-666666666666',
          student_id: 'student-1',
          academic_year_id: PERIOD_CURRENT.academic_year_id,
          academic_period_id: PERIOD_CURRENT.id,
          concentration: 'rpl',
          research_theme: 'PWA',
          research_location: 'UNCP',
          proposed_title: 'Rancang Bangun Sistem Informasi Akademik',
          problem_statement: 'Uraian masalah lengkap.',
          proposed_solution: 'Uraian solusi lengkap.',
          extra_answers: {},
          status: 'approved',
          submission_stage: null,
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
    await app.open('/admin?tab=supervisors')
    await screen.getByText('Rancang Bangun Sistem Informasi Akademik').waitFor()

    await screen.getByRole('button', /Atur pembimbing Agung Prasetyo/).tap()
    const dialog = screen.getByRole('dialog')
    await dialog.waitFor()
    await dialog.getByRole('button', 'Pembimbing I (wajib)').tap()
    await screen.getByRole('option', /Dr\. Andi Pertama/).tap()
    await dialog.getByRole('button', 'Pembimbing II').tap()
    await screen.getByRole('option', /Siti Kedua/).tap()
    await dialog.getByRole('button', /Simpan/i).tap()
    await dialog.waitFor({ state: 'hidden' })

    const assignCall = state.rpcCalls.find((c) => c.fn === 'assign_proposal_supervisors')
    expect(assignCall?.body).toMatchObject({
      p_proposal_id: 'prop-assign-1',
      p_supervisor_1_id: 'sup-1',
      p_supervisor_2_id: 'sup-2',
    })
    await expect(
      screen.getByRole('status').filter({ hasText: /Penugasan Agung Prasetyo disimpan/i }),
    ).toBeVisible()
  })

  test('validates min_semester bounds in AdminRules before calling the database', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'admin-1', email: 'admin@uncp.ac.id' },
    })
    await installSupabaseMock(browser, state)
    await app.open('/admin?tab=rules')
    const semesterInput = screen.getByLabel('Semester minimal')
    await semesterInput.waitFor()

    await semesterInput.fill('99')
    await screen.getByRole('button', 'Simpan').nth(1).tap()

    await expect(screen.getByRole('alert')).toContainText('1 hingga 14')
  })

  test('imports UTF-8 BOM payments CSV with DD/MM/YYYY dates and records audit history', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'admin-1', email: 'admin@uncp.ac.id' },
    })
    await installSupabaseMock(browser, state)
    await app.open('/admin?tab=payments')
    await screen.getByText('Import Pembayaran').waitFor()

    const csvPayload = '\uFEFFnim,paid_at\n2204411184,15/08/2026\n'
    await browser.locator('input[type="file"]').setInputFiles({
      name: 'bayar.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvPayload, 'utf-8'),
    })
    await screen.getByRole('button', /Import 1 baris/i).tap()
    const dialog = screen.getByRole('dialog')
    await dialog.waitFor()
    await dialog.getByRole('button', 'Import').tap()
    await screen.getByText(/Hasil Import Terakhir/i).waitFor()

    const importCall = state.rpcCalls.find((c) => c.fn === 'import_payments')
    expect(importCall?.body).toMatchObject({
      p_file_name: 'bayar.csv',
      p_records: [{ nim: '2204411184', paid_at: '2026-08-15T00:00:00.000Z' }],
    })
    await expect(screen.getByText(/1 NIM cocok/i)).toBeVisible()
  })
})
