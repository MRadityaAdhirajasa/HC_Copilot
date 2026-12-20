<script setup lang="ts">
import { computed, onMounted } from 'vue';
import AppLayout from '@/components/AppLayout.vue';
import ScreeningModePill from '@/components/ScreeningModePill.vue';
import { useJobs } from '@/composables/useJobs';
import { useApplications } from '@/composables/useApplications';

const { jobs, fetchJobs } = useJobs();
const { applications, fetchAllApplications, fetchScreeningHealth } = useApplications();

const activeJobs = computed(() => jobs.value.filter((j) => j.status === 'open'));
const pendingCount = computed(() => applications.value.filter((a) => a.status === 'Pending').length);
const strongHireCount = computed(() => applications.value.filter((a) => a.status === 'Strong Hire').length);
const hireCount = computed(() => applications.value.filter((a) => a.status === 'Hire').length);
const passedCount = computed(() => strongHireCount.value + hireCount.value);

const roleSummaries = computed(() =>
  activeJobs.value.map((job) => {
    const list = applications.value.filter((a) => a.job_id === job.id);
    return {
      job,
      total: list.length,
      strongHire: list.filter((a) => a.status === 'Strong Hire').length,
      hire: list.filter((a) => a.status === 'Hire').length,
      noGo: list.filter((a) => a.status === 'No Go').length,
      pending: list.filter((a) => a.status === 'Pending').length,
    };
  }),
);

onMounted(async () => {
  await Promise.all([fetchJobs(false), fetchAllApplications(), fetchScreeningHealth()]);
});
</script>

<template>
  <AppLayout mode="hr">
    <!-- Top Header -->
    <header
      class="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-surface px-8 py-6"
    >
      <div class="flex flex-col gap-1">
        <h1 class="font-headline text-[28px] font-bold leading-tight text-text-primary">
          HR Recruitment Dashboard
        </h1>
        <p class="text-xs text-text-muted">
          Ringkasan lowongan aktif dan hasil technical screening kandidat
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <ScreeningModePill />
        <RouterLink
          to="/hr/jobs/new"
          class="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2.5 text-[13px] font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
          Buat Lowongan Baru
        </RouterLink>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex flex-1 flex-col gap-8 p-8">
      <!-- 4 KPI Cards -->
      <section aria-label="Ringkasan Metrik Rekrutmen" class="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <article class="flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-6">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-text-muted">Lowongan Aktif</span>
            <span class="flex h-9 w-9 items-center justify-center rounded bg-primary-soft text-primary">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">work</span>
            </span>
          </div>
          <div>
            <p class="font-display text-4xl font-bold text-text-primary tabular-nums">{{ activeJobs.length }}</p>
            <p class="mt-1 text-xs text-text-subtle">
              {{ Array.from(new Set(activeJobs.map((j) => j.department))).join(' & ') || 'Belum ada lowongan' }}
            </p>
          </div>
        </article>

        <article class="flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-6">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-text-muted">Total Pelamar Masuk</span>
            <span class="flex h-9 w-9 items-center justify-center rounded bg-primary-soft text-primary">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">group</span>
            </span>
          </div>
          <div>
            <p class="font-display text-4xl font-bold text-text-primary tabular-nums">{{ applications.length }}</p>
            <p class="mt-1 text-xs text-text-subtle">Seluruh CV terunggah</p>
          </div>
        </article>

        <article class="flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-6">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-text-muted">Menunggu Screening (Pending)</span>
            <span class="flex h-9 w-9 items-center justify-center rounded bg-status-pending text-on-status-pending">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">hourglass_empty</span>
            </span>
          </div>
          <div>
            <p class="font-display text-4xl font-bold text-text-primary tabular-nums">{{ pendingCount }}</p>
            <p class="mt-1 text-xs text-text-subtle">
              {{ pendingCount > 0 ? 'Siap dijalankan dari Pelamar & Screening' : 'Semua lamaran telah dinilai' }}
            </p>
          </div>
        </article>

        <article class="flex h-full flex-col justify-between gap-4 rounded-md border border-border bg-surface p-6">
          <div class="flex items-center justify-between gap-2">
            <span class="text-[13px] font-medium text-text-muted">Kandidat Lolos Awal</span>
            <span class="flex h-9 w-9 items-center justify-center rounded bg-status-strong-hire text-on-status-strong-hire">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">verified</span>
            </span>
          </div>
          <div>
            <p class="font-display text-4xl font-bold text-text-primary tabular-nums">{{ passedCount }}</p>
            <p class="mt-1 text-xs text-text-subtle tabular-nums">
              {{ strongHireCount }} Strong Hire &middot; {{ hireCount }} Hire
            </p>
          </div>
        </article>
      </section>

      <!-- Ringkasan Per Role -->
      <section aria-label="Ringkasan Per Role" class="flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-headline text-[22px] font-semibold text-text-primary">Ringkasan Per Role</h2>
            <p class="mt-0.5 text-xs text-text-muted">
              Distribusi hasil technical screening berdasarkan posisi terbuka
            </p>
          </div>
          <RouterLink
            to="/hr/jobs"
            class="text-[13px] font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
          >
            Kelola semua lowongan &rarr;
          </RouterLink>
        </div>

        <div v-if="roleSummaries.length > 0" class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <article
            v-for="item in roleSummaries"
            :key="item.job.id"
            class="flex h-full flex-col justify-between gap-6 rounded-md border border-border bg-surface p-6"
          >
            <div class="flex flex-col gap-4">
              <header class="flex items-start justify-between gap-4">
                <div>
                  <h3 class="font-headline text-lg font-semibold text-text-primary">
                    {{ item.job.title }}
                  </h3>
                  <p class="mt-1 text-xs text-text-muted tabular-nums">
                    {{ item.job.department }} &middot; {{ item.job.location }} &middot; Min.
                    {{ item.job.min_experience_years }} tahun
                  </p>
                </div>
                <span class="shrink-0 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-on-primary-soft tabular-nums">
                  {{ item.total }} Pelamar
                </span>
              </header>

              <div class="flex flex-wrap items-center gap-2">
                <span
                  v-if="item.strongHire > 0"
                  class="rounded-full bg-status-strong-hire px-3 py-1 text-xs font-semibold text-on-status-strong-hire tabular-nums"
                >
                  {{ item.strongHire }} Strong Hire
                </span>
                <span
                  v-if="item.hire > 0"
                  class="rounded-full bg-status-hire px-3 py-1 text-xs font-semibold text-on-status-hire tabular-nums"
                >
                  {{ item.hire }} Hire
                </span>
                <span
                  v-if="item.noGo > 0"
                  class="rounded-full bg-status-no-go px-3 py-1 text-xs font-semibold text-on-status-no-go tabular-nums"
                >
                  {{ item.noGo }} No Go
                </span>
                <span
                  v-if="item.pending > 0"
                  class="rounded-full bg-status-pending px-3 py-1 text-xs font-semibold text-on-status-pending tabular-nums"
                >
                  {{ item.pending }} Pending
                </span>
                <span v-if="item.total === 0" class="text-xs text-text-subtle">Belum ada pelamar masuk</span>
              </div>
            </div>

            <footer class="flex items-center justify-between gap-4 border-t border-border pt-4">
              <span class="text-xs text-text-subtle">
                {{
                  item.pending > 0
                    ? `${item.pending} lamaran menunggu Technical Score`
                    : 'Evaluasi Technical Score selesai'
                }}
              </span>
              <RouterLink
                :to="{ path: '/hr/applicants', query: { job: item.job.id } }"
                class="text-[13px] font-semibold text-primary underline-offset-4 hover:text-primary-hover hover:underline"
              >
                Lihat Pelamar &rarr;
              </RouterLink>
            </footer>
          </article>
        </div>

        <div v-else class="rounded-md border border-border bg-surface p-10 text-center">
          <p class="text-sm text-text-muted">Belum ada lowongan aktif.</p>
          <RouterLink
            to="/hr/jobs/new"
            class="mt-3 inline-flex rounded bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover"
          >
            + Buat Lowongan Baru
          </RouterLink>
        </div>
      </section>
    </main>
  </AppLayout>
</template>
