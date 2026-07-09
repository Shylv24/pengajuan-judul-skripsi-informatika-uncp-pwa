import { defineStore } from 'pinia'
import { ref } from 'vue'

export interface StudentNavFabState {
  visible: boolean
  disabled: boolean
  hint: string
  action: (() => void) | null
}

const defaultFab = (): StudentNavFabState => ({
  visible: false,
  disabled: true,
  hint: '',
  action: null,
})

export const useStudentNavStore = defineStore('studentNav', () => {
  const fab = ref<StudentNavFabState>(defaultFab())
  const feedback = ref<string | null>(null)
  let feedbackTimer: ReturnType<typeof setTimeout> | null = null

  function setFab(state: Partial<StudentNavFabState> & { action: () => void }) {
    fab.value = { ...defaultFab(), ...state, visible: true }
  }

  function clearFab() {
    fab.value = defaultFab()
  }

  function triggerFab() {
    if (fab.value.disabled) {
      showFeedback(fab.value.hint || 'Pengajuan belum dapat dibuat saat ini.')
      return
    }
    fab.value.action?.()
  }

  function showFeedback(message: string) {
    feedback.value = message
    if (feedbackTimer) clearTimeout(feedbackTimer)
    feedbackTimer = setTimeout(() => {
      feedback.value = null
      feedbackTimer = null
    }, 3200)
  }

  return { fab, feedback, setFab, clearFab, triggerFab, showFeedback }
})
