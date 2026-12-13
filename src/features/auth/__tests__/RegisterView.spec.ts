import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import RegisterView from '../RegisterView.vue'
import { useAuthStore } from '@/stores/auth'

vi.mock('@/lib/supabase/identityIntegrity', () => ({
  getNimRegistrationInfo: vi.fn().mockResolvedValue({ registered: false, maskedEmail: null }),
}))

describe('RegisterView NIM onboarding flow', () => {
  async function setup(signedIn: boolean) {
    const pinia = createPinia()
    setActivePinia(pinia)
    const auth = useAuthStore(pinia)
    const signUpSpy = vi.spyOn(auth, 'signUp').mockResolvedValue({ signedIn })
    const placeholder = { template: '<div />' }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/register', name: 'register', component: RegisterView },
        { path: '/login', name: 'login', component: placeholder },
        { path: '/lengkapi-profil', name: 'complete-google-profile', component: placeholder },
      ],
    })
    await router.push('/register')
    const view = mount(RegisterView, { global: { plugins: [pinia, router] } })
    await view.get('#name').setValue('Budi Santoso')
    await view.get('#nim').setValue('2204411184')
    await view.get('#phone').setValue('081234567890')
    await view.get('#password').setValue('rahasia123')
    await view.get('#confirm').setValue('rahasia123')
    await view.get('input[type="checkbox"]').setValue(true)
    await view.get('form').trigger('submit')
    await flushPromises()
    return { view, router, signUpSpy }
  }

  it('redirects immediately to /lengkapi-profil when NIM sign-up starts a session', async () => {
    const { view, router, signUpSpy } = await setup(true)
    try {
      expect(signUpSpy).toHaveBeenCalledWith({
        fullName: 'Budi Santoso',
        nim: '2204411184',
        phone: '081234567890',
        password: 'rahasia123',
      })
      expect(router.currentRoute.value.name).toBe('complete-google-profile')
    } finally {
      view.unmount()
    }
  })

  it('guides the student to complete cohort and concentration after login when no session starts', async () => {
    const { view, router } = await setup(false)
    try {
      expect(router.currentRoute.value.name).toBe('register')
      expect(view.text()).toContain('lengkapi angkatan dan konsentrasi Anda')
    } finally {
      view.unmount()
    }
  })
})
