<script setup lang="ts">
import { Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/vue'
import { ChevronDown } from 'lucide-vue-next'

defineProps<{ label: string }>()
</script>

<template>
  <Disclosure
    v-slot="{ open }"
    as="div"
  >
    <DisclosureButton
      class="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-2 text-left font-semibold transition-colors hover:bg-outline/10"
    >
      {{ label }}
      <ChevronDown
        aria-hidden="true"
        class="h-4 w-4 shrink-0 transition-transform duration-150"
        :class="{ 'rotate-180': open }"
      />
    </DisclosureButton>
    <Transition name="panel-fade">
      <DisclosurePanel
        v-show="open"
        static
        class="pt-2"
        :inert="!open"
      >
        <slot />
      </DisclosurePanel>
    </Transition>
  </Disclosure>
</template>
