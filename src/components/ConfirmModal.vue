<script setup lang="ts">
import { ref, watch } from 'vue'
import { DialogDescription, DialogTitle } from '@headlessui/vue'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    confirmLabel?: string
    cancelLabel?: string
    variant?: 'primary' | 'danger' | 'accent'
    loading?: boolean
    confirmationText?: string
  }>(),
  { confirmLabel: 'Konfirmasi', cancelLabel: 'Batal', variant: 'primary', loading: false, confirmationText: undefined },
)

const emit = defineEmits<{ confirm: []; cancel: [] }>()
const typed = ref('')
const cancelButton = ref<InstanceType<typeof AppButton> | null>(null)

watch(() => props.open, (open) => {
  if (open) typed.value = ''
})

function cancel() {
  if (!props.loading) emit('cancel')
}
</script>

<template>
  <AppDialog
    :open="open"
    :initial-focus="cancelButton?.$el"
    @close="cancel"
  >
    <DialogTitle class="text-headline-md text-primary">
      {{ title }}
    </DialogTitle>
    <DialogDescription
      as="div"
      class="mt-2 text-body-sm text-on-surface-variant"
    >
      <slot />
    </DialogDescription>
    <label
      v-if="confirmationText"
      class="mt-4 block space-y-2 text-body-sm"
    >
      <span class="block">Ketik <strong class="wrap-anywhere select-all">{{ confirmationText }}</strong> untuk mengonfirmasi.</span>
      <input
        v-model="typed"
        class="app-field min-h-11 w-full"
        autocomplete="off"
        spellcheck="false"
        :disabled="loading"
      >
    </label>
    <div class="mt-6 flex flex-wrap justify-end gap-3">
      <AppButton
        ref="cancelButton"
        variant="ghost"
        :disabled="loading"
        @click="cancel"
      >
        {{ cancelLabel }}
      </AppButton>
      <AppButton
        :variant="variant"
        :loading="loading"
        :disabled="Boolean(confirmationText && typed !== confirmationText)"
        @click="emit('confirm')"
      >
        {{ confirmLabel }}
      </AppButton>
    </div>
  </AppDialog>
</template>
