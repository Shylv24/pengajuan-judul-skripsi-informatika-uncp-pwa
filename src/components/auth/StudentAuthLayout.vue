<script setup lang="ts">
import { ArrowUpRight, GraduationCap } from 'lucide-vue-next'

defineProps<{
  title: string
  description: string
}>()
</script>

<template>
  <main class="auth-screen student-auth">
    <header class="cover">
      <div
        class="contours"
        aria-hidden="true"
      >
        <i
          v-for="ring in 12"
          :key="ring"
          :style="{ '--ring': ring }"
        />
      </div>
      <div class="masthead">
        <GraduationCap
          aria-hidden="true"
          :size="32"
          :stroke-width="1.45"
        />
        <div><strong>UNCP Skripsi</strong><small>Universitas Cokroaminoto Palopo</small></div>
      </div>
      <div class="cover-copy">
        <p class="cover-title">
          Ruang pengajuan<br><em>judul skripsi.</em>
        </p>
        <p class="cover-summary">
          Ajukan ide penelitian Anda, pantau tinjauan Kaprodi, dan unduh Form Judul setelah pembimbing ditetapkan.
        </p>
      </div>
      <div
        class="book"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 520 218"
          fill="none"
          focusable="false"
        >
          <ellipse
            cx="259"
            cy="191"
            rx="202"
            ry="10"
            fill="currentColor"
            opacity=".15"
          />
          <path
            d="M44 96 233 143Q248 139 260 149Q271 137 283 139L467 69 489 125 271 198Q260 205 247 198L31 146Z"
            class="binding"
          />
          <path
            d="M41 89Q143 88 252 154Q351 82 469 62L482 118Q368 139 258 191Q154 143 39 135Z"
            class="page-edge"
          />
          <g class="leaves">
            <path
              d="M255 182Q169 131 45 123L62 61Q160 58 245 117Q191 62 100 39Q179 39 244 94Q204 45 149 23Q229 42 255 98Z"
              class="paper"
            />
            <path
              d="M255 182Q299 99 456 104L446 47Q331 48 267 126Q301 60 398 22Q316 35 264 103Q282 48 343 13Q274 41 255 98Z"
              class="paper"
            />
            <g
              class="ink"
              stroke-linecap="round"
            >
              <path d="M255 180Q215 99 112 45M255 180Q230 86 157 29M255 180Q296 69 387 28M255 180Q268 80 334 20" />
              <path
                v-for="line in 7"
                :key="line"
                :d="`M${73-line} ${68+line*5} Q163 ${69+line*5} 229 ${121+line*5} M284 ${129+line*4} Q348 ${66+line*5} ${432+line} ${57+line*5}`"
              />
              <path d="M44 129Q142 134 252 185M265 183Q363 137 474 115" />
            </g>
            <path
              d="M334 100Q344 93 352 90L373 141 361 137 354 150Z"
              class="ribbon"
            />
          </g>
        </svg>
      </div>
      <p class="cover-imprint">
        Program Studi Informatika
      </p>
    </header>

    <section
      class="auth-area"
      aria-labelledby="student-auth-title"
    >
      <div class="form-paper">
        <div class="form-heading">
          <h1 id="student-auth-title">
            {{ title }}
          </h1>
          <ArrowUpRight
            aria-hidden="true"
            :size="24"
            :stroke-width="1.4"
          />
        </div>
        <p class="form-description">
          {{ description }}
        </p>
        <slot />
      </div>
    </section>
  </main>
</template>

<style scoped>
.student-auth {
  --cover: color-mix(in srgb, var(--color-primary-container) 76%, black);
  --cream: color-mix(in srgb, var(--color-tertiary-fixed) 21%, white);
  min-height: 100dvh;
  background: var(--color-background);
}
.cover {
  position: relative;
  isolation: isolate;
  overflow: clip;
  background: var(--cover);
  color: var(--cream);
  padding: 1.25rem max(1.25rem, calc((100vw - 30rem) / 2)) 1.6rem;
}
.masthead { display: flex; align-items: center; gap: .75rem; }
.masthead svg { color: var(--color-tertiary-fixed); }
.masthead strong, .masthead small { display: block; }
.masthead strong { font-size: 1rem; line-height: 1.15; }
.masthead small { font-size: .75rem; margin-top: .18rem; }
.cover-title, .form-heading h1, .cover-imprint { font-family: Georgia, 'Times New Roman', serif; }
.cover-title { font-size: clamp(2.15rem, 7vw, 3.6rem); line-height: .96; letter-spacing: -.045em; }
.cover-title em { color: var(--color-tertiary-fixed); font-weight: normal; }
.cover-copy { margin-top: 1.35rem; }
.cover-summary { max-width: 41ch; margin-top: .8rem; font-size: .875rem; line-height: 1.5; }
.contours { position: absolute; z-index: -1; inset: 0; pointer-events: none; }
.contours i {
  position: absolute;
  width: calc(70% + var(--ring) * 5%);
  aspect-ratio: 1.65;
  border: 1px solid color-mix(in srgb, var(--color-primary-fixed) 16%, transparent);
  border-radius: 50%;
  left: calc(69% - var(--ring) * 1.2%);
  bottom: calc(-26% - var(--ring) * 2%);
  transform: rotate(-44deg);
}
.book, .cover-imprint { display: none; }
.auth-area { padding: 1.5rem 1.25rem 2rem; }
.form-paper { max-width: 30rem; margin-inline: auto; }
.form-heading { display: flex; align-items: center; justify-content: space-between; gap: 1rem; color: var(--color-primary); }
.form-heading h1 { font-size: clamp(2rem, 3.1vw, 3rem); line-height: 1.08; letter-spacing: -.045em; }
.form-heading svg { color: var(--color-secondary); }
.form-description { margin: .5rem 0 1.25rem; color: var(--color-on-surface-variant); font-size: .9rem; }
.form-paper :deep(.group:focus-within > svg) { color: var(--color-secondary); scale: 1.12; }
.form-paper :deep(form > div:focus-within > label) { color: var(--color-secondary); }
.form-paper :deep(form > div > .group > input) { border-radius: .5rem; }
.form-paper :deep(button[type=submit]) { border-radius: .5rem; }
.form-paper :deep(.group > svg) { transition: scale 180ms ease, color 180ms ease; }
@media (min-width: 1024px) {
  .student-auth {
    display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    gap: clamp(1.25rem, 3vw, 4rem); padding: 1rem;
  }
  .cover {
    align-self: start; position: sticky; top: 1rem; display: flex; flex-direction: column;
    justify-content: space-between; min-height: calc(100dvh - 2rem);
    padding: clamp(2rem, 3.5vw, 4rem); border-radius: 1.25rem;
  }
  .cover-copy { margin-top: 2rem; }
  .cover-title { font-size: clamp(3.5rem, 5.6vw, 6.9rem); line-height: .97; }
  .cover-summary { margin-top: 1.2rem; font-size: 1rem; }
  .book { display: block; width: 90%; max-width: 35rem; align-self: center; margin-block: 1rem; color: black; }
  .book svg { display: block; width: 100%; overflow: visible; }
  .paper { fill: var(--cream); }
  .page-edge { fill: var(--color-primary-fixed-dim); }
  .binding { fill: var(--color-secondary); stroke: var(--color-primary-fixed-dim); }
  .ink { stroke: var(--cover); opacity: .52; stroke-width: 1.3; }
  .ribbon { fill: var(--color-tertiary-fixed-dim); }
  .cover-imprint { display: block; padding-top: .85rem; border-top: 1px solid color-mix(in srgb, currentColor 32%, transparent); font-size: 1rem; font-style: italic; }
  .contours i { left: calc(36% - var(--ring) * 1.3%); bottom: calc(5% - var(--ring) * 2%); }
  .auth-area { display: grid; align-items: center; padding: 1rem clamp(1rem, 2.5vw, 3rem) 1rem 0; }
  .form-paper { width: 100%; max-width: 34rem; padding: clamp(1.5rem, 3vw, 3rem); border-radius: 1.2rem; background: var(--color-surface); border: 1px solid var(--color-outline-variant); }
}
@media (prefers-reduced-motion: no-preference) {
  body:not(:has(#app-splash:not(.is-hidden))) .contours i { animation: arc-arrival 1.5s cubic-bezier(.22,1,.36,1) both; }
  .contours { transition: transform 850ms cubic-bezier(.22,1,.36,1); }
  .student-auth:has(input:focus-visible) .contours { transform: translate(-2%, 2%) rotate(2deg); }
  .leaves { transform-origin: 50% 84%; transition: transform 800ms cubic-bezier(.22,1,.36,1); }
  .student-auth:has(input:focus-visible) .leaves { transform: scaleY(1.055); }
  @media (hover: hover) {
    .cover:hover .contours { transform: translate(-2%, -1%) rotate(-2deg); }
    .cover:hover .leaves { transform: scaleY(1.08); }
  }
}
@keyframes arc-arrival {
  from { transform: translate(3%, 5%) rotate(-35deg); }
  to { transform: rotate(-44deg); }
}
@media (prefers-reduced-motion: reduce) {
  .form-paper :deep(.group:focus-within > svg) { scale: 1; }
}
</style>
