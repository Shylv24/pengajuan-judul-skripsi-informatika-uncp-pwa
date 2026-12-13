<script setup lang="ts">
import { computed, onActivated, onDeactivated, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Lock,
  Download,
  LifeBuoy,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Smartphone,
  Bell,
  Palette,
} from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import ConfirmModal from '@/components/ConfirmModal.vue'
import GoogleAuthButton from '@/components/GoogleAuthButton.vue'
import AppToggle from '@/components/AppToggle.vue'
import ThemeModeSelect from '@/components/ThemeModeSelect.vue'
import ProfileChangePasswordModal from '@/features/profile/ProfileChangePasswordModal.vue'
import { useAuthStore } from '@/stores/auth'
import { usePwaStore } from '@/stores/pwa'
import { formatSupabaseError } from '@/lib/supabase/errors'
import { CONCENTRATION_LABELS, type UserRole } from '@/lib/supabase/types'
import { loginRouteNameForRole } from '@/lib/staffPortal'
import {
  disablePush,
  enablePush,
  isPushConfigured,
  isPushEnabled,
  isPushSupported,
} from '@/lib/push'

defineOptions({ name: 'ProfileView' })

const auth = useAuthStore()
const pwa = usePwaStore()
const router = useRouter()
const route = useRoute()
const { canOfferInstall, installed, iosGuide } = storeToRefs(pwa)

const navRole = computed<UserRole>(() => auth.role ?? 'student')

const roleLabel: Record<UserRole, string> = {
  student: 'Mahasiswa',
  kaprodi: 'Kepala Program Studi',
  admin: 'Administrator',
}

const initials = computed(() =>
  (auth.profile?.full_name || 'U')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join(''),
)

const showHelp = ref(false)
const linkBusy = ref(false)
const linkMsg = ref('')
const linkError = ref('')

// Push notifications
const pushSupported = isPushSupported() && isPushConfigured
const pushOn = ref(false)
const pushBusy = ref(false)
const pushError = ref('')

async function refreshPushState() {
  if (!pushSupported) return
  try {
    pushOn.value = await isPushEnabled()
  } catch {
    pushOn.value = false
  }
}

async function togglePush(next: boolean) {
  if (!auth.userId || pushBusy.value) return
  pushError.value = ''
  pushBusy.value = true
  try {
    if (next) await enablePush(auth.userId)
    else await disablePush()
    pushOn.value = next
  } catch (e) {
    pushError.value = formatSupabaseError(e)
    pushOn.value = await isPushEnabled().catch(() => false)
  } finally {
    pushBusy.value = false
  }
}

onMounted(() => {
  if (route.query.linked === '1') {
    linkMsg.value = 'Gmail berhasil dihubungkan. Anda bisa masuk dengan Google ke depannya.'
  }
  void refreshPushState()
})

onActivated(() => {
  void refreshPushState()
})

onDeactivated(() => {
  showChangePwd.value = false
  showLogout.value = false
  showHelp.value = false
})

async function linkGoogle() {
  linkError.value = ''
  linkMsg.value = ''
  linkBusy.value = true
  try {
    await auth.startGoogleLink()
  } catch (e) {
    linkError.value = formatSupabaseError(e)
    linkBusy.value = false
  }
}

// Change password — OTP-gated (ProfileChangePasswordModal)
const showChangePwd = ref(false)
const userEmail = computed(
  () => auth.session?.user.email ?? auth.profile?.email ?? '',
)

// Logout
const showLogout = ref(false)
const logoutBusy = ref(false)
async function doLogout() {
  if (logoutBusy.value) return
  logoutBusy.value = true
  try {
    const role = auth.role
    await auth.signOut()
    showLogout.value = false
    await router.push({ name: loginRouteNameForRole(role) })
  } finally {
    logoutBusy.value = false
  }
}

async function install() {
  if (iosGuide.value) {
    pwa.showPrompt()
    return
  }
  await pwa.promptInstall()
}
</script>

<template>
  <!-- Single root required for TabShell Transition mode="out-in" -->
  <div>
    <div class="space-y-5">
      <!-- Profile header -->
      <section
        class="flex items-center gap-4 rounded-2xl border border-outline-variant bg-surface p-4 sm:p-6"
      >
        <div
          class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary text-xl font-bold text-on-primary sm:h-16 sm:w-16"
          aria-hidden="true"
        >
          {{ initials }}
        </div>
        <div class="min-w-0">
          <h2 class="wrap-anywhere text-headline-md text-on-surface">
            {{ auth.profile?.full_name || '—' }}
          </h2>
          <p class="wrap-anywhere text-body-sm text-on-surface-variant">
            {{ auth.profile?.nim ? `NIM ${auth.profile.nim}` : auth.profile?.email }}
          </p>
          <span
            class="mt-2 inline-flex items-center gap-1 rounded-full border border-secondary/30 bg-surface-container-high px-3 py-1 text-label-sm text-on-surface"
          >
            <ShieldCheck
              class="h-3.5 w-3.5 text-secondary"
              :stroke-width="2"
            />
            {{ roleLabel[navRole] }}
          </span>
        </div>
      </section>

      <!-- Account details -->
      <section class="overflow-hidden rounded-2xl border border-secondary/30 bg-surface">
        <div class="flex flex-wrap items-center justify-between gap-x-4 px-4 py-3">
          <span class="text-body-sm text-on-surface-variant">Email</span>
          <span class="min-w-0 wrap-anywhere text-body-sm font-medium text-on-surface">{{ auth.profile?.email || '—' }}</span>
        </div>
        <template v-if="navRole === 'student'">
          <div class="flex flex-wrap items-center justify-between gap-x-4 border-t border-secondary/15 px-4 py-3">
            <span class="text-body-sm text-on-surface-variant">Gmail</span>
            <span class="min-w-0 wrap-anywhere text-body-sm font-medium text-on-surface">
              {{ auth.profile?.google_email || 'Belum terhubung' }}
            </span>
          </div>
          <div class="flex items-center justify-between border-t border-secondary/15 px-4 py-3">
            <span class="text-body-sm text-on-surface-variant">No. Telepon</span>
            <span class="text-body-sm font-medium text-on-surface">{{ auth.profile?.phone || '—' }}</span>
          </div>
          <div class="flex items-center justify-between border-t border-secondary/15 px-4 py-3">
            <span class="text-body-sm text-on-surface-variant">Angkatan</span>
            <span class="text-body-sm font-medium text-on-surface">
              {{ auth.profile?.cohort_year ?? '—' }}
            </span>
          </div>
          <div class="flex items-center justify-between border-t border-secondary/15 px-4 py-3">
            <span class="text-body-sm text-on-surface-variant">Konsentrasi</span>
            <span class="text-body-sm font-medium text-on-surface">
              {{ auth.profile?.concentration ? CONCENTRATION_LABELS[auth.profile.concentration] : '—' }}
            </span>
          </div>
          <div class="flex items-center justify-between border-t border-secondary/15 px-4 py-3">
            <span class="text-body-sm text-on-surface-variant">Semester</span>
            <span class="text-body-sm font-medium text-on-surface">
              {{ auth.profile?.current_semester ?? '—' }}
            </span>
          </div>
          <div class="flex items-center justify-between border-t border-secondary/15 px-4 py-3">
            <span class="text-body-sm text-on-surface-variant">Total SKS</span>
            <span class="text-body-sm font-medium text-on-surface">
              {{ auth.profile?.total_sks ?? '—' }}
            </span>
          </div>
        </template>
      </section>

      <p
        v-if="linkMsg"
        role="status"
        class="rounded-2xl border border-success/40 bg-secondary-container/40 px-4 py-3 text-body-sm font-medium text-on-secondary-container"
      >
        {{ linkMsg }}
      </p>

      <section
        v-if="navRole === 'student' && auth.canLinkGoogle"
        class="rounded-2xl border border-secondary/30 bg-surface p-4"
      >
        <p class="mb-3 text-body-sm text-on-surface-variant">
          Hubungkan Gmail agar bisa masuk tanpa kata sandi. Satu NIM hanya untuk satu Gmail.
        </p>
        <GoogleAuthButton
          label="Hubungkan Gmail"
          :loading="linkBusy"
          @click="linkGoogle"
        />
        <p
          v-if="linkError"
          class="mt-2 text-caption text-error"
          role="alert"
        >
          {{ linkError }}
        </p>
      </section>

      <!-- Appearance theme -->
      <section class="rounded-2xl border border-secondary/30 bg-surface p-4">
        <div class="mb-3 flex items-center gap-3">
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"
          >
            <Palette
              class="h-5 w-5"
              :stroke-width="2"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-body-md text-on-surface">
              Mode Tampilan
            </p>
            <p class="text-caption text-on-surface-variant">
              Default tema terang. Pilih tampilan yang paling nyaman.
            </p>
          </div>
        </div>
        <ThemeModeSelect />
      </section>

      <!-- Notifications -->
      <section
        v-if="pushSupported"
        class="rounded-2xl border border-secondary/30 bg-surface p-4"
      >
        <div class="flex items-center gap-3">
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary-container text-on-secondary-container"
          >
            <Bell
              class="h-5 w-5"
              :stroke-width="2"
            />
          </span>
          <div class="min-w-0 flex-1">
            <p class="text-body-md text-on-surface">
              Notifikasi Push
            </p>
            <p class="text-caption text-on-surface-variant">
              Terima kabar status pengajuan meski aplikasi tertutup.
            </p>
          </div>
          <AppToggle
            :model-value="pushOn"
            :disabled="pushBusy"
            aria-label="Aktifkan notifikasi push"
            class="shrink-0"
            @update:model-value="togglePush"
          />
        </div>
        <p
          v-if="pushError"
          class="mt-2 text-caption text-error"
          role="alert"
        >
          {{ pushError }}
        </p>
      </section>

      <!-- Settings menu -->
      <section class="overflow-hidden rounded-2xl border border-secondary/30 bg-surface">
        <button
          class="group flex w-full items-center justify-between px-4 py-4 transition-colors hover:bg-surface-variant/40"
          @click="showChangePwd = true"
        >
          <span class="flex items-center gap-3">
            <Lock
              class="h-5 w-5 text-secondary"
              :stroke-width="1.75"
            />
            <span class="text-body-md text-on-surface">Ganti Kata Sandi</span>
          </span>
          <ChevronRight
            class="h-5 w-5 text-outline-variant"
            :stroke-width="2"
          />
        </button>

        <button
          v-if="canOfferInstall"
          class="flex w-full items-center justify-between border-t border-secondary/15 px-4 py-4 transition-colors hover:bg-surface-variant/40"
          @click="install"
        >
          <span class="flex items-center gap-3">
            <Download
              class="h-5 w-5 text-secondary"
              :stroke-width="1.75"
            />
            <span class="text-body-md text-on-surface">
              {{ iosGuide ? 'Cara Pasang di Layar Utama' : 'Pasang Aplikasi' }}
            </span>
          </span>
          <ChevronRight
            class="h-5 w-5 text-outline-variant"
            :stroke-width="2"
          />
        </button>
        <div
          v-else-if="installed"
          class="flex items-center gap-3 border-t border-secondary/15 px-4 py-4 text-on-surface-variant"
        >
          <Smartphone
            class="h-5 w-5 text-secondary"
            :stroke-width="1.75"
          />
          <span class="text-body-md">Aplikasi sudah terpasang</span>
        </div>

        <button
          class="flex w-full items-center justify-between border-t border-secondary/15 px-4 py-4 transition-colors hover:bg-surface-variant/40"
          :aria-expanded="showHelp"
          @click="showHelp = !showHelp"
        >
          <span class="flex items-center gap-3">
            <LifeBuoy
              class="h-5 w-5 text-secondary"
              :stroke-width="1.75"
            />
            <span class="text-body-md text-on-surface">Bantuan</span>
          </span>
          <ChevronRight
            class="h-5 w-5 text-outline-variant transition-transform"
            :class="showHelp ? 'rotate-90' : ''"
            :stroke-width="2"
          />
        </button>
        <p
          v-if="showHelp"
          class="panel-enter border-t border-secondary/15 bg-surface-container-low/50 px-4 py-3 text-body-sm text-on-surface-variant"
        >
          Butuh bantuan? Hubungi admin Program Studi Informatika Universitas Cokroaminoto Palopo atau kirim email ke
          <span class="font-medium text-primary">informatika@uncp.ac.id</span>.
        </p>

        <button
          class="flex w-full items-center gap-3 border-t border-secondary/15 px-4 py-4 text-error transition-colors hover:bg-error-container/40"
          @click="showLogout = true"
        >
          <LogOut
            class="h-5 w-5"
            :stroke-width="1.75"
          />
          <span class="text-body-md font-medium">Keluar</span>
        </button>
      </section>

      <p class="text-center text-caption text-on-surface-variant/80">
        UNCP Skripsi · Versi 1.0
      </p>
    </div>

    <!-- Change password modal -->
    <ProfileChangePasswordModal
      v-model="showChangePwd"
      :email="userEmail"
    />

    <!-- Logout confirm -->
    <ConfirmModal
      :open="showLogout"
      title="Keluar dari akun?"
      confirm-label="Keluar"
      variant="danger"
      :loading="logoutBusy"
      @confirm="doLogout"
      @cancel="showLogout = false"
    >
      Anda akan keluar dari sesi ini dan kembali ke halaman masuk.
    </ConfirmModal>
  </div>
</template>
