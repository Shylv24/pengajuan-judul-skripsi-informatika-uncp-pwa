import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import ForgotPasswordModal from '../ForgotPasswordModal.vue'
import LoginView from '../LoginView.vue'

it('opens email recovery without copying the student NIM', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', name: 'login', component: LoginView },
      { path: '/register', name: 'register', component: { template: '<div />' } },
    ],
  })
  await router.push('/login')
  const page = mount(LoginView, {
    global: {
      plugins: [createPinia(), router],
      stubs: { ForgotPasswordModal: true },
    },
  })

  try {
    await page.get('#nim').setValue('2204419911')
    const recovery = page.findAll('button').find((button) => button.text() === 'Lupa kata sandi?')
    expect(recovery?.exists()).toBe(true)
    await recovery?.trigger('click')

    const dialog = page.getComponent(ForgotPasswordModal)
    expect(dialog.props('modelValue')).toBe(true)
    expect(dialog.props('defaultIdentifier')).toBeUndefined()
  } finally {
    page.unmount()
  }
})
