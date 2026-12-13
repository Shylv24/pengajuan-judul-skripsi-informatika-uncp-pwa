<script setup lang="ts">
import { Plus } from 'lucide-vue-next'

defineProps<{
  disabled?: boolean
  compact?: boolean
}>()

const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="group flex flex-col items-center gap-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface rounded-2xl"
    :aria-disabled="disabled || undefined"
    aria-label="Ajukan judul baru"
    @click="emit('click')"
  >
    <span
      class="relative flex items-center justify-center rounded-full transition-transform duration-150 active:scale-95 motion-reduce:transition-none"
      :class="
        compact
          ? 'h-14 w-14 -mt-5 shadow-md ring-4 ring-surface'
          : 'h-12 w-12 shadow-sm'
      "
    >
      <span
        v-if="!disabled"
        class="absolute inset-0 rounded-full bg-tertiary-fixed-dim/35 motion-reduce:hidden"
        aria-hidden="true"
      />
      <span
        class="relative flex h-full w-full items-center justify-center rounded-full"
        :class="
          disabled
            ? 'bg-surface-container-high text-outline'
            : 'bg-primary text-on-primary'
        "
      >
        <Plus
          class="h-7 w-7"
          :stroke-width="2.25"
        />
      </span>
    </span>
    <span
      class="text-label-sm font-semibold leading-none"
      :class="disabled ? 'text-outline' : 'text-primary'"
    >
      Ajukan
    </span>
  </button>
</template>
