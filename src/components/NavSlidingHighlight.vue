<script setup lang="ts">
import { ref } from 'vue'
import { useSlidingHighlight } from '@/composables/useSlidingHighlight'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    activeKey: string
    variant?: 'secondary-container' | 'secondary' | 'primary'
    rounded?: 'lg' | 'xl' | '2xl' | 'full'
  }>(),
  {
    variant: 'secondary-container',
    rounded: 'xl',
  },
)

const containerRef = ref<HTMLElement | null>(null)
const { indicatorStyle, instant } = useSlidingHighlight(containerRef, () => props.activeKey)

const variantClass: Record<typeof props.variant, string> = {
  'secondary-container': 'bg-secondary-container shadow-sm ring-1 ring-secondary/15',
  secondary: 'bg-secondary shadow-sm',
  primary: 'bg-primary shadow-sm',
}

const roundedClass: Record<typeof props.rounded, string> = {
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  full: 'rounded-full',
}
</script>

<template>
  <div
    ref="containerRef"
    class="nav-sliding-host relative isolate"
    v-bind="$attrs"
  >
    <div
      class="nav-sliding-indicator pointer-events-none absolute left-0 top-0 z-0 will-change-transform"
      :class="[variantClass[variant], roundedClass[rounded], { 'nav-sliding-indicator--instant': instant }]"
      :style="indicatorStyle"
      aria-hidden="true"
    />
    <slot />
  </div>
</template>
