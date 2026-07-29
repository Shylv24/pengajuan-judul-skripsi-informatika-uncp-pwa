<script setup lang="ts">
import { useRouter } from 'vue-router'
import { SearchX } from 'lucide-vue-next'
import AppButton from '@/components/AppButton.vue'

const router = useRouter()
</script>

<template>
  <div
    class="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 text-center"
  >
    <div
      class="mb-4 flex h-16 w-16 animate-pop items-center justify-center rounded-2xl bg-surface-container-high text-secondary"
    >
      <SearchX
        class="h-8 w-8"
        :stroke-width="1.75"
      />
    </div>
    <p class="text-4xl font-bold text-primary">
      404
    </p>
    <p class="mt-2 text-body-sm text-on-surface-variant">
      Halaman yang Anda cari tidak ditemukan.
    </p>
    <AppButton
      class="mt-6"
      @click="router.push('/beranda')"
    >
      Kembali ke Beranda
    </AppButton>
  </div>
</template>
