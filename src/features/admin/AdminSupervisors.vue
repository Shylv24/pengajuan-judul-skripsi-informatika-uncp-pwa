<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Plus, UserCheck, UserX } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { addSupervisor, listSupervisors, setSupervisorActive } from '@/lib/supabase/supervisors'
import type { Supervisor } from '@/lib/supabase/types'

const items = ref<Supervisor[]>([])
const loading = ref(true)
const name = ref('')
const nidn = ref('')
const busy = ref(false)

const inputClass =
  'h-11 w-full rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface placeholder:text-outline-variant focus:border-secondary focus:ring-2 focus:ring-secondary'

async function load() {
  loading.value = true
  try {
    items.value = await listSupervisors(false)
  } finally {
    loading.value = false
  }
}

async function add() {
  if (!name.value.trim()) return
  busy.value = true
  try {
    await addSupervisor({ full_name: name.value.trim(), nidn: nidn.value.trim() || null })
    name.value = ''
    nidn.value = ''
    await load()
  } finally {
    busy.value = false
  }
}

async function toggle(s: Supervisor) {
  await setSupervisorActive(s.id, !s.is_active)
  await load()
}

onMounted(load)
</script>

<template>
  <div class="space-y-4">
    <p class="text-body-sm text-on-surface-variant">
      Daftar dosen pembimbing untuk dipilih Kaprodi saat menyetujui pengajuan.
    </p>

    <div class="space-y-2.5 rounded-2xl border border-secondary/20 bg-surface p-4 shadow-sm">
      <input v-model="name" type="text" placeholder="Nama lengkap dosen" :class="inputClass" />
      <input v-model="nidn" type="text" placeholder="NIDN (opsional)" :class="inputClass" />
      <AppButton variant="ghost" block :loading="busy" :disabled="!name.trim()" @click="add">
        <Plus class="h-4 w-4" :stroke-width="2" /> Tambah Dosen
      </AppButton>
    </div>

    <div v-if="loading" class="space-y-2">
      <div
        v-for="i in 3"
        :key="i"
        class="h-16 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul v-else-if="items.length" class="space-y-2">
      <li
        v-for="s in items"
        :key="s.id"
        class="flex items-center justify-between gap-3 rounded-xl border border-secondary/20 bg-surface px-4 py-3"
      >
        <div class="flex min-w-0 items-center gap-3">
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-body-sm font-bold"
            :class="s.is_active ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
          >
            {{ s.full_name.charAt(0).toUpperCase() }}
          </span>
          <div class="min-w-0">
            <p class="truncate text-body-md font-medium text-on-surface">{{ s.full_name }}</p>
            <p v-if="s.nidn" class="text-caption text-on-surface-variant">NIDN {{ s.nidn }}</p>
          </div>
        </div>
        <button
          class="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-label-sm font-semibold transition-colors"
          :class="
            s.is_active
              ? 'text-error hover:bg-error-container/40'
              : 'text-secondary hover:bg-secondary-container/50'
          "
          @click="toggle(s)"
        >
          <component :is="s.is_active ? UserX : UserCheck" class="h-4 w-4" :stroke-width="2" />
          {{ s.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
        </button>
      </li>
    </ul>

    <p v-else class="py-8 text-center text-body-sm text-on-surface-variant">
      Belum ada dosen terdaftar.
    </p>
  </div>
</template>
