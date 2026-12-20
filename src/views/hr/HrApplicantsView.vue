<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AppLayout from '@/components/AppLayout.vue';
import ScreeningModePill from '@/components/ScreeningModePill.vue';
import ScoreBar from '@/components/ScoreBar.vue';
import StatusBadge from '@/components/StatusBadge.vue';
import CandidateDetailDrawer from '@/components/CandidateDetailDrawer.vue';
import { useJobs } from '@/composables/useJobs';
import { useApplications } from '@/composables/useApplications';
import { useToast } from '@/composables/useToast';
import type { Application } from '@/types';

const route = useRoute();
const { jobs, fetchJobs } = useJobs();
const {
  applications,
  loading,
  downloadingCvId,
  screeningLoadingId,
  batchScreeningLoading,
  screeningMode,
  screeningModel,
  fetchAllApplications,
  fetchScreeningHealth,
  downloadCv,
  screenApplication,
  screenBatchApplications,
} = useApplications();
const { addToast } = useToast();

const selectedJobId = ref<string>('');
const selectedStatus = ref<string>('');
const searchQuery = ref<string>('');
const selectedAppId = ref<string | null>(null);

const selectedApplication = computed<Application | null>(
  () => applications.value.find((a) => a.id === selectedAppId.value) ?? null,
);

const filteredApplications = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return applications.value.filter((app) => {
    if (selectedJobId.value && app.job_id !== selectedJobId.value) return false;
    if (selectedStatus.value && app.status !== selectedStatus.value) return false;
    if (!q) return true;
    return (
      app.applicant_name.toLowerCase().includes(q) ||
      app.applicant_email.toLowerCase().includes(q) ||
      (app.job?.title || '').toLowerCase().includes(q)
    );
  });
});

const pendingInScope = computed(
  () =>
    applications.value.filter(
      (a) => a.status === 'Pending' && (!selectedJobId.value || a.job_id === selectedJobId.value),
    ).length,
);

async function handleBatchScreening() {
  if (pendingInScope.value === 0) {
    addToast('Tidak ada lamaran Pending pada filter saat ini.', 'info');
    return;
  }
  try {
    const count = await screenBatchApplications(selectedJobId.value || undefined);
    const modeLabel =
      screeningMode.value === 'ai'
        ? `AI (${screeningModel.value})`
        : screeningMode.value === 'gemini'
          ? 'Gemini AI'
          : 'Fallback';
    addToast(`Screening selesai untuk ${count} kandidat (${modeLabel}).`, 'success');
  } catch (err) {
    addToast(err instanceof Error ? err.message : 'Gagal menjalankan batch screening.', 'error');
  }
}

async function handleRescreen(app: Application) {
  try {
    const updated = await screenApplication(app.id);
    addToast(
      `${updated.applicant_name} dinilai ulang: Technical Score ${updated.technical_score} (${updated.status}).`,
      'success',
    );
  } catch (err) {
    addToast(err instanceof Error ? err.message : 'Gagal menjalankan screening ulang.', 'error');
  }
}

async function handleDownloadCv(app: Application) {
  try {
    const fileName = await downloadCv(app);
    addToast(`Mengunduh ${fileName}`, 'success');
  } catch (err) {
    addToast(err instanceof Error ? err.message : 'Gagal mengunduh CV kandidat.', 'error');
  }
}

watch(
  () => route.query.job,
  (val) => {
    selectedJobId.value = typeof val === 'string' ? val : '';
  },
  { immediate: true },
);

onMounted(async () => {
  await Promise.all([fetchJobs(false), fetchAllApplications(), fetchScreeningHealth()]);
});
</script>

<template>
  <AppLayout mode="hr">
    <header
      class="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-surface px-8 py-6"
    >
      <div class="flex flex-col gap-1">
        <h1 class="font-headline text-[28px] font-bold leading-tight text-text-primary">
          Pelamar &amp; Screening
        </h1>
        <p class="text-xs text-text-muted">
          Tinjau hasil Technical Score (0–100), kecocokan skill, dan ringkasan alasan kandidat
        </p>
      </div>

      <ScreeningModePill />
    </header>

    <main class="flex flex-1 flex-col gap-6 p-8">
      <!-- Filter & Batch Screening Bar -->
      <section
        aria-label="Filter Pelamar"
        class="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface p-4"
      >
        <div class="flex flex-wrap items-center gap-3">
          <select
            v-model="selectedJobId"
            aria-label="Filter Role"
            class="min-w-[200px] rounded border border-border bg-canvas px-3.5 py-2 text-[13px] text-text-primary focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-soft"
          >
            <option value="">Filter Role: Semua Role</option>
            <option v-for="job in jobs" :key="job.id" :value="job.id">
              {{ job.title }}
            </option>
          </select>

          <select
            v-model="selectedStatus"
            aria-label="Filter Status"
            class="min-w-[165px] rounded border border-border bg-canvas px-3.5 py-2 text-[13px] text-text-primary focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-soft"
          >
            <option value="">Status: Semua</option>
            <option value="Pending">Pending</option>
            <option value="Strong Hire">Strong Hire</option>
            <option value="Hire">Hire</option>
            <option value="No Go">No Go</option>
          </select>

          <div class="relative">
            <span
              aria-hidden="true"
              class="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[17px] text-text-subtle"
            >
              search
            </span>
            <input
              v-model="searchQuery"
              type="search"
              placeholder="Cari nama/email..."
              class="w-56 rounded border border-border bg-canvas py-2 pl-9 pr-3 text-[13px] text-text-primary placeholder:text-text-subtle focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-soft"
            />
          </div>
        </div>

        <button
          type="button"
          :disabled="batchScreeningLoading || pendingInScope === 0"
          class="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-[13px] font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          @click="handleBatchScreening"
        >
          <span
            class="material-symbols-outlined text-[18px]"
            :class="{ 'animate-spin': batchScreeningLoading }"
            aria-hidden="true"
          >
            {{ batchScreeningLoading ? 'progress_activity' : 'bolt' }}
          </span>
          <span class="tabular-nums">
            {{
              batchScreeningLoading
                ? 'Menjalankan Screening...'
                : pendingInScope > 0
                  ? `Run Screening Pending (${pendingInScope})`
                  : 'Run Screening Pending'
            }}
          </span>
        </button>
      </section>

      <!-- Applicants Table (Strictly Technical Score — NO Culture Score) -->
      <section class="overflow-hidden rounded-md border border-border bg-surface">
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-border text-left">
            <thead class="bg-canvas/80 text-xs font-semibold text-text-muted">
              <tr>
                <th class="px-5 py-3.5">Pelamar</th>
                <th class="px-5 py-3.5">Role Dilamar</th>
                <th class="px-5 py-3.5">Technical Score</th>
                <th class="px-5 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border text-[13px]">
              <tr v-if="loading">
                <td colspan="5" class="px-5 py-8 text-center text-text-subtle">Memuat data pelamar...</td>
              </tr>

              <tr v-else-if="filteredApplications.length === 0">
                <td colspan="5" class="px-5 py-12 text-center text-sm text-text-muted">
                  Tidak ada pelamar yang sesuai dengan filter saat ini.
                </td>
              </tr>

              <tr
                v-for="app in filteredApplications"
                :key="app.id"
                class="cursor-pointer transition-colors hover:bg-primary-soft/35"
                :class="{ 'bg-primary-soft/50': selectedAppId === app.id }"
                @click="selectedAppId = app.id"
              >
                <td class="px-5 py-4">
                  <p class="font-semibold text-text-primary">{{ app.applicant_name }}</p>
                  <p class="text-xs text-text-subtle">{{ app.applicant_email }}</p>
                </td>
                <td class="px-5 py-4 text-text-primary">
                  {{ app.job?.title || '—' }}
                </td>
                <td class="px-5 py-4">
                  <ScoreBar :score="app.technical_score" />
                </td>
                <td class="px-5 py-4">
                  <StatusBadge :status="app.status" />
                </td>
                <td class="px-5 py-4 text-right" @click.stop>
                  <div class="inline-flex items-center justify-end gap-2">
                    <button
                      type="button"
                      class="whitespace-nowrap rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
                      @click="selectedAppId = app.id"
                    >
                      Detail
                    </button>
                    <button
                      type="button"
                      :disabled="downloadingCvId === app.id"
                      class="inline-flex items-center gap-1 whitespace-nowrap rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60"
                      @click="handleDownloadCv(app)"
                    >
                      <span
                        class="material-symbols-outlined text-[15px] text-primary"
                        :class="{ 'animate-spin': downloadingCvId === app.id }"
                        aria-hidden="true"
                      >
                        {{ downloadingCvId === app.id ? 'progress_activity' : 'download' }}
                      </span>
                      {{ downloadingCvId === app.id ? 'Mengunduh...' : 'Unduh CV' }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>

    <!-- Candidate Detail Slide-Over Drawer -->
    <CandidateDetailDrawer
      :application="selectedApplication"
      :open="Boolean(selectedApplication)"
      :downloading-cv="Boolean(selectedApplication && downloadingCvId === selectedApplication.id)"
      :rescreening="Boolean(selectedApplication && screeningLoadingId === selectedApplication.id)"
      :ai-model="screeningModel"
      @close="selectedAppId = null"
      @download-cv="handleDownloadCv"
      @rescreen="handleRescreen"
    />
  </AppLayout>
</template>
