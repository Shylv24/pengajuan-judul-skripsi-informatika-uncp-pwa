<script setup lang="ts">
import { FileText, GraduationCap, ScanLine } from 'lucide-vue-next'

defineProps<{
  title: string
  description: string
}>()
</script>

<template>
  <main class="auth-screen student-auth">
    <header class="student-auth-intro">
      <div class="student-auth-intro-content">
        <div class="flex items-center gap-3">
          <span class="student-auth-mark flex size-10 shrink-0 items-center justify-center rounded-xl lg:size-12">
            <GraduationCap
              class="size-6"
              :stroke-width="1.6"
              aria-hidden="true"
            />
          </span>
          <div class="min-w-0">
            <p class="text-body-md font-bold leading-tight">
              UNCP Skripsi
            </p>
            <p class="student-auth-institution mt-1 text-caption leading-tight">
              Informatika · Universitas Cokroaminoto Palopo
            </p>
          </div>
        </div>

        <div class="student-auth-message">
          <p class="student-auth-headline text-balance font-extrabold">
            Judul skripsi, dari draf hingga <span>keputusan.</span>
          </p>
          <p class="student-auth-tagline mt-2 max-w-[40ch] text-sm leading-relaxed lg:mt-5 lg:text-body-md">
            Simpan draf, pantau tinjauan Kaprodi, dan cetak Form Judul setelah pembimbing ditetapkan.
          </p>
        </div>

        <div
          class="proposal-illustration"
          aria-hidden="true"
        >
          <div class="proposal-sheet proposal-sheet--back">
            <div class="proposal-sheet-ruling" />
          </div>
          <div class="proposal-sheet proposal-sheet--front">
            <div class="flex items-center gap-3 border-b border-outline-variant pb-3">
              <span class="flex size-8 items-center justify-center rounded-md bg-primary text-on-primary">
                <FileText
                  class="size-4"
                  :stroke-width="1.6"
                />
              </span>
              <span class="text-xs font-semibold leading-tight">Program Studi Informatika</span>
            </div>
            <div class="proposal-sheet-title">
              Pengajuan Judul Skripsi
            </div>
            <div class="proposal-sheet-fields">
              <div />
              <div />
              <div />
            </div>
          </div>
          <div class="proposal-review flex items-center gap-2.5 rounded-xl bg-tertiary-fixed-dim px-3.5 py-2.5 text-sm font-bold text-on-tertiary-fixed">
            <ScanLine
              class="size-[1.125rem] shrink-0"
              :stroke-width="1.8"
            />
            Sedang ditinjau Kaprodi
          </div>
        </div>
      </div>
    </header>

    <section
      class="student-auth-area"
      aria-labelledby="student-auth-title"
    >
      <div class="w-full min-w-0 max-w-[460px]">
        <div class="mb-5 border-b border-outline-variant pb-4 lg:mb-6 lg:pb-5">
          <h1
            id="student-auth-title"
            class="text-2xl font-extrabold tracking-tight text-primary lg:text-3xl"
          >
            {{ title }}
          </h1>
          <p class="mt-1.5 text-sm leading-relaxed text-on-surface-variant">
            {{ description }}
          </p>
        </div>
        <slot />
      </div>
    </section>
  </main>
</template>

<style scoped>
.student-auth {
  min-height: 100dvh;
  background: var(--color-surface);
}

.student-auth-intro {
  border-bottom: 1px solid var(--color-outline-variant);
  background: var(--color-background);
  color: var(--color-primary);
  padding: clamp(1rem, 4vw, 2rem) clamp(1rem, 5vw, 2rem);
}

.student-auth-intro-content {
  width: 100%;
  max-width: 460px;
  margin-inline: auto;
}

.student-auth-mark {
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.student-auth-institution,
.student-auth-tagline {
  color: var(--color-on-surface-variant);
}

.student-auth-message {
  margin-top: clamp(1rem, 4vw, 2rem);
}

.student-auth-headline {
  max-width: 20ch;
  font-size: clamp(1.55rem, 6.5vw, 2.25rem);
  letter-spacing: -0.035em;
  line-height: 1.08;
}

.student-auth-area {
  display: flex;
  justify-content: center;
  padding: clamp(1.25rem, 5vw, 2rem) clamp(1rem, 5vw, 2rem) 2rem;
}

.proposal-illustration {
  display: none;
}

@media (min-width: 1024px) {
  .student-auth {
    display: grid;
    grid-template-columns: minmax(0, 56fr) minmax(0, 44fr);
  }

  .student-auth-intro {
    display: grid;
    min-height: 100dvh;
    align-items: center;
    border: 0;
    background: var(--color-primary-container);
    color: var(--color-primary-fixed);
    padding: clamp(2rem, 6vh, 4rem) clamp(2.5rem, 6vw, 7rem);
  }

  html.dark .student-auth-intro {
    background: color-mix(in srgb, var(--color-primary-container) 38%, var(--color-background));
  }

  .student-auth-intro-content {
    max-width: 42rem;
  }

  .student-auth-mark {
    border: 1px solid color-mix(in srgb, currentColor 42%, transparent);
    background: color-mix(in srgb, currentColor 8%, transparent);
    color: var(--color-primary-fixed);
  }

  .student-auth-institution,
  .student-auth-tagline {
    color: var(--color-primary-fixed);
  }

  .student-auth-message {
    margin-top: clamp(2rem, 7vh, 5rem);
  }

  .student-auth-headline {
    max-width: 14ch;
    font-size: clamp(2.85rem, 4.35vw, 5rem);
  }

  .student-auth-headline span {
    color: var(--color-tertiary-fixed);
  }

  .student-auth-area {
    align-items: center;
    padding: 2.5rem clamp(2rem, 4vw, 4.5rem);
  }

  .proposal-illustration {
    position: relative;
    isolation: isolate;
    display: block;
    width: 100%;
    max-width: 29rem;
    aspect-ratio: 1.79;
    margin-top: clamp(1.5rem, 4vh, 3rem);
  }

  .proposal-sheet {
    position: absolute;
    width: 68%;
    height: 79%;
    border-radius: 0.55rem;
  }

  .proposal-sheet--back {
    top: 8%;
    left: 21%;
    display: flex;
    justify-content: flex-end;
    padding: 1rem 0.8rem;
    background: var(--color-primary-fixed-dim);
    transform: rotate(8deg);
  }

  .proposal-sheet-ruling {
    width: 14%;
    border-inline-end: 1px solid color-mix(in srgb, var(--color-on-primary-fixed) 28%, transparent);
    background: repeating-linear-gradient(to bottom, transparent 0 14px,
      color-mix(in srgb, var(--color-on-primary-fixed) 22%, transparent) 14px 15px);
  }

  .proposal-sheet--front {
    top: 13%;
    left: 9%;
    padding: clamp(0.8rem, 1.5vw, 1.35rem);
    background: var(--color-surface);
    color: var(--color-on-surface);
    box-shadow: 0 16px 30px color-mix(in srgb, var(--color-on-primary-fixed) 34%, transparent);
    transform: rotate(-4deg);
  }

  .proposal-sheet-title {
    margin-top: clamp(0.6rem, 1.5vw, 1rem);
    font: 700 clamp(1rem, 1.75vw, 1.5rem)/1.1 Georgia, serif;
  }

  .proposal-sheet-fields {
    display: grid;
    width: 84%;
    gap: clamp(0.35rem, 0.65vw, 0.65rem);
    margin-top: clamp(0.45rem, 1.2vw, 0.85rem);
  }

  .proposal-sheet-fields div {
    height: 1px;
    background: var(--color-outline-variant);
  }

  .proposal-sheet-fields div:last-child {
    width: 66%;
  }

  .proposal-review {
    position: absolute;
    right: 0;
    bottom: 9%;
    box-shadow: 0 8px 20px color-mix(in srgb, var(--color-on-primary-fixed) 25%, transparent);
  }
}

@media (min-width: 1024px) and (min-height: 720px) {
  .student-auth-intro {
    position: sticky;
    top: 0;
    align-self: start;
  }
}

@media (min-width: 1024px) and (prefers-reduced-motion: no-preference) {
  /* Wait for the existing splash to start fading before moving the sheets. */
  body:not(:has(#app-splash:not(.is-hidden))) .proposal-sheet--front {
    animation: settle-proposal-sheet 650ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  body:not(:has(#app-splash:not(.is-hidden))) .proposal-review {
    animation: show-proposal-review 390ms cubic-bezier(0.22, 1, 0.36, 1) 260ms both;
  }
}

@keyframes settle-proposal-sheet {
  from { transform: translate(-0.9rem, 1.1rem) rotate(-9deg); }
  to { transform: rotate(-4deg); }
}

@keyframes show-proposal-review {
  from { opacity: 0; transform: translateY(0.55rem); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
