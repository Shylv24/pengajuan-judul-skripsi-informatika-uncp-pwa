import type { Browser, WebRoute } from '@e2e-dev/web'

export type MockRole = 'student' | 'kaprodi' | 'admin'

export interface MockProfile {
  id: string
  role: MockRole
  nim: string | null
  full_name: string
  phone: string
  email: string | null
  google_email: string | null
  student_status: 'reguler' | 'konversi'
  concentration: 'rpl' | 'jaringan' | 'desain_web' | 'sig' | 'multimedia' | null
  cohort_year: number | null
  total_sks: number
  current_semester: number
  pdk_completed: boolean
  is_registered_current_semester: boolean
  eligibility_verified_at: string | null
  created_at: string
  updated_at: string
}

export interface MockProposal {
  id: string
  client_id: string
  student_id: string
  academic_year_id: string
  academic_period_id: string
  concentration: 'rpl' | 'jaringan' | 'desain_web' | 'sig' | 'multimedia'
  research_theme: string
  research_location: string
  proposed_title: string
  problem_statement: string
  proposed_solution: string
  extra_answers: Record<string, string>
  status: 'draft' | 'submitted' | 'under_review' | 'revision_required' | 'approved' | 'rejected' | 'completed'
  submission_stage: string | null
  revision_notes: string | null
  supervisor_1_id: string | null
  supervisor_2_id: string | null
  approved_by: string | null
  approved_at: string | null
  submitted_at: string | null
  created_at: string
  updated_at: string
}

export interface MockSupabaseState {
  currentUser: {
    id: string
    email: string
    provider?: 'email' | 'google'
    googleEmail?: string | null
  } | null
  profiles: MockProfile[]
  proposals: MockProposal[]
  supervisors: Array<{
    id: string
    full_name: string
    nidn: string | null
    nuptk: string | null
    bidang: string
    is_active: boolean
    created_at: string
  }>
  writingGuides: Array<{
    id: string
    title: string
    description: string
    category: 'proposal' | 'skripsi' | 'lainnya'
    file_path: string
    file_size_kb: number
    visible_after_approval: boolean
    is_active: boolean
    sort_order: number
    created_by: string | null
    created_at: string
    updated_at: string
  }>
  verificationRequests: Array<{
    id: string
    student_id: string
    status: 'pending' | 'approved' | 'rejected'
    admin_note: string | null
    reviewed_by: string | null
    reviewed_at: string | null
    created_at: string
    updated_at: string
  }>
  rules: Array<{
    rule_key: string
    rule_value: string
    is_active: boolean
    description: string
  }>
  formFields: Array<Record<string, unknown>>
  researchThemes: Array<Record<string, unknown>>
  announcements: Array<Record<string, unknown>>
  paymentImports: Array<Record<string, unknown>>
  references: Array<Record<string, unknown>>
  staffPortalEnabled: boolean
  submissionOpen: boolean
  eligibilityResult: { ok: boolean; reason: string }
  failNextDecideProposal?: string | null
  rpcCalls: Array<{ fn: string; body: Record<string, unknown> }>
  ghostDeletedIds: string[]
}

const NOW = '2026-12-10T08:00:00.000Z'

export const PERIOD_CURRENT = {
  id: 'period-2026-ganjil',
  academic_year_id: 'year-2026',
  term: 'ganjil',
  is_current: true,
  created_at: NOW,
  academic_year: { id: 'year-2026', label: '2026/2027', is_current: true, created_at: NOW },
}

export function createDefaultState(overrides: Partial<MockSupabaseState> = {}): MockSupabaseState {
  const studentComplete: MockProfile = {
    id: 'student-1',
    role: 'student',
    nim: '2204411184',
    full_name: 'Agung Prasetyo',
    phone: '081234567890',
    email: '2204411184@student.uncp.ac.id',
    google_email: null,
    student_status: 'reguler',
    concentration: 'rpl',
    cohort_year: 2022,
    total_sks: 136,
    current_semester: 7,
    pdk_completed: true,
    is_registered_current_semester: true,
    eligibility_verified_at: NOW,
    created_at: NOW,
    updated_at: NOW,
  }

  const kaprodiProfile: MockProfile = {
    id: 'kaprodi-1',
    role: 'kaprodi',
    nim: null,
    full_name: 'Vicky Bin Djusmin, S.Kom., M.Kom.',
    phone: '081111111111',
    email: 'kaprodi@uncp.ac.id',
    google_email: null,
    student_status: 'reguler',
    concentration: null,
    cohort_year: null,
    total_sks: 0,
    current_semester: 1,
    pdk_completed: false,
    is_registered_current_semester: false,
    eligibility_verified_at: null,
    created_at: NOW,
    updated_at: NOW,
  }

  const adminProfile: MockProfile = {
    id: 'admin-1',
    role: 'admin',
    nim: null,
    full_name: 'Admin Prodi Informatika',
    phone: '082222222222',
    email: 'admin@uncp.ac.id',
    google_email: null,
    student_status: 'reguler',
    concentration: null,
    cohort_year: null,
    total_sks: 0,
    current_semester: 1,
    pdk_completed: false,
    is_registered_current_semester: false,
    eligibility_verified_at: null,
    created_at: NOW,
    updated_at: NOW,
  }

  return {
    currentUser: null,
    profiles: [studentComplete, kaprodiProfile, adminProfile],
    proposals: [],
    supervisors: [
      {
        id: 'sup-1',
        full_name: 'Dr. Andi Pertama, M.Kom.',
        nidn: '0911111101',
        nuptk: null,
        bidang: 'Rekayasa Perangkat Lunak',
        is_active: true,
        created_at: NOW,
      },
      {
        id: 'sup-2',
        full_name: 'Siti Kedua, S.Kom., M.Cs.',
        nidn: '0922222202',
        nuptk: null,
        bidang: 'Sistem Informasi',
        is_active: true,
        created_at: NOW,
      },
    ],
    writingGuides: [
      {
        id: 'guide-always',
        title: 'Panduan Umum Pengajuan Judul',
        description: 'Terbuka untuk seluruh mahasiswa sebelum pengajuan disetujui.',
        category: 'proposal',
        file_path: 'guide-always/panduan-umum.pdf',
        file_size_kb: 420,
        visible_after_approval: false,
        is_active: true,
        sort_order: 1,
        created_by: 'admin-1',
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'guide-post',
        title: 'Panduan Penulisan Skripsi Final',
        description: 'Hanya tampil setelah judul disetujui Kaprodi.',
        category: 'skripsi',
        file_path: 'guide-post/panduan-skripsi.pdf',
        file_size_kb: 980,
        visible_after_approval: true,
        is_active: true,
        sort_order: 2,
        created_by: 'admin-1',
        created_at: NOW,
        updated_at: NOW,
      },
    ],
    verificationRequests: [],
    rules: [
      { rule_key: 'min_sks', rule_value: '110', is_active: true, description: 'SKS minimal' },
      { rule_key: 'min_semester', rule_value: '7', is_active: true, description: 'Semester minimal' },
      { rule_key: 'require_pdk', rule_value: 'true', is_active: true, description: 'Wajib PDK' },
      { rule_key: 'require_registration', rule_value: 'true', is_active: true, description: 'Wajib registrasi' },
      { rule_key: 'use_payment_import', rule_value: 'true', is_active: true, description: 'Cek pembayaran' },
    ],
    formFields: [
      {
        id: 'ff-title',
        field_key: 'proposed_title',
        label: 'Rencana Judul Penelitian',
        help_text: '',
        field_type: 'short_text',
        storage_kind: 'proposal_column',
        proposal_column: 'proposed_title',
        min_words: null,
        min_count: null,
        required: true,
        sort_order: 10,
        is_active: true,
        is_system: true,
        print_on_cover: false,
        print_on_attachment: true,
        options: [],
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'ff-theme',
        field_key: 'research_theme',
        label: 'Tema Pokok Penelitian',
        help_text: '',
        field_type: 'theme_select',
        storage_kind: 'proposal_column',
        proposal_column: 'research_theme',
        min_words: null,
        min_count: null,
        required: true,
        sort_order: 20,
        is_active: true,
        is_system: true,
        print_on_cover: false,
        print_on_attachment: true,
        options: [],
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'ff-location',
        field_key: 'research_location',
        label: 'Lokasi Penelitian',
        help_text: '',
        field_type: 'short_text',
        storage_kind: 'proposal_column',
        proposal_column: 'research_location',
        min_words: null,
        min_count: null,
        required: true,
        sort_order: 30,
        is_active: true,
        is_system: true,
        print_on_cover: false,
        print_on_attachment: true,
        options: [],
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'ff-problem',
        field_key: 'problem_statement',
        label: 'Temuan Masalah',
        help_text: '',
        field_type: 'long_text',
        storage_kind: 'proposal_column',
        proposal_column: 'problem_statement',
        min_words: 5,
        min_count: null,
        required: true,
        sort_order: 40,
        is_active: true,
        is_system: true,
        print_on_cover: false,
        print_on_attachment: true,
        options: [],
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'ff-solution',
        field_key: 'proposed_solution',
        label: 'Usulan Solusi',
        help_text: '',
        field_type: 'long_text',
        storage_kind: 'proposal_column',
        proposal_column: 'proposed_solution',
        min_words: 5,
        min_count: null,
        required: true,
        sort_order: 50,
        is_active: true,
        is_system: true,
        print_on_cover: false,
        print_on_attachment: true,
        options: [],
        created_at: NOW,
        updated_at: NOW,
      },
      {
        id: 'ff-optional-notes',
        field_key: 'software_plan',
        label: 'Rencana Software (Opsional)',
        help_text: 'Opsional; jika diisi minimal 5 kata.',
        field_type: 'long_text',
        storage_kind: 'extra',
        proposal_column: null,
        min_words: 5,
        min_count: null,
        required: false,
        sort_order: 60,
        is_active: true,
        is_system: false,
        print_on_cover: false,
        print_on_attachment: true,
        options: [],
        created_at: NOW,
        updated_at: NOW,
      },
    ],
    researchThemes: [
      {
        id: 'theme-rpl-1',
        academic_year_id: 'year-2026',
        concentration: 'rpl',
        title: 'Pengembangan Aplikasi Web Progresif (PWA)',
        description: 'Aplikasi web modern dengan dukungan offline.',
        sort_order: 10,
        is_active: true,
        created_at: NOW,
        updated_at: NOW,
      },
    ],
    announcements: [],
    paymentImports: [],
    references: [],
    staffPortalEnabled: true,
    submissionOpen: true,
    eligibilityResult: { ok: true, reason: '' },
    failNextDecideProposal: null,
    rpcCalls: [],
    ghostDeletedIds: [],
    ...overrides,
  }
}

function buildSession(user: NonNullable<MockSupabaseState['currentUser']>) {
  const identities =
    user.provider === 'google' || user.googleEmail
      ? [
          {
            identity_id: `ident-${user.id}`,
            id: `google-${user.id}`,
            user_id: user.id,
            provider: 'google',
            identity_data: { email: user.googleEmail ?? user.email },
          },
        ]
      : [
          {
            identity_id: `ident-${user.id}`,
            id: `email-${user.id}`,
            user_id: user.id,
            provider: 'email',
            identity_data: { email: user.email },
          },
        ]

  return {
    access_token: 'mock-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'mock-refresh-token',
    user: {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      app_metadata: { provider: user.provider ?? 'email', providers: [user.provider ?? 'email'] },
      user_metadata: {},
      identities,
      created_at: NOW,
    },
  }
}

function isSingleAccept(route: WebRoute): boolean {
  const accept = route.request.headers['accept'] ?? ''
  return accept.includes('application/vnd.pgrst.object+json')
}

function respondSingleOrList(route: WebRoute, rows: unknown[]) {
  if (route.request.method === 'HEAD') {
    return route.fulfill({
      status: 200,
      headers: {
        'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0',
      },
    })
  }
  if (isSingleAccept(route)) {
    if (!rows.length) {
      return route.fulfill({
        status: 406,
        json: { code: 'PGRST116', message: 'The result contains 0 rows' },
      })
    }
    return route.fulfill({ status: 200, json: rows[0] as never })
  }
  return route.fulfill({
    status: 200,
    headers: {
      'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0',
    },
    json: rows as never,
  })
}

function parseEqParam(url: URL, key: string): string | null {
  const val = url.searchParams.get(key)
  if (!val) return null
  if (val.startsWith('eq.')) return val.slice(3)
  return null
}

function parseInParam(url: URL, key: string): string[] | null {
  const val = url.searchParams.get(key)
  if (!val || !val.startsWith('in.(') || !val.endsWith(')')) return null
  return val
    .slice(4, -1)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export async function installSupabaseMock(browser: Browser, state: MockSupabaseState): Promise<void> {
  // Stub service worker with an empty script so browser.route sees every request with zero console errors.
  await browser.route('**/sw.js', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/javascript', body: '' })
  })

  // Seed Supabase localStorage auth token before page loads when a user is pre-authenticated.
  if (state.currentUser) {
    const seededSession = buildSession(state.currentUser)
    await browser.addInitScript((sessionObj: unknown) => {
      try {
        // Supabase client derives storage key from project ref; seed any matching key on startup
        // by overriding getItem fallback only when auth-token is requested.
        const raw = JSON.stringify(sessionObj)
        const originalGetItem = Storage.prototype.getItem
        Storage.prototype.getItem = function (key: string) {
          const existing = originalGetItem.call(this, key)
          if (existing !== null) return existing
          if (key.startsWith('sb-') && key.endsWith('-auth-token')) {
            if (!(window as unknown as { __mockSignedOut?: boolean }).__mockSignedOut) {
              return raw
            }
          }
          return null
        }
        const originalRemoveItem = Storage.prototype.removeItem
        Storage.prototype.removeItem = function (key: string) {
          if (key.startsWith('sb-') && key.endsWith('-auth-token')) {
            ;(window as unknown as { __mockSignedOut?: boolean }).__mockSignedOut = true
          }
          return originalRemoveItem.call(this, key)
        }
      } catch {
        // ignore
      }
    }, seededSession)
  }

  // Auth endpoints
  await browser.route('**/auth/v1/**', async (route) => {
    const url = new URL(route.request.url)
    const method = route.request.method
    const path = url.pathname

    if (path.endsWith('/token') && method === 'POST') {
      const body = JSON.parse(route.request.postData ?? '{}') as { email?: string; password?: string }
      const email = (body.email ?? '').toLowerCase()
      const matched = state.profiles.find(
        (p) =>
          p.email?.toLowerCase() === email ||
          (p.nim && `${p.nim.toLowerCase()}@student.uncp.ac.id` === email),
      )
      if (!matched || body.password === 'wrong-password') {
        await route.fulfill({
          status: 400,
          json: { error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' },
        })
        return
      }
      state.currentUser = {
        id: matched.id,
        email: matched.email ?? email,
        provider: 'email',
        googleEmail: matched.google_email,
      }
      await route.fulfill({ status: 200, json: buildSession(state.currentUser) as never })
      return
    }

    if (path.endsWith('/signup') && method === 'POST') {
      const body = JSON.parse(route.request.postData ?? '{}') as {
        email?: string
        data?: { full_name?: string; nim?: string; phone?: string }
      }
      const newId = `student-new-${state.profiles.length + 1}`
      const newProfile: MockProfile = {
        id: newId,
        role: 'student',
        nim: body.data?.nim ?? null,
        full_name: body.data?.full_name ?? 'Mahasiswa Baru',
        phone: body.data?.phone ?? '',
        email: body.email ?? null,
        google_email: null,
        student_status: 'reguler',
        concentration: null,
        cohort_year: null,
        total_sks: 0,
        current_semester: 1,
        pdk_completed: false,
        is_registered_current_semester: false,
        eligibility_verified_at: null,
        created_at: NOW,
        updated_at: NOW,
      }
      state.profiles.push(newProfile)
      state.currentUser = { id: newId, email: newProfile.email ?? '', provider: 'email' }
      await route.fulfill({ status: 200, json: buildSession(state.currentUser) as never })
      return
    }

    if (path.endsWith('/user') && method === 'GET') {
      if (!state.currentUser) {
        await route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
        return
      }
      await route.fulfill({ status: 200, json: buildSession(state.currentUser).user as never })
      return
    }

    if (path.endsWith('/user') && method === 'PUT') {
      if (!state.currentUser) {
        await route.fulfill({ status: 401, json: { message: 'Unauthorized' } })
        return
      }
      await route.fulfill({ status: 200, json: buildSession(state.currentUser).user as never })
      return
    }

    if (path.endsWith('/logout') && method === 'POST') {
      state.currentUser = null
      await route.fulfill({ status: 204 })
      return
    }

    await route.fulfill({ status: 200, json: {} })
  })

  // Edge Functions
  await browser.route('**/functions/v1/**', async (route) => {
    const url = new URL(route.request.url)
    const fnName = url.pathname.split('/functions/v1/')[1] ?? ''
    if (fnName === 'delete-ghost-user') {
      const body = JSON.parse(route.request.postData ?? '{}') as { user_id?: string; userId?: string }
      const id = body.user_id ?? body.userId
      if (id) state.ghostDeletedIds.push(id)
      await route.fulfill({ status: 200, json: { ok: true, deleted: id ?? null } })
      return
    }
    await route.fulfill({ status: 200, json: { ok: true, sent: 0 } })
  })

  // PostgREST RPCs & Tables
  await browser.route('**/rest/v1/**', async (route) => {
    const url = new URL(route.request.url)
    const method = route.request.method
    const rel = url.pathname.split('/rest/v1/')[1] ?? ''

    // RPC calls
    if (rel.startsWith('rpc/')) {
      const fn = rel.slice(4)
      const body = JSON.parse(route.request.postData ?? '{}') as Record<string, unknown>
      state.rpcCalls.push({ fn, body })

      if (fn === 'check_nim_available') {
        const nim = String(body.p_nim ?? '').toUpperCase()
        const taken = state.profiles.some((p) => p.nim?.toUpperCase() === nim)
        await route.fulfill({ status: 200, json: !taken })
        return
      }
      if (fn === 'get_nim_registration_info') {
        const nim = String(body.p_nim ?? '').toUpperCase()
        const found = state.profiles.find((p) => p.nim?.toUpperCase() === nim)
        await route.fulfill({
          status: 200,
          json: found ? [{ taken: true, masked_email: found.google_email ?? found.email }] : [{ taken: false, masked_email: null }],
        })
        return
      }
      if (fn === 'get_student_onboarding_cohorts') {
        await route.fulfill({
          status: 200,
          json: [
            {
              academic_period_id: PERIOD_CURRENT.id,
              period_label: 'Ganjil 2026/2027',
              minimum_semester: 7,
              maximum_semester: 14,
              cohort_year: 2023,
              estimated_semester: 7,
            },
            {
              academic_period_id: PERIOD_CURRENT.id,
              period_label: 'Ganjil 2026/2027',
              minimum_semester: 7,
              maximum_semester: 14,
              cohort_year: 2022,
              estimated_semester: 9,
            },
          ],
        })
        return
      }
      if (fn === 'complete_student_academic_profile' || fn === 'complete_google_student_academic_profile') {
        const uid = state.currentUser?.id
        const prof = state.profiles.find((p) => p.id === uid)
        if (prof) {
          if (body.p_full_name) prof.full_name = String(body.p_full_name)
          if (body.p_nim) prof.nim = String(body.p_nim)
          if (body.p_phone) prof.phone = String(body.p_phone)
          prof.concentration = body.p_concentration as MockProfile['concentration']
          prof.cohort_year = Number(body.p_cohort_year)
          prof.updated_at = NOW
        }
        await route.fulfill({ status: 200, json: prof as never })
        return
      }
      if (fn === 'is_submission_open') {
        await route.fulfill({ status: 200, json: state.submissionOpen })
        return
      }
      if (fn === 'check_student_eligibility') {
        await route.fulfill({ status: 200, json: [state.eligibilityResult] })
        return
      }
      if (fn === 'current_academic_period_id') {
        await route.fulfill({ status: 200, json: PERIOD_CURRENT.id })
        return
      }
      if (fn === 'decide_proposal') {
        if (state.failNextDecideProposal) {
          const msg = state.failNextDecideProposal
          state.failNextDecideProposal = null
          await route.fulfill({ status: 400, json: { message: msg } })
          return
        }
        const prop = state.proposals.find((p) => p.id === body.p_proposal_id)
        if (!prop) {
          await route.fulfill({ status: 404, json: { message: 'Proposal not found' } })
          return
        }
        prop.status = body.p_status as MockProposal['status']
        prop.revision_notes = (body.p_notes as string | null) ?? null
        if (prop.status === 'approved') prop.approved_at = NOW
        prop.updated_at = NOW
        await route.fulfill({ status: 200, json: prop as never })
        return
      }
      if (fn === 'assign_proposal_supervisors') {
        const prop = state.proposals.find((p) => p.id === body.p_proposal_id)
        if (!prop) {
          await route.fulfill({ status: 404, json: { message: 'Proposal not found' } })
          return
        }
        prop.supervisor_1_id = (body.p_supervisor_1_id as string | null) ?? null
        prop.supervisor_2_id = (body.p_supervisor_2_id as string | null) ?? null
        if (prop.supervisor_1_id && prop.supervisor_2_id) prop.status = 'completed'
        prop.updated_at = NOW
        await route.fulfill({ status: 200, json: prop as never })
        return
      }
      if (fn === 'review_eligibility_verification') {
        const req = state.verificationRequests.find((r) => r.id === body.p_request_id)
        if (req) {
          req.status = body.p_status as 'approved' | 'rejected'
          req.admin_note = (body.p_admin_note as string | null) ?? null
          req.reviewed_at = NOW
          const st = state.profiles.find((p) => p.id === req.student_id)
          if (st && req.status === 'approved') {
            if (body.p_cohort_year != null) st.cohort_year = Number(body.p_cohort_year)
            if (body.p_concentration != null) st.concentration = body.p_concentration as MockProfile['concentration']
            if (body.p_total_sks != null) st.total_sks = Number(body.p_total_sks)
            if (body.p_current_semester != null) st.current_semester = Number(body.p_current_semester)
            if (body.p_pdk_completed != null) st.pdk_completed = Boolean(body.p_pdk_completed)
            if (body.p_is_registered_current_semester != null) {
              st.is_registered_current_semester = Boolean(body.p_is_registered_current_semester)
            }
            st.eligibility_verified_at = NOW
          }
        }
        await route.fulfill({ status: 200, json: null })
        return
      }
      if (fn === 'import_payments') {
        const rows = Array.isArray(body.p_records)
          ? body.p_records
          : Array.isArray(body.p_rows)
            ? body.p_rows
            : []
        const result = {
          importId: 'imp-mock-1',
          rowCount: rows.length,
          inserted: rows.length,
          updated: 0,
          matched: rows.length,
          unmatchedCount: 0,
          unmatchedNims: [],
          autoApproved: 1,
        }
        state.paymentImports.unshift({
          id: 'imp-mock-1',
          academic_period_id: body.p_period_id ?? PERIOD_CURRENT.id,
          imported_by: state.currentUser?.id ?? 'admin-1',
          file_name: body.p_file_name ?? 'payments.csv',
          row_count: rows.length,
          matched_count: rows.length,
          unmatched_count: 0,
          auto_approved_count: 1,
          created_at: NOW,
          academic_period: PERIOD_CURRENT,
          importer: { id: 'admin-1', full_name: 'Admin Prodi Informatika', email: 'admin@uncp.ac.id' },
        })
        await route.fulfill({ status: 200, json: result })
        return
      }
      if (fn === 'admin_dashboard_stats') {
        await route.fulfill({
          status: 200,
          json: {
            totalProposals: state.proposals.length,
            submitted: state.proposals.filter((p) => p.status !== 'draft').length,
            approved: state.proposals.filter((p) => p.status === 'approved' || p.status === 'completed').length,
            rejected: state.proposals.filter((p) => p.status === 'rejected').length,
            pendingReview: state.proposals.filter((p) => p.status === 'submitted' || p.status === 'under_review').length,
            totalStudents: state.profiles.filter((p) => p.role === 'student').length,
            verifiedStudents: state.profiles.filter((p) => p.role === 'student' && p.eligibility_verified_at).length,
            pendingVerification: state.verificationRequests.filter((r) => r.status === 'pending').length,
            reviewedPercent: 50,
            pendingPercent: 50,
            concentrations: [],
            monthlyTrend: [
              { key: '2026-07', count: 0 },
              { key: '2026-08', count: 1 },
              { key: '2026-09', count: 2 },
              { key: '2026-10', count: 1 },
              { key: '2026-11', count: 3 },
              { key: '2026-12', count: 2 },
            ],
            recentActivity: [],
          },
        })
        return
      }
      if (fn === 'get_proposal_title_similarity') {
        await route.fulfill({
          status: 200,
          json: { archive_count: 10, checked_at: NOW, title_missing: false, matches: [] },
        })
        return
      }
      if (fn === 'search_students') {
        const q = String(body.p_q ?? '').toLowerCase()
        const students = state.profiles.filter(
          (p) =>
            p.role === 'student' &&
            (!q ||
              p.full_name.toLowerCase().includes(q) ||
              (p.nim ?? '').toLowerCase().includes(q)),
        )
        await route.fulfill({ status: 200, json: students as never })
        return
      }

      await route.fulfill({ status: 200, json: null })
      return
    }

    // Table routes
    if (rel === 'profiles') {
      if (method === 'GET' || method === 'HEAD') {
        let rows = [...state.profiles]
        const idEq = parseEqParam(url, 'id')
        if (idEq) rows = rows.filter((p) => p.id === idEq)
        const roleEq = parseEqParam(url, 'role')
        if (roleEq) rows = rows.filter((p) => p.role === roleEq)
        const idIn = parseInParam(url, 'id')
        if (idIn) rows = rows.filter((p) => idIn.includes(p.id))
        await respondSingleOrList(route, rows)
        return
      }
      if (method === 'PATCH') {
        const idEq = parseEqParam(url, 'id')
        const patch = JSON.parse(route.request.postData ?? '{}') as Partial<MockProfile>
        const target = state.profiles.find((p) => p.id === idEq)
        if (target) Object.assign(target, patch)
        await respondSingleOrList(route, target ? [target] : [])
        return
      }
    }

    if (rel === 'academic_periods') {
      const isCurrent = parseEqParam(url, 'is_current')
      const rows = isCurrent === 'true' ? [PERIOD_CURRENT] : [PERIOD_CURRENT]
      await respondSingleOrList(route, rows)
      return
    }

    if (rel === 'academic_years') {
      await respondSingleOrList(route, [PERIOD_CURRENT.academic_year])
      return
    }

    if (rel === 'eligibility_rules') {
      if (method === 'GET' || method === 'HEAD') {
        const keyEq = parseEqParam(url, 'rule_key')
        if (keyEq === 'staff_portal_enabled') {
          await respondSingleOrList(route, [
            { rule_key: 'staff_portal_enabled', rule_value: state.staffPortalEnabled ? 'true' : 'false', is_active: true },
          ])
          return
        }
        let rows = [...state.rules]
        if (keyEq) rows = rows.filter((r) => r.rule_key === keyEq)
        await respondSingleOrList(route, rows)
        return
      }
      if (method === 'PATCH') {
        const keyEq = parseEqParam(url, 'rule_key')
        const patch = JSON.parse(route.request.postData ?? '{}') as { rule_value?: string; is_active?: boolean }
        const target = state.rules.find((r) => r.rule_key === keyEq)
        if (target) Object.assign(target, patch)
        await respondSingleOrList(route, target ? [target] : [])
        return
      }
    }

    if (rel === 'proposals') {
      if (method === 'GET' || method === 'HEAD') {
        let rows = state.proposals.map((p) => ({
          ...p,
          student: state.profiles.find((s) => s.id === p.student_id) ?? null,
        }))
        const idEq = parseEqParam(url, 'id')
        if (idEq) rows = rows.filter((p) => p.id === idEq)
        const clientIdEq = parseEqParam(url, 'client_id')
        if (clientIdEq) rows = rows.filter((p) => p.client_id === clientIdEq)
        const studentEq = parseEqParam(url, 'student_id')
        if (studentEq) rows = rows.filter((p) => p.student_id === studentEq)
        const statusIn = parseInParam(url, 'status')
        if (statusIn) rows = rows.filter((p) => statusIn.includes(p.status))
        const statusNeq = url.searchParams.get('status')
        if (statusNeq?.startsWith('neq.')) {
          const excluded = statusNeq.slice(4)
          rows = rows.filter((p) => p.status !== excluded)
        }
        await respondSingleOrList(route, rows)
        return
      }
      if (method === 'POST') {
        const payload = JSON.parse(route.request.postData ?? '{}') as Partial<MockProposal>
        const existing = state.proposals.find((p) => p.client_id === payload.client_id)
        if (existing) {
          Object.assign(existing, payload, { updated_at: NOW })
          await respondSingleOrList(route, [existing])
          return
        }
        const created: MockProposal = {
          id: `prop-${state.proposals.length + 1}`,
          client_id: payload.client_id ?? crypto.randomUUID(),
          student_id: payload.student_id ?? state.currentUser?.id ?? 'student-1',
          academic_year_id: payload.academic_year_id ?? PERIOD_CURRENT.academic_year_id,
          academic_period_id: payload.academic_period_id ?? PERIOD_CURRENT.id,
          concentration: payload.concentration ?? 'rpl',
          research_theme: payload.research_theme ?? '',
          research_location: payload.research_location ?? '',
          proposed_title: payload.proposed_title ?? '',
          problem_statement: payload.problem_statement ?? '',
          proposed_solution: payload.proposed_solution ?? '',
          extra_answers: payload.extra_answers ?? {},
          status: 'draft',
          submission_stage: null,
          revision_notes: null,
          supervisor_1_id: null,
          supervisor_2_id: null,
          approved_by: null,
          approved_at: null,
          submitted_at: null,
          created_at: NOW,
          updated_at: NOW,
        }
        state.proposals.push(created)
        await respondSingleOrList(route, [created])
        return
      }
      if (method === 'PATCH') {
        const idEq = parseEqParam(url, 'id')
        const patch = JSON.parse(route.request.postData ?? '{}') as Partial<MockProposal>
        const target = state.proposals.find((p) => p.id === idEq)
        if (target) Object.assign(target, patch, { updated_at: NOW })
        await respondSingleOrList(route, target ? [target] : [])
        return
      }
    }

    if (rel === 'writing_guides') {
      let rows = [...state.writingGuides]
      if (parseEqParam(url, 'is_active') === 'true') rows = rows.filter((g) => g.is_active)
      if (parseEqParam(url, 'visible_after_approval') === 'true') {
        rows = rows.filter((g) => g.visible_after_approval)
      }
      await respondSingleOrList(route, rows)
      return
    }

    if (rel === 'eligibility_verification_requests') {
      let rows = state.verificationRequests.map((r) => ({
        ...r,
        student: state.profiles.find((s) => s.id === r.student_id) ?? null,
      }))
      const statusEq = parseEqParam(url, 'status')
      if (statusEq) rows = rows.filter((r) => r.status === statusEq)
      const studentEq = parseEqParam(url, 'student_id')
      if (studentEq) rows = rows.filter((r) => r.student_id === studentEq)
      await respondSingleOrList(route, rows)
      return
    }

    if (rel === 'supervisors') {
      let rows = [...state.supervisors]
      if (parseEqParam(url, 'is_active') === 'true') rows = rows.filter((s) => s.is_active)
      await respondSingleOrList(route, rows)
      return
    }

    if (rel === 'form_fields') {
      let rows = [...state.formFields]
      if (parseEqParam(url, 'is_active') === 'true') rows = rows.filter((f) => f.is_active)
      await respondSingleOrList(route, rows)
      return
    }

    if (rel === 'research_themes') {
      await respondSingleOrList(route, state.researchThemes)
      return
    }

    if (rel === 'proposal_references') {
      await respondSingleOrList(route, state.references)
      return
    }

    if (rel === 'payment_records') {
      await respondSingleOrList(route, [{ id: 'pay-1' }])
      return
    }

    if (rel === 'payment_imports') {
      await respondSingleOrList(route, state.paymentImports)
      return
    }

    if (rel === 'announcements') {
      await respondSingleOrList(route, state.announcements)
      return
    }

    if (rel === 'notification_reads') {
      await respondSingleOrList(route, [])
      return
    }

    await respondSingleOrList(route, [])
  })
}
