<script setup lang="ts">
const props = withDefaults(
  defineProps<{ modelValue: boolean; disabled?: boolean }>(),
  { disabled: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

function toggle() {
  if (props.disabled) return
  if ('vibrate' in navigator) navigator.vibrate(8)
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue"
    :disabled="disabled"
    class="inline-flex h-11 w-12 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
    @click="toggle"
  >
    <span
      class="pointer-events-none flex h-7 w-full items-center rounded-full border p-0.5 transition-colors duration-150"
      :class="modelValue ? 'border-primary bg-primary text-on-primary' : 'border-outline bg-surface-container-low text-on-surface-variant'"
      aria-hidden="true"
    >
      <span
        class="h-5 w-5 rounded-full bg-current transition-transform duration-150 ease-out"
        :class="modelValue ? 'translate-x-5' : 'translate-x-0'"
      />
    </span>
  </button>
</template>
