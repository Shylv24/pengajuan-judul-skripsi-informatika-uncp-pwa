<script setup lang="ts">
import { CheckCircle2, XCircle } from 'lucide-vue-next'
import type { EligibilityCheckItem } from '@/composables/useEligibility'

withDefaults(defineProps<{ items: EligibilityCheckItem[]; variant?: 'grid' | 'list' }>(), {
  variant: 'grid',
})
</script>

<template>
  <div
    v-if="variant === 'grid'"
    class="flex flex-wrap gap-2 sm:gap-3"
  >
    <div
      v-for="item in items"
      :key="item.label"
      class="flex flex-1 basis-[120px] sm:basis-[140px] flex-col items-center justify-center gap-1 rounded-xl border p-3 text-center transition-colors"
      :class="
        item.ok
          ? 'border-secondary-container bg-secondary-container/40'
          : 'border-error/30 bg-error-container/40'
      "
      :title="item.label"
    >
      <CheckCircle2
        v-if="item.ok"
        class="h-5 w-5 text-success"
        :stroke-width="2"
      />
      <XCircle
        v-else
        class="h-5 w-5 text-error"
        :stroke-width="2"
      />
      <span class="text-label-sm text-on-surface-variant">{{ item.short }}</span>
      <span class="text-body-sm font-bold text-primary">{{ item.value }}</span>
    </div>
  </div>

  <ul
    v-else
    class="space-y-2"
  >
    <li
      v-for="item in items"
      :key="item.label"
      class="flex items-center justify-between rounded-xl border border-secondary/20 bg-surface px-3 py-2.5 text-body-sm"
    >
      <span class="flex items-center gap-2.5">
        <span
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
          :class="item.ok ? 'bg-success text-on-success' : 'bg-error text-on-error'"
        >
          <CheckCircle2
            v-if="item.ok"
            class="h-4 w-4"
            :stroke-width="2.25"
          />
          <XCircle
            v-else
            class="h-4 w-4"
            :stroke-width="2.25"
          />
        </span>
        <span class="text-on-surface">{{ item.label }}</span>
      </span>
      <span
        v-if="item.detail"
        class="text-label-sm font-semibold text-on-surface-variant"
      >
        {{ item.detail }}
      </span>
    </li>
  </ul>
</template>
