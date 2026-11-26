<script setup lang="ts">
import {
  Dialog,
  DialogPanel,
  DialogTitle,
  TransitionRoot,
  TransitionChild,
} from '@headlessui/vue'
import AppButton from './AppButton.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    confirmLabel?: string
    cancelLabel?: string
    variant?: 'primary' | 'danger' | 'accent'
    loading?: boolean
  }>(),
  { confirmLabel: 'Konfirmasi', cancelLabel: 'Batal', variant: 'primary', loading: false },
)

const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <TransitionRoot
    :show="props.open"
    as="template"
  >
    <Dialog
      class="relative z-[70]"
      @close="emit('cancel')"
    >
      <TransitionChild
        as="template"
        enter="duration-200 ease-out"
        enter-from="opacity-0"
        enter-to="opacity-100"
        leave="duration-150 ease-in"
        leave-from="opacity-100"
        leave-to="opacity-0"
      >
        <div
          class="fixed inset-0 bg-primary/50 backdrop-blur-sm dark:bg-black/60"
          aria-hidden="true"
        />
      </TransitionChild>

      <div class="fixed inset-0 flex items-end justify-center overflow-y-auto p-3 sm:items-center sm:p-4">
        <TransitionChild
          as="template"
          enter="duration-250 ease-out"
          enter-from="translate-y-6 opacity-0 sm:scale-95"
          enter-to="translate-y-0 opacity-100 sm:scale-100"
          leave="duration-150 ease-in"
          leave-from="opacity-100"
          leave-to="translate-y-6 opacity-0"
        >
          <DialogPanel
            class="max-h-[calc(100dvh-1.5rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-outline-variant bg-surface p-5 shadow-xl"
          >
            <DialogTitle class="text-headline-md text-primary">
              {{ title }}
            </DialogTitle>
            <div class="mt-2 text-body-sm text-on-surface-variant">
              <slot />
            </div>
            <div class="mt-6 flex flex-wrap justify-end gap-3">
              <AppButton
                variant="ghost"
                :disabled="loading"
                @click="emit('cancel')"
              >
                {{ cancelLabel }}
              </AppButton>
              <AppButton
                :variant="variant"
                :loading="loading"
                @click="emit('confirm')"
              >
                {{ confirmLabel }}
              </AppButton>
            </div>
          </DialogPanel>
        </TransitionChild>
      </div>
    </Dialog>
  </TransitionRoot>
</template>
