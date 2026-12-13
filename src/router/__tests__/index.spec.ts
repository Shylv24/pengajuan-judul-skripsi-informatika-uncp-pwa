import { describe, expect, it, vi, beforeEach } from 'vitest'

const mockAuth = vi.hoisted(() => ({
  loading: false,
  init: vi.fn().mockResolvedValue(undefined),
  isAuthenticated: true,
  role: 'student' as 'student' | 'kaprodi' | 'admin' | null,
  needsGoogleOnboarding: false,
  needsProfileOnboarding: false,
  userId: 'user-1',
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mockAuth,
}))

describe('router guards', () => {
  beforeEach(() => {
    mockAuth.loading = false
    mockAuth.isAuthenticated = true
    mockAuth.needsGoogleOnboarding = false
    mockAuth.needsProfileOnboarding = false
    mockAuth.role = 'student'
    vi.resetModules()
  })

  async function getRouter() {
    const { router } = await import('@/router/index')
    return router
  }

  it('redirects unauthenticated users to login', async () => {
    mockAuth.isAuthenticated = false
    const router = await getRouter()
    await router.push('/mahasiswa')
    expect(router.currentRoute.value.name).toBe('login')
  })

  it('redirects admin from kaprodi-review to admin dashboard', async () => {
    mockAuth.role = 'admin'
    const router = await getRouter()
    await router.push('/kaprodi/proposal/abc')
    expect(router.currentRoute.value.name).toBe('admin-dashboard')
  })

  it('allows kaprodi on kaprodi-review', async () => {
    mockAuth.role = 'kaprodi'
    const router = await getRouter()
    await router.push('/kaprodi/proposal/abc')
    expect(router.currentRoute.value.name).toBe('kaprodi-review')
  })

  it('restricts lampiran routes to student and kaprodi', async () => {
    mockAuth.role = 'admin'
    const router = await getRouter()
    await router.push('/lampiran/abc')
    expect(router.currentRoute.value.name).toBe('home-redirect')
  })

  it('redirects students who still need profile onboarding to /lengkapi-profil', async () => {
    mockAuth.needsProfileOnboarding = true
    const router = await getRouter()
    await router.push('/mahasiswa')
    expect(router.currentRoute.value.name).toBe('complete-google-profile')
  })

  it('redirects completed students away from /lengkapi-profil to the dashboard', async () => {
    mockAuth.needsProfileOnboarding = false
    const router = await getRouter()
    await router.push('/lengkapi-profil')
    expect(router.currentRoute.value.name).toBe('student-dashboard')
  })

  it('blocks authenticated users with null role from role-restricted routes', async () => {
    mockAuth.role = null
    const router = await getRouter()
    await router.push('/admin')
    expect(router.currentRoute.value.name).toBe('home-redirect')
  })
})
