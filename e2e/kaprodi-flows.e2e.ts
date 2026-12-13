import { test } from '@e2e-dev/web'
import { expect } from 'e2e'
import { createDefaultState, installSupabaseMock, PERIOD_CURRENT } from './support/mockSupabase'

test.describe('Kaprodi review queue and title-only decision flow', () => {
  test('shows student Angkatan and Konsentrasi on Kaprodi queue and detail screen', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'kaprodi-1', email: 'kaprodi@uncp.ac.id' },
      proposals: [
        {
          id: 'prop-review-1',
          client_id: '44444444-4444-4444-8444-444444444444',
          student_id: 'student-1',
          academic_year_id: PERIOD_CURRENT.academic_year_id,
          academic_period_id: PERIOD_CURRENT.id,
          concentration: 'rpl',
          research_theme: 'Pengembangan Aplikasi Web Progresif (PWA)',
          research_location: 'UNCP Palopo',
          proposed_title: 'Optimasi PWA Untuk Pengajuan Skripsi Informatika',
          problem_statement: 'Uraian masalah yang cukup panjang untuk tinjauan Kaprodi.',
          proposed_solution: 'Uraian solusi menggunakan Progressive Web App modern.',
          extra_answers: {},
          status: 'submitted',
          submission_stage: null,
          revision_notes: null,
          supervisor_1_id: null,
          supervisor_2_id: null,
          approved_by: null,
          approved_at: null,
          submitted_at: '2026-12-10T08:00:00.000Z',
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
        },
      ],
    })
    await installSupabaseMock(browser, state)
    await app.open('/kaprodi')
    await screen.getByText('Optimasi PWA Untuk Pengajuan Skripsi Informatika').first().waitFor()

    await screen.getByRole('button', 'Tinjau').first().tap()
    await browser.waitForURL('**/kaprodi/proposal/prop-review-1')
    await screen.getByText('Identitas Mahasiswa').waitFor()

    await expect(screen.getByText(/Agung Prasetyo · 2204411184 · Angkatan 2022/)).toBeVisible()
    await expect(screen.getByText('Rekayasa Perangkat Lunak')).toBeVisible()
  })

  test('keeps decision modal open with inline error on failure and approves title on retry without supervisor picker', async ({
    app,
    browser,
    screen,
  }) => {
    const state = createDefaultState({
      currentUser: { id: 'kaprodi-1', email: 'kaprodi@uncp.ac.id' },
      failNextDecideProposal: 'Koneksi sedang terganggu.',
      proposals: [
        {
          id: 'prop-review-2',
          client_id: '55555555-5555-4555-8555-555555555555',
          student_id: 'student-1',
          academic_year_id: PERIOD_CURRENT.academic_year_id,
          academic_period_id: PERIOD_CURRENT.id,
          concentration: 'rpl',
          research_theme: 'PWA',
          research_location: 'UNCP',
          proposed_title: 'Analisis Kinerja Offline First Pada Aplikasi Kampus',
          problem_statement: 'Uraian masalah yang cukup panjang untuk tinjauan Kaprodi.',
          proposed_solution: 'Uraian solusi menggunakan strategi offline first.',
          extra_answers: {},
          status: 'submitted',
          submission_stage: null,
          revision_notes: null,
          supervisor_1_id: null,
          supervisor_2_id: null,
          approved_by: null,
          approved_at: null,
          submitted_at: '2026-12-10T08:00:00.000Z',
          created_at: '2026-12-10T08:00:00.000Z',
          updated_at: '2026-12-10T08:00:00.000Z',
        },
      ],
    })
    await installSupabaseMock(browser, state)
    await app.open('/kaprodi/proposal/prop-review-2')
    await screen.getByRole('button', 'Setujui').waitFor()

    await screen.getByRole('button', 'Setujui').tap()
    const dialog = screen.getByRole('dialog')
    await dialog.waitFor()
    await dialog.getByRole('button', 'Setujui').tap()
    await dialog.getByRole('alert').waitFor()

    await dialog.getByRole('button', 'Setujui').tap()
    await browser.waitForURL('**/kaprodi')

    const approveCalls = state.rpcCalls.filter((c) => c.fn === 'decide_proposal')
    await expect(browser).toHaveURL(/\/kaprodi$/)
    expect(approveCalls).toHaveLength(2)
    expect(approveCalls[1]?.body).toMatchObject({
      p_proposal_id: 'prop-review-2',
      p_status: 'approved',
    })
    expect(state.proposals[0]?.status).toBe('approved')
  })
})
