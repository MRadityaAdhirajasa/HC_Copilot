import { describe, expect, it } from 'vitest';
import {
  classifyTechnicalScore,
  evaluateCandidateFallback,
  resolveCvContentType,
  resolveCvDownloadName,
  validateCvFile,
} from '../src/lib/fallbackScorer';
import { getDemoCvFile, INITIAL_DEMO_JOBS, saveDemoCvFile } from '../src/lib/demoData';

describe('evaluateCandidateFallback (tanpa culture_score)', () => {
  const backendJob = INITIAL_DEMO_JOBS[0];
  const frontendJob = INITIAL_DEMO_JOBS[1];

  it('menghasilkan Strong Hire (90) untuk Andi Pratama pada Backend Software Engineer', () => {
    const result = evaluateCandidateFallback(
      backendJob,
      'Andi Pratama. Skill: Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git, Linux.',
      3,
    );
    expect(result.technical_score).toBe(90);
    expect(result.status).toBe('Strong Hire');
    expect(result.screening_mode).toBe('fallback');
    expect(result.matched_skills).toEqual(
      expect.arrayContaining(['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git', 'Docker', 'Redis']),
    );
    expect('culture_score' in result).toBe(false);
  });

  it('menghasilkan Hire (77) untuk Sari Dewi Kusuma pada Frontend Engineer (Vue.js) dan menandai TypeScript hilang', () => {
    const result = evaluateCandidateFallback(
      frontendJob,
      'Sari Dewi Kusuma. Skill: Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API, Figma.',
      2,
      'gemini',
    );
    expect(result.technical_score).toBe(77);
    expect(result.status).toBe('Hire');
    expect(result.screening_mode).toBe('gemini');
    expect(result.missing_skills).toEqual(['TypeScript']);
  });

  it('menghasilkan No Go (21) untuk Ahmad Fauzi pada Backend Software Engineer', () => {
    const result = evaluateCandidateFallback(
      backendJob,
      'Ahmad Fauzi. Skill: PHP, Laravel, MySQL, WordPress, jQuery, HTML, CSS, Git.',
      1,
    );
    expect(result.technical_score).toBe(21);
    expect(result.status).toBe('No Go');
    expect(result.matched_skills).toEqual(['Git']);
    expect(result.missing_skills).toEqual(['Python', 'FastAPI', 'PostgreSQL', 'REST API']);
  });

  it('mengklasifikasikan ambang skor dengan tepat', () => {
    expect(classifyTechnicalScore(80)).toBe('Strong Hire');
    expect(classifyTechnicalScore(79)).toBe('Hire');
    expect(classifyTechnicalScore(60)).toBe('Hire');
    expect(classifyTechnicalScore(59)).toBe('No Go');
  });

  it('memvalidasi format dan batas ukuran file CV (maks 5 MB)', () => {
    expect(validateCvFile({ name: 'cv.pdf', size: 1024, type: 'application/pdf' })).toBeNull();
    expect(validateCvFile({ name: 'cv.txt', size: 512, type: 'text/plain' })).toBeNull();
    expect(validateCvFile({ name: 'cv.docx', size: 1024, type: 'application/msword' })).toBeTruthy();
    expect(validateCvFile({ name: 'huge.pdf', size: 6 * 1024 * 1024, type: 'application/pdf' })).toBeTruthy();
    expect(validateCvFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' })).toBeTruthy();
  });

  it('menentukan content-type, nama file unduhan aman, dan menyimpan file CV di demo store', () => {
    expect(resolveCvContentType('CV_Andi_Pratama.pdf')).toBe('application/pdf');
    expect(resolveCvContentType('resume.TXT')).toBe('text/plain');
    expect(resolveCvDownloadName('CV_Andi_Pratama.pdf')).toBe('CV_Andi_Pratama.pdf');
    expect(resolveCvDownloadName('../evil/path:cv')).toBe('_evil_path_cv.pdf');
    expect(resolveCvDownloadName('', 'user-1/job_123.pdf')).toBe('job_123.pdf');

    const pdfBlob = new Blob(['%PDF-1.4 test'], { type: 'application/pdf' });
    saveDemoCvFile('demo/user-1/CV_Test.pdf', pdfBlob);
    expect(getDemoCvFile('demo/user-1/CV_Test.pdf')).toBe(pdfBlob);
    expect(getDemoCvFile('demo/user-1/missing.pdf')).toBeNull();
  });
});
