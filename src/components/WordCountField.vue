<script setup lang="ts">
import { computed } from 'vue'
import { wordCount } from '@/lib/wordCount'

const props = withDefaults(
  defineProps<{
    modelValue: string
    label: string
    minWords: number
    rows?: number
    placeholder?: string
    hint?: string
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const count = computed(() => wordCount(props.modelValue))
const met = computed(() => count.value >= props.minWords)
const progress = computed(() => Math.min(100, Math.round((count.value / props.minWords) * 100)))

function onInput(e: Event) {
  if (props.disabled) return
  emit('update:modelValue', (e.target as HTMLTextAreaElement).value)
}
</script>

<template>
  <div class="space-y-1.5">
    <div class="flex items-end justify-between">
      <label class="text-label-sm text-primary">{{ label }}</label>
      <span
        class="text-label-sm font-bold"
        :class="met ? 'text-success' : 'text-on-surface-variant'"
      >
        {{ count }}/{{ minWords }} kata
      </span>
    </div>
    <textarea
      :value="modelValue"
      :rows="rows ?? 6"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="disabled"
      class="scrollbar-hide w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-sm leading-relaxed text-on-surface transition-all focus:border-secondary focus:ring-2 focus:ring-secondary disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-70"
      @input="onInput"
    />
    <div class="h-1.5 w-full overflow-hidden rounded-full bg-surface-variant">
      <div
        class="h-full rounded-full transition-all duration-300"
        :class="met ? 'bg-success' : 'bg-tertiary-fixed-dim'"
        :style="{ width: `${progress}%` }"
      />
    </div>
    <p
      v-if="hint"
      class="text-caption italic text-on-surface-variant"
    >
      {{ hint }}
    </p>
    <p
      v-if="!disabled && !met && count > 0"
      class="text-caption text-error"
    >
      Minimal {{ minWords }} kata (kurang {{ minWords - count }} kata).
    </p>
  </div>
</template>
