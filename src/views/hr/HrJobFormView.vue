<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppLayout from '@/components/AppLayout.vue';
import SkillTagInput from '@/components/SkillTagInput.vue';
import { useJobs } from '@/composables/useJobs';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';
import type { EmploymentType, JobStatus } from '@/types';

const route = useRoute();
const router = useRouter();
const { fetchJobById, createJob, updateJob } = useJobs();
const { profile } = useAuth();
const { addToast } = useToast();

const jobId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null));
const isEdit = computed(() => Boolean(jobId.value));
const loading = ref(false);
const saving = ref(false);
const formError = ref<string | null>(null);

const form = reactive({
  title: '',
  department: 'Engineering',
  employment_type: 'Full-time' as EmploymentType,
  location: 'Hybrid - Jakarta',
  min_experience_years: 2,
  status: 'open' as JobStatus,
  description: '',
  required_skills: [] as string[],
  preferred_skills: [] as string[],
});

onMounted(async () => {
  if (!jobId.value) return;
  loading.value = true;
  try {
    const found = await fetchJobById(jobId.value);
    if (!found) {
      addToast('Lowongan tidak ditemukan.', 'error');
      router.replace('/hr/jobs');
      return;
    }
    form.title = found.title;
    form.department = found.department;
    form.employment_type = found.employment_type;
    form.location = found.location;
    form.min_experience_years = found.min_experience_years;
    form.status = found.status;
    form.description = found.description;
    form.required_skills = [...found.required_skills];
    form.preferred_skills = [...found.preferred_skills];
  } finally {
    loading.value = false;
  }
});

async function handleSubmit() {
  formError.value = null;
  if (!form.title.trim() || !form.department.trim() || !form.location.trim() || !form.description.trim()) {
    formError.value = 'Judul Role, Departemen, Lokasi, dan Deskripsi Pekerjaan wajib diisi.';
    return;
  }
  if (form.required_skills.length === 0) {
    formError.value = 'Tambahkan minimal 1 Required Skill (ketik lalu tekan Enter).';
    return;
  }

  saving.value = true;
  try {
    const payload = {
      title: form.title.trim(),
      department: form.department.trim(),
      employment_type: form.employment_type,
      location: form.location.trim(),
      min_experience_years: Math.max(0, Number(form.min_experience_years) || 0),
      status: form.status,
      description: form.description.trim(),
      required_skills: [...form.required_skills],
      preferred_skills: [...form.preferred_skills],
    };

    if (isEdit.value && jobId.value) {
      await updateJob(jobId.value, payload);
      addToast(`Lowongan "${payload.title}" berhasil diperbarui.`, 'success');
    } else {
      await createJob(payload, profile.value?.id);
      addToast(`Lowongan "${payload.title}" berhasil dibuat.`, 'success');
    }
    await router.push('/hr/jobs');
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Gagal menyimpan lowongan.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <AppLayout mode="hr">
    <header class="border-b border-border bg-surface px-8 py-6">
      <RouterLink
        to="/hr/jobs"
        class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover hover:underline"
      >
        &larr; Kembali ke Kelola Lowongan
      </RouterLink>
      <h1 class="mt-1.5 font-headline text-[28px] font-bold leading-tight text-text-primary">
        {{ isEdit ? 'Edit Lowongan' : 'Buat Lowongan Baru' }}
      </h1>
    </header>

    <main class="flex-1 p-8">
      <div v-if="loading" class="h-96 max-w-4xl animate-pulse rounded-md border border-border bg-surface" />

      <form
        v-else
        class="max-w-4xl rounded-md border border-border bg-surface p-7"
        novalidate
        @submit.prevent="handleSubmit"
      >
        <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-text-primary">Judul Role</span>
            <input
              v-model="form.title"
              type="text"
              required
              placeholder="Contoh: Backend Software Engineer (Junior–Mid)"
              class="rounded border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            />
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-text-primary">Departemen</span>
            <input
              v-model="form.department"
              type="text"
              required
              placeholder="Contoh: Engineering"
              class="rounded border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            />
          </label>
        </div>

        <div class="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-text-primary">Tipe Pekerjaan</span>
            <select
              v-model="form.employment_type"
              class="rounded border border-border bg-surface px-3 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            >
              <option value="Full-time">Full-time</option>
              <option value="Contract">Contract</option>
              <option value="Internship">Internship</option>
            </select>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-text-primary">Lokasi</span>
            <input
              v-model="form.location"
              type="text"
              required
              placeholder="Hybrid - Jakarta"
              class="rounded border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            />
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-text-primary">Minimal Pengalaman (Tahun)</span>
            <input
              v-model.number="form.min_experience_years"
              type="number"
              min="0"
              max="30"
              class="rounded border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary tabular-nums focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            />
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-semibold text-text-primary">Status</span>
            <select
              v-model="form.status"
              class="rounded border border-border bg-surface px-3 py-2.5 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            >
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </label>
        </div>

        <label class="mt-5 flex flex-col gap-1.5">
          <span class="text-[13px] font-semibold text-text-primary">Deskripsi Pekerjaan</span>
          <textarea
            v-model="form.description"
            rows="6"
            required
            placeholder="Tuliskan tanggung jawab dan kualifikasi teknis posisi ini..."
            class="rounded border border-border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
          />
        </label>

        <div class="mt-5 flex flex-col gap-1.5">
          <label for="required-skills-input" class="text-[13px] font-semibold text-text-primary">
            Required Skills
          </label>
          <SkillTagInput
            v-model="form.required_skills"
            input-id="required-skills-input"
            variant="required"
            placeholder="Ketik skill lalu tekan Enter..."
          />
          <p class="text-xs text-text-subtle">Wajib minimal 1 skill. Tekan Enter atau koma untuk menambah chip.</p>
        </div>

        <div class="mt-5 flex flex-col gap-1.5">
          <label for="preferred-skills-input" class="text-[13px] font-semibold text-text-primary">
            Preferred Skills (Opsional)
          </label>
          <SkillTagInput
            v-model="form.preferred_skills"
            input-id="preferred-skills-input"
            variant="preferred"
            placeholder="Ketik skill tambahan lalu tekan Enter..."
          />
        </div>

        <div
          v-if="formError"
          role="alert"
          class="mt-5 rounded border border-[#FCA5A5] bg-error-soft px-4 py-2.5 text-xs font-medium text-on-error-soft"
        >
          {{ formError }}
        </div>

        <footer class="mt-7 flex items-center justify-end gap-3 border-t border-border pt-5">
          <RouterLink
            to="/hr/jobs"
            class="rounded border border-border bg-surface px-5 py-2.5 text-[13px] font-semibold text-text-primary hover:bg-surface-subtle"
          >
            Batal
          </RouterLink>
          <button
            type="submit"
            :disabled="saving"
            class="rounded bg-primary px-6 py-2.5 text-[13px] font-semibold text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            {{ saving ? 'Menyimpan...' : 'Simpan Lowongan' }}
          </button>
        </footer>
      </form>
    </main>
  </AppLayout>
</template>
