<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import AppLayout from '@/components/AppLayout.vue';
import { useJobs } from '@/composables/useJobs';
import { useApplications } from '@/composables/useApplications';
import { useAuth } from '@/composables/useAuth';

const { jobs, loading, fetchJobs } = useJobs();
const { hasApplied, fetchMyApplications } = useApplications();
const { isAuthenticated, isApplicant } = useAuth();

const searchQuery = ref('');
const selectedDepartment = ref('Semua');

const openJobs = computed(() => jobs.value.filter((j) => j.status === 'open'));

const departments = computed(() => {
  const unique = Array.from(new Set(openJobs.value.map((j) => j.department)));
  return ['Semua', ...unique];
});

const filteredJobs = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return openJobs.value.filter((job) => {
    const matchesDept = selectedDepartment.value === 'Semua' || job.department === selectedDepartment.value;
    if (!matchesDept) return false;
    if (!q) return true;
    return (
      job.title.toLowerCase().includes(q) ||
      job.department.toLowerCase().includes(q) ||
      job.required_skills.some((s) => s.toLowerCase().includes(q)) ||
      job.preferred_skills.some((s) => s.toLowerCase().includes(q))
    );
  });
});

function shortSummary(description: string): string {
  const firstParagraph = description.split('\n').find((line) => line.trim().length > 0) || '';
  return firstParagraph.length > 150 ? `${firstParagraph.slice(0, 147)}...` : firstParagraph;
}

onMounted(async () => {
  await fetchJobs(true);
  if (isAuthenticated.value && isApplicant.value) {
    await fetchMyApplications();
  }
});
</script>

<template>
  <AppLayout mode="applicant">
    <div class="flex flex-col gap-6">
      <!-- Page Header -->
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-headline text-[28px] font-bold leading-tight text-text-primary">
            Katalog Lowongan
          </h1>
          <p class="mt-1.5 max-w-xl text-sm text-text-muted">
            Jelajahi posisi teknologi yang sedang dibuka di PT Nusantara Tech Digital dan kirimkan lamaran Anda secara langsung.
          </p>
        </div>

        <span class="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 font-mono text-xs font-medium text-text-muted tabular-nums">
          <span class="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
          {{ openJobs.length }} Lowongan Aktif
        </span>
      </header>

      <!-- Filter Bar -->
      <section
        aria-label="Filter Lowongan"
        class="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-surface p-4"
      >
        <div class="relative w-full sm:max-w-sm">
          <span
            aria-hidden="true"
            class="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[18px] text-text-subtle"
          >
            search
          </span>
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Cari judul posisi atau skill..."
            class="w-full rounded border border-border bg-canvas py-2 pl-10 pr-3.5 text-sm text-text-primary placeholder:text-text-subtle transition-colors focus:border-primary focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary-soft"
          />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-medium text-text-subtle">Departemen:</span>
          <button
            v-for="dept in departments"
            :key="dept"
            type="button"
            class="rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150"
            :class="
              selectedDepartment === dept
                ? 'bg-primary text-on-primary'
                : 'bg-surface-subtle text-text-muted hover:bg-border/70 hover:text-text-primary'
            "
            @click="selectedDepartment = dept"
          >
            {{ dept }}
          </button>
        </div>
      </section>

      <!-- Loading -->
      <div v-if="loading" class="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div v-for="n in 2" :key="n" class="h-56 animate-pulse rounded-md border border-border bg-surface p-6" />
      </div>

      <!-- Job Cards Grid -->
      <section v-else-if="filteredJobs.length > 0" class="grid grid-cols-1 gap-6 md:grid-cols-2">
        <article
          v-for="job in filteredJobs"
          :key="job.id"
          class="flex h-full flex-col justify-between gap-5 rounded-md border border-border bg-surface p-6 transition-colors duration-150 hover:border-primary-border"
        >
          <div class="flex flex-col gap-3">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="font-headline text-lg font-semibold leading-snug text-text-primary">
                  {{ job.title }}
                </h2>
                <p class="mt-1 text-xs text-text-muted tabular-nums">
                  {{ job.department }} &middot; {{ job.location }} &middot; {{ job.employment_type }} &middot; Min.
                  {{ job.min_experience_years }} tahun
                </p>
              </div>

              <span
                v-if="hasApplied(job.id)"
                class="shrink-0 rounded-full bg-status-strong-hire px-3 py-1 text-xs font-semibold text-on-status-strong-hire"
              >
                ✓ Sudah Dilamar
              </span>
            </div>

            <p class="text-[13px] leading-relaxed text-text-muted">
              {{ shortSummary(job.description) }}
            </p>

            <div>
              <p class="text-xs font-medium text-text-subtle">Required Skills</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <span
                  v-for="skill in job.required_skills.slice(0, 5)"
                  :key="skill"
                  class="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-on-primary-soft"
                >
                  {{ skill }}
                </span>
              </div>
            </div>
          </div>

          <footer class="flex items-center justify-between gap-3 border-t border-border pt-4">
            <span class="text-xs text-text-subtle tabular-nums">
              {{ job.required_skills.length }} skill wajib
            </span>
            <RouterLink
              :to="`/jobs/${job.id}`"
              class="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-[13px] font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover"
            >
              <span>Lihat Detail &amp; Lamar</span>
              <span aria-hidden="true">&rarr;</span>
            </RouterLink>
          </footer>
        </article>
      </section>

      <!-- Empty State -->
      <section
        v-else
        class="flex flex-col items-center justify-center rounded-md border border-border bg-surface px-6 py-14 text-center"
      >
        <span class="material-symbols-outlined text-[36px] text-text-subtle" aria-hidden="true">work_off</span>
        <h2 class="mt-3 font-headline text-lg font-semibold text-text-primary">Lowongan tidak ditemukan</h2>
        <p class="mt-1 max-w-md text-sm text-text-muted">
          Tidak ada posisi aktif yang cocok dengan pencarian atau filter departemen saat ini.
        </p>
        <button
          type="button"
          class="mt-4 rounded border border-border bg-surface px-4 py-2 text-xs font-semibold text-text-primary hover:bg-surface-subtle"
          @click="
            searchQuery = '';
            selectedDepartment = 'Semua';
          "
        >
          Reset Filter
        </button>
      </section>
    </div>
  </AppLayout>
</template>
