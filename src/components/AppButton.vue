<script setup lang="ts">
import { computed } from 'vue'

type Variant = 'primary' | 'tonal' | 'accent' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

const props = withDefaults(
  defineProps<{
    variant?: Variant
    size?: Size
    type?: 'button' | 'submit'
    disabled?: boolean
    loading?: boolean
    block?: boolean
  }>(),
  {
    variant: 'primary',
    size: 'md',
    type: 'button',
    disabled: false,
    loading: false,
    block: false,
  },
)

const classes = computed(() => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,border-color,color,filter,opacity,scale] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 disabled:cursor-not-allowed enabled:active:scale-[0.98] motion-reduce:active:scale-100'
  const sizes: Record<Size, string> = {
    sm: 'min-h-11 px-3 py-1.5 text-label-sm md:min-h-9',
    md: 'min-h-11 px-4 py-2.5 text-sm',
    lg: 'min-h-12 px-5 py-3 text-body-md',
  }
  const variants: Record<Variant, string> = {
    primary: 'bg-primary text-on-primary shadow-sm hover:brightness-125',
    tonal: 'bg-secondary-container text-on-secondary-container hover:brightness-95',
    accent: 'bg-tertiary-fixed-dim text-on-tertiary-fixed shadow-sm hover:brightness-95',
    danger: 'bg-error text-on-error shadow-sm hover:brightness-110',
    ghost: 'border border-secondary text-secondary hover:bg-secondary-container hover:text-on-secondary-container',
  }
  return [base, sizes[props.size], variants[props.variant], props.block ? 'w-full' : ''].join(' ')
})
</script>

<template>
  <button
    :type="type"
    :class="classes"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  >
    <span
      v-if="loading"
      class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
      aria-hidden="true"
    />
    <slot />
  </button>
</template>
