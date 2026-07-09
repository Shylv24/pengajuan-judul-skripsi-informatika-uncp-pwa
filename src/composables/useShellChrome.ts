import { ref, type Component, shallowRef } from 'vue'

const title = ref('')
const subtitle = ref<string | undefined>(undefined)
const showLogout = ref(false)
const headerActions = shallowRef<Component | null>(null)

/** Lets tab-shell child views set header chrome without remounting the layout. */
export function useShellChrome() {
  function setChrome(options: {
    title?: string
    subtitle?: string
    showLogout?: boolean
    headerActions?: Component | null
  }) {
    if (options.title !== undefined) title.value = options.title
    if (options.subtitle !== undefined) subtitle.value = options.subtitle
    if (options.showLogout !== undefined) showLogout.value = options.showLogout
    if (options.headerActions !== undefined) headerActions.value = options.headerActions
  }

  function resetChrome() {
    title.value = ''
    subtitle.value = undefined
    showLogout.value = false
    headerActions.value = null
  }

  return {
    title,
    subtitle,
    showLogout,
    headerActions,
    setChrome,
    resetChrome,
  }
}

/** Apply route meta defaults; child views may override via setChrome after mount. */
export function applyShellMetaFromRoute(meta: {
  shellTitle?: string
  shellSubtitle?: string
  shellLogout?: boolean
}) {
  const chrome = useShellChrome()

  if (meta.shellTitle === '__dynamic__') {
    chrome.title.value = ''
  } else if (meta.shellTitle) {
    chrome.title.value = meta.shellTitle
  }

  chrome.subtitle.value = meta.shellSubtitle
  chrome.showLogout.value = Boolean(meta.shellLogout)
  chrome.headerActions.value = null
}
