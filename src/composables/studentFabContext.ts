import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { Proposal } from '@/lib/supabase/types'

export interface StudentFabContext {
  canCreate: ComputedRef<boolean>
  disabledHint: ComputedRef<string>
  proposalsReady: ComputedRef<boolean>
  proposals: Ref<Proposal[]>
}

export const STUDENT_FAB_KEY: InjectionKey<StudentFabContext> = Symbol('studentFab')
