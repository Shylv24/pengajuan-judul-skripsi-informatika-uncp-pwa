<script setup lang="ts">
import { GraduationCap } from 'lucide-vue-next'

/**
 * Desktop-only brand panel for auth screens (lg+). Hidden below lg — the
 * mobile/PWA experience keeps its centered-card layout untouched.
 * Theme-aware: dark-olive container in light mode, elevated surface in dark.
 *
 * Motion thesis: the panel composes itself — brand mark, headline, steps and
 * footer rise in a staggered arc while ambient blobs drift and the watermark
 * slowly turns. All transform/opacity (GPU); global reduced-motion override
 * in style.css neutralises everything.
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
    <!-- Ambient decoration: warm radial glows drifting slowly (GPU-only) -->
    <div
      class="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div class="absolute -left-24 -top-32 h-96 w-96 animate-auth-drift-a rounded-full bg-tertiary-fixed-dim/15 blur-3xl will-change-transform" />
      <div
        class="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] animate-auth-drift-b rounded-full bg-secondary-fixed-dim/15 blur-3xl will-change-transform"
        style="animation-delay: -8s"
      />
      <GraduationCap
        class="absolute -right-16 bottom-16 h-[26rem] w-[26rem] animate-auth-watermark rotate-12 text-primary-fixed/10 will-change-transform dark:text-on-surface/5"
        :stroke-width="1"
        aria-hidden="true"
      />
    </div>

    <div class="relative flex flex-col gap-16">
      <!-- Brand mark (focal entry 1) -->
      <div class="relative w-fit animate-fade-in-up">
        <span
          class="absolute inset-0 animate-ring rounded-2xl border-2 border-primary-fixed/25 dark:border-on-surface/15"
          aria-hidden="true"
        />
        <div class="flex items-center gap-3">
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
      </div>

      <!-- Value statement (focal entry 2) -->
      <div
        class="max-w-lg animate-fade-in-up"
        style="animation-delay: 0.18s"
      >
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

      <!-- Steps (focal entry 3 — list rises as a list) -->
      <ol
        v-if="steps.length"
        class="flex flex-col gap-5"
      >
        <li
          v-for="(step, i) in steps"
          :key="step.num"
          class="flex animate-fade-in-up items-center gap-4"
          :style="{ animationDelay: `${0.32 + i * 0.09}s` }"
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

    <p
      class="relative animate-fade-in-up text-caption text-primary-fixed/70 dark:text-on-surface-variant/80"
      style="animation-delay: 0.7s"
    >
      {{ footer || 'Informatika · Universitas Cokroaminoto Palopo' }}
    </p>
  </aside>
</template>
