export type ApplicationStatus = 'Pending' | 'Strong Hire' | 'Hire' | 'No Go';
export type ScreeningMode = 'fallback' | 'gemini' | 'ai';

export interface ScreeningJobInput {
  title: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
}

export interface ScreeningInput {
  job: ScreeningJobInput;
  applicantName: string;
  yearsExperience: number;
  cvText: string;
}

export interface ScreeningResult {
  technical_score: number;
  matched_skills: string[];
  missing_skills: string[];
  summary_reason: string;
  status: Exclude<ApplicationStatus, 'Pending'>;
  screening_mode: ScreeningMode;
}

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

export function runFallbackScreening(input: ScreeningInput): ScreeningResult {
  const normalized = input.cvText.toLowerCase();
  const required = input.job.required_skills ?? [];
  const preferred = input.job.preferred_skills ?? [];
  const minYears = Math.max(0, Number(input.job.min_experience_years) || 0);
  const yearsExperience = Math.max(0, Number(input.yearsExperience) || 0);

  const matchedRequired = required.filter((s) => hasSkill(normalized, s));
  const missingRequired = required.filter((s) => !hasSkill(normalized, s));
  const matchedPreferred = preferred.filter((s) => hasSkill(normalized, s));
  const missingPreferred = preferred.filter((s) => !hasSkill(normalized, s));

  const requiredWeight = preferred.length === 0 ? 85 : 65;
  const preferredWeight = preferred.length === 0 ? 0 : 20;

  const requiredScore =
    required.length > 0 ? (matchedRequired.length / required.length) * requiredWeight : requiredWeight;
  const preferredScore =
    preferred.length > 0 ? (matchedPreferred.length / preferred.length) * preferredWeight : 0;

  let expScore = 3;
  if (yearsExperience >= minYears) expScore = 15;
  else if (yearsExperience === minYears - 1) expScore = 8;

  const technical_score = Math.round(Math.max(0, Math.min(100, requiredScore + preferredScore + expScore)));
  const status = classifyTechnicalScore(technical_score);

  const expSummary =
    yearsExperience >= minYears
      ? `Pengalaman ${yearsExperience} tahun memenuhi syarat minimal ${minYears} tahun.`
      : `Pengalaman ${yearsExperience} tahun masih di bawah syarat minimal ${minYears} tahun.`;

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
    screening_mode: 'fallback',
  };
}
