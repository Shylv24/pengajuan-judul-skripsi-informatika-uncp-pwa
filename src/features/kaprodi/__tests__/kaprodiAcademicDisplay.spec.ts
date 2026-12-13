import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Component } from 'vue'
import type { Session } from '@supabase/supabase-js'

const fetchFixture = vi.fn<typeof fetch>()
let KaprodiDashboard: Component
let ReviewDetail: Component
let useAuthStore: typeof import('@/stores/auth').useAuthStore
let wrapper: VueWrapper | undefined

beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'kaprodi-display-test')
  vi.stubGlobal('fetch', fetchFixture)
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    media: '',
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }))
  ;({ default: KaprodiDashboard } = await import('../KaprodiDashboard.vue'))
  ;({ default: ReviewDetail } = await import('../ReviewDetail.vue'))
  ;({ useAuthStore } = await import('@/stores/auth'))
})

afterEach(() => {
  wrapper?.unmount()
  fetchFixture.mockReset()
})

afterAll(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Kaprodi student academic identity display', () => {
  it('shows student cohort and concentration in ReviewDetail', async () => {
    fetchFixture.mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname
      if (path.endsWith('/proposals')) {
        return Response.json({
          id: 'prop-1',
          client_id: 'client-1',
          student_id: 'stu-1',
          academic_year_id: 'year-1',
          academic_period_id: 'period-1',
          concentration: 'rpl',
          research_theme: 'Sistem Informasi',
          research_location: 'UNCP',
          proposed_title: 'Sistem Pengajuan Judul',
          problem_statement: 'Masalah penelitian',
          proposed_solution: 'Solusi penelitian',
          extra_answers: {},
          status: 'submitted',
          submission_stage: 'awal',
          revision_notes: null,
          supervisor_1_id: null,
          supervisor_2_id: null,
          approved_by: null,
          approved_at: null,
          submitted_at: '2026-12-08T00:00:00Z',
          created_at: '2026-12-08T00:00:00Z',
          updated_at: '2026-12-08T00:00:00Z',
        })
      }
      if (path.endsWith('/profiles')) {
        return Response.json({
          id: 'stu-1',
          role: 'student',
          nim: '2204411184',
          full_name: 'Siti Rahma',
          phone: '081234567890',
          email: '2204411184@student.uncp.ac.id',
          student_status: 'reguler',
          concentration: 'rpl',
          cohort_year: 2022,
          current_semester: 9,
          total_sks: 138,
          pdk_completed: true,
          is_registered_current_semester: true,
          eligibility_verified_at: '2026-12-08T00:00:00Z',
          google_email: null,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-08T00:00:00Z',
        })
      }
      if (path.endsWith('/get_proposal_title_similarity')) {
        return Response.json({ archive_count: 0, matches: [] })
      }
      return Response.json([])
    })

    const pinia = createPinia()
    const auth = useAuthStore(pinia)
    auth.session = { user: { id: 'kaprodi-1' } } as Session
    auth.profile = {
      id: 'kaprodi-1', role: 'kaprodi', nim: null, full_name: 'Kaprodi', phone: null,
      email: 'kaprodi@uncp.ac.id', student_status: null, concentration: null, cohort_year: null,
      current_semester: 1, total_sks: 0, pdk_completed: false, is_registered_current_semester: false,
      eligibility_verified_at: null, google_email: null, created_at: '', updated_at: '',
    }

    const placeholder = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/kaprodi', name: 'kaprodi-dashboard', component: placeholder },
        { path: '/kaprodi/proposal/:id', name: 'kaprodi-review', component: ReviewDetail },
      ],
    })
    await router.push('/kaprodi/proposal/prop-1')

    wrapper = mount(ReviewDetail, {
      global: { plugins: [pinia, router] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Siti Rahma')
    expect(wrapper.text()).toContain('2204411184')
    expect(wrapper.text()).toContain('Angkatan 2022')
    expect(wrapper.text()).toContain('Rekayasa Perangkat Lunak')
  })

  it('shows student NIM, cohort, and concentration in KaprodiDashboard', async () => {
    fetchFixture.mockImplementation(async (input) => {
      const path = new URL(String(input)).pathname
      if (path.endsWith('/academic_periods')) {
        return Response.json([{ id: 'period-1', is_current: true, term: 'ganjil' }])
      }
      if (path.endsWith('/proposals')) {
        return Response.json([
          {
            id: 'prop-1',
            client_id: 'client-1',
            student_id: 'stu-1',
            academic_year_id: 'year-1',
            academic_period_id: 'period-1',
            concentration: 'jaringan',
            research_theme: 'Keamanan Jaringan',
            research_location: 'UNCP',
            proposed_title: 'Monitoring Keamanan Jaringan Kampus',
            status: 'submitted',
            submission_stage: 'awal',
            revision_notes: null,
            supervisor_1_id: null,
            supervisor_2_id: null,
            approved_by: null,
            approved_at: null,
            submitted_at: '2026-12-08T00:00:00Z',
            created_at: '2026-12-08T00:00:00Z',
            updated_at: '2026-12-08T00:00:00Z',
            student: { id: 'stu-1', full_name: 'Andi Pratama', nim: '2104411009', cohort_year: 2021 },
          },
        ])
      }
      return Response.json([])
    })

    const pinia = createPinia()
    const placeholder = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/kaprodi', name: 'kaprodi-dashboard', component: KaprodiDashboard },
        { path: '/kaprodi/proposal/:id', name: 'kaprodi-review', component: placeholder },
      ],
    })
    await router.push('/kaprodi')

    const KeepAliveHost = {
      components: { KaprodiDashboard },
      template: '<KeepAlive><KaprodiDashboard /></KeepAlive>',
    }
    wrapper = mount(KeepAliveHost, {
      global: { plugins: [pinia, router] },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Andi Pratama')
    expect(wrapper.text()).toContain('2104411009')
    expect(wrapper.text()).toContain('Angkatan 2021')
    expect(wrapper.text()).toContain('Jaringan Komputer')
  })
})
