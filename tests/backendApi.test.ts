import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { GET as healthGet } from '../api/health.js';
import { POST as screenPost } from '../api/screen.js';
import { POST as screenBatchPost } from '../api/screen-batch.js';
import { extractTextFromCv, MAX_CV_BYTES, PdfExtractionError } from '../api/_lib/pdfExtractor.js';
import { runFallbackScreening } from '../api/_lib/screeningFallback.js';
import { parseAiScreeningJson, parseGeminiScreeningJson } from '../api/_lib/screeningGemini.js';
import { runOpenAiCompatibleScreening } from '../api/_lib/screeningOpenAi.js';
import {
  evaluateCandidate,
  getScreeningConfig,
  screenAndPersistApplication,
  screenBatchAndPersist,
} from '../api/_lib/screeningService.js';
import {
  extractBearerToken,
  HttpError,
  isValidUuid,
  type ApplicationRecord,
  type AuthUser,
  type JobRecord,
} from '../api/_lib/supabaseAdmin.js';

const BACKEND_JOB: JobRecord = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Backend Software Engineer (Junior–Mid)',
  description: 'Membangun REST API dengan Python FastAPI dan PostgreSQL.',
  required_skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git'],
  preferred_skills: ['Docker', 'Redis', 'Node.js', 'CI/CD'],
  min_experience_years: 2,
};

const FRONTEND_JOB: JobRecord = {
  id: '22222222-2222-4222-8222-222222222222',
  title: 'Frontend Engineer (Vue.js)',
  description: 'Membangun SPA modern dengan Vue 3 dan TypeScript.',
  required_skills: ['Vue.js', 'JavaScript', 'TypeScript', 'HTML/CSS', 'REST API'],
  preferred_skills: ['Tailwind CSS', 'Vite', 'Pinia', 'Vitest'],
  min_experience_years: 1,
};

/** Build a valid single-page PDF containing plain ASCII text for pdf-parse testing. */
function buildMinimalPdf(text: string): Uint8Array<ArrayBuffer> {
  const escaped = text.replace(/([()\\])/g, '\\$1');
  const stream = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

function createFakeSupabaseClient(state: {
  applications: ApplicationRecord[];
  storageFiles?: Record<string, Blob>;
  updates?: Array<{ id: string; payload: Record<string, unknown> }>;
}): SupabaseClient {
  const updates = state.updates ?? [];
  const storageFiles = state.storageFiles ?? {};

  const from = (table: string) => {
    if (table !== 'applications') {
      throw new Error(`Unexpected table: ${table}`);
    }

    return {
      select: () => {
        const filters: Record<string, unknown> = {};
        const builder = {
          eq(col: string, val: unknown) {
            filters[col] = val;
            return builder;
          },
          order() {
            return builder;
          },
          async single() {
            const found = state.applications.find((app) =>
              Object.entries(filters).every(([k, v]) => (app as unknown as Record<string, unknown>)[k] === v),
            );
            return found
              ? { data: found, error: null }
              : { data: null, error: { message: 'Not found' } };
          },
          then(
            onFulfilled: (value: { data: ApplicationRecord[]; error: null }) => unknown,
            onRejected?: (reason: unknown) => unknown,
          ) {
            const matched = state.applications.filter((app) =>
              Object.entries(filters).every(([k, v]) => (app as unknown as Record<string, unknown>)[k] === v),
            );
            return Promise.resolve({ data: matched, error: null }).then(onFulfilled, onRejected);
          },
        };
        return builder;
      },
      update: (payload: Record<string, unknown>) => ({
        async eq(col: string, val: string) {
          if (col === 'id') {
            updates.push({ id: val, payload });
            const idx = state.applications.findIndex((a) => a.id === val);
            if (idx >= 0) {
              state.applications[idx] = {
                ...state.applications[idx],
                ...(payload as Partial<ApplicationRecord>),
              };
            }
          }
          return { error: null };
        },
      }),
    };
  };

  return {
    from,
    storage: {
      from: () => ({
        async download(path: string) {
          const blob = storageFiles[path];
          return blob
            ? { data: blob, error: null }
            : { data: null, error: { message: 'Object not found' } };
        },
      }),
    },
  } as unknown as SupabaseClient;
}

describe('Backend Fallback Screening Engine', () => {
  it('menghitung skor deterministik untuk 3 pelamar dummy (90 Strong Hire, 77 Hire, 21 No Go) tanpa culture_score', () => {
    const andi = runFallbackScreening({
      job: BACKEND_JOB,
      applicantName: 'Andi Pratama',
      yearsExperience: 3,
      cvText:
        'Andi Pratama — Backend Software Engineer. Skill: Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git.',
    });
    expect(andi.technical_score).toBe(90);
    expect(andi.status).toBe('Strong Hire');
    expect(andi.missing_skills).toEqual(['Node.js', 'CI/CD']);
    expect('culture_score' in andi).toBe(false);

    const sari = runFallbackScreening({
      job: FRONTEND_JOB,
      applicantName: 'Sari Dewi Kusuma',
      yearsExperience: 2,
      cvText:
        'Sari Dewi Kusuma — Frontend Developer. Skill: Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API.',
    });
    expect(sari.technical_score).toBe(77);
    expect(sari.status).toBe('Hire');
    expect(sari.missing_skills).toEqual(['TypeScript']);

    const ahmad = runFallbackScreening({
      job: BACKEND_JOB,
      applicantName: 'Ahmad Fauzi',
      yearsExperience: 1,
      cvText: 'Ahmad Fauzi — Web Dev. Skill: PHP, Laravel, MySQL, WordPress, jQuery, HTML, CSS, Git.',
    });
    expect(ahmad.technical_score).toBe(21);
    expect(ahmad.status).toBe('No Go');
    expect(ahmad.matched_skills).toEqual(['Git']);
  });

  it('mengalihkan bobot preferred skills ke required skills saat preferred_skills kosong', () => {
    const res = runFallbackScreening({
      job: {
        ...BACKEND_JOB,
        required_skills: ['Python', 'SQL'],
        preferred_skills: [],
        min_experience_years: 1,
      },
      applicantName: 'Tester',
      yearsExperience: 2,
      cvText: 'Pengalaman menggunakan Python dan SQL.',
    });
    expect(res.technical_score).toBe(100);
    expect(res.status).toBe('Strong Hire');
  });
});

describe('Gemini JSON Parser & Screening Service Orchestrator', () => {
  it('memvalidasi JSON AI/Gemini, membersihkan tag <think>/code fence, dan membuang culture_score', () => {
    const parsed = parseGeminiScreeningJson(
      '```json\n{"technical_score": 84.4, "culture_score": 99, "matched_skills": ["Python", "python", "FastAPI"], "missing_skills": ["Docker"], "summary_reason": "Kandidat kuat di Python dan FastAPI.", "status": "No Go"}\n```',
    );
    expect(parsed).toEqual({
      technical_score: 84,
      matched_skills: ['Python', 'FastAPI'],
      missing_skills: ['Docker'],
      summary_reason: 'Kandidat kuat di Python dan FastAPI.',
      status: 'Strong Hire',
      screening_mode: 'gemini',
    });
    expect('culture_score' in parsed).toBe(false);

    const parsedAi = parseAiScreeningJson(
      '<think>evaluasi internal</think>{"technical_score": 76, "matched_skills": ["Vue.js"], "missing_skills": ["TypeScript"], "summary_reason": "Cocok di Vue.js namun belum ada TypeScript.", "status": "Hire"}',
      'ai',
    );
    expect(parsedAi.screening_mode).toBe('ai');
    expect(parsedAi.technical_score).toBe(76);
    expect(parsedAi.status).toBe('Hire');
  });

  it('memanggil Token Router / OpenAI-compatible API dan otomatis fail-safe ke fallback saat gagal', async () => {
    const mockFetch: typeof fetch = async (url, init) => {
      expect(String(url)).toBe('https://api.tokenrouter.com/v1/chat/completions');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer sk-test-key');
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  technical_score: 91,
                  culture_score: 50,
                  matched_skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git'],
                  missing_skills: ['CI/CD'],
                  summary_reason: 'Kandidat sangat sesuai untuk Backend Software Engineer.',
                  status: 'Strong Hire',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const trResult = await runOpenAiCompatibleScreening(
      {
        job: BACKEND_JOB,
        applicantName: 'Andi Pratama',
        yearsExperience: 3,
        cvText: 'Python, FastAPI, PostgreSQL, REST API, Git, Docker, Redis',
      },
      {
        apiKey: 'sk-test-key',
        baseUrl: 'https://api.tokenrouter.com/v1',
        model: 'deepseek/deepseek-v4.1-flash-1214',
        fetchImpl: mockFetch,
      },
    );
    expect(trResult.screening_mode).toBe('ai');
    expect(trResult.technical_score).toBe(91);
    expect(trResult.status).toBe('Strong Hire');
    expect('culture_score' in trResult).toBe(false);

    expect(
      getScreeningConfig({
        AI_API_KEY: 'sk-test-key',
        AI_MODEL: 'deepseek/deepseek-v4.1-flash-1214',
      }),
    ).toEqual({
      screening_mode: 'ai',
      model: 'deepseek/deepseek-v4.1-flash-1214',
    });

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const trFailSafe = await evaluateCandidate(
      {
        job: BACKEND_JOB,
        applicantName: 'Andi Pratama',
        yearsExperience: 3,
        cvText: 'Python, FastAPI, PostgreSQL, REST API, Git, Docker, Redis',
      },
      {
        env: { AI_API_KEY: 'sk-test-key' },
        runOpenAi: async () => {
          throw new Error('503 Upstream unavailable');
        },
      },
    );
    errorSpy.mockRestore();

    expect(trFailSafe.screening_mode).toBe('fallback');
    expect(trFailSafe.technical_score).toBe(90);
  });

  it('memilih fallback secara default, mendukung SCREENING_PROVIDER=fallback, dan otomatis fail-safe saat Gemini gagal', async () => {
    expect(getScreeningConfig({ GEMINI_API_KEY: '' }).screening_mode).toBe('fallback');
    expect(
      getScreeningConfig({ GEMINI_API_KEY: 'AIzaTestKey123', SCREENING_PROVIDER: 'fallback' }).screening_mode,
    ).toBe('fallback');
    expect(getScreeningConfig({ GEMINI_API_KEY: 'AIzaTestKey123' }).screening_mode).toBe('gemini');

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failSafe = await evaluateCandidate(
      {
        job: BACKEND_JOB,
        applicantName: 'Andi Pratama',
        yearsExperience: 3,
        cvText: 'Python, FastAPI, PostgreSQL, REST API, Git, Docker, Redis',
      },
      {
        env: { GEMINI_API_KEY: 'AIzaTestKey123' },
        runGemini: async () => {
          throw new Error('Timeout 25s');
        },
      },
    );
    errorSpy.mockRestore();

    expect(failSafe.screening_mode).toBe('fallback');
    expect(failSafe.technical_score).toBe(90);
    expect(failSafe.status).toBe('Strong Hire');
  });
});

describe('PDF & TXT CV Extractor', () => {
  it('mengekstrak teks dari file TXT dan file PDF valid', async () => {
    const txtBytes = new TextEncoder().encode('  Andi Pratama\r\nSkill:   Python, FastAPI  ');
    const txtResult = await extractTextFromCv(txtBytes, { fileName: 'cv.txt', mimeType: 'text/plain' });
    expect(txtResult).toBe('Andi Pratama\nSkill: Python, FastAPI');

    const pdfBytes = buildMinimalPdf('Andi Pratama Python FastAPI PostgreSQL REST API Git');
    const pdfResult = await extractTextFromCv(pdfBytes, {
      fileName: 'CV_Andi.pdf',
      mimeType: 'application/pdf',
    });
    expect(pdfResult).toContain('Andi Pratama');
    expect(pdfResult).toContain('FastAPI');
  });

  it('menolak file kosong, file > 5 MB, dan PDF rusak dengan PdfExtractionError', async () => {
    await expect(extractTextFromCv(new Uint8Array(0), { fileName: 'empty.pdf' })).rejects.toThrow(
      PdfExtractionError,
    );
    await expect(
      extractTextFromCv(new Uint8Array(MAX_CV_BYTES + 1), { fileName: 'huge.pdf' }),
    ).rejects.toThrow(PdfExtractionError);
    await expect(
      extractTextFromCv(new TextEncoder().encode('%PDF-1.4 corrupted garbage'), { fileName: 'broken.pdf' }),
    ).rejects.toThrow(PdfExtractionError);
  });
});

describe('screenAndPersistApplication & screenBatchAndPersist', () => {
  const hrUser: AuthUser = {
    userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    email: 'hr@nusantaratech.demo',
    fullName: 'Rina HR Lead',
    role: 'hr',
  };
  const ownerApplicant: AuthUser = {
    userId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    email: 'andi.pratama@demo.mail',
    fullName: 'Andi Pratama',
    role: 'applicant',
  };
  const otherApplicant: AuthUser = {
    userId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    email: 'other@demo.mail',
    fullName: 'Other User',
    role: 'applicant',
  };

  it('mengunduh CV PDF dari Storage, mengekstrak teks, menghitung skor, dan menyimpan ke DB', async () => {
    const appId = '33333333-3333-4333-8333-333333333333';
    const updates: Array<{ id: string; payload: Record<string, unknown> }> = [];
    const pdfBytes = buildMinimalPdf('Andi Pratama Python FastAPI PostgreSQL REST API Git Docker Redis');
    const fakeClient = createFakeSupabaseClient({
      applications: [
        {
          id: appId,
          job_id: BACKEND_JOB.id,
          applicant_id: ownerApplicant.userId,
          applicant_name: 'Andi Pratama',
          applicant_email: ownerApplicant.email,
          years_experience: 3,
          cv_file_path: `${ownerApplicant.userId}/cv.pdf`,
          cv_file_name: 'CV_Andi.pdf',
          cv_extracted_text: null,
          status: 'Pending',
          job: BACKEND_JOB,
        },
      ],
      storageFiles: {
        [`${ownerApplicant.userId}/cv.pdf`]: new Blob([pdfBytes], { type: 'application/pdf' }),
      },
      updates,
    });

    const screened = await screenAndPersistApplication(fakeClient, appId, ownerApplicant, {
      env: { GEMINI_API_KEY: '' },
    });

    expect(screened.application_id).toBe(appId);
    expect(screened.technical_score).toBe(90);
    expect(screened.status).toBe('Strong Hire');
    expect(screened.screening_mode).toBe('fallback');
    expect(updates).toHaveLength(1);
    expect(updates[0].payload.cv_extracted_text).toContain('FastAPI');

    // Non-HR applicant cannot re-screen an already-screened application
    await expect(
      screenAndPersistApplication(fakeClient, appId, ownerApplicant, { env: { GEMINI_API_KEY: '' } }),
    ).rejects.toMatchObject({ status: 403 });

    // Unrelated applicant gets 403
    await expect(
      screenAndPersistApplication(fakeClient, appId, otherApplicant, { env: { GEMINI_API_KEY: '' } }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('menjalankan batch screening khusus HR untuk semua lamaran Pending dan menolak non-HR (403)', async () => {
    const fakeClient = createFakeSupabaseClient({
      applications: [
        {
          id: '44444444-4444-4444-8444-444444444441',
          job_id: BACKEND_JOB.id,
          applicant_id: ownerApplicant.userId,
          applicant_name: 'Andi Pratama',
          applicant_email: 'andi@demo.mail',
          years_experience: 3,
          cv_file_path: 'seed/andi.pdf',
          cv_file_name: 'andi.pdf',
          cv_extracted_text: 'Python, FastAPI, PostgreSQL, REST API, Docker, Redis, Git',
          status: 'Pending',
          job: BACKEND_JOB,
        },
        {
          id: '44444444-4444-4444-8444-444444444442',
          job_id: FRONTEND_JOB.id,
          applicant_id: otherApplicant.userId,
          applicant_name: 'Sari Dewi Kusuma',
          applicant_email: 'sari@demo.mail',
          years_experience: 2,
          cv_file_path: 'seed/sari.pdf',
          cv_file_name: 'sari.pdf',
          cv_extracted_text: 'Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API',
          status: 'Pending',
          job: FRONTEND_JOB,
        },
      ],
    });

    await expect(screenBatchAndPersist(fakeClient, ownerApplicant)).rejects.toBeInstanceOf(HttpError);
    await expect(screenBatchAndPersist(fakeClient, ownerApplicant)).rejects.toMatchObject({ status: 403 });

    const batch = await screenBatchAndPersist(fakeClient, hrUser, {}, { env: { GEMINI_API_KEY: '' } });
    expect(batch.processed).toBe(2);
    expect(batch.failed).toBe(0);
    expect(batch.screening_mode).toBe('fallback');
    expect(batch.results.map((r) => [r.technical_score, r.status])).toEqual([
      [90, 'Strong Hire'],
      [77, 'Hire'],
    ]);
  });
});

describe('Serverless Route Handlers & Auth Helpers', () => {
  it('GET /api/health mengembalikan status ok dan mode screening aktif', async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; screening_mode: string; model: string };
    expect(body.status).toBe('ok');
    expect(['fallback', 'gemini', 'ai']).toContain(body.screening_mode);
    expect(body.model).toBeTruthy();
  });

  it('POST /api/screen dan POST /api/screen-batch mengembalikan 401 saat Bearer token tidak ada', async () => {
    const req1 = new Request('http://localhost/api/screen', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ application_id: '33333333-3333-4333-8333-333333333333' }),
    });
    const res1 = await screenPost(req1);
    expect(res1.status).toBe(401);

    const req2 = new Request('http://localhost/api/screen-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const res2 = await screenBatchPost(req2);
    expect(res2.status).toBe(401);

    expect(extractBearerToken(new Request('http://localhost', { headers: { Authorization: 'Bearer abc123' } }))).toBe(
      'abc123',
    );
    expect(isValidUuid('33333333-3333-4333-8333-333333333333')).toBe(true);
    expect(isValidUuid('not-a-uuid')).toBe(false);
  });
});
