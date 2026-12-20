<script setup lang="ts">
import { onMounted } from 'vue';
import AppLayout from '@/components/AppLayout.vue';
import ScreeningModePill from '@/components/ScreeningModePill.vue';
import { useJobs } from '@/composables/useJobs';
import { useApplications } from '@/composables/useApplications';
import { useToast } from '@/composables/useToast';
import type { Job } from '@/types';

const { jobs, loading, fetchJobs, toggleJobStatus } = useJobs();
const { applications, fetchAllApplications, fetchScreeningHealth } = useApplications();
const { addToast } = useToast();

function applicantCount(jobId: string): number {
  return applications.value.filter((a) => a.job_id === jobId).length;
}

async function handleToggle(job: Job) {
  const nextStatus = job.status === 'open' ? 'closed' : 'open';
  try {
    await toggleJobStatus(job.id, nextStatus);
    addToast(
      `Lowongan "${job.title}" diubah menjadi ${nextStatus === 'open' ? 'Open' : 'Closed'}.`,
      'success',
    );
  } catch (err) {
    addToast(err instanceof Error ? err.message : 'Gagal mengubah status lowongan.', 'error');
  }
}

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
          Kelola Lowongan
        </h1>
        <p class="text-xs text-text-muted">
          Buat, perbarui, dan atur status publikasi lowongan pekerjaan PT Nusantara Tech Digital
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

    <main class="flex-1 p-8">
      <div class="overflow-hidden rounded-md border border-border bg-surface">
        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-border text-left">
            <thead class="bg-canvas/80 text-xs font-semibold text-text-muted">
              <tr>
                <th class="px-5 py-3.5">Judul Role</th>
                <th class="px-5 py-3.5">Departemen</th>
                <th class="px-5 py-3.5">Lokasi</th>
                <th class="px-5 py-3.5">Jumlah Pelamar</th>
                <th class="px-5 py-3.5">Status</th>
                <th class="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border text-[13px]">
              <tr v-if="loading">
                <td colspan="6" class="px-5 py-8 text-center text-text-subtle">Memuat daftar lowongan...</td>
              </tr>

              <tr v-else-if="jobs.length === 0">
                <td colspan="6" class="px-5 py-12 text-center">
                  <p class="text-sm text-text-muted">Belum ada lowongan tersimpan.</p>
                  <RouterLink
                    to="/hr/jobs/new"
                    class="mt-3 inline-flex rounded bg-primary px-4 py-2 text-xs font-semibold text-on-primary"
                  >
                    + Buat Lowongan Pertama
                  </RouterLink>
                </td>
              </tr>

              <tr v-for="job in jobs" :key="job.id" class="transition-colors hover:bg-canvas/50">
                <td class="px-5 py-4 font-semibold text-text-primary">{{ job.title }}</td>
                <td class="px-5 py-4 text-text-muted">{{ job.department }}</td>
                <td class="px-5 py-4 text-text-muted">{{ job.location }}</td>
                <td class="px-5 py-4 font-semibold text-text-primary tabular-nums">
                  {{ applicantCount(job.id) }}
                </td>
                <td class="px-5 py-4">
                  <span
                    class="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
                    :class="
                      job.status === 'open'
                        ? 'bg-status-strong-hire text-on-status-strong-hire'
                        : 'bg-surface-subtle text-on-surface-subtle'
                    "
                  >
                    {{ job.status === 'open' ? 'Open' : 'Closed' }}
                  </span>
                </td>
                <td class="px-5 py-4 text-right">
                  <div class="inline-flex items-center justify-end gap-2">
                    <RouterLink
                      :to="`/hr/jobs/${job.id}/edit`"
                      class="whitespace-nowrap rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
                    >
                      Edit
                    </RouterLink>
                    <button
                      type="button"
                      class="whitespace-nowrap rounded border px-3 py-1.5 text-xs font-semibold transition-colors"
                      :class="
                        job.status === 'open'
                          ? 'border-border bg-surface text-text-primary hover:bg-surface-subtle'
                          : 'border-primary-border bg-primary-soft text-on-primary-soft hover:bg-status-hire'
                      "
                      @click="handleToggle(job)"
                    >
                      {{ job.status === 'open' ? 'Tutup Lowongan' : 'Buka Lowongan' }}
                    </button>
                    <RouterLink
                      :to="{ path: '/hr/applicants', query: { job: job.id } }"
                      class="whitespace-nowrap rounded bg-primary-soft px-3 py-1.5 text-xs font-semibold text-on-primary-soft transition-colors hover:bg-status-hire"
                    >
                      Lihat Pelamar
                    </RouterLink>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </main>
  </AppLayout>
</template>
