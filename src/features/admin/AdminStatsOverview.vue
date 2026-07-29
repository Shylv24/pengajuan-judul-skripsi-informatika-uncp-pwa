<script setup lang="ts">
import { computed } from 'vue'
import {
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  Users,
  ClipboardCheck,
  TrendingUp,
} from 'lucide-vue-next'
import StatusChip from '@/components/StatusChip.vue'
import type { AdminDashboardStats } from '@/lib/supabase/adminStats'
import type { AdminTab } from './adminNav'

const props = defineProps<{
  stats: AdminDashboardStats | null
  loading: boolean
}>()

const emit = defineEmits<{ navigate: [AdminTab] }>()

const maxTrend = computed(() =>
  Math.max(1, ...(props.stats?.monthlyTrend.map((m) => m.count) ?? [1])),
)

/** Percent height inside the chart track (parent must have definite height). */
function trendBarPercent(count: number): number {
  if (count <= 0) return 0
  return Math.max(8, (count / maxTrend.value) * 100)
}
</script>

<template>
  <div class="space-y-6">
    <header>
      <h2 class="text-headline-lg text-primary text-balance">
        Statistik &amp; laporan
      </h2>
      <p class="mt-1 text-body-sm text-on-surface-variant">
        Pantau aktivitas pengajuan dan verifikasi mahasiswa secara ringkas.
      </p>
    </header>

    <div
      v-if="loading"
      class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div
        v-for="i in 4"
        :key="i"
        class="h-24 animate-pulse rounded-xl border border-secondary/20 bg-surface"
      />
    </div>

    <template v-else-if="stats">
      <!-- Mobile: stacked cards | Desktop: 4-col grid -->
      <section class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div
          class="flex items-center justify-between rounded-xl border border-secondary/25 bg-surface p-4"
        >
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Total pengajuan
            </p>
            <p class="mt-1 text-3xl font-bold leading-none text-primary">
              {{ stats.totalProposals }}
            </p>
          </div>
          <span class="flex h-11 w-11 items-center justify-center rounded-full bg-surface-container">
            <FileText
              class="h-5 w-5 text-primary"
              :stroke-width="1.75"
            />
          </span>
        </div>

        <div
          class="flex items-center justify-between rounded-xl border border-secondary/25 bg-surface p-4"
        >
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Disetujui
            </p>
            <p class="mt-1 text-3xl font-bold leading-none text-success">
              {{ stats.approved }}
            </p>
          </div>
          <span
            class="flex h-11 w-11 items-center justify-center rounded-full bg-secondary-container"
          >
            <CheckCircle2
              class="h-5 w-5 text-success"
              :stroke-width="1.75"
            />
          </span>
        </div>

        <div
          class="flex items-center justify-between rounded-xl border border-secondary/25 bg-surface p-4"
        >
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Ditolak
            </p>
            <p class="mt-1 text-3xl font-bold leading-none text-error">
              {{ stats.rejected }}
            </p>
          </div>
          <span class="flex h-11 w-11 items-center justify-center rounded-full bg-error-container">
            <XCircle
              class="h-5 w-5 text-error"
              :stroke-width="1.75"
            />
          </span>
        </div>

        <div
          class="flex items-center justify-between rounded-xl border border-secondary/25 bg-surface p-4"
        >
          <div>
            <p class="text-label-sm text-on-surface-variant">
              Menunggu review
            </p>
            <p class="mt-1 text-3xl font-bold leading-none text-tertiary-fixed-dim">
              {{ stats.pendingReview }}
            </p>
          </div>
          <span class="flex h-11 w-11 items-center justify-center rounded-full bg-tertiary-fixed/40">
            <Clock
              class="h-5 w-5 text-on-tertiary-container"
              :stroke-width="1.75"
            />
          </span>
        </div>
      </section>

      <!-- Secondary row: students + verification -->
      <section class="grid grid-cols-1 gap-3 md:grid-cols-3">
        <button
          type="button"
          class="rounded-xl border border-secondary/25 bg-surface p-4 text-left transition-colors hover:border-secondary/50"
          @click="emit('navigate', 'students')"
        >
          <div class="flex items-center gap-2 text-on-surface-variant">
            <Users
              class="h-4 w-4"
              :stroke-width="1.75"
            />
            <span class="text-label-sm">Mahasiswa terdaftar</span>
          </div>
          <p class="mt-2 text-2xl font-bold text-primary">
            {{ stats.totalStudents }}
          </p>
          <p class="mt-1 text-caption text-on-surface-variant">
            {{ stats.verifiedStudents }} sudah diverifikasi
          </p>
        </button>

        <button
          type="button"
          class="rounded-xl border border-secondary/25 bg-surface p-4 text-left transition-colors hover:border-secondary/50"
          @click="emit('navigate', 'verification')"
        >
          <div class="flex items-center gap-2 text-on-surface-variant">
            <ClipboardCheck
              class="h-4 w-4"
              :stroke-width="1.75"
            />
            <span class="text-label-sm">Antrian verifikasi</span>
          </div>
          <p class="mt-2 text-2xl font-bold text-primary">
            {{ stats.pendingVerification }}
          </p>
          <p class="mt-1 text-caption text-on-surface-variant">
            Menunggu pengecekan admin
          </p>
        </button>

        <div class="rounded-xl border border-secondary/25 bg-primary p-4 text-on-primary">
          <div class="flex items-center gap-2 opacity-90">
            <TrendingUp
              class="h-4 w-4"
              :stroke-width="1.75"
            />
            <span class="text-label-sm">Tingkat ditinjau</span>
          </div>
          <p class="mt-2 text-2xl font-bold">
            {{ stats.reviewedPercent }}%
          </p>
          <p class="mt-1 text-caption opacity-80">
            Dari {{ stats.submitted }} pengajuan terkirim
          </p>
        </div>
      </section>

      <!-- Charts row: desktop bento | mobile stacked -->
      <section class="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div class="rounded-xl border border-secondary/25 bg-surface p-4 lg:col-span-2">
          <h3 class="text-headline-md text-primary">
            Tren pengajuan (6 bulan)
          </h3>
          <div
            v-if="stats.monthlyTrend.length"
            class="mt-4 flex h-44 items-stretch gap-1.5 sm:gap-2"
            role="img"
            :aria-label="`Tren pengajuan 6 bulan. Puncak ${maxTrend} pengajuan.`"
          >
            <div
              v-for="(m, idx) in stats.monthlyTrend"
              :key="`${m.label}-${idx}`"
              class="flex min-w-0 flex-1 flex-col"
            >
              <div class="flex min-h-0 flex-1 flex-col justify-end">
                <div
                  class="relative w-full max-w-[2.75rem] self-center"
                  :style="{ height: m.count > 0 ? `${trendBarPercent(m.count)}%` : '3px' }"
                  :title="`${m.label}: ${m.count} pengajuan`"
                >
                  <span
                    class="absolute inset-x-0 -top-4 text-center text-[10px] font-semibold tabular-nums leading-none"
                    :class="m.count > 0 ? 'text-primary' : 'text-outline'"
                  >
                    {{ m.count }}
                  </span>
                  <div
                    class="h-full w-full rounded-t-md"
                    :class="m.count > 0 ? 'bg-primary' : 'bg-surface-container'"
                  />
                </div>
              </div>
              <span
                class="mt-2 shrink-0 truncate text-center text-[10px] font-medium text-on-surface-variant"
              >
                {{ m.label }}
              </span>
            </div>
          </div>
          <p
            v-else
            class="mt-4 text-body-sm text-on-surface-variant"
          >
            Belum ada data tren.
          </p>
        </div>

        <div class="rounded-xl border border-secondary/25 bg-surface p-4">
          <h3 class="text-headline-md text-primary">
            Konsentrasi riset
          </h3>
          <ul
            v-if="stats.concentrations.length"
            class="mt-4 space-y-3"
          >
            <li
              v-for="c in stats.concentrations"
              :key="c.key"
            >
              <div class="mb-1 flex justify-between text-label-sm">
                <span class="text-on-surface">{{ c.label }}</span>
                <span class="font-semibold text-primary">{{ c.percent }}%</span>
              </div>
              <div class="h-2 overflow-hidden rounded-full bg-surface-container">
                <div
                  class="h-full rounded-full bg-secondary"
                  :style="{ width: `${c.percent}%` }"
                />
              </div>
            </li>
          </ul>
          <p
            v-else
            class="mt-4 text-body-sm text-on-surface-variant"
          >
            Belum ada pengajuan.
          </p>
        </div>
      </section>

      <!-- Status peninjauan — tampil di semua lebar layar -->
      <section class="rounded-xl border border-secondary/25 bg-surface p-4">
        <h3 class="text-headline-md text-primary">
          Status peninjauan
        </h3>
        <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div class="mb-1 flex justify-between text-body-sm">
              <span>Telah ditinjau</span>
              <span class="text-label-sm text-on-surface-variant">{{ stats.reviewedPercent }}%</span>
            </div>
            <div class="h-2.5 overflow-hidden rounded-full bg-surface-container">
              <div
                class="h-full rounded-full bg-secondary"
                :style="{ width: `${stats.reviewedPercent}%` }"
              />
            </div>
          </div>
          <div>
            <div class="mb-1 flex justify-between text-body-sm">
              <span>Menunggu antrian</span>
              <span class="text-label-sm text-on-surface-variant">{{ stats.pendingPercent }}%</span>
            </div>
            <div class="h-2.5 overflow-hidden rounded-full bg-surface-container">
              <div
                class="h-full rounded-full bg-tertiary-fixed-dim"
                :style="{ width: `${stats.pendingPercent}%` }"
              />
            </div>
          </div>
        </div>
      </section>

      <section class="overflow-hidden rounded-xl border border-secondary/25 bg-surface">
        <div class="border-b border-secondary/20 px-4 py-3">
          <h3 class="text-headline-md text-primary">
            Aktivitas terbaru
          </h3>
        </div>

        <!-- Desktop table -->
        <div class="scrollbar-hide hidden overflow-x-auto lg:block">
          <table class="w-full text-left text-body-sm">
            <thead class="bg-surface-container-low text-label-sm text-on-surface-variant">
              <tr>
                <th class="px-4 py-3 font-medium">
                  Mahasiswa
                </th>
                <th class="px-4 py-3 font-medium">
                  Judul
                </th>
                <th class="px-4 py-3 font-medium">
                  Tanggal
                </th>
                <th class="px-4 py-3 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-outline-variant/40">
              <tr
                v-for="row in stats.recentActivity"
                :key="row.id"
                class="hover:bg-surface-container-lowest/80"
              >
                <td class="px-4 py-3 font-semibold text-primary">
                  {{ row.studentName }}
                </td>
                <td class="max-w-xs truncate px-4 py-3 text-on-surface-variant">
                  {{ row.title }}
                </td>
                <td class="px-4 py-3 text-on-surface-variant">
                  {{ row.date }}
                </td>
                <td class="px-4 py-3">
                  <StatusChip
                    :status="row.status"
                    size="sm"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Mobile list -->
        <ul class="divide-y divide-outline-variant/40 lg:hidden">
          <li
            v-for="row in stats.recentActivity"
            :key="row.id"
            class="flex items-center justify-between gap-3 px-4 py-3"
          >
            <div class="min-w-0">
              <p class="truncate font-semibold text-primary">
                {{ row.studentName }}
              </p>
              <p class="truncate text-caption text-on-surface-variant">
                {{ row.title }}
              </p>
              <p class="text-caption text-outline">
                {{ row.date }}
              </p>
            </div>
            <StatusChip
              :status="row.status"
              size="sm"
            />
          </li>
        </ul>

        <p
          v-if="!stats.recentActivity.length"
          class="px-4 py-8 text-center text-body-sm text-on-surface-variant"
        >
          Belum ada aktivitas pengajuan.
        </p>
      </section>
    </template>
  </div>
</template>
