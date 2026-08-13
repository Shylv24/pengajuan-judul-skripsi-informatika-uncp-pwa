<script setup lang="ts">
import { GraduationCap } from 'lucide-vue-next'

/**
 * Desktop-only brand panel for auth screens (lg+). Hidden below lg — the
 * mobile/PWA experience keeps its centered-card layout untouched.
 * Theme-aware: dark-olive container in light mode, elevated surface in dark.
 *
 * Performance (web-quality performance skill): decoration is static
 * radial-gradients only — NO filter/blur layers and NO infinite animations,
 * so the page paints once and the main thread stays idle (Speed Index / LCP
 * friendly). The only motion on this surface is interaction feedback.
 */
withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    steps?: { num: string; label: string }[]
    footer?: string
  }>(),
  { subtitle: '', steps: () => [], footer: '' },
)
</script>

<template>
  <aside
    class="relative hidden min-h-dvh flex-col justify-between overflow-hidden bg-primary-container p-12 xl:p-16 lg:flex dark:bg-surface-container-low"
  >
    <!-- Static ambient decoration: radial gradients (no blur, no animation) -->
    <div
      class="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div
        class="absolute -left-32 -top-40 h-[26rem] w-[26rem] rounded-full"
        style="background: radial-gradient(circle, rgba(251, 188, 0, 0.16) 0%, transparent 70%)"
      />
      <div
        class="absolute -bottom-48 -right-32 h-[30rem] w-[30rem] rounded-full"
        style="background: radial-gradient(circle, rgba(158, 214, 138, 0.14) 0%, transparent 70%)"
      />
      <GraduationCap
        class="absolute -right-16 bottom-16 h-[26rem] w-[26rem] rotate-12 text-primary-fixed/10 dark:text-on-surface/5"
        :stroke-width="1"
        aria-hidden="true"
      />
    </div>

    <div class="relative flex flex-col gap-16">
      <!-- Brand mark -->
      <div class="flex w-fit items-center gap-3">
        <span
          class="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface/10 text-primary-fixed ring-1 ring-surface/15 dark:text-on-surface"
        >
          <GraduationCap
            class="h-6 w-6"
            :stroke-width="1.75"
          />
        </span>
        <span class="text-headline-md font-bold tracking-tight text-primary-fixed dark:text-on-surface">
          UNCP Skripsi
        </span>
      </div>

      <!-- Value statement (LCP-friendly: visible immediately, no entrance animation) -->
      <div class="max-w-lg">
        <h2 class="text-balance text-4xl font-extrabold leading-tight tracking-tight text-primary-fixed xl:text-5xl dark:text-on-surface">
          {{ title }}
        </h2>
        <p
          v-if="subtitle"
          class="mt-4 max-w-md text-body-md leading-relaxed text-primary-fixed/85 dark:text-on-surface-variant"
        >
          {{ subtitle }}
        </p>
      </div>

      <!-- Steps -->
      <ol
        v-if="steps.length"
        class="flex flex-col gap-5"
      >
        <li
          v-for="step in steps"
          :key="step.num"
          class="flex items-center gap-4"
        >
          <span
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tertiary-fixed-dim text-label-sm font-bold text-on-tertiary-fixed"
          >
            {{ step.num }}
          </span>
          <span class="text-body-sm font-medium text-primary-fixed/90 dark:text-on-surface-variant">
            {{ step.label }}
          </span>
        </li>
      </ol>
    </div>

    <p class="relative text-caption text-primary-fixed/70 dark:text-on-surface-variant/80">
      {{ footer || 'Informatika · Universitas Cokroaminoto Palopo' }}
    </p>
  </aside>
</template>
