<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppLayout from '@/components/AppLayout.vue';
import CvUploader from '@/components/CvUploader.vue';
import { useJobs } from '@/composables/useJobs';
import { useApplications } from '@/composables/useApplications';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';
import type { Job } from '@/types';

const route = useRoute();
const router = useRouter();
const { fetchJobById } = useJobs();
const { hasApplied, submitApplication, fetchMyApplications } = useApplications();
const { profile, isAuthenticated, isHr } = useAuth();
const { addToast } = useToast();

const job = ref<Job | null>(null);
const loading = ref(true);
const submitting = ref(false);

const applicantName = ref('');
const yearsExperience = ref<number>(1);
const portfolioUrl = ref('');
const cvFile = ref<File | null>(null);
const formError = ref<string | null>(null);

const alreadyApplied = computed(() => (job.value ? hasApplied(job.value.id) : false));

const parsedSections = computed(() => {
  if (!job.value) return [];
  return job.value.description
    .split('\n\n')
    .map((block) => block.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);
});

onMounted(async () => {
  loading.value = true;
  try {
    const id = String(route.params.id || '');
    job.value = await fetchJobById(id);
    if (profile.value) {
      applicantName.value = profile.value.full_name;
      if (profile.value.role === 'applicant') {
        await fetchMyApplications();
      }
    }
  } finally {
    loading.value = false;
  }
});

async function handleSubmit() {
  formError.value = null;
  if (!job.value) return;
  if (!isAuthenticated.value) {
    router.push({ path: '/login', query: { redirect: route.fullPath } });
    return;
  }
  if (!applicantName.value.trim()) {
    formError.value = 'Nama lengkap wajib diisi.';
    return;
  }
  if (!cvFile.value) {
    formError.value = 'Silakan unggah file CV (.pdf atau .txt, maks 5 MB) terlebih dahulu.';
    return;
  }

  submitting.value = true;
  try {
    await submitApplication({
      jobId: job.value.id,
      applicantName: applicantName.value,
      yearsExperience: Math.max(0, Number(yearsExperience.value) || 0),
      portfolioUrl: portfolioUrl.value,
      cvFile: cvFile.value,
    });
    addToast(`Lamaran untuk ${job.value.title} berhasil dikirim!`, 'success');
    await router.push('/my-applications');
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Gagal mengirim lamaran.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AppLayout mode="applicant">
    <div class="flex flex-col gap-5">
      <RouterLink
        to="/jobs"
        class="inline-flex w-fit items-center gap-1.5 text-[13px] font-medium text-primary hover:text-primary-hover hover:underline"
      >
        &larr; Kembali ke Daftar Lowongan
      </RouterLink>

      <div v-if="loading" class="h-80 animate-pulse rounded-md border border-border bg-surface" />

      <div
        v-else-if="!job"
        class="rounded-md border border-border bg-surface p-10 text-center"
      >
        <h1 class="font-headline text-xl font-bold text-text-primary">Lowongan tidak ditemukan</h1>
        <p class="mt-2 text-sm text-text-muted">Posisi ini mungkin sudah dihapus atau tautan tidak valid.</p>
      </div>

      <!-- 2-Column Layout (7/12 Left JD, 5/12 Right Sticky Form) -->
      <div v-else class="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <!-- Left: Job Detail -->
        <article class="rounded-md border border-border bg-surface p-7 lg:col-span-7">
          <header class="border-b border-border pb-5">
            <h1 class="font-headline text-[26px] font-bold leading-tight text-text-primary">
              {{ job.title }}
            </h1>
            <p class="mt-2 text-[13px] text-text-muted tabular-nums">
              {{ job.department }} &middot; {{ job.location }} &middot; {{ job.employment_type }} &middot; Min.
              {{ job.min_experience_years }} tahun
            </p>
          </header>

          <section class="mt-6 space-y-5">
            <h2 class="font-headline text-lg font-semibold text-text-primary">Deskripsi Pekerjaan</h2>
            <div v-for="(lines, idx) in parsedSections" :key="idx" class="space-y-2 text-sm leading-relaxed text-text-muted">
              <template v-for="(line, lineIdx) in lines" :key="lineIdx">
                <h3
                  v-if="line.endsWith(':') && !line.startsWith('-')"
                  class="font-semibold text-text-primary"
                >
                  {{ line.slice(0, -1) }}
                </h3>
                <ul v-else-if="line.startsWith('-')" class="list-disc pl-5">
                  <li>{{ line.replace(/^-\s*/, '') }}</li>
                </ul>
                <p v-else>{{ line }}</p>
              </template>
            </div>
          </section>

          <section class="mt-7 space-y-4 border-t border-border pt-6">
            <div>
              <h3 class="text-xs font-semibold text-text-primary">Required Skills</h3>
              <div class="mt-2.5 flex flex-wrap gap-2">
                <span
                  v-for="skill in job.required_skills"
                  :key="skill"
                  class="rounded-full border border-primary-border/70 bg-primary-soft px-3 py-1 text-xs font-semibold text-on-primary-soft"
                >
                  {{ skill }}
                </span>
              </div>
            </div>

            <div v-if="job.preferred_skills.length > 0">
              <h3 class="text-xs font-semibold text-text-primary">Preferred Skills</h3>
              <div class="mt-2.5 flex flex-wrap gap-2">
                <span
                  v-for="skill in job.preferred_skills"
                  :key="skill"
                  class="rounded-full bg-surface-subtle px-3 py-1 text-xs font-semibold text-on-surface-subtle"
                >
                  {{ skill }}
                </span>
              </div>
            </div>
          </section>
        </article>

        <!-- Right: Sticky Application Panel -->
        <aside
          class="rounded-md border border-border bg-surface p-6 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_-4px_rgba(15,23,42,0.05)] lg:sticky lg:top-24 lg:col-span-5"
        >
          <h2 class="font-headline text-xl font-bold text-text-primary">Lamar Posisi Ini</h2>
          <p class="mt-1 text-xs text-text-muted">
            Lengkapi profil singkat dan unggah CV terbaru Anda dalam format PDF.
          </p>

          <!-- HR Preview Notice -->
          <div v-if="isHr" class="mt-5 rounded-md border border-primary-border bg-primary-soft p-4 text-xs text-on-primary-soft">
            Anda sedang masuk dengan akun <strong>HR</strong>. Halaman lamaran hanya aktif untuk akun pelamar kerja.
          </div>

          <!-- Already Applied State -->
          <div
            v-else-if="alreadyApplied"
            class="mt-5 flex flex-col gap-3 rounded-md border border-[#86EFAC] bg-status-strong-hire/70 p-4"
          >
            <div class="flex items-center gap-2 text-sm font-semibold text-on-status-strong-hire">
              <span class="material-symbols-outlined text-[20px]">check_circle</span>
              <span>Anda sudah melamar posisi ini</span>
            </div>
            <p class="text-xs text-on-status-strong-hire/90">
              Satu pelamar hanya dapat mengirimkan satu lamaran untuk role yang sama. Pantau progresnya di halaman Lamaran Saya.
            </p>
            <RouterLink
              to="/my-applications"
              class="inline-flex w-fit items-center gap-1 rounded bg-primary px-4 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover"
            >
              Lihat di Lamaran Saya &rarr;
            </RouterLink>
          </div>

          <!-- Closed Job Notice -->
          <div
            v-else-if="job.status === 'closed'"
            class="mt-5 rounded-md border border-border bg-surface-subtle p-4 text-xs text-text-muted"
          >
            Lowongan ini sedang ditutup dan tidak menerima lamaran baru.
          </div>

          <!-- Guest Notice -->
          <div
            v-else-if="!isAuthenticated"
            class="mt-5 flex flex-col gap-3 rounded-md border border-border bg-canvas p-4"
          >
            <p class="text-xs text-text-muted">
              Masuk atau daftar akun pelamar terlebih dahulu untuk mengunggah CV dan mengirim lamaran ke posisi ini.
            </p>
            <div class="flex gap-2">
              <RouterLink
                :to="{ path: '/login', query: { redirect: route.fullPath } }"
                class="flex-1 rounded bg-primary px-4 py-2 text-center text-xs font-semibold text-on-primary hover:bg-primary-hover"
              >
                Masuk
              </RouterLink>
              <RouterLink
                to="/register"
                class="flex-1 rounded border border-border bg-surface px-4 py-2 text-center text-xs font-semibold text-text-primary hover:bg-surface-subtle"
              >
                Daftar Pelamar
              </RouterLink>
            </div>
          </div>

          <!-- Application Form -->
          <form v-else class="mt-5 flex flex-col gap-4" novalidate @submit.prevent="handleSubmit">
            <label class="flex flex-col gap-1.5">
              <span class="text-[13px] font-medium text-text-primary">Nama Lengkap</span>
              <input
                v-model="applicantName"
                type="text"
                required
                class="w-full rounded border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
            </label>

            <label class="flex flex-col gap-1.5">
              <span class="text-[13px] font-medium text-text-primary">Pengalaman Kerja (Tahun)</span>
              <input
                v-model.number="yearsExperience"
                type="number"
                min="0"
                max="50"
                required
                class="w-full rounded border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
            </label>

            <label class="flex flex-col gap-1.5">
              <span class="text-[13px] font-medium text-text-primary">Portfolio / GitHub (Opsional)</span>
              <div class="relative flex items-center">
                <span
                  aria-hidden="true"
                  class="material-symbols-outlined pointer-events-none absolute left-3.5 text-[18px] text-text-subtle"
                >
                  link
                </span>
                <input
                  v-model="portfolioUrl"
                  type="url"
                  placeholder="https://github.com/username"
                  class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-text-primary placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
                />
              </div>
            </label>

            <div class="flex flex-col gap-1.5">
              <span class="text-[13px] font-medium text-text-primary">Upload CV (PDF, maks 5 MB)</span>
              <CvUploader v-model="cvFile" />
            </div>

            <div
              v-if="formError"
              role="alert"
              class="rounded border border-[#FCA5A5] bg-error-soft px-3.5 py-2.5 text-xs font-medium text-on-error-soft"
            >
              {{ formError }}
            </div>

            <button
              type="submit"
              :disabled="submitting"
              class="mt-1 inline-flex w-full items-center justify-center rounded bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {{ submitting ? 'Mengirim Lamaran...' : 'Kirim Lamaran' }}
            </button>
          </form>
        </aside>
      </div>
    </div>
  </AppLayout>
</template>
