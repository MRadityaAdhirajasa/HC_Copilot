<script setup lang="ts">
import { onMounted, ref } from 'vue';
import AppLayout from '@/components/AppLayout.vue';
import { useApplications } from '@/composables/useApplications';
import { useToast } from '@/composables/useToast';
import type { Application } from '@/types';

const { loading, downloadingCvId, fetchMyApplications, downloadCv } = useApplications();
const { addToast } = useToast();

const myApplications = ref<Application[]>([]);

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

async function handleDownload(app: Application) {
  try {
    const fileName = await downloadCv(app);
    addToast(`Mengunduh ${fileName}`, 'success');
  } catch (err) {
    addToast(err instanceof Error ? err.message : 'Gagal mengunduh CV.', 'error');
  }
}

onMounted(async () => {
  myApplications.value = await fetchMyApplications();
});
</script>

<template>
  <AppLayout mode="applicant">
    <div class="flex flex-col gap-6">
      <header class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-headline text-[28px] font-bold leading-tight text-text-primary">
            Lamaran Saya
          </h1>
          <p class="mt-1.5 text-sm text-text-muted">
            Lihat riwayat lamaran yang telah Anda kirimkan dan unduh kembali berkas CV yang Anda unggah.
          </p>
        </div>

        <RouterLink
          to="/jobs"
          class="inline-flex items-center gap-2 rounded border border-border bg-surface px-4 py-2 text-[13px] font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
        >
          <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">work</span>
          Jelajahi Lowongan Lain
        </RouterLink>
      </header>

      <div v-if="loading" class="h-32 animate-pulse rounded-md border border-border bg-surface" />

      <section v-else-if="myApplications.length > 0" class="flex flex-col gap-4">
        <article
          v-for="app in myApplications"
          :key="app.id"
          class="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-surface p-6"
        >
          <div class="flex flex-col gap-1.5">
            <div class="flex flex-wrap items-center gap-2.5">
              <h2 class="font-headline text-lg font-semibold text-text-primary">
                {{ app.job?.title || 'Lowongan' }}
              </h2>
              <span
                role="status"
                class="inline-flex items-center whitespace-nowrap rounded-full bg-primary-soft px-3 py-1 font-label text-xs font-semibold text-on-primary-soft"
              >
                Dalam Peninjauan
              </span>
            </div>
            <p class="text-[13px] text-text-muted tabular-nums">
              {{ app.job?.department || '—' }} &middot; {{ app.job?.location || '—' }} &middot; Tanggal Melamar:
              <strong class="font-semibold text-text-primary">{{ formatDate(app.created_at) }}</strong>
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <span class="inline-flex items-center gap-1.5 rounded border border-border bg-canvas px-3 py-2 font-mono text-xs text-text-primary">
              <span class="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">description</span>
              {{ app.cv_file_name }}
            </span>
            <button
              type="button"
              :disabled="downloadingCvId === app.id"
              class="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3.5 py-2 text-[13px] font-semibold text-text-primary transition-colors hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-60"
              @click="handleDownload(app)"
            >
              <span
                class="material-symbols-outlined text-[16px] text-primary"
                :class="{ 'animate-spin': downloadingCvId === app.id }"
                aria-hidden="true"
              >
                {{ downloadingCvId === app.id ? 'progress_activity' : 'download' }}
              </span>
              {{ downloadingCvId === app.id ? 'Mengunduh...' : 'Unduh CV (PDF)' }}
            </button>
          </div>
        </article>
      </section>

      <!-- Empty State -->
      <section
        v-else
        class="flex flex-col items-center justify-center rounded-md border border-border bg-surface px-6 py-14 text-center"
      >
        <span class="material-symbols-outlined text-[36px] text-text-subtle" aria-hidden="true">inbox</span>
        <h2 class="mt-3 font-headline text-lg font-semibold text-text-primary">Belum ada lamaran dikirim</h2>
        <p class="mt-1 max-w-md text-sm text-text-muted">
          Pilih posisi yang sesuai keahlian teknis Anda di katalog lowongan dan unggah CV PDF untuk mulai melamar.
        </p>
        <RouterLink
          to="/jobs"
          class="mt-4 rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover"
        >
          Lihat Katalog Lowongan
        </RouterLink>
      </section>
    </div>
  </AppLayout>
</template>
