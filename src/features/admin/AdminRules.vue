<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { CheckCircle2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import { listRules, updateRule } from '@/lib/supabase/schedules'
import type { EligibilityRule } from '@/lib/supabase/types'

const RULE_LABELS: Record<string, string> = {
  min_sks: 'SKS minimal',
  min_semester: 'Semester minimal',
  require_pdk: 'Wajib PDK selesai',
  require_registration: 'Wajib registrasi semester',
  use_payment_import: 'Cek import data pembayaran',
}

const BOOLEAN_KEYS = [
  'require_pdk',
  'require_registration',
  'use_payment_import',
]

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

async function save(rule: EligibilityRule) {
  savingKey.value = rule.rule_key
  message.value = ''
  try {
    await updateRule(rule.rule_key, rule.rule_value)
    message.value = 'Kriteria tersimpan.'
  } finally {
    savingKey.value = null
  }
}

async function toggleBoolean(rule: EligibilityRule, value: boolean) {
  rule.rule_value = value ? 'true' : 'false'
  await save(rule)
}

onMounted(load)
</script>

<template>
  <div class="space-y-3">
    <p class="text-body-sm text-on-surface-variant">
      Kriteria kelayakan yang diperiksa saat mahasiswa mengirim pengajuan.
    </p>

    <div
      v-if="loading"
      class="space-y-2"
    >
      <div
        v-for="i in 4"
        :key="i"
        class="h-20 animate-pulse rounded-xl border border-secondary/20 bg-surface"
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
      >
        <div
          v-if="isBoolean(rule.rule_key)"
          class="flex items-center gap-3"
        >
          <label class="min-w-0 flex-1 text-body-md font-medium text-on-surface">
            {{ RULE_LABELS[rule.rule_key] ?? rule.rule_key }}
          </label>
          <AppToggle
            class="shrink-0"
            :model-value="rule.rule_value === 'true'"
            :disabled="savingKey === rule.rule_key"
            @update:model-value="(v) => toggleBoolean(rule, v)"
          />
        </div>
        <div v-else>
          <label class="text-label-sm text-on-surface-variant">
            {{ RULE_LABELS[rule.rule_key] ?? rule.rule_key }}
          </label>
          <div class="mt-1.5 flex gap-2">
            <input
              v-model="rule.rule_value"
              type="text"
              inputmode="numeric"
              class="h-11 flex-1 rounded-xl border border-secondary bg-surface px-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
            >
            <AppButton
              variant="ghost"
              :loading="savingKey === rule.rule_key"
              @click="save(rule)"
            >
              Simpan
            </AppButton>
          </div>
        </div>
      </li>
    </ul>

    <p
      v-if="message"
      class="flex items-center gap-1.5 text-caption font-medium text-success"
    >
      <CheckCircle2
        class="h-4 w-4"
        :stroke-width="2"
      /> {{ message }}
    </p>
  </div>
</template>
