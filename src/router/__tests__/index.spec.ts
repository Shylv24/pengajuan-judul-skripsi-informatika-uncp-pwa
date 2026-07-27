import { describe, expect, it, vi, beforeEach } from 'vitest'

const mockAuth = vi.hoisted(() => ({
  loading: false,
  init: vi.fn().mockResolvedValue(undefined),
  isAuthenticated: true,
  role: 'student' as 'student' | 'kaprodi' | 'admin' | null,
  needsGoogleOnboarding: false,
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
})
