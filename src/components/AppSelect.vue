<script setup lang="ts">
import { computed, defineComponent, nextTick, onActivated, onBeforeUnmount, onDeactivated, ref, useId, watch } from 'vue'
import {
  Listbox,
  ListboxButton,
  ListboxOptions,
  ListboxOption,
  TransitionRoot,
} from '@headlessui/vue'
import { ChevronDown, Check } from 'lucide-vue-next'

export interface AppSelectOption {
  value: string | number | null
  label: string
  disabled?: boolean
}

const props = withDefaults(
  defineProps<{
    modelValue: string | number | null
    options: AppSelectOption[]
    label?: string
    inputId?: string
    describedBy?: string
    invalid?: boolean
    placeholder?: string
    disabled?: boolean
    size?: 'sm' | 'md'
  }>(),
  {
    label: undefined,
    inputId: undefined,
    describedBy: undefined,
    invalid: false,
    placeholder: 'Pilih…',
    disabled: false,
    size: 'md',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  open: []
}>()

/** Sync scroll/resize listeners when Headless UI listbox opens or closes. */
const ListboxOpenSync = defineComponent({
  name: 'ListboxOpenSync',
  props: {
    open: { type: Boolean, required: true },
  },
  emits: ['opened', 'closed'],
  setup(openProps, { emit: emitOpen }) {
    watch(
      () => openProps.open,
      (open, wasOpen) => {
        if (open && wasOpen === false) emitOpen('opened')
        if (!open && wasOpen === true) emitOpen('closed')
      },
    )
    return () => null
  },
})

const anchorRef = ref<HTMLElement | null>(null)
const panelStyle = ref<Record<string, string>>({})
const defaultId = useId()
const buttonId = computed(() => props.inputId ?? defaultId)
const isActive = ref(true)
let positioning = false

const heightClass = computed(() => (props.size === 'sm' ? 'h-11 md:h-10' : 'h-11'))

const selectedLabel = computed(() => {
  const hit = props.options.find((o) => o.value === props.modelValue)
  return hit?.label ?? props.placeholder
})

const isPlaceholder = computed(
  () => !props.options.some((o) => o.value === props.modelValue),
)

function syncPanelPosition() {
  const el = anchorRef.value
  if (!el?.getBoundingClientRect) return
  const rect = el.getBoundingClientRect()
  const viewport = window.visualViewport
  const top = viewport?.offsetTop ?? 0
  const bottom = top + (viewport?.height ?? window.innerHeight)
  const above = rect.top - top - 8
  const below = bottom - rect.bottom - 8
  const opensAbove = below < 180 && above > below
  const height = Math.max(0, Math.min(240, opensAbove ? above : below))
  panelStyle.value = {
    ...(opensAbove ? { bottom: `${window.innerHeight - rect.top + 4}px` } : { top: `${rect.bottom + 4}px` }),
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    maxHeight: `${height}px`,
  }
}

function bindPositionListeners() {
  window.addEventListener('scroll', syncPanelPosition, true)
  window.addEventListener('resize', syncPanelPosition)
  window.visualViewport?.addEventListener('resize', syncPanelPosition)
  window.visualViewport?.addEventListener('scroll', syncPanelPosition)
}

function unbindPositionListeners() {
  window.removeEventListener('scroll', syncPanelPosition, true)
  window.removeEventListener('resize', syncPanelPosition)
  window.visualViewport?.removeEventListener('resize', syncPanelPosition)
  window.visualViewport?.removeEventListener('scroll', syncPanelPosition)
}

async function onListboxOpened() {
  positioning = true
  await nextTick()
  if (!positioning) return
  syncPanelPosition()
  bindPositionListeners()
  emit('open')
}

function onListboxClosed() {
  positioning = false
  unbindPositionListeners()
}

onBeforeUnmount(onListboxClosed)
onActivated(() => { isActive.value = true })
onDeactivated(() => {
  onListboxClosed()
  isActive.value = false
})
</script>

<template>
  <div class="space-y-1">
    <label
      v-if="label"
      :for="buttonId"
      class="block text-label-sm text-primary"
    >
      {{ label }}
    </label>
    <Listbox
      v-if="isActive"
      v-slot="{ open }"
      :model-value="modelValue"
      :disabled="disabled"
      @update:model-value="emit('update:modelValue', $event)"
    >
      <ListboxOpenSync
        :open="open"
        @opened="onListboxOpened"
        @closed="onListboxClosed"
      />
      <div
        ref="anchorRef"
        class="relative"
      >
        <ListboxButton
          :id="buttonId"
          :aria-describedby="describedBy"
          :aria-invalid="invalid || undefined"
          class="flex w-full items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3 text-left text-body-sm transition-all focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-70"
          :class="[heightClass, isPlaceholder ? 'text-on-surface-variant' : 'text-on-surface', invalid && 'border-error']"
        >
          <span class="min-w-0 truncate">{{ selectedLabel }}</span>
          <ChevronDown
            class="h-4 w-4 shrink-0 text-secondary transition-transform duration-200"
            :class="{ 'rotate-180': open }"
            :stroke-width="2"
          />
        </ListboxButton>

        <Teleport to="body">
          <TransitionRoot
            :show="open"
            as="template"
            enter="transition-opacity duration-150 ease-out"
            enter-from="opacity-0"
            leave="transition-opacity duration-100 ease-in"
            leave-to="opacity-0"
          >
            <ListboxOptions
              static
              :inert="!open"
              :style="panelStyle"
              class="fixed z-[100] max-h-60 overflow-auto rounded-xl border border-outline-variant/80 bg-surface py-1 shadow-lg shadow-primary/10 focus:outline-none"
            >
              <ListboxOption
                v-for="opt in options"
                :key="opt.value === null ? '__null__' : String(opt.value)"
                v-slot="{ active, selected }"
                :value="opt.value"
                :disabled="opt.disabled"
                as="template"
              >
                <li
                  class="relative flex min-h-11 cursor-pointer select-none items-center px-3 py-2 text-body-sm transition-colors md:min-h-10"
                  :class="[
                    active ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface',
                    opt.disabled ? 'cursor-not-allowed opacity-50' : '',
                  ]"
                >
                  <span class="flex w-full items-center justify-between gap-2">
                    <span :class="{ 'font-semibold': selected }">{{ opt.label }}</span>
                    <Check
                      v-if="selected"
                      class="h-4 w-4 shrink-0"
                      :stroke-width="2.5"
                    />
                  </span>
                </li>
              </ListboxOption>
            </ListboxOptions>
          </TransitionRoot>
        </Teleport>
      </div>
    </Listbox>
  </div>
</template>
