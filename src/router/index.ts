import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/lib/supabase/types'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
    roles?: UserRole[]
    public?: boolean
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/features/auth/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('@/features/auth/RegisterView.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    name: 'home',
    redirect: '/login',
  },
  {
    path: '/beranda',
    name: 'home-redirect',
    component: () => import('@/features/auth/RoleRedirect.vue'),
    meta: { requiresAuth: true },
  },
  // ---- Student ----
  {
    path: '/mahasiswa',
    name: 'student-dashboard',
    component: () => import('@/features/proposals/StudentDashboard.vue'),
    meta: { requiresAuth: true, roles: ['student'] },
  },
  {
    path: '/mahasiswa/pengajuan',
    name: 'student-proposals',
    component: () => import('@/features/proposals/ProposalListView.vue'),
    meta: { requiresAuth: true, roles: ['student'] },
  },
  {
    path: '/mahasiswa/proposal/:clientId',
    name: 'proposal-form',
    component: () => import('@/features/proposals/ProposalForm.vue'),
    meta: { requiresAuth: true, roles: ['student'] },
  },
  // ---- Kaprodi ----
  {
    path: '/kaprodi',
    name: 'kaprodi-dashboard',
    component: () => import('@/features/kaprodi/KaprodiDashboard.vue'),
    meta: { requiresAuth: true, roles: ['kaprodi', 'admin'] },
  },
  {
    path: '/kaprodi/proposal/:id',
    name: 'kaprodi-review',
    component: () => import('@/features/kaprodi/ReviewDetail.vue'),
    meta: { requiresAuth: true, roles: ['kaprodi', 'admin'] },
  },
  // ---- Admin ----
  {
    path: '/admin',
    name: 'admin-dashboard',
    component: () => import('@/features/admin/AdminDashboard.vue'),
    meta: { requiresAuth: true, roles: ['admin'] },
  },
  // ---- Shared (all authenticated roles) ----
  {
    path: '/notifikasi',
    name: 'notifications',
    component: () => import('@/features/notifications/NotificationsView.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/profil',
    name: 'profile',
    component: () => import('@/features/profile/ProfileView.vue'),
    meta: { requiresAuth: true },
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

  if (to.meta.public) return true

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.roles && auth.role && !to.meta.roles.includes(auth.role)) {
    // Send the user to their own landing page instead of a hard error.
    return { name: 'home-redirect' }
  }

  return true
})
