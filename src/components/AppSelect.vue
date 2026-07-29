<script setup lang="ts">
import { computed, defineComponent, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  Listbox,
  ListboxButton,
  ListboxOptions,
  ListboxOption,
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
    placeholder?: string
    disabled?: boolean
    size?: 'sm' | 'md'
  }>(),
  {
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

const heightClass = computed(() => (props.size === 'sm' ? 'h-10' : 'h-11'))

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
  panelStyle.value = {
    top: `${rect.bottom + 4}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
  }
}

function bindPositionListeners() {
  window.addEventListener('scroll', syncPanelPosition, true)
  window.addEventListener('resize', syncPanelPosition)
}

function unbindPositionListeners() {
  window.removeEventListener('scroll', syncPanelPosition, true)
  window.removeEventListener('resize', syncPanelPosition)
}

async function onListboxOpened() {
  await nextTick()
  syncPanelPosition()
  bindPositionListeners()
  emit('open')
}

function onListboxClosed() {
  unbindPositionListeners()
}

onBeforeUnmount(unbindPositionListeners)
</script>

<template>
  <div class="space-y-1">
    <label
      v-if="label"
      class="block text-label-sm text-primary"
    >
      {{ label }}
    </label>
    <Listbox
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
          class="flex w-full items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface px-3 text-left text-body-sm transition-all focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:opacity-70"
          :class="[heightClass, isPlaceholder ? 'text-outline-variant' : 'text-on-surface']"
        >
          <span class="min-w-0 truncate">{{ selectedLabel }}</span>
          <ChevronDown
            class="h-4 w-4 shrink-0 text-secondary transition-transform duration-200 data-[headlessui-state=open]:rotate-180"
            :stroke-width="2"
          />
        </ListboxButton>

        <Teleport to="body">
          <ListboxOptions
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
                class="relative cursor-pointer select-none px-3 py-2.5 text-body-sm"
                :class="[
                  active ? 'bg-secondary-container/60 text-on-surface' : 'text-on-surface',
                  opt.disabled ? 'cursor-not-allowed opacity-50' : '',
                ]"
              >
                <span class="flex items-center justify-between gap-2">
                  <span :class="selected ? 'font-semibold text-secondary' : ''">{{ opt.label }}</span>
                  <Check
                    v-if="selected"
                    class="h-4 w-4 shrink-0 text-secondary"
                    :stroke-width="2.5"
                  />
                </span>
              </li>
            </ListboxOption>
          </ListboxOptions>
        </Teleport>
      </div>
    </Listbox>
  </div>
</template>
