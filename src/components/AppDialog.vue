<script setup lang="ts">
import { nextTick, watch } from 'vue'
import { Dialog, DialogPanel, TransitionChild, TransitionRoot } from '@headlessui/vue'

const props = defineProps<{
  open: boolean
  initialFocus?: HTMLElement | null
  fallbackFocus?: HTMLElement | null
  panelClass?: string
  centered?: boolean
}>()

const emit = defineEmits<{ close: [] }>()
let opener: HTMLElement | null = null

watch(() => props.open, (open) => {
  if (open && document.activeElement instanceof HTMLElement) opener = document.activeElement
}, { immediate: true, flush: 'sync' })

async function restoreFocus() {
  await nextTick()
  if (props.open) return
  if (document.activeElement === document.body) {
    const target = opener?.isConnected ? opener : props.fallbackFocus
    target?.focus({ preventScroll: true })
  }
  opener = null
}
</script>

<template>
  <TransitionRoot
    :show="open"
    as="template"
    @after-leave="restoreFocus"
  >
    <Dialog
      class="fixed inset-0 z-[70]"
      :initial-focus="initialFocus ?? undefined"
      @close="emit('close')"
    >
      <TransitionChild
        as="template"
        enter="dialog-backdrop-enter"
        enter-from="opacity-0"
        leave="dialog-backdrop-leave"
        leave-to="opacity-0"
      >
        <div
          class="fixed inset-0 bg-primary/50 dark:bg-black/60"
          aria-hidden="true"
        />
      </TransitionChild>

      <div
        class="fixed inset-0 flex justify-center p-3 sm:items-center sm:p-4"
        :class="centered ? 'items-center' : 'items-end'"
      >
        <TransitionChild
          as="template"
          enter="dialog-panel-enter"
          enter-from="dialog-panel-hidden"
          leave="dialog-panel-leave"
          leave-to="dialog-panel-hidden"
        >
          <DialogPanel
            class="relative max-h-[calc(100dvh-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-2xl border border-outline-variant bg-surface shadow-xl"
            :class="panelClass ?? 'max-w-md p-5'"
          >
            <slot />
          </DialogPanel>
        </TransitionChild>
      </div>
    </Dialog>
  </TransitionRoot>
</template>
