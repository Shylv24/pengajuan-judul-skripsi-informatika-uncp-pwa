<script setup lang="ts">
import { computed } from 'vue'
import { GraduationCap } from 'lucide-vue-next'

/**
 * Desktop-only brand panel for auth screens (lg+). Hidden below lg — the
 * mobile/PWA experience keeps its centered-card layout untouched.
 * Theme-aware: dark-olive container in light mode, elevated surface in dark.
 *
 * Motion thesis (desktop, lightweight): the panel composes itself ONCE —
 * brand mark, subtitle and steps slide in with a short spring-like stagger,
 * while the LCP headline stays fully static. One tiny amber pulse lives on
 * the first step chip only. All transform/opacity; no blur, no large loops
 * (Lighthouse audit 2026-08-12/13: desktop 100).
 */
const props = withDefaults(
  defineProps<{
    title: string
    /** Word inside the title rendered in the amber accent color (color emphasis, not gradient). */
    accentWord?: string
    subtitle?: string
    steps?: { num: string; label: string }[]
    footer?: string
  }>(),
  { accentWord: '', subtitle: '', steps: () => [], footer: '' },
)

const titleParts = computed(() => {
  if (!props.accentWord) return null
  const idx = props.title.indexOf(props.accentWord)
  if (idx === -1) return null
  return {
    before: props.title.slice(0, idx),
    accent: props.accentWord,
    after: props.title.slice(idx + props.accentWord.length),
  }
})
</script>

<template>
  <aside
    class="auth-panel-texture relative hidden min-h-dvh flex-col justify-between overflow-hidden bg-primary-container p-14 xl:p-20 lg:flex dark:bg-surface-container-low"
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
      <!-- Brand mark (entrance 1) -->
      <div
        class="flex w-fit animate-auth-slide items-center gap-3"
        style="animation-delay: 0.05s"
      >
        <span
          class="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface/10 text-primary-fixed ring-1 ring-tertiary-fixed-dim/40 dark:text-on-surface"
        >
          <GraduationCap
            class="h-6 w-6"
            :stroke-width="1.5"
          />
        </span>
        <span class="text-headline-md font-bold tracking-tight text-primary-fixed dark:text-on-surface">
          UNCP Skripsi
        </span>
      </div>

      <!-- Value statement: headline static (LCP), accent rule + subtitle slide in -->
      <div class="max-w-xl">
        <span
          class="mb-6 block h-1.5 w-16 rounded-full bg-tertiary-fixed-dim"
          aria-hidden="true"
        />
        <h2 class="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-primary-fixed xl:text-5xl dark:text-on-surface">
          <template v-if="titleParts">
            {{ titleParts.before
            }}<span class="text-tertiary-fixed dark:text-tertiary">{{ titleParts.accent }}</span>{{ titleParts.after }}
          </template>
          <template v-else>{{ title }}</template>
        </h2>
        <p
          v-if="subtitle"
          class="mt-5 max-w-md animate-auth-slide text-body-md leading-relaxed text-primary-fixed/85 dark:text-on-surface-variant"
          style="animation-delay: 0.15s"
        >
          {{ subtitle }}
        </p>
      </div>

      <!-- Steps (entrance cascade, connecting spine, first chip pulses) -->
      <ol
        v-if="steps.length"
        class="relative flex flex-col gap-6"
      >
        <span
          class="absolute bottom-7 left-[19px] top-7 w-px bg-primary-fixed/20 dark:bg-on-surface/10"
          aria-hidden="true"
        />
        <li
          v-for="(step, i) in steps"
          :key="step.num"
          class="relative flex animate-auth-slide items-center gap-4"
          :style="{ animationDelay: `${0.25 + i * 0.1}s` }"
        >
          <span
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tertiary-fixed-dim text-body-sm font-bold text-on-tertiary-fixed"
            :class="i === 0 ? 'animate-auth-pulse' : 'ring-2 ring-tertiary-fixed-dim/25'"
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
      class="relative animate-auth-slide text-caption text-primary-fixed/70 dark:text-on-surface-variant/80"
      style="animation-delay: 0.6s"
    >
      {{ footer || 'Informatika · Universitas Cokroaminoto Palopo' }}
    </p>
  </aside>
</template>
