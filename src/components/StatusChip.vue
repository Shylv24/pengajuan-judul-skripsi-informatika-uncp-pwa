<script setup lang="ts">
import { computed } from 'vue'
import { STATUS_LABELS, type ProposalStatus } from '@/lib/supabase/types'

const props = withDefaults(defineProps<{ status: ProposalStatus; size?: 'sm' | 'md' }>(), {
  size: 'md',
})

const style = computed<Record<ProposalStatus, string>>(() => ({
  draft: 'bg-surface-container-high text-on-surface-variant border border-outline-variant',
  submitted: 'bg-secondary-container text-on-secondary-container',
  under_review: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
  revision_required: 'bg-tertiary-fixed-dim text-on-tertiary-fixed',
  approved: 'bg-success text-on-success',
  rejected: 'bg-error text-on-error',
  completed: 'bg-primary text-on-primary',
}))

const sizeClass = computed(() =>
  props.size === 'sm' ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-[11px]',
)
</script>

<template>
  <span
    class="inline-flex items-center rounded-full font-bold uppercase tracking-wider whitespace-nowrap"
    :class="[style[props.status], sizeClass]"
  >
    {{ STATUS_LABELS[props.status] }}
  </span>
</template>
