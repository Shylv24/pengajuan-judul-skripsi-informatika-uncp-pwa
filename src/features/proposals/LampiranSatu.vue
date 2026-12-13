<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Printer, FileWarning } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'
import { getAcademicYearLabel, getProposal } from '@/lib/supabase/proposals'
import { getProfile } from '@/lib/supabase/profiles'
import { listReferences } from '@/lib/supabase/references'
import { listActiveFormFields } from '@/lib/supabase/formFields'
import { formatDate } from '@/lib/format'
import { CONCENTRATION_LABELS, type Concentration } from '@/lib/supabase/types'
import {
  buildLampiranSatuData,
  isLampiranSatuAvailable,
  type LampiranSatuData,
} from './lampiranSatu'
import { useAuthStore } from '@/stores/auth'
import { canViewProposal } from '@/lib/proposalAccess'

defineOptions({ name: 'LampiranSatu' })

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const id = route.params.id as string

const loading = ref(true)
const data = ref<LampiranSatuData | null>(null)
const available = ref(false)
const notFound = ref(false)
const accessDenied = ref(false)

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
    available.value = isLampiranSatuAvailable(proposal.status)
    if (!available.value) return
    const [student, references, fields, academicYearLabel] = await Promise.all([
      getProfile(proposal.student_id),
      listReferences(proposal.id),
      listActiveFormFields().catch(() => []),
      getAcademicYearLabel(proposal.academic_year_id).catch(() => ''),
    ])
    data.value = buildLampiranSatuData({
      proposal,
      student,
      references,
      fields,
      academicYearLabel,
    })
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
        class="flex min-h-11 items-center gap-1.5 rounded-lg px-2 py-1.5 text-body-sm text-on-surface-variant transition-colors hover:bg-surface-variant/60 hover:text-primary"
        @click="goBack"
      >
        <ArrowLeft
          class="h-5 w-5"
          :stroke-width="2"
        /> Kembali
      </button>
      <AppButton
        v-if="available && data"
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
        <div class="h-40 animate-pulse rounded-2xl border border-secondary/20 bg-surface" />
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
          Lampiran 1 tersedia setelah pengajuan dikirim.
        </p>
        <p class="max-w-sm text-body-sm text-on-surface-variant">
          Selesaikan dan kirim draf pengajuan terlebih dahulu untuk mencetak Formulir Pengusulan Tema.
        </p>
      </div>

      <template v-else-if="data">
        <!-- Cover sheet -->
        <article
          class="lampiran-sheet mb-8 rounded-2xl border border-outline-variant bg-white p-6 text-black sm:p-10"
          style="font-family: 'Times New Roman', Times, serif; color: black;"
        >
          <header class="mb-4 grid grid-cols-[6rem_1fr_6rem] items-center gap-4">
            <img src="/Uncplogo.png" alt="Logo UNCP" class="h-24 w-24 object-contain" />
            <div class="text-center leading-none tracking-wide">
              <p class="text-[16px] font-bold">UNIVERSITAS COKROAMINOTO PALOPO</p>
              <p class="text-[16px] font-bold">FAKULTAS TEKNIK KOMPUTER</p>
              <p class="text-[16px] font-bold">PROGRAM STUDI INFORMATIKA</p>
              <p class="mt-1 text-[11px] leading-none">
                Alamat: Jl. Latammacelling No. 19 Kampus 1 Gedung A Lantai II Kota Palopo 91913 – Sulawesi Selatan<br>
                Telepon (0471) 326223, Fax. (0471) 325055<br>
                Email: prodiinformatika@uncp.ac.id · Website: http://www.ftkom-uncp.ac.id
              </p>
            </div>
            <div></div> <!-- Spacer for perfect centering -->
          </header>
          <hr class="mb-[2px] border-black border-t-[3px]" />
          <hr class="mb-4 border-black border-t-[1px]" />

          <h1 class="mt-4 text-center text-[16px] font-bold uppercase tracking-wide">
            Formulir Pengusulan Tema Seminar/Skripsi
          </h1>
          <p class="mt-1 text-center text-[15px] font-bold">
            Tahun Akademik {{ data.academicYear }}
          </p>
          <p class="text-center text-[15px] font-bold">
            Program Studi Informatika
          </p>

          <table class="mb-4 mt-6 w-full text-[15px] leading-relaxed">
            <tbody>
              <tr class="align-top">
                <td class="w-[200px] py-0.5">Nama Mahasiswa</td>
                <td class="w-4 py-0.5">:</td>
                <td class="py-0.5">{{ data.studentName }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">NIM</td>
                <td class="py-0.5">:</td>
                <td class="py-0.5">{{ data.nim }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">NO. HP/WA</td>
                <td class="py-0.5">:</td>
                <td class="py-0.5">{{ data.phone }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">Status Mahasiswa</td>
                <td class="py-0.5">:</td>
                <td class="py-0.5">
                  <span class="mr-4">{{ mark(data.studentStatus === 'reguler') }} 1. Reguler</span>
                  <span>{{ mark(data.studentStatus === 'konversi') }} 2. Konversi</span>
                </td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">Konsentrasi Bidang</td>
                <td class="py-0.5">:</td>
                <td class="space-y-0.5 py-0.5">
                  <div v-for="(key, i) in concentrationKeys" :key="key">
                    {{ mark(data.concentration === key) }} {{ i + 1 }}. {{ CONCENTRATION_LABELS[key] }}
                  </div>
                </td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">Tahun Akademik**</td>
                <td class="py-0.5">:</td>
                <td class="py-0.5">{{ data.academicYear }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">Tahap Pengajuan Judul**</td>
                <td class="py-0.5">:</td>
                <td class="py-0.5">{{ data.submissionStage }}</td>
              </tr>
              <tr class="align-top">
                <td class="py-0.5">Tanggal**</td>
                <td class="py-0.5">:</td>
                <td class="py-0.5">
                  {{
                    data.approvedAt
                      ? formatDate(data.approvedAt)
                      : data.submittedAt
                        ? formatDate(data.submittedAt)
                        : '—'
                  }}
                </td>
              </tr>
            </tbody>
          </table>

          <section class="mt-4 mb-6 rounded border border-black p-2.5 text-[14px] leading-snug">
            <p class="mb-0.5 font-bold">CATATAN</p>
            <ol class="list-decimal space-y-0 pl-5">
              <li>Silahkan centang sesuai dengan data sebenarnya.</li>
              <li>Nama pembimbing diberikan oleh Ketua Program Studi setelah tema disetujui.</li>
              <li>Data pengajuan tema diketik.</li>
              <li>**Diisi oleh Ketua Program Studi</li>
            </ol>
          </section>

          <div class="mt-6 grid grid-cols-2 gap-6 text-center text-[15px] break-inside-avoid">
            <div>
              <p>Mengetahui,</p>
              <p>Ketua Program Studi,</p>
              <div class="h-16" />
              <p class="font-bold underline underline-offset-4 decoration-1">
                {{ data.kaprodiName }}
              </p>
              <p>NIDN. {{ data.kaprodiNidn }}</p>
            </div>
            <div>
              <p class="invisible">Mengetahui</p>
              <p>Mahasiswa,</p>
              <div class="h-16" />
              <p class="font-bold underline underline-offset-4 decoration-1">
                {{ data.studentName }}
              </p>
              <p>NIM. {{ data.nim }}</p>
            </div>
          </div>
        </article>

        <!-- Attachment content -->
        <article
          class="lampiran-sheet lampiran-page-break rounded-2xl border border-outline-variant bg-white p-6 text-black sm:p-10"
          style="font-family: 'Times New Roman', Times, serif; color: black;"
        >
          <h2 class="mb-6 text-center text-[16px] font-bold uppercase tracking-wide">
            Lampiran
          </h2>
          
          <table class="mb-8 w-full text-[15px] leading-relaxed">
            <tbody>
              <tr>
                <td class="w-[180px] py-1">Nama Mahasiswa</td>
                <td class="w-4 py-1">:</td>
                <td class="py-1">{{ data.studentName }}</td>
              </tr>
              <tr>
                <td class="py-1">NIM</td>
                <td class="py-1">:</td>
                <td class="py-1">{{ data.nim }}</td>
              </tr>
              <tr>
                <td class="py-1">Konsentrasi Bidang</td>
                <td class="py-1">:</td>
                <td class="py-1">{{ data.concentrationLabel }}</td>
              </tr>
            </tbody>
          </table>

          <section
            v-for="(section, index) in data.attachmentSections"
            :key="section.fieldKey"
            class="mb-6"
          >
            <h3 class="mb-2 text-[15px] font-bold">
              {{ index + 1 }}. {{ section.label }}
            </h3>
            <div class="whitespace-pre-line border border-black p-4 text-[15px] leading-relaxed text-justify">
              {{ section.body }}
            </div>
          </section>

          <section class="mb-6">
            <h3 class="mb-2 text-[15px] font-bold">
              {{ data.attachmentSections.length + 1 }}. Tema Pokok Penelitian
            </h3>
            <div class="border border-black p-4 text-[15px] leading-relaxed text-justify">
              {{ data.theme }}
            </div>
          </section>

          <section class="mb-6">
            <h3 class="mb-2 text-[15px] font-bold">
              {{ data.attachmentSections.length + 2 }}. Rencana Judul Penelitian
            </h3>
            <div class="border border-black p-4 text-[15px] font-bold leading-relaxed text-justify">
              {{ data.title }}
            </div>
          </section>

          <section>
            <h3 class="mb-2 text-[15px] font-bold">
              {{ data.attachmentSections.length + 3 }}. Referensi (Daftar Pustaka)
            </h3>
            <div class="border border-black p-4 text-[15px] leading-relaxed">
              <ol
                v-if="data.references.length"
                class="list-decimal space-y-2 pl-5"
              >
                <li
                  v-for="(cite, i) in data.references"
                  :key="i"
                  class="wrap-anywhere text-justify"
                >
                  {{ cite }}
                </li>
              </ol>
              <p v-else>—</p>
            </div>
          </section>
        </article>
      </template>
    </main>
  </div>
</template>
