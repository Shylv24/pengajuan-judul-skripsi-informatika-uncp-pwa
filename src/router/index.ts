import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/lib/supabase/types'
import { isStaffAreaPath, STAFF_LOGIN_PATH } from '@/lib/staffPortal'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    roles?: UserRole[]
    public?: boolean
    staffPortal?: boolean
    /** Parent TabShellLayout — nav persists; only inner content animates */
    tabShell?: boolean
    shellTitle?: string
    shellSubtitle?: string
    shellLogout?: boolean
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/auth/callback',
    name: 'auth-callback',
    component: () => import('@/features/auth/AuthCallbackView.vue'),
    meta: { public: true },
  },
  {
    path: '/lengkapi-profil',
    name: 'complete-google-profile',
    component: () => import('@/features/auth/CompleteGoogleProfileView.vue'),
    meta: { requiresAuth: true, roles: ['student'] },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/features/auth/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: STAFF_LOGIN_PATH,
    name: 'staff-login',
    component: () => import('@/features/auth/StaffLoginView.vue'),
    meta: { public: true, staffPortal: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/features/auth/RegisterView.vue'),
    meta: { public: true },
  },
  {
    path: '/beranda',
    name: 'home-redirect',
    component: () => import('@/features/auth/RoleRedirect.vue'),
    meta: { requiresAuth: true },
  },
  // ---- Tab shell: student + staff share persistent bottom nav ----
  {
    path: '/',
    component: () => import('@/layouts/TabShellLayout.vue'),
    meta: { requiresAuth: true, tabShell: true },
    children: [
      {
        path: 'mahasiswa',
        name: 'student-dashboard',
        component: () => import('@/features/proposals/StudentDashboard.vue'),
        meta: {
          roles: ['student'],
          shellTitle: '__dynamic__',
          shellSubtitle: 'Portal pengajuan judul skripsi',
          shellLogout: true,
        },
      },
      {
        path: 'mahasiswa/pengajuan',
        name: 'student-proposals',
        component: () => import('@/features/proposals/ProposalListView.vue'),
        meta: { roles: ['student'], shellTitle: 'Pengajuan Saya' },
      },
      {
        path: 'kaprodi',
        name: 'kaprodi-dashboard',
        component: () => import('@/features/kaprodi/KaprodiDashboard.vue'),
        meta: {
          roles: ['kaprodi'],
          shellTitle: 'Dashboard Kaprodi',
          shellSubtitle: 'Peninjauan pengajuan judul',
          shellLogout: true,
        },
      },
      {
        path: 'admin',
        name: 'admin-dashboard',
        component: () => import('@/features/admin/AdminDashboard.vue'),
        meta: {
          roles: ['admin'],
          shellTitle: 'Beranda Admin',
          shellSubtitle: 'Pengaturan sistem pengajuan',
          shellLogout: true,
        },
      },
      {
        path: 'notifikasi',
        name: 'notifications',
        component: () => import('@/features/notifications/NotificationsView.vue'),
        meta: { shellTitle: 'Notifikasi' },
      },
      {
        path: 'profil',
        name: 'profile',
        component: () => import('@/features/profile/ProfileView.vue'),
        meta: { shellTitle: 'Profil' },
      },
    ],
  },
  {
    path: '/mahasiswa/proposal/:clientId',
    name: 'proposal-form',
    component: () => import('@/features/proposals/ProposalForm.vue'),
    meta: { requiresAuth: true, roles: ['student'] },
  },
  {
    path: '/kaprodi/proposal/:id',
    name: 'kaprodi-review',
    component: () => import('@/features/kaprodi/ReviewDetail.vue'),
    meta: { requiresAuth: true, roles: ['kaprodi'] },
  },
  {
    path: '/lampiran/:id',
    name: 'lampiran-form',
    component: () => import('@/features/proposals/LampiranDua.vue'),
    meta: { requiresAuth: true, roles: ['student', 'kaprodi'] },
  },
  {
    path: '/lampiran-1/:id',
    name: 'lampiran-satu',
    component: () => import('@/features/proposals/LampiranSatu.vue'),
    meta: { requiresAuth: true, roles: ['student', 'kaprodi'] },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/features/auth/NotFound.vue'),
    meta: { public: true },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (auth.loading) await auth.init()

  const redirectTarget =
    typeof to.query.redirect === 'string' ? to.query.redirect : undefined

  if (to.name === 'login' && redirectTarget && isStaffAreaPath(redirectTarget)) {
    return { name: 'staff-login', query: to.query }
  }

  if (to.meta.public) return true

  if (to.path === '/') {
    return auth.isAuthenticated ? { name: 'home-redirect' } : { name: 'login' }
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    const loginTarget = isStaffAreaPath(to.fullPath) ? 'staff-login' : 'login'
    return { name: loginTarget, query: { redirect: to.fullPath } }
  }

  if (
    auth.isAuthenticated &&
    auth.needsProfileOnboarding &&
    to.name !== 'complete-google-profile' &&
    to.name !== 'auth-callback'
  ) {
    return { name: 'complete-google-profile' }
  }

  if (
    auth.isAuthenticated &&
    auth.role === 'student' &&
    !auth.needsProfileOnboarding &&
    to.name === 'complete-google-profile'
  ) {
    return { name: 'student-dashboard' }
  }

  // Admin must not land on Kaprodi routes via deep links / back navigation.
  if (auth.role === 'admin' && (to.name === 'kaprodi-dashboard' || to.name === 'kaprodi-review')) {
    return { name: 'admin-dashboard' }
  }

  const requiredRoles = to.meta.roles ?? to.matched.find((r) => r.meta.roles?.length)?.meta.roles
  if (requiredRoles?.length && (!auth.role || !requiredRoles.includes(auth.role))) {
    return { name: 'home-redirect' }
  }

  return true
})