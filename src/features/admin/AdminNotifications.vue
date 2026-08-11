<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Bell, Clock, Megaphone, Play, Save, Trash2 } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { createAnnouncement, listAnnouncements, deleteAnnouncement } from '@/lib/supabase/announcements'
import {
  listNotificationRules,
  runNotificationDispatch,
  updateNotificationRule,
} from '@/lib/supabase/notificationRules'
import { useAuthStore } from '@/stores/auth'
import type { Announcement, NotificationRule } from '@/lib/supabase/types'

type Panel = 'compose' | 'rules' | 'history'

const auth = useAuthStore()
const panel = ref<Panel>('compose')
const rules = ref<NotificationRule[]>([])
const history = ref<Announcement[]>([])
const loading = ref(true)
const savingRuleId = ref<string | null>(null)
const sending = ref(false)
const running = ref(false)
const message = ref('')
const error = ref('')

const draft = reactive({
  title: '',
  body: '',
  scheduleMode: false,
  scheduledAt: '',
})

const enabledCount = computed(() => rules.value.filter((r) => r.is_enabled).length)

function timeInputValue(sendTime: string): string {
  // Postgres time may be "08:00:00"
  return sendTime.slice(0, 5)
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    ;[rules.value, history.value] = await Promise.all([
      listNotificationRules(),
      listAnnouncements(40),
    ])
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    loading.value = false
  }
}

async function sendAnnouncement() {
  if (!auth.userId) return
  if (!draft.title.trim()) {
    error.value = 'Judul pengumuman wajib diisi.'
    return
  }
  sending.value = true
  message.value = ''
  error.value = ''
  try {
    const scheduledAt =
      draft.scheduleMode && draft.scheduledAt
        ? new Date(draft.scheduledAt).toISOString()
        : null

    const row = await createAnnouncement({
      title: draft.title,
      body: draft.body,
      createdBy: auth.userId,
      scheduledAt,
    })

    if (!scheduledAt) {
      await runNotificationDispatch({ mode: 'send_manual', announcementId: row.id })
      message.value = 'Pengumuman dikirim ke mahasiswa (in-app + push bila aktif).'
    } else {
      message.value = 'Pengumuman dijadwalkan. Akan dikirim otomatis saat waktunya.'
    }

    draft.title = ''
    draft.body = ''
    draft.scheduleMode = false
    draft.scheduledAt = ''
    history.value = await listAnnouncements(40)
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    sending.value = false
  }
}

async function saveRule(rule: NotificationRule) {
  savingRuleId.value = rule.id
  message.value = ''
  error.value = ''
  try {
    const updated = await updateNotificationRule(rule.id, {
      is_enabled: rule.is_enabled,
      title_template: rule.title_template,
      body_template: rule.body_template,
      send_time: timeInputValue(rule.send_time) + ':00',
      interval_days: rule.rule_key === 'verified_not_submitted' ? rule.interval_days : null,
    })
    const idx = rules.value.findIndex((r) => r.id === rule.id)
    if (idx >= 0) rules.value[idx] = updated
    message.value = 'Aturan disimpan.'
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    savingRuleId.value = null
  }
}

async function runNow(force = true) {
  running.value = true
  message.value = ''
  error.value = ''
  try {
    const result = await runNotificationDispatch({ mode: 'force_rules', force })
    if (result.error) {
      error.value = formatSupabaseError(new Error(result.error))
    } else {
      message.value = force
        ? 'Aturan dijalankan sekarang (mode uji / paksa).'
        : 'Dispatch selesai.'
      history.value = await listAnnouncements(40)
      rules.value = await listNotificationRules()
    }
  } catch (e) {
    error.value = formatSupabaseError(e)
  } finally {
    running.value = false
  }
}

async function removeAnnouncement(id: string) {
  if (!confirm('Apakah Anda yakin ingin menghapus notifikasi ini? Ini juga akan menghapusnya dari riwayat mahasiswa.')) return
  
  const original = [...history.value]
  history.value = history.value.filter(a => a.id !== id)
  
  try {
    await deleteAnnouncement(id)
    message.value = 'Notifikasi berhasil dihapus.'
  } catch (e) {
    history.value = original
    error.value = formatSupabaseError(e)
  }
}

function sourceLabel(a: Announcement): string {
  if (a.source === 'automation') return 'Otomatis'
  if (a.scheduled_at && !a.sent_at) return 'Terjadwal'
  return 'Manual'
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <section class="flex items-center gap-3 rounded-2xl border border-secondary/20 bg-surface p-4">
      <div
        class="flex h-11 w-11 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"
      >
        <Bell
          class="h-6 w-6"
          :stroke-width="1.75"
        />
      </div>
      <div class="min-w-0 flex-1">
        <h3 class="text-headline-md text-on-surface">
          Notifikasi mahasiswa
        </h3>
        <p class="text-body-sm text-on-surface-variant">
          Kirim pengumuman manual atau atur pengingat otomatis.
          {{ enabledCount }} aturan aktif.
        </p>
      </div>
    </section>

    <div class="flex gap-2 rounded-xl border border-secondary/20 bg-surface p-1">
      <button
        type="button"
        class="flex-1 rounded-lg px-3 py-2 text-label-sm font-semibold transition-colors"
        :class="panel === 'compose' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'"
        @click="panel = 'compose'"
      >
        Kirim
      </button>
      <button
        type="button"
        class="flex-1 rounded-lg px-3 py-2 text-label-sm font-semibold transition-colors"
        :class="panel === 'rules' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'"
        @click="panel = 'rules'"
      >
        Otomatis
      </button>
      <button
        type="button"
        class="flex-1 rounded-lg px-3 py-2 text-label-sm font-semibold transition-colors"
        :class="panel === 'history' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'"
        @click="panel = 'history'"
      >
        Riwayat
      </button>
    </div>

    <p
      v-if="message"
      class="rounded-xl bg-secondary-container/40 px-4 py-3 text-body-sm text-on-secondary-container"
    >
      {{ message }}
    </p>
    <p
      v-if="error"
      class="rounded-xl bg-error-container px-4 py-3 text-body-sm text-on-error-container"
    >
      {{ error }}
    </p>

    <div
      v-if="loading"
      class="space-y-2"
    >
      <div
        v-for="i in 3"
        :key="i"
        class="h-24 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <!-- Compose -->
    <section
      v-else-if="panel === 'compose'"
      class="space-y-4 rounded-2xl border border-secondary/20 bg-surface p-4"
    >
      <div class="flex items-center gap-2 text-primary">
        <Megaphone
          class="h-5 w-5"
          :stroke-width="2"
        />
        <h4 class="text-body-md font-bold">
          Pengumuman ke semua mahasiswa
        </h4>
      </div>

      <label class="block space-y-1.5">
        <span class="text-label-sm text-primary">Judul</span>
        <input
          v-model="draft.title"
          type="text"
          maxlength="120"
          class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
          placeholder="Contoh: Jadwal pengajuan minggu ini"
        >
      </label>

      <label class="block space-y-1.5">
        <span class="text-label-sm text-primary">Isi</span>
        <textarea
          v-model="draft.body"
          rows="4"
          maxlength="2000"
          class="scrollbar-hide w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
          placeholder="Pesan singkat untuk mahasiswa…"
        />
      </label>

      <div class="flex items-center justify-between gap-3 rounded-xl border border-secondary/15 px-3 py-2.5">
        <div class="flex items-center gap-2 text-body-sm text-on-surface">
          <Clock
            class="h-4 w-4 text-secondary"
            :stroke-width="2"
          />
          Jadwalkan pengiriman
        </div>
        <AppToggle v-model="draft.scheduleMode" />
      </div>

      <label
        v-if="draft.scheduleMode"
        class="block space-y-1.5"
      >
        <span class="text-label-sm text-primary">Waktu kirim</span>
        <input
          v-model="draft.scheduledAt"
          type="datetime-local"
          class="w-full rounded-xl border border-secondary bg-surface px-4 py-3 text-body-sm text-on-surface focus:border-secondary focus:ring-2 focus:ring-secondary"
        >
      </label>

      <AppButton
        variant="primary"
        block
        :loading="sending"
        :disabled="sending"
        @click="sendAnnouncement"
      >
        {{ draft.scheduleMode ? 'Simpan jadwal' : 'Kirim sekarang' }}
      </AppButton>
    </section>

    <!-- Rules -->
    <section
      v-else-if="panel === 'rules'"
      class="space-y-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-body-sm text-on-surface-variant">
          Aktifkan aturan, sesuaikan teks &amp; jam. Cron akan menjalankan sesuai jadwal.
        </p>
        <AppButton
          variant="tonal"
          size="sm"
          :loading="running"
          :disabled="running"
          @click="runNow(true)"
        >
          <Play
            class="h-4 w-4"
            :stroke-width="2"
          />
          Jalankan sekarang
        </AppButton>
      </div>

      <article
        v-for="rule in rules"
        :key="rule.id"
        class="space-y-3 rounded-2xl border border-secondary/20 bg-surface p-4"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h4 class="text-body-md font-bold text-on-surface">
              {{ rule.label }}
            </h4>
            <p class="text-caption text-on-surface-variant">
              {{ rule.description }}
            </p>
          </div>
          <AppToggle
            :model-value="rule.is_enabled"
            @update:model-value="(v) => { rule.is_enabled = v }"
          />
        </div>

        <label class="block space-y-1.5">
          <span class="text-label-sm text-primary">Judul notifikasi</span>
          <input
            v-model="rule.title_template"
            type="text"
            class="w-full rounded-xl border border-secondary bg-surface px-3 py-2.5 text-body-sm"
          >
        </label>

        <label class="block space-y-1.5">
          <span class="text-label-sm text-primary">Isi notifikasi</span>
          <textarea
            v-model="rule.body_template"
            rows="3"
            class="scrollbar-hide w-full rounded-xl border border-secondary bg-surface px-3 py-2.5 text-body-sm"
          />
        </label>

        <div class="grid gap-3 sm:grid-cols-2">
          <label class="block space-y-1.5">
            <span class="text-label-sm text-primary">Jam kirim (WITA)</span>
            <input
              :value="timeInputValue(rule.send_time)"
              type="time"
              class="w-full rounded-xl border border-secondary bg-surface px-3 py-2.5 text-body-sm"
              @input="rule.send_time = ($event.target as HTMLInputElement).value + ':00'"
            >
          </label>
          <label
            v-if="rule.rule_key === 'verified_not_submitted'"
            class="block space-y-1.5"
          >
            <span class="text-label-sm text-primary">Interval (hari)</span>
            <input
              v-model.number="rule.interval_days"
              type="number"
              min="1"
              max="30"
              class="w-full rounded-xl border border-secondary bg-surface px-3 py-2.5 text-body-sm"
            >
          </label>
        </div>

        <AppButton
          variant="ghost"
          size="sm"
          :loading="savingRuleId === rule.id"
          :disabled="savingRuleId === rule.id"
          @click="saveRule(rule)"
        >
          <Save
            class="h-4 w-4"
            :stroke-width="2"
          />
          Simpan aturan
        </AppButton>
      </article>
    </section>

    <!-- History -->
    <section
      v-else
      class="space-y-2"
    >
      <p
        v-if="!history.length"
        class="rounded-xl border border-dashed border-secondary/30 px-4 py-8 text-center text-body-sm text-on-surface-variant"
      >
        Belum ada pengumuman.
      </p>
      <article
        v-for="item in history"
        :key="item.id"
        class="rounded-xl border border-secondary/20 bg-surface px-4 py-3"
      >
        <div class="flex items-start justify-between gap-2">
          <h4 class="text-body-md font-semibold text-on-surface">
            {{ item.title }}
          </h4>
          <span class="shrink-0 rounded-lg bg-surface-container-low px-2 py-0.5 text-caption text-on-surface-variant">
            {{ sourceLabel(item) }}
          </span>
        </div>
        <p class="mt-1 line-clamp-2 text-body-sm text-on-surface-variant">
          {{ item.body || '—' }}
        </p>
        <p class="mt-2 text-caption text-outline">
          <template v-if="item.sent_at">
            Terkirim {{ new Date(item.sent_at).toLocaleString('id-ID') }}
          </template>
          <template v-else-if="item.scheduled_at">
            Dijadwalkan {{ new Date(item.scheduled_at).toLocaleString('id-ID') }}
          </template>
          <template v-else>
            Draft · {{ new Date(item.created_at).toLocaleString('id-ID') }}
          </template>
        </p>
        <div class="mt-3 flex justify-end">
          <button
            type="button"
            class="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-label-sm font-semibold text-error hover:bg-error-container hover:text-on-error-container transition-colors"
            @click="removeAnnouncement(item.id)"
          >
            <Trash2 class="h-4 w-4" />
            Hapus
          </button>
        </div>
      </article>
    </section>
  </div>
</template>
