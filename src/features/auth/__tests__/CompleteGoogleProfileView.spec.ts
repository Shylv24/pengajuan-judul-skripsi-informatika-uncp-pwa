import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Session } from '@supabase/supabase-js'
import { createPinia } from 'pinia'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Profile } from '@/lib/supabase/types'

const fetchFixture = vi.fn<typeof fetch>()
const profile: Profile = {
  id: 'student-older', role: 'student', nim: null, full_name: 'Dina Uji', phone: null,
  email: 'dina@example.invalid', google_email: 'dina@example.invalid', student_status: 'reguler',
  concentration: null, cohort_year: null, current_semester: 1, total_sks: 0,
  pdk_completed: false, is_registered_current_semester: false, eligibility_verified_at: null,
  created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
}
const ganjil = ([
  [2026, 1], [2025, 3], [2024, 5], [2023, 7], [2022, 9], [2021, 11], [2020, 13],
] as const).map(([year, semester]) => ({
  academic_period_id: 'ganjil', period_label: '2026/2027 Ganjil', minimum_semester: 1,
  maximum_semester: 14, cohort_year: year, estimated_semester: semester,
}))
const rules = [{ rule_key: 'min_semester', rule_value: '7', is_active: false }]
let CompleteGoogleProfileView: Component
let useAuthStore: typeof import('@/stores/auth').useAuthStore
let mounted: VueWrapper | undefined

beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'academic-onboarding-test')
  vi.stubGlobal('fetch', fetchFixture)
  ;({ default: CompleteGoogleProfileView } = await import('../CompleteGoogleProfileView.vue'))
  ;({ useAuthStore } = await import('@/stores/auth'))
})

afterEach(() => {
  mounted?.unmount()
  fetchFixture.mockReset()
})

afterAll(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

async function mountProfile(customProfile?: Partial<Profile>) {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  const activeProfile = { ...profile, ...customProfile }
  auth.profile = activeProfile
  auth.session = { user: { id: activeProfile.id } } as Session
  const routePlaceholder = { template: '<div />' }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/lengkapi-profil', name: 'complete-google-profile', component: CompleteGoogleProfileView },
      { path: '/login', name: 'login', component: routePlaceholder },
      { path: '/mahasiswa', name: 'student-dashboard', component: routePlaceholder },
    ],
  })
  await router.push('/lengkapi-profil')
  mounted = mount(CompleteGoogleProfileView, { global: { plugins: [pinia, router] }, attachTo: document.body })
  await flushPromises()
  return { view: mounted, router }
}

async function choose(view: VueWrapper, label: string, option: string) {
  const selectLabel = view.findAll('label').find((item) => item.text() === label)!
  const selectButton = view.get(`[id="${selectLabel.attributes('for')}"]`)
  await selectButton.trigger('click')
  const listbox = document.getElementById(selectButton.attributes('aria-controls') ?? '')
  const items = Array.from(listbox?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])
  const selected = items.find((item) => item.textContent?.trim() === option)
  expect(selected).toBeDefined()
  if (label === 'Angkatan') {
    expect(items.map((item) => item.textContent?.trim())).toEqual(['2023', '2022', '2021', '2020'])
  }
  selected?.click()
  await flushPromises()
}

it('hides cohorts below semester seven even when the eligibility rule is inactive, and saves an eligible choice', async () => {
  const writes: unknown[] = []
  fetchFixture.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname
    if (path.endsWith('/eligibility_rules')) return Response.json(rules)
    if (path.endsWith('/get_student_onboarding_cohorts')) return Response.json(ganjil)
    if (path.endsWith('/get_nim_registration_info')) return Response.json({ registered: false })
    if (path.endsWith('/complete_google_student_academic_profile')) {
      writes.push(JSON.parse(String(init?.body)))
      return new Response(null, { status: 204 })
    }
    return Response.json({ ...profile, nim: '24000121', concentration: 'rpl', cohort_year: 2021 })
  })

  const { view, router } = await mountProfile()
  expect(view.text()).toContain('2026/2027 Ganjil · Estimasi semester 7–14')
  await view.get('#nim').setValue('24000121')
  await view.get('#phone').setValue('081234567890')
  await choose(view, 'Konsentrasi', 'Rekayasa Perangkat Lunak')
  await choose(view, 'Angkatan', '2021')
  expect(view.text()).toContain('Estimasi semester 11')
  expect(view.text()).toContain('Semester resmi diverifikasi Admin Prodi.')
  await view.get('form').trigger('submit')
  await flushPromises()

  expect(writes).toEqual([{
    p_full_name: 'Dina Uji', p_nim: '24000121', p_phone: '081234567890', p_concentration: 'rpl',
    p_cohort_year: 2021, p_period_id: 'ganjil',
  }])
  expect(router.currentRoute.value.name).toBe('student-dashboard')
})

it('explains why cohorts are unavailable and reloads them when an active semester is set', async () => {
  let cohortLoads = 0
  fetchFixture.mockImplementation(async (input) => {
    if (new URL(String(input)).pathname.endsWith('/eligibility_rules')) return Response.json(rules)
    if (++cohortLoads === 1) return Response.json([])
    return Response.json(ganjil.map((cohort) => ({
      ...cohort, academic_period_id: 'genap', period_label: '2026/2027 Genap', estimated_semester: cohort.estimated_semester + 1,
    })))
  })

  const { view } = await mountProfile()
  expect(view.text()).toContain('Pilihan angkatan belum tersedia.')
  expect(view.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  await view.findAll('button').find((button) => button.text() === 'Muat ulang angkatan')?.trigger('click')
  await flushPromises()
  await choose(view, 'Angkatan', '2020')
  expect(view.text()).toContain('2026/2027 Genap')
  expect(view.text()).toContain('Estimasi semester 14.')
})

it('lets a NIM-registered student complete concentration and cohort without a Google identity', async () => {
  const writes: unknown[] = []
  fetchFixture.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname
    if (path.endsWith('/eligibility_rules')) return Response.json(rules)
    if (path.endsWith('/get_student_onboarding_cohorts')) return Response.json(ganjil)
    if (path.endsWith('/complete_student_academic_profile')) {
      writes.push(JSON.parse(String(init?.body)))
      return new Response(null, { status: 204 })
    }
    return Response.json({
      ...profile,
      id: 'student-nim',
      nim: '2204411184',
      phone: '081234567890',
      email: '2204411184@student.uncp.ac.id',
      google_email: null,
      concentration: 'jaringan',
      cohort_year: 2022,
    })
  })

  const { view, router } = await mountProfile({
    id: 'student-nim',
    nim: '2204411184',
    phone: '081234567890',
    email: '2204411184@student.uncp.ac.id',
    google_email: null,
  })
  expect(router.currentRoute.value.name).toBe('complete-google-profile')
  expect(view.text()).toContain('NIM terdaftar: 2204411184')
  expect(view.get('#nim').attributes('disabled')).toBeDefined()
  expect((view.get('#phone').element as HTMLInputElement).value).toBe('081234567890')

  await choose(view, 'Konsentrasi', 'Jaringan Komputer')
  await choose(view, 'Angkatan', '2022')
  expect(view.text()).toContain('Estimasi semester 9')
  await view.get('form').trigger('submit')
  await flushPromises()

  expect(writes).toEqual([{
    p_concentration: 'jaringan',
    p_cohort_year: 2022,
    p_period_id: 'ganjil',
    p_full_name: 'Dina Uji',
    p_phone: '081234567890',
  }])
  expect(router.currentRoute.value.name).toBe('student-dashboard')
})

it('redirects a NIM student straight to the dashboard when academic data is already complete', async () => {
  const { router } = await mountProfile({
    nim: '2204411184',
    phone: '081234567890',
    email: '2204411184@student.uncp.ac.id',
    google_email: null,
    concentration: 'rpl',
    cohort_year: 2022,
  })
  expect(router.currentRoute.value.name).toBe('student-dashboard')
})
