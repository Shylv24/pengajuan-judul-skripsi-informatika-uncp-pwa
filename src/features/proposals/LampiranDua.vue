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

const shortCodes = [
  { key: 'rpl', label: 'RPL' },
  { key: 'jaringan', label: 'JAR' },
  { key: 'desain_web', label: 'WEB' },
  { key: 'sig', label: 'SIG' },
  { key: 'multimedia', label: 'MUL' },
] as const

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
          Lampiran 2 tersedia setelah dosen pembimbing ditentukan.
        </p>
        <p class="max-w-sm text-body-sm text-on-surface-variant">
          Form Judul dapat dicetak begitu Kaprodi menyetujui judul dan Admin menetapkan dosen pembimbing.
        </p>
      </div>

      <article
        v-else-if="data"
        class="lampiran-sheet rounded-2xl border border-outline-variant bg-white p-6 text-on-surface sm:p-10"
        style="font-family: 'Times New Roman', Times, serif; color: black;"
      >
        <div class="mb-2 text-[14px] italic">
          Lampiran 2:
        </div>

        <header class="mb-4 grid grid-cols-[6rem_1fr_6rem] items-center gap-4">
          <img src="/Uncplogo.png" alt="Logo UNCP" class="h-24 w-24 object-contain" />
          <div class="text-center leading-none tracking-wide">
            <p class="text-[16px] font-bold">FORM JUDUL</p>
            <p class="text-[16px] font-bold">PROGRAM STUDI INFORMATIKA</p>
            <p class="text-[16px] font-bold">FAKULTAS TEKNIK KOMPUTER</p>
            <p class="text-[16px] font-bold">UNIVERSITAS COKROAMINOTO PALOPO</p>
          </div>
          <div></div> <!-- Spacer for perfect centering -->
        </header>
        <hr class="mb-[2px] border-black border-t-[3px]" />
        <hr class="mb-6 border-black border-t-[1px]" />

        <p class="mb-1 text-[15px]">Kepada Yth,</p>
        <p class="mb-4 text-[15px]">Ketua Program Studi Informatika</p>

        <p class="mb-1 text-[15px] font-bold">
          Konsentrasi:
          <template v-for="(code, index) in shortCodes" :key="code.key">
            <span :class="{ 'underline decoration-2': data.concentrationKey === code.key }">{{ code.label }}</span>
            <span v-if="index < shortCodes.length - 1">/</span>
          </template>
        </p>
        <p class="mb-6 text-[13px] italic text-black/70">
          Lingkari salah satu konsentrasi!
        </p>

        <p class="mb-4 text-[15px]">Yang bertanda tangan di bawah ini:</p>

        <table class="mb-10 w-full text-[15px] leading-relaxed">
          <tbody>
            <tr class="align-top">
              <td class="w-[160px] py-1">Nama</td>
              <td class="w-4 py-1">:</td>
              <td class="py-1">{{ data.studentName }}</td>
            </tr>
            <tr class="align-top">
              <td class="py-1">NIM</td>
              <td class="py-1">:</td>
              <td class="py-1">{{ data.nim }}</td>
            </tr>
            <tr class="align-top">
              <td class="py-1">No. HP</td>
              <td class="py-1">:</td>
              <td class="py-1">{{ data.phone }}</td>
            </tr>
            <tr class="align-top">
              <td class="py-1">Alamat E-mail</td>
              <td class="py-1">:</td>
              <td class="py-1">{{ data.email }}</td>
            </tr>
            <tr class="align-top">
              <td class="py-1">Tema</td>
              <td class="py-1">:</td>
              <td class="py-1">{{ data.theme }}</td>
            </tr>
            <tr class="align-top">
              <td class="py-1">Tempat Penelitian</td>
              <td class="py-1">:</td>
              <td class="py-1">{{ data.location }}</td>
            </tr>
            <tr class="align-top">
              <td class="py-1">Judul Penelitian</td>
              <td class="py-1">:</td>
              <td class="py-1 text-justify">{{ data.title }}</td>
            </tr>
          </tbody>
        </table>

        <div class="mb-10 flex justify-end text-[15px]">
          <div class="w-[280px]">
            <p>Palopo, {{ data.approvedAt ? formatDate(data.approvedAt) : today }}</p>
            <p class="mb-20">Mahasiswa,</p>
            <p class="font-bold underline underline-offset-4 decoration-1">{{ data.studentName }}</p>
          </div>
        </div>

        <div class="flex justify-between text-[15px]">
          <div class="w-[280px]">
            <p class="mb-20">Pembimbing I,</p>
            <p class="font-bold">
              <span v-if="data.supervisor1" class="underline underline-offset-4 decoration-1">{{ data.supervisor1 }}</span>
              <span v-else class="font-normal italic text-black/60">(Dosen pembimbing belum ditentukan)</span>
            </p>
          </div>
          <div class="w-[280px]">
            <p class="mb-20">Pembimbing II,</p>
            <p class="font-bold">
              <span v-if="data.supervisor2" class="underline underline-offset-4 decoration-1">{{ data.supervisor2 }}</span>
              <span v-else class="font-normal italic text-black/60">(Dosen pembimbing belum ditentukan)</span>
            </p>
          </div>
        </div>
      </article>
    </main>
  </div>
</template>
