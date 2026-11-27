<script setup lang="ts">
import { computed, ref } from 'vue'
import { publicPdfHref } from '@/lib/referenceInput'
import { referenceFileUrl } from '@/lib/supabase/references'
import type { ProposalReference } from '@/lib/supabase/types'

const props = defineProps<{ reference: ProposalReference }>()
const signedHref = ref<string | null>(null)
const href = computed(() => publicPdfHref(props.reference.document_url))
const busy = ref(false)
const error = ref('')

const linkClass = 'inline-flex min-h-11 items-center rounded text-body-sm font-medium text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

async function openLegacyPdf() {
  if (!props.reference.file_path || busy.value) return
  const tab = window.open('about:blank', '_blank')
  if (tab) tab.opener = null
  busy.value = true
  error.value = ''
  try {
    const url = await referenceFileUrl(props.reference.file_path)
    if (tab && !tab.closed) tab.location.replace(url)
    else signedHref.value = url
  } catch {
    tab?.close()
    error.value = 'PDF lama belum dapat dibuka. Coba lagi.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div v-if="href || reference.file_path">
    <a
      v-if="href"
      :href="href"
      :class="linkClass"
      target="_blank"
      rel="noopener noreferrer"
    >Buka PDF</a>
    <button
      v-else
      type="button"
      :class="linkClass"
      :disabled="busy"
      :aria-busy="busy"
      @click="openLegacyPdf"
    >
      {{ busy ? 'Menyiapkan PDF…' : signedHref ? 'Perbarui tautan PDF lama' : 'Buka PDF lama' }}
    </button>
    <a
      v-if="signedHref"
      :href="signedHref"
      :class="[linkClass, 'ml-3']"
      target="_blank"
      rel="noopener noreferrer"
    >Buka PDF lama</a>
    <p
      v-if="error"
      class="text-body-sm text-error"
      role="alert"
    >
      {{ error }}
    </p>
  </div>
</template>
