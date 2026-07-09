import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Session } from '@supabase/supabase-js'
import { normalizeNim, normalizePhone, resolveAuthEmail } from '@/lib/nimAuth'
import { supabase } from '@/lib/supabase/client'
import { checkNimAvailable } from '@/lib/supabase/verification'
import { getProfile } from '@/lib/supabase/profiles'
import type { Profile, UserRole } from '@/lib/supabase/types'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const profile = ref<Profile | null>(null)
  const loading = ref(true)
  let initPromise: Promise<void> | null = null

  const isAuthenticated = computed(() => Boolean(session.value))
  const role = computed<UserRole | null>(() => profile.value?.role ?? null)
  const userId = computed(() => session.value?.user.id ?? null)

  async function loadProfile() {
    if (!userId.value) {
      profile.value = null
      return
    }
    try {
      profile.value = await getProfile(userId.value)
    } catch {
      // Stale session or RLS issue — treat as logged-out profile.
      profile.value = null
    }
  }

  async function init() {
    if (initPromise) return initPromise

    initPromise = (async () => {
      loading.value = true
      try {
        const { data } = await supabase.auth.getSession()
        session.value = data.session
        await loadProfile()
        supabase.auth.onAuthStateChange(async (_event, newSession) => {
          session.value = newSession
          await loadProfile()
        })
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

  async function signIn(identifier: string, password: string) {
    const email = resolveAuthEmail(identifier)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    await loadProfile()
  }

  async function signUp(input: {
    fullName: string
    nim: string
    phone: string
    password: string
  }) {
    const nim = normalizeNim(input.nim)
    const phone = normalizePhone(input.phone)
    const email = resolveAuthEmail(nim)

    const available = await checkNimAvailable(nim)
    if (!available) {
      throw new Error('NIM sudah terdaftar. Gunakan NIM lain atau hubungi admin.')
    }

    const { error } = await supabase.auth.signUp({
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
  }

  async function signOut() {
    await supabase.auth.signOut()
    session.value = null
    profile.value = null
  }

  async function changePassword(newPassword: string) {
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }

  return {
    session,
    profile,
    loading,
    isAuthenticated,
    role,
    userId,
    init,
    loadProfile,
    signIn,
    signUp,
    signOut,
    changePassword,
  }
})
