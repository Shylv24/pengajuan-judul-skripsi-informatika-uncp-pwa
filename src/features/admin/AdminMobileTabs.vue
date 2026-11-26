<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import AppSelect from '@/components/AppSelect.vue'
import { ADMIN_NAV_GROUPS, getAdminTabItem, parseAdminTab } from './adminNav'
import { useAdminNavStore } from '@/stores/adminNav'

const props = defineProps<{ pendingCount: number }>()
const adminNav = useAdminNavStore()
const { tab } = storeToRefs(adminNav)

const options = computed(() => ADMIN_NAV_GROUPS.flatMap(({ ids }) => ids.map((id) => {
  const { label } = getAdminTabItem(id)
  return { value: id, label: id === 'verification' && props.pendingCount ? `${label} (${props.pendingCount})` : label }
})))

function select(value: string | number | null) {
  const next = parseAdminTab(value)
  if (next) adminNav.setTab(next)
}
</script>

<template>
  <nav
    aria-label="Bagian Admin"
    class="rounded-xl border border-outline-variant bg-surface p-3 lg:hidden"
  >
    <AppSelect
      label="Bagian Admin"
      :model-value="tab"
      :options="options"
      @update:model-value="select"
    />
  </nav>
</template>
