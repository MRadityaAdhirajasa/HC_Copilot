import { GoogleGenAI } from '@google/genai';
import {
  classifyTechnicalScore,
  type ScreeningInput,
  type ScreeningResult,
} from './screeningFallback.js';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const AI_TIMEOUT_MS = 25_000;
const MAX_CV_PROMPT_CHARS = 20_000;

export const SYSTEM_INSTRUCTION = [
  'Anda adalah Technical Recruiter senior. Evaluasi kecocokan kandidat berdasarkan Job Description dan daftar skill yang dibutuhkan.',
  'Fokus HANYA pada kesesuaian teknis, pengalaman relevan, dan kualifikasi pekerjaan.',
  'JANGAN menilai atau membuat skor budaya (culture / culture_score).',
  'Kembalikan HANYA JSON valid tanpa teks tambahan.',
].join('\n');

export function buildScreeningPrompt(input: ScreeningInput): string {
  const cvExcerpt =
    input.cvText.length > MAX_CV_PROMPT_CHARS
      ? `${input.cvText.slice(0, MAX_CV_PROMPT_CHARS)}\n[...dipotong karena panjang...]`
      : input.cvText;

  return `Data Lowongan:
- Posisi: ${input.job.title}
- Deskripsi: ${input.job.description}
- Required Skills: ${JSON.stringify(input.job.required_skills)}
- Preferred Skills: ${JSON.stringify(input.job.preferred_skills)}
- Minimal Pengalaman: ${input.job.min_experience_years} tahun

Data Kandidat:
- Nama: ${input.applicantName}
- Pengalaman: ${input.yearsExperience} tahun
- Isi CV:
${cvExcerpt}

Kembalikan HANYA JSON valid dengan skema persis berikut:
{
  "technical_score": <integer 0-100>,
  "matched_skills": ["..."],
  "missing_skills": ["..."],
  "summary_reason": "<2-3 kalimat ringkas dalam Bahasa Indonesia>",
  "status": "<Strong Hire (>=80) | Hire (60-79) | No Go (<60)>"
}`;
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

export function parseAiScreeningJson(
  rawText: string,
  mode: 'gemini' | 'ai' = 'gemini',
): ScreeningResult {
  const stripped = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripped) as Record<string, unknown>;
  } catch {
    throw new Error('Respons AI bukan JSON valid.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Respons JSON AI tidak berbentuk objek.');
  }

  const rawScore = Number(parsed.technical_score);
  if (!Number.isFinite(rawScore)) {
    throw new Error('Field technical_score dari AI tidak valid.');
  }

  const technical_score = Math.round(Math.max(0, Math.min(100, rawScore)));
  const summary_reason = typeof parsed.summary_reason === 'string' ? parsed.summary_reason.trim() : '';
  if (!summary_reason) {
    throw new Error('Field summary_reason dari AI kosong.');
  }

  // Strictly return only the contract fields (never allow culture_score)
  return {
    technical_score,
    matched_skills: sanitizeStringArray(parsed.matched_skills),
    missing_skills: sanitizeStringArray(parsed.missing_skills),
    summary_reason,
    status: classifyTechnicalScore(technical_score),
    screening_mode: mode,
  };
}

export function parseGeminiScreeningJson(rawText: string): ScreeningResult {
  return parseAiScreeningJson(rawText, 'gemini');
}

export interface GeminiRunOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}

export async function runGeminiScreening(
  input: ScreeningInput,
  options: GeminiRunOptions = {},
): Promise<ScreeningResult> {
  const apiKey = (options.apiKey ?? process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi.');
  }

  const model = (options.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? AI_TIMEOUT_MS;

  const ai = new GoogleGenAI({ apiKey });
  const response = await ai.models.generateContent({
    model,
    contents: buildScreeningPrompt(input),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      temperature: 0.2,
      abortSignal: AbortSignal.timeout(timeoutMs),
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Gemini mengembalikan respons teks kosong.');
  }

  return parseAiScreeningJson(text, 'gemini');
}
