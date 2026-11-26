<script setup lang="ts">
import { computed, useId } from 'vue'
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
    inputId?: string
    describedBy?: string
    invalid?: boolean
    required?: boolean
  }>(),
  { disabled: false, inputId: undefined, describedBy: undefined, invalid: false, required: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const defaultId = useId()
const id = computed(() => props.inputId ?? defaultId)
const description = computed(() => [
  `${id.value}-count`, props.hint && `${id.value}-hint`, props.describedBy,
].filter(Boolean).join(' '))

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
      <label
        :for="id"
        class="text-label-sm text-primary"
      >{{ label }}<span
        v-if="required"
        class="text-error"
      > *</span></label>
      <span
        :id="`${id}-count`"
        class="text-label-sm font-bold"
        :class="met ? 'text-success' : 'text-on-surface-variant'"
      >
        {{ count }}/{{ minWords }} kata
      </span>
    </div>
    <textarea
      :id="id"
      :aria-describedby="description"
      :aria-invalid="invalid || undefined"
      :required="required"
      :value="modelValue"
      :rows="rows ?? 6"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="disabled"
      class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-md text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary disabled:bg-surface-container-low"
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
      :id="`${id}-hint`"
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
