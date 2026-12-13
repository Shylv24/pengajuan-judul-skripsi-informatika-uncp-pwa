import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Session } from '@supabase/supabase-js'
import {
  getLinkedGoogleEmail,
  linkGoogleIdentity,
  signInWithGoogle,
  syncGoogleEmailFromIdentity,
  completeGoogleStudentProfile,
  completeStudentAcademicProfile,
} from '@/lib/supabase/googleAuth'
import {
  classifyGoogleAuthMode,
  deleteGhostAccount,
  type GoogleAuthMode,
} from '@/lib/supabase/identityIntegrity'
import { normalizeNim, normalizePhone, resolveAuthEmail, isSyntheticStudentEmail } from '@/lib/nimAuth'
import { disablePush } from '@/lib/push'
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client'
import { getProfile } from '@/lib/supabase/profiles'
import { checkNimAvailable } from '@/lib/supabase/verification'
import type { Concentration, Profile, UserRole } from '@/lib/supabase/types'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const profile = ref<Profile | null>(null)
  const loading = ref(true)
  let initPromise: Promise<void> | null = null
  let authSubscription: { unsubscribe: () => void } | null = null

  const isAuthenticated = computed(() => Boolean(session.value))
  const role = computed<UserRole | null>(() => profile.value?.role ?? null)
  const userId = computed(() => session.value?.user.id ?? null)

  const linkedGoogleEmail = computed(() =>
    getLinkedGoogleEmail(session.value?.user.identities),
  )

  /** Student signed in via Google but has not submitted NIM yet. */
  const needsGoogleOnboarding = computed(() => {
    if (role.value !== 'student' || profile.value?.nim) return false
    const email = session.value?.user.email ?? ''
    return Boolean(
      linkedGoogleEmail.value ||
        profile.value?.google_email ||
        (email && !isSyntheticStudentEmail(email)),
    )
  })

  /** Student already has a NIM (e.g. NIM signup) but still lacks concentration or cohort. */
  const needsAcademicOnboarding = computed(() => {
    if (role.value !== 'student' || !profile.value?.nim) return false
    return !profile.value.concentration || profile.value.cohort_year == null
  })

  /** Any student who must complete /lengkapi-profil before entering the dashboard. */
  const needsProfileOnboarding = computed(
    () => needsGoogleOnboarding.value || needsAcademicOnboarding.value,
  )

  /** Student account without linked Gmail (optional link from profile). */
  const canLinkGoogle = computed(
    () =>
      role.value === 'student' &&
      !profile.value?.google_email &&
      !linkedGoogleEmail.value,
  )

  const isGoogleLinked = computed(
    () => Boolean(profile.value?.google_email) || Boolean(linkedGoogleEmail.value),
  )

  async function loadProfile() {
    if (!userId.value) {
      profile.value = null
      return
    }
    try {
      profile.value = await getProfile(userId.value)
    } catch {
      profile.value = null
    }
  }

  async function init() {
    if (initPromise) return initPromise

    initPromise = (async () => {
      loading.value = true
      try {
        if (!isSupabaseConfigured) {
          session.value = null
          profile.value = null
          return
        }
        const { data } = await supabase.auth.getSession()
        session.value = data.session
        await loadProfile()
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
          session.value = newSession
          // Skip redundant profile reload on token refresh when profile is already loaded.
          if (event === 'TOKEN_REFRESHED' && profile.value) return
          // Defer Supabase calls outside the onAuthStateChange callback to avoid
          // Navigator Lock contention in supabase-js v2.
          setTimeout(() => {
            void loadProfile()
          }, 0)
        })
        authSubscription = subscription
      } catch (e) {
        console.error('Auth init failed:', e)
        session.value = null
        profile.value = null
      } finally {
        loading.value = false
      }
    })()

    return initPromise
  }

  async function assertStudentRole() {
    if (role.value !== 'student') {
      await signOut()
      throw new Error('Akun staf harus masuk melalui portal staf (email terdaftar).')
    }
  }

  async function assertStaffRole() {
    if (role.value !== 'admin' && role.value !== 'kaprodi') {
      await signOut()
      throw new Error('Akun ini bukan staf. Gunakan halaman masuk mahasiswa.')
    }
  }

  /** Legacy NIM+password sign-in (accounts created before Google-only). */
  async function signInStudent(identifier: string, password: string) {
    const email = resolveAuthEmail(identifier)
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    if (data.session) session.value = data.session
    await loadProfile()
    await assertStudentRole()
  }

  async function signUp(input: {
    fullName: string
    nim: string
    phone: string
    password: string
  }) {
    // A lingering Google ghost (session without NIM) would keep its google_email
    // bound and block this new account from linking later — discard it first.
    if (userId.value && needsGoogleOnboarding.value) {
      try {
        await deleteGhostAccount(userId.value)
      } catch {
        // Best effort; the ghost stays for CLI cleanup if deletion fails.
      }
      await signOut()
    }

    const nim = normalizeNim(input.nim)
    const phone = normalizePhone(input.phone)
    const email = resolveAuthEmail(nim)

    const available = await checkNimAvailable(nim)
    if (!available) {
      throw new Error('NIM sudah terdaftar. Gunakan NIM lain atau hubungi admin.')
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName.trim(),
          nim,
          phone,
        },
      },
    })
    if (error) throw error
    if (data.session) {
      session.value = data.session
      await loadProfile()
      return { signedIn: true }
    }
    return { signedIn: false }
  }

  async function signInStaff(email: string, password: string) {
    const normalized = email.trim().toLowerCase()
    if (!normalized.includes('@')) {
      throw new Error('Masukkan email staf yang terdaftar.')
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalized,
      password,
    })
    if (error) throw error
    if (data.session) session.value = data.session
    await loadProfile()
    await assertStaffRole()
  }

  async function startGoogleSignIn() {
    await signInWithGoogle()
  }

  async function startGoogleLink() {
    await linkGoogleIdentity()
  }

  /** After OAuth redirect — exchange code/hash and refresh session. */
  async function finishOAuthCallback(): Promise<GoogleAuthMode> {
    const params = new URLSearchParams(window.location.search)
    const isLink = params.get('link') === '1'

    let { data: sessionData } = await supabase.auth.getSession()
    if (!sessionData.session) {
      const exchanged = await supabase.auth.exchangeCodeForSession(window.location.href)
      if (exchanged.error) throw exchanged.error
      sessionData = (await supabase.auth.getSession()).data
    }
    if (!sessionData.session) throw new Error('Sesi Google gagal. Coba lagi.')

    session.value = sessionData.session
    await loadProfile()

    if (profile.value?.role === 'admin' || profile.value?.role === 'kaprodi') {
      await signOut()
      throw new Error('Login Google hanya untuk mahasiswa. Staf menggunakan email terdaftar.')
    }

    if (isLink) {
      await syncGoogleEmailFromIdentity()
      await loadProfile()
      return 'link'
    }

    return classifyGoogleAuthMode({
      isLink,
      hasNim: Boolean(profile.value?.nim),
      hasGoogleIdentity: Boolean(linkedGoogleEmail.value || profile.value?.google_email),
    })
  }

  /**
   * "Batal" on the not-registered prompt: removes the Google ghost account
   * (student without NIM) via the delete-ghost-user Edge Function, then signs
   * out so the user can register normally.
   */
  async function discardGhostAccount(): Promise<void> {
    const uid = userId.value
    if (uid) {
      try {
        await deleteGhostAccount(uid)
      } catch (e) {
        // Edge function unavailable (offline/deploy lag): leave the ghost for
        // the admin CLI cleanup — sign out regardless.
        console.warn('delete-ghost-user failed:', e)
      }
    }
    await signOut()
  }

  async function completeGoogleOnboarding(input: Parameters<typeof completeGoogleStudentProfile>[0]) {
    await completeGoogleStudentProfile({
      ...input,
      nim: normalizeNim(input.nim),
      phone: normalizePhone(input.phone),
      fullName: input.fullName.trim(),
    })
    await loadProfile()
  }

  async function completeAcademicOnboarding(input: {
    concentration: Concentration
    cohortYear: number
    academicPeriodId: string | null
    fullName?: string
    phone?: string
  }) {
    await completeStudentAcademicProfile({
      ...input,
      fullName: input.fullName?.trim(),
      phone: input.phone ? normalizePhone(input.phone) : undefined,
    })
    await loadProfile()
  }

  async function signOut() {
    // Unsubscribe Web Push while the current user's JWT is still valid so
    // shared devices never leak notifications to the next user.
    await disablePush().catch(() => {})
    if (typeof caches !== 'undefined') {
      await caches.delete('supabase-api').catch(() => {})
    }
    await supabase.auth.signOut()
    session.value = null
    profile.value = null
  }

  async function requestPasswordResetOtp(identifier: string) {
    const email = resolveAuthEmail(identifier)
    const { error } = await supabase.auth.resetPasswordForEmail(email)
    if (error) throw error
    return email
  }

  async function verifyPasswordResetOtp(email: string, token: string) {
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: token.trim(),
      type: 'recovery',
    })
    if (error) throw error
    return data
  }

  async function changePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }

  async function changePasswordWithCurrent(currentPassword: string, newPassword: string) {
    const email = session.value?.user.email ?? profile.value?.email ?? ''
    if (!email) throw new Error('Email akun tidak ditemukan. Hubungi admin untuk dibantu.')
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    })
    if (error) {
      if (error.message.includes('Invalid login credentials')) {
        throw new Error('Kata sandi saat ini salah.')
      }
      throw error
    }
    if (data.session) session.value = data.session
    await changePassword(newPassword)
  }

  function dispose() {
    authSubscription?.unsubscribe()
    authSubscription = null
  }

  return {
    session,
    profile,
    loading,
    isAuthenticated,
    role,
    userId,
    linkedGoogleEmail,
    needsGoogleOnboarding,
    needsAcademicOnboarding,
    needsProfileOnboarding,
    canLinkGoogle,
    isGoogleLinked,
    init,
    loadProfile,
    signInStudent,
    signInStaff,
    signUp,
    startGoogleSignIn,
    startGoogleLink,
    finishOAuthCallback,
    completeGoogleOnboarding,
    completeAcademicOnboarding,
    discardGhostAccount,
    signOut,
    changePassword,
    changePasswordWithCurrent,
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
    dispose,
  }
})
