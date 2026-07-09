import { defineComponent, ref } from 'vue'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import TabShellLayout from '@/layouts/TabShellLayout.vue'

const StubPage = { name: 'StubPage', template: '<p class="page-stub">page</p>' }

/** Mirrors ProfileView: single root + Teleport to body (triggers out-in deadlock when mis-nested). */
const ProfileStub = defineComponent({
  name: 'ProfileView',
  setup() {
    const open = ref(false)
    return { open }
  },
  template: `
    <div class="profile-root">
      <p class="profile-stub">profile</p>
      <Teleport to="body">
        <div v-if="open" class="profile-teleport">modal</div>
      </Teleport>
    </div>
  `,
})

async function mountShell(
  initialPath: string,
  profileComponent: typeof StubPage | typeof ProfileStub = ProfileStub,
) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/',
        component: TabShellLayout,
        meta: { tabShell: true },
        children: [
          {
            path: 'profil',
            name: 'profile',
            component: profileComponent,
            meta: { shellTitle: 'Profil' },
          },
          {
            path: 'mahasiswa',
            name: 'student-dashboard',
            component: StubPage,
            meta: { shellTitle: '__dynamic__', shellSubtitle: 'Portal' },
          },
          {
            path: 'notifikasi',
            name: 'notifications',
            component: StubPage,
            meta: { shellTitle: 'Notifikasi' },
          },
        ],
      },
    ],
  })

  await router.push(initialPath)
  await router.isReady()

  const pinia = createPinia()
  setActivePinia(pinia)

  const wrapper = mount(TabShellLayout, {
    global: {
      plugins: [router, pinia],
      stubs: {
        AppShell: {
          template: '<div class="app-shell"><slot /></div>',
        },
        BottomNav: true,
        StudentSidebar: true,
      },
    },
  })

  return { wrapper, router }
}

describe('TabShellLayout', () => {
  it('uses keep-alive for tab switches without transition deadlock', async () => {
    const { wrapper, router } = await mountShell('/profil')

    expect(wrapper.find('.shell-page-host').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'KeepAlive' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'Transition' }).exists()).toBe(false)

    await router.push('/mahasiswa')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.page-stub').exists()).toBe(true)
    expect(wrapper.find('.profile-stub').exists()).toBe(false)
  })

  it('shows destination tab after leaving Profile with Teleport (no blank shell)', async () => {
    const { wrapper, router } = await mountShell('/profil')

    expect(wrapper.find('.profile-stub').exists()).toBe(true)

    for (const path of ['/mahasiswa', '/notifikasi', '/profil', '/mahasiswa'] as const) {
      await router.push(path)
      await wrapper.vm.$nextTick()
      expect(wrapper.find('.page-stub').exists()).toBe(path !== '/profil')
      expect(wrapper.find('.profile-stub').exists()).toBe(path === '/profil')
    }
  })

  it('navigates between tabs without duplicate page nodes', async () => {
    const { wrapper, router } = await mountShell('/profil')
    expect(wrapper.findAll('.page-stub, .profile-stub')).toHaveLength(1)

    await router.push('/mahasiswa')
    await wrapper.vm.$nextTick()

    expect(wrapper.findAll('.page-stub, .profile-stub')).toHaveLength(1)
  })
})
