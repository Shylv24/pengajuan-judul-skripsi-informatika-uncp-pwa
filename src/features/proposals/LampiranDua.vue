<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Printer, FileWarning } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { getAcademicYearLabel, getProposal } from '@/lib/supabase/proposals'
import { getProfile } from '@/lib/supabase/profiles'
import { listSupervisors } from '@/lib/supabase/supervisors'
import { formatDate } from '@/lib/format'
import { CONCENTRATION_LABELS, type Concentration } from '@/lib/supabase/types'
import { buildLampiranData, isLampiranAvailable, type LampiranData } from './lampiran'
import { useAuthStore } from '@/stores/auth'
import { canViewProposal } from '@/lib/proposalAccess'

defineOptions({ name: 'LampiranDua' })

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const id = route.params.id as string

const loading = ref(true)
const data = ref<LampiranData | null>(null)
const available = ref(false)
const notFound = ref(false)
const accessDenied = ref(false)

const today = computed(() => formatDate(new Date().toISOString()))
const concentrationKeys = Object.keys(CONCENTRATION_LABELS) as Concentration[]

async function load() {
  loading.value = true
  try {
    const proposal = await getProposal(id)
    if (!proposal) {
      notFound.value = true
      return
    }
    if (!canViewProposal(proposal, auth.userId, auth.role)) {
      accessDenied.value = true
      return
    }
    available.value = isLampiranAvailable(proposal.status)
    const [student, supervisors, academicYearLabel] = await Promise.all([
      getProfile(proposal.student_id),
      listSupervisors(false),
      getAcademicYearLabel(proposal.academic_year_id).catch(() => ''),
    ])
    data.value = buildLampiranData({ proposal, student, supervisors, academicYearLabel })
  } catch {
    notFound.value = true
  } finally {
    loading.value = false
  }
}

function print() {
  window.print()
}

function goBack() {
  if (window.history.length > 1) router.back()
  else router.push({ name: 'home-redirect' })
}

function mark(active: boolean): string {
  return active ? '☑' : '☐'
}

onMounted(load)
</script>

<template>
  <div class="min-h-dvh bg-surface-container-low">
    <header
      class="no-print sticky top-0 z-30 shrink-0 flex items-center justify-between gap-3 border-b border-outline-variant bg-surface px-4 py-3 shadow-sm"
    >
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-body-sm text-on-surface-variant transition-colors hover:bg-surface-variant/60 hover:text-primary"
        @click="goBack"
      >
        <ArrowLeft
          class="h-5 w-5"
          :stroke-width="2"
        /> Kembali
      </button>
      <AppButton
        v-if="available"
        size="sm"
        @click="print"
      >
        <Printer
          class="h-4 w-4"
          :stroke-width="2"
        /> Cetak / Simpan PDF
      </AppButton>
    </header>

    <main class="mx-auto max-w-3xl px-4 py-6">
      <div
        v-if="loading"
        class="space-y-4"
      >
        <div class="h-32 animate-pulse rounded-2xl border border-secondary/20 bg-surface" />
        <div class="h-64 animate-pulse rounded-2xl border border-secondary/20 bg-surface" />
      </div>

      <div
        v-else-if="accessDenied"
        class="no-print flex flex-col items-center gap-3 rounded-2xl border border-dashed border-secondary/40 bg-surface py-14 text-center"
      >
        <FileWarning
          class="h-10 w-10 text-on-surface-variant"
          :stroke-width="1.75"
        />
        <p class="text-body-md text-on-surface">
          Anda tidak memiliki akses ke lampiran ini.
        </p>
      </div>

      <div
        v-else-if="notFound"
        class="no-print flex flex-col items-center gap-3 rounded-2xl border border-dashed border-secondary/40 bg-surface py-14 text-center"
      >
        <FileWarning
          class="h-10 w-10 text-on-surface-variant"
          :stroke-width="1.75"
        />
        <p class="text-body-md text-on-surface">
          Pengajuan tidak ditemukan.
        </p>
      </div>

      <div
        v-else-if="!available"
        class="no-print flex flex-col items-center gap-3 rounded-2xl border border-tertiary-container/30 bg-tertiary-fixed-dim/10 py-14 text-center"
      >
        <FileWarning
          class="h-10 w-10 text-on-tertiary-container"
          :stroke-width="1.75"
        />
        <p class="text-body-md text-on-surface">
          Lampiran 2 tersedia setelah pengajuan disetujui.
        </p>
        <p class="max-w-sm text-body-sm text-on-surface-variant">
          Form Judul dapat dicetak begitu Kaprodi menyetujui judul dan menetapkan pembimbing.
        </p>
      </div>

      <article
        v-else-if="data"
        class="lampiran-sheet rounded-2xl border border-outline-variant bg-white p-6 text-on-surface sm:p-10"
      >
        <header class="mb-6 border-b border-primary pb-3 text-center text-sm leading-snug">
          <p class="font-semibold tracking-wide">
            FORM JUDUL
          </p>
          <p class="mt-1 font-semibold">
            PROGRAM STUDI INFORMATIKA
          </p>
          <p class="font-semibold">
            FAKULTAS TEKNIK KOMPUTER
          </p>
          <p class="font-semibold">
            UNIVERSITAS COKROAMINOTO PALOPO
          </p>
        </header>

        <p class="mb-1 text-sm">
          Kepada Yth,
        </p>
        <p class="mb-4 text-sm font-semibold">
          Ketua Program Studi Informatika
        </p>

        <p class="mb-2 text-sm font-medium">
          Konsentrasi: RPL/JAR/WEB/SIG/MUL
        </p>
        <p class="mb-1 text-xs text-on-surface-variant">
          Centang salah satu konsentrasi!
        </p>
        <div class="mb-5 grid gap-1 text-sm sm:grid-cols-2">
          <div
            v-for="(key, i) in concentrationKeys"
            :key="key"
          >
            {{ mark(data.concentrationKey === key) }}
            {{ i + 1 }}. {{ CONCENTRATION_LABELS[key] }}
          </div>
        </div>

        <p class="mb-3 text-sm">
          Yang bertanda tangan di bawah ini:
        </p>
        <table class="mb-6 w-full text-sm">
          <tbody>
            <tr class="align-top">
              <td class="w-40 py-1.5">
                Nama
              </td>
              <td class="py-1.5">
                : {{ data.studentName }}
              </td>
            </tr>
            <tr class="align-top">
              <td class="py-1.5">
                NIM
              </td>
              <td class="py-1.5">
                : {{ data.nim }}
              </td>
            </tr>
            <tr class="align-top">
              <td class="py-1.5">
                No. HP
              </td>
              <td class="py-1.5">
                : {{ data.phone }}
              </td>
            </tr>
            <tr class="align-top">
              <td class="py-1.5">
                Alamat E-mail
              </td>
              <td class="py-1.5">
                : {{ data.email }}
              </td>
            </tr>
            <tr class="align-top">
              <td class="py-1.5">
                Tema
              </td>
              <td class="py-1.5">
                : {{ data.theme }}
              </td>
            </tr>
            <tr class="align-top">
              <td class="py-1.5">
                Tempat Penelitian
              </td>
              <td class="py-1.5">
                : {{ data.location }}
              </td>
            </tr>
            <tr class="align-top">
              <td class="py-1.5">
                Judul Penelitian
              </td>
              <td class="py-1.5 font-semibold">
                : {{ data.title }}
              </td>
            </tr>
          </tbody>
        </table>

        <div class="mt-10 grid grid-cols-1 gap-8 text-center text-sm sm:grid-cols-3">
          <div>
            <p class="mb-16">
              Pembimbing I,
            </p>
            <p class="font-semibold underline">
              {{ data.supervisor1 }}
            </p>
          </div>
          <div>
            <p>Palopo, {{ data.approvedAt ? formatDate(data.approvedAt) : today }}</p>
            <p class="mb-16 mt-1">
              Mahasiswa,
            </p>
            <p class="font-semibold underline">
              {{ data.studentName }}
            </p>
            <p>NIM. {{ data.nim }}</p>
          </div>
          <div>
            <p class="mb-16">
              Pembimbing II,
            </p>
            <p class="font-semibold underline">
              {{ data.supervisor2 }}
            </p>
          </div>
        </div>
      </article>
    </main>
  </div>
</template>
