import type { ApplicationStatus, Job, ScreeningMode, ScreeningResult } from '@/types';

const SKILL_ALIASES: Record<string, string[]> = {
  postgresql: ['postgresql', 'postgres', 'psql'],
  'vue.js': ['vue.js', 'vue', 'vuejs', 'vue 3'],
  'node.js': ['node.js', 'nodejs', 'node'],
  javascript: ['javascript', 'js', 'es6'],
  typescript: ['typescript', 'ts'],
  'rest api': ['rest api', 'restful', 'openapi'],
  'html/css': ['html/css', 'html', 'css', 'html5', 'css3'],
  'ci/cd': ['ci/cd', 'cicd', 'github actions', 'gitlab ci'],
};

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasSkill(normalizedText: string, skill: string): boolean {
  const key = skill.trim().toLowerCase();
  if (!key) return false;
  const variants = SKILL_ALIASES[key] ?? [key];
  return variants.some((variant) => {
    const pattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(variant)}($|[^a-z0-9])`, 'i');
    return pattern.test(normalizedText);
  });
}

export function classifyTechnicalScore(score: number): Exclude<ApplicationStatus, 'Pending'> {
  if (score >= 80) return 'Strong Hire';
  if (score >= 60) return 'Hire';
  return 'No Go';
}

export function evaluateCandidateFallback(
  job: Pick<Job, 'required_skills' | 'preferred_skills' | 'min_experience_years'>,
  cvText: string,
  yearsExperience: number,
  mode: ScreeningMode = 'fallback',
): ScreeningResult {
  const normalized = cvText.toLowerCase();
  const required = job.required_skills;
  const preferred = job.preferred_skills;

  const matchedRequired = required.filter((s) => hasSkill(normalized, s));
  const missingRequired = required.filter((s) => !hasSkill(normalized, s));
  const matchedPreferred = preferred.filter((s) => hasSkill(normalized, s));
  const missingPreferred = preferred.filter((s) => !hasSkill(normalized, s));

  const requiredWeight = preferred.length === 0 ? 85 : 65;
  const preferredWeight = preferred.length === 0 ? 0 : 20;

  const requiredScore = required.length > 0 ? (matchedRequired.length / required.length) * requiredWeight : requiredWeight;
  const preferredScore = preferred.length > 0 ? (matchedPreferred.length / preferred.length) * preferredWeight : 0;

  let expScore = 3;
  if (yearsExperience >= job.min_experience_years) expScore = 15;
  else if (yearsExperience === job.min_experience_years - 1) expScore = 8;

  const technical_score = Math.round(Math.max(0, Math.min(100, requiredScore + preferredScore + expScore)));
  const status = classifyTechnicalScore(technical_score);

  const expSummary =
    yearsExperience >= job.min_experience_years
      ? `Pengalaman ${yearsExperience} tahun memenuhi syarat minimal ${job.min_experience_years} tahun.`
      : `Pengalaman ${yearsExperience} tahun masih di bawah syarat minimal ${job.min_experience_years} tahun.`;

  const missingNote =
    missingRequired.length > 0
      ? ` Belum terlihat penguasaan skill wajib: ${missingRequired.join(', ')}.`
      : '';

  const summary_reason =
    `Kandidat memenuhi ${matchedRequired.length} dari ${required.length} skill wajib` +
    (preferred.length > 0 ? ` dan ${matchedPreferred.length} dari ${preferred.length} skill tambahan` : '') +
    `. ${expSummary}${missingNote}`;

  return {
    technical_score,
    matched_skills: [...matchedRequired, ...matchedPreferred],
    missing_skills: missingRequired.length > 0 ? missingRequired : missingPreferred,
    summary_reason,
    status,
    screening_mode: mode,
  };
}

export const MAX_CV_SIZE_MB = 5;

export function resolveCvContentType(fileName?: string | null, filePath?: string | null): 'application/pdf' | 'text/plain' {
  const ref = (fileName || filePath || '').trim().toLowerCase();
  return ref.endsWith('.txt') ? 'text/plain' : 'application/pdf';
}

export function resolveCvDownloadName(cvFileName?: string | null, cvFilePath?: string | null): string {
  const raw = (cvFileName || cvFilePath?.split('/').pop() || '').trim();
  const cleaned = raw.replace(/[/\\:*?"<>|\u0000-\u001f]+/g, '_').replace(/^\.+/, '');
  if (!cleaned) return 'CV.pdf';
  const lower = cleaned.toLowerCase();
  if (lower.endsWith('.pdf') || lower.endsWith('.txt')) return cleaned;
  return `${cleaned}.pdf`;
}

export function validateCvFile(file: { name: string; size: number; type?: string }): string | null {
  const lower = file.name.toLowerCase();
  const validExt = lower.endsWith('.pdf') || lower.endsWith('.txt');
  const validMime = !file.type || file.type === 'application/pdf' || file.type === 'text/plain';

  if (!validExt || !validMime) {
    return 'Format file harus PDF (.pdf) atau teks (.txt).';
  }
  if (file.size > MAX_CV_SIZE_MB * 1024 * 1024) {
    return `Ukuran file melebihi batas maksimal ${MAX_CV_SIZE_MB} MB.`;
  }
  if (file.size === 0) {
    return 'File CV tidak boleh kosong.';
  }
  return null;
}
