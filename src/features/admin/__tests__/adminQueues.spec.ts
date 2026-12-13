import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import type { Component } from 'vue'
import type { Session } from '@supabase/supabase-js'

const fetchFixture = vi.fn<typeof fetch>()
const createdAt = '2026-12-01T00:00:00Z'
let AdminVerification: Component
let AdminSupervisors: Component
let useAuthStore: typeof import('@/stores/auth').useAuthStore
let wrapper: VueWrapper | undefined

beforeAll(async () => {
  vi.stubEnv('VITE_SUPABASE_URL', 'http://127.0.0.1:54321')
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'admin-queue-test')
  vi.stubGlobal('fetch', fetchFixture)
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  })
  ;({ default: AdminVerification } = await import('../AdminVerification.vue'))
  ;({ default: AdminSupervisors } = await import('../AdminSupervisors.vue'))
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

function mountAsAdmin(view: Component) {
  const pinia = createPinia()
  useAuthStore(pinia).session = { user: { id: 'admin' } } as Session
  wrapper = mount(view, { attachTo: document.body, global: { plugins: [pinia] } })
  return wrapper
}

function pageResponse<T>(url: URL, rows: T[]) {
  const offset = Number(url.searchParams.get('offset') ?? 0)
  const limit = Number(url.searchParams.get('limit') ?? rows.length)
  return Response.json(rows.slice(offset, offset + limit))
}

function student(index: number) {
  return {
    id: `student-${index}`,
    full_name: index >= 204 ? `Kelompok akhir ${index}` : `Mahasiswa ${index}`,
    nim: String(22000000 + index),
    concentration: 'rpl',
    cohort_year: 2022,
    current_semester: 8,
    total_sks: 138,
    pdk_completed: true,
    is_registered_current_semester: true,
  }
}

function activeDialog() {
  const dialog = document.body.querySelector<HTMLElement>('[role="dialog"]')
  if (!dialog) throw new Error('Expected an open dialog')
  return dialog
}

function submitDialog() {
  activeDialog().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  return flushPromises()
}

describe('Admin verification queue', () => {
  it('keeps a load failure distinct from an empty queue and retries', async () => {
    fetchFixture.mockResolvedValueOnce(Response.json({ message: 'Unavailable' }, { status: 400 }))
    fetchFixture.mockImplementation(async () => Response.json([]))
    const view = mountAsAdmin(AdminVerification)
    await flushPromises()
    expect(view.get('[role="alert"]').text()).toBe('Antrean verifikasi gagal dimuat.')
    expect(view.text()).not.toContain('Tidak ada permintaan')

    await view.get('button').trigger('click')
    await flushPromises()
    expect(view.text()).toContain('Tidak ada permintaan verifikasi yang menunggu.')
  })

  it('prefills stored values, retains a failed edit, and advances within the filtered queue on success', async () => {
    const rows = Array.from({ length: 205 }, (_, index) => ({
      id: `request-${index + 1}`,
      student_id: `student-${index + 1}`,
      created_at: createdAt,
      student: student(index + 1),
    }))
    const reviewCalls: unknown[] = []
    fetchFixture.mockImplementation(async (input, init) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/rpc/review_eligibility_verification') && init?.method === 'POST') {
        reviewCalls.push(JSON.parse(String(init.body)))
        if (reviewCalls.length === 1) return Response.json({ message: 'Unavailable' }, { status: 503 })
        return Response.json(null)
      }
      if (url.pathname.endsWith('/eligibility_verification_requests') && init?.method === 'GET') {
        return pageResponse(url, rows)
      }
      return Response.json([])
    })

    const view = mountAsAdmin(AdminVerification)
    await flushPromises()
    expect(view.findAll('li')).toHaveLength(20)
    expect(view.text()).toContain('Rekayasa Perangkat Lunak')
    await view.get('input[type="search"]').setValue('22000204')
    expect(view.findAll('li')).toHaveLength(1)
    await view.get('input[type="search"]').setValue('kelompok akhir')
    await view.get('button[aria-label="Periksa Kelompok akhir 204"]').trigger('click')
    await flushPromises()

    const sks = activeDialog().querySelectorAll('input[type="number"]')
    expect(Array.from(sks, (input) => (input as HTMLInputElement).value)).toEqual(['138', '8'])
    expect(activeDialog().querySelector('[aria-label="PDK selesai"]')?.getAttribute('aria-checked')).toBe('true')
    const editedSks = sks[0] as HTMLInputElement
    editedSks.value = '144'
    editedSks.dispatchEvent(new Event('input', { bubbles: true }))

    await submitDialog()
    expect(activeDialog().querySelector('h2')?.textContent).toContain('Kelompok akhir 204')
    expect(activeDialog().querySelector('[role="alert"]')?.textContent).toContain('gagal disimpan')
    expect(editedSks.value).toBe('144')
    expect(view.emitted('updated')).toBeUndefined()

    await submitDialog()
    expect(reviewCalls[1]).toMatchObject({
      p_status: 'approved',
      p_concentration: 'rpl',
      p_cohort_year: 2022,
      p_total_sks: 144,
      p_current_semester: 8,
      p_pdk_completed: true,
      p_is_registered_current_semester: true,
    })
    expect(view.emitted('updated')).toHaveLength(1)
    expect(activeDialog().querySelector('h2')?.textContent).toContain('Kelompok akhir 205')
    expect(activeDialog().querySelector('input[type="number"]')).toHaveProperty('value', '138')
  })
})

describe('Admin assignment queue', () => {
  it('starts with incomplete assignments in the current semester and updates the visible result after a save', async () => {
    const rows = [
      {
        id: 'proposal-1', student_id: 'student-1', student: student(1), academic_period_id: 'current-period',
        concentration: 'rpl', status: 'approved', proposed_title: 'Judul penugasan', approved_at: createdAt,
        supervisor_1_id: 'supervisor-1', supervisor_2_id: null,
      },
    ]
    const supervisors = [
      {
        id: 'supervisor-1', full_name: 'Dosen Pertama', bidang: 'Sistem Informasi',
        nidn: '1111111111', nuptk: '2222222222222222', total: 3, is_active: true,
      },
      { id: 'supervisor-2', full_name: 'Dosen Kedua', bidang: 'Informatika', total: 1, is_active: true },
    ]
    const selections: unknown[] = []
    const periodFilters: (string | null)[] = []
    fetchFixture.mockImplementation(async (input, init) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/academic_periods')) {
        return Response.json([{ id: 'current-period', is_current: true, term: 'ganjil' }])
      }
      if (url.pathname.endsWith('/supervisor_load_stats')) return Response.json({ supervisors })
      if (url.pathname.endsWith('/proposals')) {
        periodFilters.push(url.searchParams.get('academic_period_id'))
        return pageResponse(url, rows)
      }
      if (url.pathname.endsWith('/assign_proposal_supervisors')) {
        selections.push(JSON.parse(String(init?.body)))
        return Response.json({ ...rows[0], status: 'completed', supervisor_2_id: 'supervisor-2' })
      }
      return Response.json([])
    })

    const view = mountAsAdmin(AdminSupervisors)
    await flushPromises()
    expect(periodFilters).toEqual(['eq.current-period'])
    expect(view.text()).toContain('Dosen Pertama')
    expect(view.text()).toContain('Angkatan 2022')
    expect(view.text()).toContain('Rekayasa Perangkat Lunak')
    expect(view.text()).not.toContain('Simpan penugasan')
    await view.get('button[aria-label="Atur pembimbing Mahasiswa 1"]').trigger('click')
    await flushPromises()
    const dialog = activeDialog()
    expect(dialog.textContent).toContain('Angkatan 2022')
    expect(dialog.textContent).toContain('Rekayasa Perangkat Lunak')
    const labels = Array.from(dialog.querySelectorAll('label'))
    const firstLabel = labels.find((label) => label.textContent?.trim() === 'Pembimbing I (wajib)')!
    const firstSelect = document.getElementById(firstLabel.htmlFor)!
    expect(firstSelect.textContent).toMatch(/Dosen Pertama\s*3 mahasiswa/)
    expect(firstSelect.textContent).not.toMatch(/Sistem Informasi|1111111111|2222222222222222/)

    const detailsButton = Array.from(dialog.querySelectorAll('button')).find((button) =>
      button.textContent?.trim() === 'Detail dosen terpilih',
    )!
    expect(detailsButton.getAttribute('aria-expanded')).toBe('false')
    detailsButton.click()
    await flushPromises()
    const details = document.getElementById(detailsButton.getAttribute('aria-controls')!)
    expect(detailsButton.getAttribute('aria-expanded')).toBe('true')
    expect(details?.textContent).toMatch(/Sistem Informasi.*1111111111.*2222222222222222/s)

    const secondLabel = labels.find((label) => label.textContent?.trim() === 'Pembimbing II')!
    document.getElementById(secondLabel.htmlFor)?.click()
    await flushPromises()
    const secondOption = Array.from(document.body.querySelectorAll<HTMLElement>('[role="option"]')).find((option) => option.textContent?.includes('Dosen Kedua'))!
    expect(secondOption.textContent).toMatch(/Dosen Kedua\s*1 mahasiswa/)
    expect(secondOption.textContent).not.toContain('Informatika')
    secondOption.click()
    await flushPromises()
    await submitDialog()

    expect(selections).toEqual([{
      p_proposal_id: 'proposal-1',
      p_supervisor_1_id: 'supervisor-1',
      p_supervisor_2_id: 'supervisor-2',
    }])
    expect(view.text()).toContain('Penugasan Mahasiswa 1 disimpan.')
    expect(view.find('button[aria-label="Atur pembimbing Mahasiswa 1"]').exists()).toBe(false)
    await view.findAll('button').find((button) => button.text() === 'Lengkap 1')!.trigger('click')
    expect(view.text()).toContain('Dosen Kedua')
    expect(periodFilters).toHaveLength(1)
  })
})
