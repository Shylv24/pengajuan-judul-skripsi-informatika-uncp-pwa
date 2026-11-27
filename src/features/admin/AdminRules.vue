<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { CheckCircle2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import { listRules, updateRule, updateRuleFull } from '@/lib/supabase/schedules'
import type { EligibilityRule } from '@/lib/supabase/types'

const RULE_LABELS: Record<string, string> = {
  min_sks: 'SKS minimal',
  min_semester: 'Semester minimal',
  require_pdk: 'Wajib PDK selesai',
  require_registration: 'Wajib registrasi semester',
  use_payment_import: 'Cek import data pembayaran',
}

const RULE_HINTS: Record<string, string> = {
  require_registration:
    'Saat aktif, sistem memeriksa pembayaran/registrasi mahasiswa. Saat nonaktif, syarat registrasi tidak diperiksa.',
  use_payment_import:
    'Saat aktif, pakai data import pembayaran sebagai sumber utama (fallback ke flag manual). Saat nonaktif, kembali ke mode flag manual.',
  min_sks: 'Nomor SKS minimum. Nonaktifkan bila tidak ingin memeriksa SKS.',
  min_semester: 'Semester minimum. Nonaktifkan bila tidak ingin memeriksa semester.',
  require_pdk: 'Wajib lulus Praktek Dunia Kerja. Nonaktifkan bila tidak diperlukan.',
}

const BOOLEAN_KEYS = ['require_pdk', 'require_registration', 'use_payment_import']

const rules = ref<EligibilityRule[]>([])
const loading = ref(true)
const savingKey = ref<string | null>(null)
const message = ref('')

function isBoolean(key: string): boolean {
  return BOOLEAN_KEYS.includes(key)
}

async function load() {
  loading.value = true
  try {
    rules.value = await listRules()
  } finally {
    loading.value = false
  }
}

async function saveValue(rule: EligibilityRule) {
  savingKey.value = rule.rule_key
  message.value = ''
  try {
    await updateRule(rule.rule_key, rule.rule_value)
    message.value = 'Kriteria tersimpan.'
  } finally {
    savingKey.value = null
  }
}

async function toggleActive(rule: EligibilityRule, value: boolean) {
  savingKey.value = rule.rule_key
  message.value = ''
  try {
    // Boolean rules are enforced solely by `is_active`; keep rule_value in
    // sync so the stored data never contradicts the toggle.
    const patch: { isActive: boolean; ruleValue?: string } = { isActive: value }
    if (isBoolean(rule.rule_key)) patch.ruleValue = value ? 'true' : 'false'
    await updateRuleFull(rule.rule_key, patch)
    rule.is_active = value
    if (patch.ruleValue) rule.rule_value = patch.ruleValue
    message.value = value ? 'Kriteria diaktifkan.' : 'Kriteria dinonaktifkan.'
  } finally {
    savingKey.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <p class="text-body-sm text-on-surface-variant">
      Kriteria kelayakan yang diperiksa saat mahasiswa mengirim pengajuan. Nonaktifkan kriteria
      yang tidak ingin diperiksa — mahasiswa hanya melihat kriteria yang aktif pada dashboard-nya.
    </p>

    <div
      v-if="loading"
      class="space-y-2"
    >
      <div
        v-for="i in 4"
        :key="i"
        class="h-24 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <ul
      v-else
      class="space-y-3"
    >
      <li
        v-for="rule in rules"
        :key="rule.rule_key"
        class="rounded-2xl border border-secondary/20 bg-surface p-4"
        :class="{ 'opacity-60': !rule.is_active }"
      >
        <div class="flex items-center gap-3">
          <div class="min-w-0 flex-1">
            <label class="block text-body-md font-medium text-on-surface">
              {{ RULE_LABELS[rule.rule_key] ?? rule.rule_key }}
            </label>
            <p
              v-if="RULE_HINTS[rule.rule_key]"
              class="mt-0.5 text-caption text-on-surface-variant"
            >
              {{ RULE_HINTS[rule.rule_key] }}
            </p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <span class="text-label-sm text-on-surface-variant">{{ rule.is_active ? 'Aktif' : 'Nonaktif' }}</span>
            <AppToggle
              :model-value="rule.is_active"
              :aria-label="'Aktifkan kriteria: ' + (RULE_LABELS[rule.rule_key] ?? rule.rule_key)"
              :disabled="savingKey === rule.rule_key"
              @update:model-value="(v) => toggleActive(rule, v)"
            />
          </div>
        </div>

        <div
          v-if="isBoolean(rule.rule_key)"
          class="mt-2 rounded-lg bg-surface-container-low/50 px-3 py-1.5 text-caption text-on-surface-variant"
        >
          Aktif = syarat diwajibkan · Nonaktif = syarat tidak diperiksa.
        </div>

        <div
          v-else
          class="mt-2 flex gap-2"
        >
          <input
            v-model="rule.rule_value"
            type="text"
            inputmode="numeric"
            :disabled="!rule.is_active"
            class="h-11 flex-1 rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary disabled:opacity-50"
          >
          <AppButton
            variant="ghost"
            :loading="savingKey === rule.rule_key"
            :disabled="!rule.is_active"
            @click="saveValue(rule)"
          >
            Simpan
          </AppButton>
        </div>
      </li>
    </ul>

    <p
      v-if="message"
      role="status"
      class="panel-enter flex items-center gap-1.5 text-caption font-medium text-success"
    >
      <CheckCircle2
        class="h-4 w-4"
        :stroke-width="2"
      /> {{ message }}
    </p>
  </div>
</template>
