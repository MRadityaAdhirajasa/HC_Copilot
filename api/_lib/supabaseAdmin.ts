import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type UserRole = 'hr' | 'applicant';

export interface AuthUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface JobRecord {
  id: string;
  title: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
}

export interface ApplicationRecord {
  id: string;
  job_id: string;
  applicant_id: string;
  applicant_name: string;
  applicant_email: string;
  years_experience: number;
  cv_file_path: string;
  cv_file_name: string;
  cv_extracted_text: string | null;
  status: 'Pending' | 'Strong Hire' | 'Hire' | 'No Go';
  job: JobRecord | JobRecord[] | null;
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isSupabaseAdminConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return Boolean(
    url &&
      serviceKey &&
      !url.includes('your-project-ref') &&
      !serviceKey.includes('your-supabase-service-role-key'),
  );
}

let cachedAdminClient: SupabaseClient | null = null;
let cachedConfigKey = '';

export function getSupabaseAdmin(env: NodeJS.ProcessEnv = process.env): SupabaseClient {
  const url = (env.SUPABASE_URL || env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!isSupabaseAdminConfigured(env)) {
    throw new HttpError(
      500,
      'Konfigurasi server Supabase belum lengkap (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).',
    );
  }

  const configKey = `${url}::${serviceKey}`;
  if (!cachedAdminClient || cachedConfigKey !== configKey) {
    cachedAdminClient = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = configKey;
  }

  return cachedAdminClient;
}

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) return null;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1]?.trim() || null;
}

export async function authenticateRequest(
  request: Request,
  client: SupabaseClient = getSupabaseAdmin(),
): Promise<AuthUser> {
  const token = extractBearerToken(request);
  if (!token) {
    throw new HttpError(401, 'Header Authorization Bearer token wajib disertakan.');
  }

  const { data: authData, error: authError } = await client.auth.getUser(token);
  if (authError || !authData.user) {
    throw new HttpError(401, 'Token autentikasi tidak valid atau telah kedaluwarsa.');
  }

  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id, full_name, email, role')
    .eq('id', authData.user.id)
    .single();

  if (profileError || !profile) {
    throw new HttpError(403, 'Profil pengguna tidak ditemukan di sistem.');
  }

  const role = profile.role === 'hr' ? 'hr' : 'applicant';
  return {
    userId: profile.id as string,
    email: profile.email as string,
    fullName: profile.full_name as string,
    role,
  };
}

export function handleApiError(context: string, err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  console.error(`[${context}] Unhandled error:`, err);
  return Response.json(
    { error: 'Terjadi kesalahan internal server saat memproses permintaan.' },
    { status: 500 },
  );
}
