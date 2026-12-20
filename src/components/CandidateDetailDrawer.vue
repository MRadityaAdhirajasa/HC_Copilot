<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
import StatusBadge from '@/components/StatusBadge.vue';
import type { Application } from '@/types';

const props = defineProps<{
  application: Application | null;
  open: boolean;
  downloadingCv?: boolean;
  rescreening: boolean;
  aiModel?: string;
}>();

const emit = defineEmits<{
  close: [];
  downloadCv: [app: Application];
  rescreen: [app: Application];
}>();

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.open) emit('close');
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onUnmounted(() => window.removeEventListener('keydown', onKeydown));

function isAllRequiredMatched(app: Application): boolean {
  return app.status === 'Strong Hire' && app.technical_score !== null && app.technical_score >= 80;
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open && application" class="fixed inset-0 z-50 flex justify-end">
      <div
        class="fixed inset-0 bg-navy/25 transition-opacity"
        aria-hidden="true"
        @click="emit('close')"
      />

      <aside
        role="dialog"
        aria-modal="true"
        :aria-label="`Detail kandidat ${application.applicant_name}`"
        class="relative z-10 flex h-full w-full max-w-[520px] flex-col bg-surface shadow-[-8px_0_32px_rgba(15,23,42,0.12)]"
      >
        <!-- Drawer Header -->
        <header class="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div class="min-w-0">
            <p class="text-xs font-semibold text-primary">Detail Kandidat</p>
            <h2 class="mt-0.5 font-headline text-[22px] font-bold leading-snug text-text-primary">
              {{ application.applicant_name }}
            </h2>
            <p class="mt-1 text-xs text-text-muted">
              {{ application.applicant_email }} &middot; Pengalaman:
              <strong class="font-semibold text-text-primary tabular-nums">{{ application.years_experience }}</strong>
              tahun
            </p>
            <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span class="font-medium text-text-muted">{{ application.job?.title || 'Role' }}</span>
              <a
                v-if="application.portfolio_url"
                :href="application.portfolio_url"
                target="_blank"
                rel="noopener noreferrer"
                class="font-medium text-primary hover:underline"
              >
                {{ application.portfolio_url.replace(/^https?:\/\//, '') }}
              </a>
            </div>
            <div class="mt-2 inline-flex max-w-full items-center gap-1.5 rounded border border-border bg-canvas px-2.5 py-1 font-mono text-[11px] text-text-primary">
              <span class="material-symbols-outlined shrink-0 text-[15px] text-primary" aria-hidden="true">description</span>
              <span class="truncate">{{ application.cv_file_name }}</span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup panel detail kandidat"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-text-subtle hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            @click="emit('close')"
          >
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <!-- Drawer Body -->
        <div class="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <!-- Technical Score Card (NO Culture Score) -->
          <section class="rounded-md border border-border bg-surface p-5">
            <div class="flex items-center justify-between gap-3">
              <span class="text-xs font-semibold text-text-primary">Technical Score</span>
              <StatusBadge :status="application.status" />
            </div>

            <div v-if="application.technical_score !== null" class="mt-3">
              <div class="flex items-baseline gap-1.5 whitespace-nowrap tabular-nums">
                <span class="font-display text-4xl font-bold leading-none text-text-primary">
                  {{ application.technical_score }}
                </span>
                <span class="font-mono text-sm font-medium text-text-muted">/ 100</span>
              </div>

              <div class="mt-3">
                <span
                  v-if="application.screening_mode === 'ai' || application.screening_mode === 'gemini'"
                  class="inline-flex items-center gap-1.5 rounded border border-[#C4B5FD] bg-mode-ai px-2.5 py-1 font-mono text-xs font-medium text-on-mode-ai"
                >
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">auto_awesome</span>
                  {{
                    application.screening_mode === 'ai'
                      ? `Screening Engine: AI (${aiModel || 'deepseek/deepseek-v4.1-flash-1214'})`
                      : `Screening Engine: Gemini AI (${aiModel || 'gemini-2.5-flash'})`
                  }}
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1.5 rounded border border-border bg-mode-fallback px-2.5 py-1 font-mono text-xs font-medium text-on-mode-fallback"
                >
                  Screening Engine: Rule-Based Fallback
                </span>
              </div>

              <div class="mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
                <div
                  class="h-full rounded-full transition-all duration-200"
                  :class="application.technical_score >= 60 ? 'bg-primary' : 'bg-error'"
                  :style="{ width: `${application.technical_score}%` }"
                />
              </div>
            </div>

            <div v-else class="mt-3 rounded bg-canvas p-3 text-xs text-text-muted">
              Kandidat ini belum melalui proses screening. Klik <strong>Jalankan Screening</strong> di bawah untuk menghitung Technical Score.
            </div>
          </section>

          <!-- Matched Skills -->
          <section>
            <h3 class="text-xs font-semibold text-text-primary">Matched Skills</h3>
            <div v-if="application.matched_skills.length > 0" class="mt-2.5 flex flex-wrap gap-2">
              <span
                v-for="skill in application.matched_skills"
                :key="skill"
                class="inline-flex items-center rounded-full bg-status-strong-hire px-3 py-1 text-xs font-semibold text-on-status-strong-hire"
              >
                {{ skill }}
              </span>
            </div>
            <p v-else class="mt-2 text-xs text-text-subtle">Belum ada data skill yang cocok.</p>
          </section>

          <!-- Missing Skills -->
          <section>
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-semibold text-text-primary">
                {{ isAllRequiredMatched(application) ? 'Missing Skills' : 'Missing Required Skills' }}
              </h3>
              <span
                v-if="isAllRequiredMatched(application)"
                class="text-xs font-medium text-on-status-strong-hire"
              >
                Semua Required Skills terpenuhi
              </span>
            </div>
            <div v-if="application.missing_skills.length > 0" class="mt-2.5 flex flex-wrap gap-2">
              <span
                v-for="skill in application.missing_skills"
                :key="skill"
                class="inline-flex items-center rounded-full bg-status-no-go px-3 py-1 text-xs font-semibold text-on-status-no-go"
              >
                {{ skill }}
              </span>
            </div>
            <p v-else class="mt-2 text-xs text-text-subtle">Tidak ada skill yang kurang.</p>
          </section>

          <!-- Summary Reason -->
          <section>
            <h3 class="text-xs font-semibold text-text-primary">Ringkasan Alasan</h3>
            <div class="mt-2.5 rounded-md border border-border bg-canvas/70 p-4 text-[13px] leading-relaxed text-text-muted">
              {{
                application.summary_reason
                  ? `“${application.summary_reason}”`
                  : 'Ringkasan alasan akan muncul setelah proses screening selesai dijalankan.'
              }}
            </div>
          </section>
        </div>

        <!-- Drawer Footer -->
        <footer class="flex items-center gap-3 border-t border-border px-6 py-4">
          <button
            type="button"
            :disabled="downloadingCv"
            class="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded border border-border bg-surface px-3.5 py-2.5 text-[13px] font-semibold text-text-primary transition-colors duration-150 hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            @click="emit('downloadCv', application)"
          >
            <span
              class="material-symbols-outlined text-[18px] text-primary"
              :class="{ 'animate-spin': downloadingCv }"
              aria-hidden="true"
            >
              {{ downloadingCv ? 'progress_activity' : 'download' }}
            </span>
            {{ downloadingCv ? 'Mengunduh CV...' : 'Unduh CV (PDF)' }}
          </button>

          <button
            type="button"
            :disabled="rescreening"
            class="flex-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded bg-primary px-3.5 py-2.5 text-[13px] font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            @click="emit('rescreen', application)"
          >
            <span
              class="material-symbols-outlined text-[18px]"
              :class="{ 'animate-spin': rescreening }"
              aria-hidden="true"
            >
              refresh
            </span>
            {{
              rescreening
                ? 'Memproses...'
                : application.status === 'Pending'
                  ? 'Jalankan Screening'
                  : 'Jalankan Ulang Screening'
            }}
          </button>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>
