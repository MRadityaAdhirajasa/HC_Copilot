import { ref } from 'vue';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import {
  buildDemoCvFallbackBlob,
  getDemoCvFile,
  INITIAL_DEMO_APPLICATIONS,
  saveDemoCvFile,
} from '@/lib/demoData';
import {
  evaluateCandidateFallback,
  resolveCvContentType,
  resolveCvDownloadName,
} from '@/lib/fallbackScorer';
import { useAuth } from '@/composables/useAuth';
import { useJobs } from '@/composables/useJobs';
import type { Application, EmploymentType, ScreeningMode } from '@/types';

const applications = ref<Application[]>(
  isSupabaseConfigured ? [] : INITIAL_DEMO_APPLICATIONS.map((a) => ({ ...a })),
);
const loading = ref(false);
const downloadingCvId = ref<string | null>(null);
const screeningLoadingId = ref<string | null>(null);

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
const batchScreeningLoading = ref(false);
const screeningMode = ref<ScreeningMode>('fallback');
const screeningModel = ref<string>('gemini-2.5-flash');

interface MyApplicationRpcRow {
  id: string;
  job_id: string;
  applicant_id: string;
  applicant_name: string;
  applicant_email: string;
  portfolio_url: string | null;
  years_experience: number;
  cv_file_path: string;
  cv_file_name: string;
  created_at: string;
  job_title: string | null;
  job_department: string | null;
  job_location: string | null;
  job_employment_type: EmploymentType | null;
}

function toApplicantSafeApplication(
  row: Pick<
    Application,
    | 'id'
    | 'job_id'
    | 'applicant_id'
    | 'applicant_name'
    | 'applicant_email'
    | 'portfolio_url'
    | 'years_experience'
    | 'cv_file_path'
    | 'cv_file_name'
    | 'created_at'
    | 'job'
  >,
): Application {
  return {
    id: row.id,
    job_id: row.job_id,
    applicant_id: row.applicant_id,
    applicant_name: row.applicant_name,
    applicant_email: row.applicant_email,
    portfolio_url: row.portfolio_url ?? null,
    years_experience: row.years_experience,
    cv_file_path: row.cv_file_path,
    cv_file_name: row.cv_file_name,
    cv_extracted_text: null,
    technical_score: null,
    matched_skills: [],
    missing_skills: [],
    summary_reason: null,
    status: 'Pending',
    screening_mode: null,
    screened_at: null,
    created_at: row.created_at,
    job: row.job,
  };
}

function mapRpcRowToApplication(row: MyApplicationRpcRow): Application {
  return toApplicantSafeApplication({
    id: row.id,
    job_id: row.job_id,
    applicant_id: row.applicant_id,
    applicant_name: row.applicant_name,
    applicant_email: row.applicant_email,
    portfolio_url: row.portfolio_url,
    years_experience: row.years_experience,
    cv_file_path: row.cv_file_path,
    cv_file_name: row.cv_file_name,
    created_at: row.created_at,
    job: row.job_title
      ? {
          id: row.job_id,
          title: row.job_title,
          department: row.job_department || '',
          location: row.job_location || '',
          employment_type: row.job_employment_type || 'Full-time',
        }
      : undefined,
  });
}

function attachJobMetadata(items: Application[]): Application[] {
  const { jobs } = useJobs();
  return items.map((app) => {
    if (app.job) return app;
    const found = jobs.value.find((j) => j.id === app.job_id);
    return found
      ? {
          ...app,
          job: {
            id: found.id,
            title: found.title,
            department: found.department,
            location: found.location,
            employment_type: found.employment_type,
          },
        }
      : app;
  });
}

export function useApplications() {
  const { profile, getAccessToken } = useAuth();
  const { jobs } = useJobs();

  async function fetchScreeningHealth(): Promise<void> {
    if (!supabase) return;
    try {
      const res = await fetch('/api/health');
      if (!res.ok) return;
      const body = (await res.json()) as { screening_mode?: ScreeningMode; model?: string };
      if (body.screening_mode === 'ai' || body.screening_mode === 'gemini' || body.screening_mode === 'fallback') {
        screeningMode.value = body.screening_mode;
      }
      if (body.model) screeningModel.value = body.model;
    } catch {
      // Keep current mode if /api/health is unavailable during local frontend-only dev
    }
  }

  function setDemoScreeningMode(mode: ScreeningMode): void {
    screeningMode.value = mode;
  }

  async function fetchMyApplications(): Promise<Application[]> {
    loading.value = true;
    try {
      if (supabase && profile.value) {
        const { data, error } = await supabase.rpc('get_my_applications');
        if (error) throw new Error(error.message);
        const rows = ((data as MyApplicationRpcRow[] | null) ?? []).map(mapRpcRowToApplication);
        applications.value = rows;
        return rows;
      }
      const userId = profile.value?.id;
      return attachJobMetadata(applications.value.filter((a) => a.applicant_id === userId)).map(
        toApplicantSafeApplication,
      );
    } finally {
      loading.value = false;
    }
  }

  async function fetchAllApplications(filters?: { jobId?: string; status?: string }): Promise<Application[]> {
    loading.value = true;
    try {
      if (supabase) {
        let query = supabase
          .from('applications')
          .select('*, job:jobs(id, title, department, location, employment_type)')
          .order('created_at', { ascending: false });
        if (filters?.jobId) query = query.eq('job_id', filters.jobId);
        if (filters?.status) query = query.eq('status', filters.status);
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        applications.value = (data as Application[]) ?? [];
        return applications.value;
      }
      const enriched = attachJobMetadata(applications.value);
      applications.value = enriched;
      return enriched.filter((a) => {
        if (filters?.jobId && a.job_id !== filters.jobId) return false;
        if (filters?.status && a.status !== filters.status) return false;
        return true;
      });
    } finally {
      loading.value = false;
    }
  }

  function hasApplied(jobId: string): boolean {
    if (!profile.value) return false;
    return applications.value.some((a) => a.job_id === jobId && a.applicant_id === profile.value!.id);
  }

  async function submitApplication(input: {
    jobId: string;
    applicantName: string;
    yearsExperience: number;
    portfolioUrl: string;
    cvFile: File;
  }): Promise<Application> {
    if (!profile.value) throw new Error('Silakan masuk terlebih dahulu untuk melamar.');
    if (hasApplied(input.jobId)) {
      throw new Error('Anda sudah pernah melamar posisi ini.');
    }

    if (supabase) {
      const contentType = resolveCvContentType(input.cvFile.name);
      const ext = contentType === 'text/plain' ? 'txt' : 'pdf';
      const storagePath = `${profile.value.id}/${input.jobId}_${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('cvs')
        .upload(storagePath, input.cvFile, { contentType, upsert: false });
      if (uploadErr) throw new Error(`Gagal mengunggah CV: ${uploadErr.message}`);

      const { data, error: insertErr } = await supabase
        .from('applications')
        .insert({
          job_id: input.jobId,
          applicant_id: profile.value.id,
          applicant_name: input.applicantName.trim() || profile.value.full_name,
          applicant_email: profile.value.email,
          portfolio_url: input.portfolioUrl.trim() || null,
          years_experience: input.yearsExperience,
          cv_file_path: storagePath,
          cv_file_name: input.cvFile.name,
          status: 'Pending',
        })
        .select(
          'id, job_id, applicant_id, applicant_name, applicant_email, portfolio_url, years_experience, cv_file_path, cv_file_name, created_at, job:jobs(id, title, department, location, employment_type)',
        )
        .single();

      if (insertErr || !data) {
        // Cleanup orphan file if DB insert fails (e.g., duplicate constraint)
        await supabase.storage.from('cvs').remove([storagePath]);
        if (insertErr?.code === '23505') {
          throw new Error('Anda sudah melamar posisi ini sebelumnya.');
        }
        throw new Error(insertErr?.message || 'Gagal mengirim lamaran.');
      }

      const created = toApplicantSafeApplication(data as unknown as Application);
      applications.value = [created, ...applications.value];
      return created;
    }

    // Demo mode: read .txt content directly or synthesize clean text preview for uploaded .pdf
    let extractedText = `${input.applicantName} (${input.yearsExperience} tahun pengalaman). File CV: ${input.cvFile.name}.`;
    if (input.cvFile.name.toLowerCase().endsWith('.txt')) {
      extractedText = await input.cvFile.text();
    }

    const job = jobs.value.find((j) => j.id === input.jobId);
    const demoStoragePath = `demo/${profile.value.id}/${input.jobId}_${Date.now()}_${input.cvFile.name}`;
    saveDemoCvFile(demoStoragePath, input.cvFile);

    const created: Application = {
      id: `app-${Date.now()}`,
      job_id: input.jobId,
      applicant_id: profile.value.id,
      applicant_name: input.applicantName.trim() || profile.value.full_name,
      applicant_email: profile.value.email,
      portfolio_url: input.portfolioUrl.trim() || null,
      years_experience: input.yearsExperience,
      cv_file_path: demoStoragePath,
      cv_file_name: input.cvFile.name,
      cv_extracted_text: extractedText,
      technical_score: null,
      matched_skills: [],
      missing_skills: [],
      summary_reason: null,
      status: 'Pending',
      screening_mode: null,
      screened_at: null,
      created_at: new Date().toISOString(),
      job: job
        ? {
            id: job.id,
            title: job.title,
            department: job.department,
            location: job.location,
            employment_type: job.employment_type,
          }
        : undefined,
    };
    applications.value = [created, ...applications.value];
    return created;
  }

  async function downloadCv(app: Application): Promise<string> {
    if (!app.cv_file_path) {
      throw new Error('Berkas CV tidak tersedia untuk lamaran ini.');
    }

    const fileName = resolveCvDownloadName(app.cv_file_name, app.cv_file_path);
    const mimeType = resolveCvContentType(fileName, app.cv_file_path);

    downloadingCvId.value = app.id;
    try {
      if (supabase) {
        const { data, error } = await supabase.storage.from('cvs').download(app.cv_file_path);
        if (error || !data) {
          const msg = (error?.message || '').trim();
          const status =
            (error as { statusCode?: string | number; status?: number } | null)?.statusCode ??
            (error as { status?: number } | null)?.status;
          if (/not\s*found/i.test(msg) || status === 404 || status === '404' || !msg || msg === '{}') {
            throw new Error('File CV belum tersedia di penyimpanan Supabase Storage.');
          }
          throw new Error(`Gagal mengunduh CV: ${msg}`);
        }

        const typedBlob = data.type === mimeType ? data : new Blob([data], { type: mimeType });
        triggerBlobDownload(typedBlob, fileName);
        return fileName;
      }

      const stored = getDemoCvFile(app.cv_file_path);
      if (stored) {
        const typedBlob = stored.type === mimeType ? stored : new Blob([stored], { type: mimeType });
        triggerBlobDownload(typedBlob, fileName);
        return fileName;
      }

      const fallback = buildDemoCvFallbackBlob(app);
      triggerBlobDownload(fallback.blob, fallback.fileName);
      return fallback.fileName;
    } finally {
      downloadingCvId.value = null;
    }
  }

  async function screenApplication(applicationId: string): Promise<Application> {
    screeningLoadingId.value = applicationId;
    try {
      if (supabase) {
        const token = await getAccessToken();
        const res = await fetch('/api/screen', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ application_id: applicationId }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || 'Gagal menjalankan screening kandidat.');
        }
        const result = (await res.json()) as Partial<Application>;
        applications.value = applications.value.map((a) => (a.id === applicationId ? { ...a, ...result } : a));
        const updated = applications.value.find((a) => a.id === applicationId);
        if (!updated) throw new Error('Data lamaran tidak ditemukan.');
        return updated;
      }

      // Demo mode deterministic evaluation using current selected screeningMode (fallback or gemini)
      await new Promise((r) => setTimeout(r, 350));
      const target = applications.value.find((a) => a.id === applicationId);
      if (!target) throw new Error('Lamaran tidak ditemukan.');
      const job = jobs.value.find((j) => j.id === target.job_id);
      if (!job) throw new Error('Lowongan terkait tidak ditemukan.');

      const evalResult = evaluateCandidateFallback(
        job,
        target.cv_extracted_text || '',
        target.years_experience,
        screeningMode.value,
      );
      const updated: Application = {
        ...target,
        ...evalResult,
        screened_at: new Date().toISOString(),
      };
      applications.value = applications.value.map((a) => (a.id === applicationId ? updated : a));
      return updated;
    } finally {
      screeningLoadingId.value = null;
    }
  }

  async function screenBatchApplications(jobId?: string): Promise<number> {
    batchScreeningLoading.value = true;
    try {
      if (supabase) {
        const token = await getAccessToken();
        const res = await fetch('/api/screen-batch', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ job_id: jobId || undefined, include_rescreen: false }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || 'Gagal menjalankan batch screening.');
        }
        const data = (await res.json()) as { processed: number };
        await fetchAllApplications(jobId ? { jobId } : undefined);
        return data.processed;
      }

      const targets = applications.value.filter(
        (a) => a.status === 'Pending' && (!jobId || a.job_id === jobId),
      );
      for (const app of targets) {
        await screenApplication(app.id);
      }
      return targets.length;
    } finally {
      batchScreeningLoading.value = false;
    }
  }

  return {
    applications,
    loading,
    downloadingCvId,
    screeningLoadingId,
    batchScreeningLoading,
    screeningMode,
    screeningModel,
    fetchScreeningHealth,
    setDemoScreeningMode,
    fetchMyApplications,
    fetchAllApplications,
    hasApplied,
    submitApplication,
    downloadCv,
    openCv: downloadCv,
    screenApplication,
    screenBatchApplications,
  };
}
