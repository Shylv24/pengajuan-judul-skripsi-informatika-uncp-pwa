<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Printer, FileWarning } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { getAcademicYearLabel, getProposal } from '@/lib/supabase/proposals'
import { getProfile } from '@/lib/supabase/profiles'
import { listSupervisors } from '@/lib/supabase/supervisors'
import { formatDate } from '@/lib/format'
import { buildLampiranData, isLampiranAvailable, type LampiranData } from './lampiran'

defineOptions({ name: 'LampiranDua' })

const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const loading = ref(true)
const data = ref<LampiranData | null>(null)
const available = ref(false)
const notFound = ref(false)

const today = computed(() => formatDate(new Date().toISOString()))

async function load() {
  loading.value = true
  try {
    const proposal = await getProposal(id)
    if (!proposal) {
      notFound.value = true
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

onMounted(load)
</script>

<template>
  <div class="min-h-dvh bg-surface-container-low">
    <!-- Action bar (hidden when printing) -->
    <header
      class="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-outline-variant bg-surface px-4 py-3"
    >
      <button
        type="button"
        class="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-body-sm text-on-surface-variant transition-colors hover:bg-surface-variant/60 hover:text-primary"
        @click="goBack"
      >
        <ArrowLeft class="h-5 w-5" :stroke-width="2" /> Kembali
      </button>
      <AppButton v-if="available" size="sm" @click="print">
        <Printer class="h-4 w-4" :stroke-width="2" /> Cetak / Simpan PDF
      </AppButton>
    </header>

    <main class="mx-auto max-w-3xl px-4 py-6">
      <div v-if="loading" class="space-y-4">
        <div class="h-32 animate-pulse rounded-2xl border border-secondary/20 bg-surface" />
        <div class="h-64 animate-pulse rounded-2xl border border-secondary/20 bg-surface" />
      </div>

      <div
        v-else-if="notFound"
        class="no-print flex flex-col items-center gap-3 rounded-2xl border border-dashed border-secondary/40 bg-surface py-14 text-center"
      >
        <FileWarning class="h-10 w-10 text-on-surface-variant" :stroke-width="1.75" />
        <p class="text-body-md text-on-surface">Pengajuan tidak ditemukan.</p>
      </div>

      <div
        v-else-if="!available"
        class="no-print flex flex-col items-center gap-3 rounded-2xl border border-tertiary-container/30 bg-tertiary-fixed-dim/10 py-14 text-center"
      >
        <FileWarning class="h-10 w-10 text-on-tertiary-container" :stroke-width="1.75" />
        <p class="text-body-md text-on-surface">Lampiran 2 tersedia setelah pengajuan disetujui.</p>
        <p class="max-w-sm text-body-sm text-on-surface-variant">
          Form Judul dapat dicetak begitu Kaprodi menyetujui judul dan menetapkan pembimbing.
        </p>
      </div>

      <!-- Printable sheet -->
      <article
        v-else-if="data"
        class="lampiran-sheet rounded-2xl border border-outline-variant bg-white p-6 text-on-surface sm:p-10"
      >
        <div class="mb-6 border-b-2 border-primary pb-4 text-center">
          <p class="text-label-sm tracking-wide text-on-surface-variant">
            UNIVERSITAS COKROAMINOTO PALOPO
          </p>
          <p class="text-label-sm tracking-wide text-on-surface-variant">
            PROGRAM STUDI INFORMATIKA
          </p>
          <h1 class="mt-3 text-headline-md font-bold text-primary">
            Formulir Pengajuan Judul Skripsi
          </h1>
          <p class="text-caption text-on-surface-variant">Lampiran 2 — Form Judul</p>
        </div>

        <section class="mb-6">
          <h2 class="mb-2 text-body-md font-semibold text-primary">A. Identitas Mahasiswa</h2>
          <table class="w-full text-body-sm">
            <tbody>
              <tr class="align-top">
                <td class="w-40 py-1 text-on-surface-variant">Nama</td>
                <td class="py-1 font-medium">: {{ data.studentName }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">NIM</td>
                <td class="py-1 font-medium">: {{ data.nim }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">Konsentrasi</td>
                <td class="py-1 font-medium">: {{ data.concentration }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">No. Handphone</td>
                <td class="py-1 font-medium">: {{ data.phone }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">Tahun Akademik</td>
                <td class="py-1 font-medium">: {{ data.academicYear }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="mb-6">
          <h2 class="mb-2 text-body-md font-semibold text-primary">B. Usulan Judul</h2>
          <table class="w-full text-body-sm">
            <tbody>
              <tr class="align-top">
                <td class="w-40 py-1 text-on-surface-variant">Judul Disetujui</td>
                <td class="py-1 font-semibold">: {{ data.title }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">Tema Penelitian</td>
                <td class="py-1 font-medium">: {{ data.theme }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">Lokasi Penelitian</td>
                <td class="py-1 font-medium">: {{ data.location }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">Tahap</td>
                <td class="py-1 font-medium">: {{ data.stage }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section class="mb-8">
          <h2 class="mb-2 text-body-md font-semibold text-primary">C. Dosen Pembimbing</h2>
          <table class="w-full text-body-sm">
            <tbody>
              <tr class="align-top">
                <td class="w-40 py-1 text-on-surface-variant">Pembimbing I</td>
                <td class="py-1 font-medium">: {{ data.supervisor1 }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-1 text-on-surface-variant">Pembimbing II</td>
                <td class="py-1 font-medium">: {{ data.supervisor2 }}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <div class="mt-10 flex justify-end">
          <div class="text-center text-body-sm">
            <p>Palopo, {{ data.approvedAt ? formatDate(data.approvedAt) : today }}</p>
            <p class="mb-16 mt-1">Kepala Program Studi Informatika</p>
            <p class="font-semibold underline">Kaprodi Informatika</p>
          </div>
        </div>
      </article>
    </main>
  </div>
</template>
