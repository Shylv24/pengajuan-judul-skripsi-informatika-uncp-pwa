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
const ganjil = [
  { academic_period_id: 'ganjil', period_label: '2026/2027 Ganjil', minimum_semester: 7, maximum_semester: 14, cohort_year: 2023, estimated_semester: 7 },
  { academic_period_id: 'ganjil', period_label: '2026/2027 Ganjil', minimum_semester: 7, maximum_semester: 14, cohort_year: 2021, estimated_semester: 11 },
  { academic_period_id: 'ganjil', period_label: '2026/2027 Ganjil', minimum_semester: 7, maximum_semester: 14, cohort_year: 2020, estimated_semester: 13 },
]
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

async function mountProfile() {
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.profile = { ...profile }
  auth.session = { user: { id: profile.id } } as Session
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
  await view.get(`[id="${selectLabel.attributes('for')}"]`).trigger('click')
  const items = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]'))
  const selected = items.find((item) => item.textContent?.trim() === option)
  expect(selected).toBeDefined()
  expect(items.map((item) => item.textContent?.trim())).not.toContain('2024')
  expect(items.map((item) => item.textContent?.trim())).not.toContain('2019')
  selected?.click()
  await flushPromises()
}

it('saves an older cohort and concentration with the active period while displaying only an estimated semester', async () => {
  const writes: unknown[] = []
  fetchFixture.mockImplementation(async (input, init) => {
    const path = new URL(String(input)).pathname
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
  fetchFixture.mockResolvedValueOnce(Response.json([]))
  fetchFixture.mockImplementation(async () => Response.json(ganjil.map((cohort) => ({
    ...cohort, academic_period_id: 'genap', period_label: '2026/2027 Genap', estimated_semester: cohort.estimated_semester + 1,
  }))))

  const { view } = await mountProfile()
  expect(view.text()).toContain('Pilihan angkatan belum tersedia.')
  expect(view.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  await view.findAll('button').find((button) => button.text() === 'Muat ulang angkatan')?.trigger('click')
  await flushPromises()
  await choose(view, 'Angkatan', '2020')
  expect(view.text()).toContain('2026/2027 Genap')
  expect(view.text()).toContain('Estimasi semester 14.')
})
