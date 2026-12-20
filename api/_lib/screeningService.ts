import type { SupabaseClient } from '@supabase/supabase-js';
import { extractTextFromCv, PdfExtractionError } from './pdfExtractor.js';
import {
  runFallbackScreening,
  type ScreeningInput,
  type ScreeningMode,
  type ScreeningResult,
} from './screeningFallback.js';
import { DEFAULT_GEMINI_MODEL, runGeminiScreening } from './screeningGemini.js';
import {
  DEFAULT_AI_BASE_URL,
  DEFAULT_AI_MODEL,
  runOpenAiCompatibleScreening,
} from './screeningOpenAi.js';
import {
  HttpError,
  type ApplicationRecord,
  type AuthUser,
  type JobRecord,
} from './supabaseAdmin.js';

export interface ScreeningConfig {
  screening_mode: ScreeningMode;
  model: string;
}

export interface ScreenedApplicationResponse extends ScreeningResult {
  application_id: string;
  screened_at: string;
}

export interface ScreeningDependencies {
  env?: NodeJS.ProcessEnv;
  runOpenAi?: (input: ScreeningInput) => Promise<ScreeningResult>;
  runGemini?: (input: ScreeningInput) => Promise<ScreeningResult>;
  runFallback?: (input: ScreeningInput) => ScreeningResult;
}

function isUsableApiKey(value: string | undefined): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !lower.includes('your-') && !lower.includes('placeholder') && !lower.includes('<your');
}

export function getScreeningConfig(env: NodeJS.ProcessEnv = process.env): ScreeningConfig {
  const forcedProvider = (env.SCREENING_PROVIDER || '').trim().toLowerCase();
  const hasAiKey = isUsableApiKey(env.AI_API_KEY);
  const hasGeminiKey = isUsableApiKey(env.GEMINI_API_KEY);

  const aiModel = (env.AI_MODEL || DEFAULT_AI_MODEL).trim() || DEFAULT_AI_MODEL;
  const geminiModel = (env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;

  if (forcedProvider === 'fallback') {
    return { screening_mode: 'fallback', model: hasAiKey ? aiModel : geminiModel };
  }
  if (hasAiKey) {
    return { screening_mode: 'ai', model: aiModel };
  }
  if (hasGeminiKey) {
    return { screening_mode: 'gemini', model: geminiModel };
  }
  return { screening_mode: 'fallback', model: geminiModel };
}

export async function evaluateCandidate(
  input: ScreeningInput,
  deps: ScreeningDependencies = {},
): Promise<ScreeningResult> {
  const env = deps.env ?? process.env;
  const config = getScreeningConfig(env);
  const fallbackFn = deps.runFallback ?? runFallbackScreening;

  if (config.screening_mode === 'ai') {
    const openAiFn =
      deps.runOpenAi ??
      ((payload: ScreeningInput) =>
        runOpenAiCompatibleScreening(payload, {
          apiKey: env.AI_API_KEY,
          baseUrl: env.AI_BASE_URL || DEFAULT_AI_BASE_URL,
          model: config.model,
        }));

    try {
      return await openAiFn(input);
    } catch (err) {
      // Fail-safe: automatically fall back to deterministic rule engine if AI API fails or times out
      console.error('[screeningService] Token Router AI screening failed, using fallback engine:', err);
      return fallbackFn(input);
    }
  }

  if (config.screening_mode === 'gemini') {
    const geminiFn =
      deps.runGemini ??
      ((payload: ScreeningInput) =>
        runGeminiScreening(payload, {
          apiKey: env.GEMINI_API_KEY,
          model: config.model,
        }));

    try {
      return await geminiFn(input);
    } catch (err) {
      // Fail-safe: automatically fall back to deterministic rule engine if Gemini fails or times out
      console.error('[screeningService] Gemini screening failed, using fallback engine:', err);
      return fallbackFn(input);
    }
  }

  return fallbackFn(input);
}

function unwrapJoinedJob(job: JobRecord | JobRecord[] | null): JobRecord | null {
  if (!job) return null;
  return Array.isArray(job) ? (job[0] ?? null) : job;
}

async function resolveCvText(
  client: SupabaseClient,
  application: ApplicationRecord,
): Promise<string> {
  const cached = application.cv_extracted_text?.trim();
  if (cached) return cached;

  if (!application.cv_file_path) {
    throw new HttpError(404, 'Path file CV tidak tersedia untuk lamaran ini.');
  }

  const { data: fileBlob, error: downloadError } = await client.storage
    .from('cvs')
    .download(application.cv_file_path);

  if (downloadError || !fileBlob) {
    throw new HttpError(404, 'File CV tidak ditemukan di Supabase Storage.');
  }

  try {
    const buffer = await fileBlob.arrayBuffer();
    return await extractTextFromCv(buffer, {
      fileName: application.cv_file_name,
      mimeType: fileBlob.type,
    });
  } catch (err) {
    if (err instanceof PdfExtractionError) {
      throw new HttpError(422, err.message);
    }
    throw new HttpError(422, 'File CV rusak atau tidak memiliki teks yang dapat dibaca.');
  }
}

export async function screenAndPersistApplication(
  client: SupabaseClient,
  applicationId: string,
  authUser: AuthUser,
  deps: ScreeningDependencies = {},
): Promise<ScreenedApplicationResponse> {
  const { data: row, error: fetchError } = await client
    .from('applications')
    .select(
      'id, job_id, applicant_id, applicant_name, applicant_email, years_experience, cv_file_path, cv_file_name, cv_extracted_text, status, job:jobs(id, title, description, required_skills, preferred_skills, min_experience_years)',
    )
    .eq('id', applicationId)
    .single();

  if (fetchError || !row) {
    throw new HttpError(404, 'Lamaran tidak ditemukan.');
  }

  const application = row as unknown as ApplicationRecord;

  const isHr = authUser.role === 'hr';
  const isOwner = application.applicant_id === authUser.userId;

  if (!isHr && !isOwner) {
    throw new HttpError(403, 'Anda tidak memiliki akses untuk memproses lamaran ini.');
  }
  if (!isHr && application.status !== 'Pending') {
    throw new HttpError(403, 'Hanya HR yang dapat menjalankan screening ulang.');
  }

  const job = unwrapJoinedJob(application.job);
  if (!job) {
    throw new HttpError(404, 'Data lowongan terkait tidak ditemukan.');
  }

  const cvText = await resolveCvText(client, application);
  const result = await evaluateCandidate(
    {
      job: {
        title: job.title,
        description: job.description,
        required_skills: job.required_skills ?? [],
        preferred_skills: job.preferred_skills ?? [],
        min_experience_years: job.min_experience_years ?? 0,
      },
      applicantName: application.applicant_name,
      yearsExperience: application.years_experience ?? 0,
      cvText,
    },
    deps,
  );

  const screened_at = new Date().toISOString();

  const { error: updateError } = await client
    .from('applications')
    .update({
      cv_extracted_text: cvText,
      technical_score: result.technical_score,
      matched_skills: result.matched_skills,
      missing_skills: result.missing_skills,
      summary_reason: result.summary_reason,
      status: result.status,
      screening_mode: result.screening_mode,
      screened_at,
    })
    .eq('id', application.id);

  if (updateError) {
    console.error('[screeningService] Failed to persist screening result:', updateError);
    throw new HttpError(500, 'Gagal menyimpan hasil screening ke database.');
  }

  return {
    application_id: application.id,
    technical_score: result.technical_score,
    matched_skills: result.matched_skills,
    missing_skills: result.missing_skills,
    summary_reason: result.summary_reason,
    status: result.status,
    screening_mode: result.screening_mode,
    screened_at,
  };
}

export interface BatchScreeningItemResult {
  application_id: string;
  technical_score: number;
  status: Exclude<ScreeningResult['status'], 'Pending'>;
  screening_mode: ScreeningMode;
}

export interface BatchScreeningErrorItem {
  application_id: string;
  error: string;
}

export interface BatchScreeningResponse {
  processed: number;
  failed: number;
  screening_mode: ScreeningMode;
  results: BatchScreeningItemResult[];
  errors?: BatchScreeningErrorItem[];
}

export async function screenBatchAndPersist(
  client: SupabaseClient,
  authUser: AuthUser,
  options: { jobId?: string; includeRescreen?: boolean } = {},
  deps: ScreeningDependencies = {},
): Promise<BatchScreeningResponse> {
  if (authUser.role !== 'hr') {
    throw new HttpError(403, 'Hanya HR yang dapat menjalankan batch screening.');
  }

  let query = client
    .from('applications')
    .select('id')
    .order('created_at', { ascending: true });

  if (options.jobId) {
    query = query.eq('job_id', options.jobId);
  }
  if (!options.includeRescreen) {
    query = query.eq('status', 'Pending');
  }

  const { data: rows, error: listError } = await query;
  if (listError) {
    console.error('[screeningService] Failed to list applications for batch screening:', listError);
    throw new HttpError(500, 'Gagal mengambil daftar lamaran untuk batch screening.');
  }

  const targets = (rows ?? []) as Array<{ id: string }>;
  const results: BatchScreeningItemResult[] = [];
  const errors: BatchScreeningErrorItem[] = [];

  for (const target of targets) {
    try {
      const screened = await screenAndPersistApplication(client, target.id, authUser, deps);
      results.push({
        application_id: screened.application_id,
        technical_score: screened.technical_score,
        status: screened.status,
        screening_mode: screened.screening_mode,
      });
    } catch (err) {
      const message = err instanceof HttpError ? err.message : 'Gagal memproses screening kandidat.';
      console.error(`[screeningService] Batch item failed (${target.id}):`, err);
      errors.push({ application_id: target.id, error: message });
    }
  }

  const config = getScreeningConfig(deps.env ?? process.env);
  const effectiveMode: ScreeningMode = results.some((r) => r.screening_mode === 'ai')
    ? 'ai'
    : results.some((r) => r.screening_mode === 'gemini')
      ? 'gemini'
      : results.length > 0
        ? 'fallback'
        : config.screening_mode;

  return {
    processed: results.length,
    failed: errors.length,
    screening_mode: effectiveMode,
    results,
    ...(errors.length > 0 ? { errors } : {}),
  };
}

