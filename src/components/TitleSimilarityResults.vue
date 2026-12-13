<script setup lang="ts">
import { ref, watch } from 'vue'
import AppButton from '@/components/AppButton.vue'
import { formatDateTime } from '@/lib/format'
import { getProposalTitleSimilarity } from '@/lib/supabase/proposals'
import type { ProposalTitleSimilarity } from '@/lib/supabase/types'

const props = defineProps<{ proposalId: string }>()
const result = ref<ProposalTitleSimilarity | null>(null)
const loading = ref(true)
let requestId = 0

async function load() {
  const id = ++requestId
  loading.value = true
  result.value = null
  try {
    const response = await getProposalTitleSimilarity(props.proposalId)
    if (id === requestId) result.value = response
  } catch {
    // The panel renders an independent retry state.
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(() => props.proposalId, load, { immediate: true })
</script>

<template>
  <div class="space-y-3">
    <p
      v-if="loading"
      role="status"
      class="text-body-sm text-on-surface-variant"
    >
      Memeriksa arsip judul…
    </p>
    <div
      v-else-if="!result"
      class="flex flex-wrap items-center justify-between gap-2"
    >
      <p
        role="alert"
        class="text-body-sm text-error"
      >
        Kemiripan judul belum dapat diperiksa.
      </p>
      <AppButton
        variant="ghost"
        @click="load"
      >
        Coba lagi
      </AppButton>
    </div>
    <template v-else>
      <div
        class="space-y-1 text-body-sm text-on-surface-variant"
        role="status"
      >
        <p v-if="result.title_missing">
          Judul pengajuan belum tersedia untuk dibandingkan.
        </p>
        <p v-else-if="!result.archive_count">
          Belum ada judul pembanding dalam arsip aplikasi.
        </p>
        <template v-else>
          <p>{{ result.archive_count.toLocaleString('id-ID') }} judul diperiksa · {{ formatDateTime(result.checked_at) }}</p>
          <p v-if="!result.matches.length">
            Tidak ada pembanding dengan skor 55% atau lebih.
          </p>
        </template>
      </div>

      <ol
        v-if="result.matches.length"
        class="divide-y divide-outline-variant border-y border-outline-variant"
      >
        <li
          v-for="match in result.matches"
          :key="match.proposal_id"
          class="space-y-1 py-3"
        >
          <div class="flex items-start justify-between gap-3">
            <p class="min-w-0 wrap-anywhere text-body-md font-semibold text-on-surface">
              {{ match.title }}
            </p>
            <span class="shrink-0 rounded-lg bg-secondary-container px-2 py-1 text-label-sm font-semibold text-on-secondary-container">
              <span class="sr-only">Skor kemiripan </span>{{ match.score }}%
            </span>
          </div>
          <p
            v-if="match.period_label || match.location"
            class="wrap-anywhere text-body-sm text-on-surface-variant"
          >
            <span v-if="match.period_label">{{ match.period_label }}</span>
            <span v-if="match.location">
              <template v-if="match.period_label"> · </template>
              {{ match.location_relation === 'same' ? 'Lokasi sama' : match.location_relation === 'different' ? 'Lokasi berbeda' : 'Lokasi pembanding' }}
              ({{ match.location }})
            </span>
          </p>
          <p class="wrap-anywhere text-body-sm text-on-surface">
            <template v-if="match.reason === 'exact'">
              Judul sama setelah huruf, spasi, dan tanda baca diseragamkan.
            </template>
            <template v-else-if="match.matched_terms.length">
              Istilah yang cocok · {{ match.matched_terms.join(', ') }}
            </template>
            <template v-else>
              Beberapa bagian judul memiliki ejaan yang mirip.
            </template>
          </p>
        </li>
      </ol>
    </template>
  </div>
</template>
