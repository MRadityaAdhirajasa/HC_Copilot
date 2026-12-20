import { ref } from 'vue';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { INITIAL_DEMO_JOBS } from '@/lib/demoData';
import type { Job, JobPayload, JobStatus } from '@/types';

const jobs = ref<Job[]>(isSupabaseConfigured ? [] : INITIAL_DEMO_JOBS.map((j) => ({ ...j })));
const loading = ref(false);

export function useJobs() {
  async function fetchJobs(onlyOpen = false): Promise<Job[]> {
    loading.value = true;
    try {
      if (supabase) {
        let query = supabase.from('jobs').select('*').order('created_at', { ascending: false });
        if (onlyOpen) query = query.eq('status', 'open');
        const { data, error } = await query;
        if (error) throw new Error(error.message);
        jobs.value = (data as Job[]) ?? [];
        return jobs.value;
      }
      return onlyOpen ? jobs.value.filter((j) => j.status === 'open') : jobs.value;
    } finally {
      loading.value = false;
    }
  }

  async function fetchJobById(id: string): Promise<Job | null> {
    if (supabase) {
      const { data, error } = await supabase.from('jobs').select('*').eq('id', id).single();
      if (error) return null;
      return data as Job;
    }
    return jobs.value.find((j) => j.id === id) ?? null;
  }

  async function createJob(payload: JobPayload, createdBy?: string): Promise<Job> {
    if (supabase) {
      const { data, error } = await supabase
        .from('jobs')
        .insert({ ...payload, created_by: createdBy ?? null })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Gagal menyimpan lowongan baru.');
      const created = data as Job;
      jobs.value = [created, ...jobs.value];
      return created;
    }

    const created: Job = {
      ...payload,
      id: `job-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    jobs.value = [created, ...jobs.value];
    return created;
  }

  async function updateJob(id: string, payload: JobPayload): Promise<Job> {
    if (supabase) {
      const { data, error } = await supabase
        .from('jobs')
        .update(payload)
        .eq('id', id)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Gagal memperbarui lowongan.');
      const updated = data as Job;
      jobs.value = jobs.value.map((j) => (j.id === id ? updated : j));
      return updated;
    }

    const existing = jobs.value.find((j) => j.id === id);
    if (!existing) throw new Error('Lowongan tidak ditemukan.');
    const updated: Job = { ...existing, ...payload, updated_at: new Date().toISOString() };
    jobs.value = jobs.value.map((j) => (j.id === id ? updated : j));
    return updated;
  }

  async function toggleJobStatus(id: string, nextStatus: JobStatus): Promise<Job> {
    if (supabase) {
      const { data, error } = await supabase
        .from('jobs')
        .update({ status: nextStatus })
        .eq('id', id)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Gagal mengubah status lowongan.');
      const updated = data as Job;
      jobs.value = jobs.value.map((j) => (j.id === id ? updated : j));
      return updated;
    }

    const existing = jobs.value.find((j) => j.id === id);
    if (!existing) throw new Error('Lowongan tidak ditemukan.');
    const updated: Job = { ...existing, status: nextStatus, updated_at: new Date().toISOString() };
    jobs.value = jobs.value.map((j) => (j.id === id ? updated : j));
    return updated;
  }

  return { jobs, loading, fetchJobs, fetchJobById, createJob, updateJob, toggleJobStatus };
}
