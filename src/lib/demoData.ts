import type { Application, Job, UserProfile } from '@/types';

// shortcut: in-memory demo store when VITE_SUPABASE_* env vars are unset; configure Supabase + /api/* for persistent multi-user production

export const DEMO_PROFILES: Record<string, UserProfile> = {
  'hr@nusantaratech.demo': {
    id: 'demo-hr-1',
    full_name: 'Rina HR Lead',
    email: 'hr@nusantaratech.demo',
    role: 'hr',
  },
  'andi.pratama@demo.mail': {
    id: 'demo-app-1',
    full_name: 'Andi Pratama',
    email: 'andi.pratama@demo.mail',
    role: 'applicant',
  },
  'sari.dewi@demo.mail': {
    id: 'demo-app-2',
    full_name: 'Sari Dewi Kusuma',
    email: 'sari.dewi@demo.mail',
    role: 'applicant',
  },
  'ahmad.fauzi@demo.mail': {
    id: 'demo-app-3',
    full_name: 'Ahmad Fauzi',
    email: 'ahmad.fauzi@demo.mail',
    role: 'applicant',
  },
  'budi.santoso@demo.mail': {
    id: 'demo-app-4',
    full_name: 'Budi Santoso',
    email: 'budi.santoso@demo.mail',
    role: 'applicant',
  },
};

export const INITIAL_DEMO_JOBS: Job[] = [
  {
    id: 'job-backend-se',
    title: 'Backend Software Engineer (Junior–Mid)',
    department: 'Engineering',
    employment_type: 'Full-time',
    location: 'Hybrid - Jakarta',
    description: [
      'PT Nusantara Tech Digital mencari Backend Software Engineer untuk merancang dan mengembangkan layanan API yang skalabel dan mudah dipelihara.',
      '',
      'Tanggung Jawab:',
      '- Merancang dan mengembangkan layanan RESTful API berbasis Python (FastAPI) dan PostgreSQL yang skalabel dan mudah dipelihara.',
      '- Mengoptimalkan query SQL, desain skema relasional, serta keamanan autentikasi backend.',
      '- Menulis unit test/integration test dan mengikuti alur kerja Git kolaboratif (code review & CI/CD).',
      '',
      'Kualifikasi:',
      '- Minimal 2 tahun pengalaman membangun layanan backend produksi menggunakan Python dan database relasional.',
      '- Terbiasa merancang kontrak REST API yang bersih, terdokumentasi, dan teruji.',
    ].join('\n'),
    required_skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git'],
    preferred_skills: ['Docker', 'Redis', 'Node.js', 'CI/CD'],
    min_experience_years: 2,
    status: 'open',
    created_at: '2026-12-15T08:00:00.000Z',
  },
  {
    id: 'job-frontend-vue',
    title: 'Frontend Engineer (Vue.js)',
    department: 'Product Engineering',
    employment_type: 'Full-time',
    location: 'Remote - Indonesia',
    description: [
      'PT Nusantara Tech Digital mencari Frontend Engineer untuk membangun antarmuka web modern yang cepat, modular, dan responsif menggunakan Vue.js 3.',
      '',
      'Tanggung Jawab:',
      '- Mengembangkan komponen UI modular menggunakan Vue 3 (Composition API), TypeScript, dan Tailwind CSS.',
      '- Mengintegrasikan aplikasi frontend dengan REST API backend serta mengelola state aplikasi secara bersih.',
      '- Memastikan responsivitas lintas perangkat, performa loading, dan kualitas kode lewat automated testing.',
      '',
      'Kualifikasi:',
      '- Minimal 1 tahun pengalaman pengembangan frontend modern dengan Vue.js.',
      '- Menguasai Vue.js, JavaScript, TypeScript, HTML/CSS, dan integrasi REST API.',
    ].join('\n'),
    required_skills: ['Vue.js', 'JavaScript', 'TypeScript', 'HTML/CSS', 'REST API'],
    preferred_skills: ['Tailwind CSS', 'Vite', 'Pinia', 'Vitest'],
    min_experience_years: 1,
    status: 'open',
    created_at: '2026-12-16T09:00:00.000Z',
  },
  {
    id: 'job-uiux-designer',
    title: 'UI/UX Product Designer',
    department: 'Product Design',
    employment_type: 'Full-time',
    location: 'Hybrid - Jakarta',
    description:
      'Merancang alur produk web enterprise, design system, serta prototipe interaktif untuk platform internal PT Nusantara Tech Digital.',
    required_skills: ['Figma', 'Design System', 'Prototyping', 'User Research'],
    preferred_skills: ['HTML/CSS', 'Accessibility'],
    min_experience_years: 2,
    status: 'closed',
    created_at: '2026-11-28T07:30:00.000Z',
  },
];

export const INITIAL_DEMO_APPLICATIONS: Application[] = [
  {
    id: 'app-budi',
    job_id: 'job-frontend-vue',
    applicant_id: 'demo-app-4',
    applicant_name: 'Budi Santoso',
    applicant_email: 'budi.santoso@demo.mail',
    portfolio_url: 'https://github.com/budisantoso-demo',
    years_experience: 2,
    cv_file_path: 'seed/CV_Budi_Santoso.pdf',
    cv_file_name: 'CV_Budi_Santoso.pdf',
    cv_extracted_text:
      'Budi Santoso — Frontend Engineer (2 tahun). Skill: Vue.js, JavaScript, TypeScript, HTML5, CSS3, REST API, Tailwind CSS, Vite, Pinia.',
    technical_score: null,
    matched_skills: [],
    missing_skills: [],
    summary_reason: null,
    status: 'Pending',
    screening_mode: null,
    screened_at: null,
    created_at: '2026-12-20T09:10:00.000Z',
  },
  {
    id: 'app-andi',
    job_id: 'job-backend-se',
    applicant_id: 'demo-app-1',
    applicant_name: 'Andi Pratama',
    applicant_email: 'andi.pratama@demo.mail',
    portfolio_url: 'https://github.com/andipratama-demo',
    years_experience: 3,
    cv_file_path: 'seed/CV_Andi_Pratama.pdf',
    cv_file_name: 'CV_Andi_Pratama.pdf',
    cv_extracted_text:
      'Andi Pratama — Backend Software Engineer (3 tahun pengalaman). Skill Utama: Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git, Linux. Merancang REST API pembayaran FastAPI & PostgreSQL untuk 50.000+ pengguna aktif.',
    technical_score: 90,
    matched_skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git', 'Docker', 'Redis'],
    missing_skills: ['Node.js', 'CI/CD'],
    summary_reason:
      'Kandidat memenuhi 5 dari 5 skill wajib (Python, FastAPI, PostgreSQL, REST API, Git) serta 2 dari 4 skill tambahan (Docker, Redis). Pengalaman 3 tahun melampaui syarat minimal 2 tahun.',
    status: 'Strong Hire',
    screening_mode: 'fallback',
    screened_at: '2026-12-20T08:15:00.000Z',
    created_at: '2026-12-20T07:45:00.000Z',
  },
  {
    id: 'app-sari',
    job_id: 'job-frontend-vue',
    applicant_id: 'demo-app-2',
    applicant_name: 'Sari Dewi Kusuma',
    applicant_email: 'sari.dewi@demo.mail',
    portfolio_url: 'https://github.com/saridewi-demo',
    years_experience: 2,
    cv_file_path: 'seed/CV_Sari_Dewi_Kusuma.pdf',
    cv_file_name: 'CV_Sari_Dewi_Kusuma.pdf',
    cv_extracted_text:
      'Sari Dewi Kusuma — Frontend Developer (2 tahun pengalaman). Skill Utama: Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API, Figma. Membangun katalog dan checkout e-commerce berbasis Vue 3 dan Vite.',
    technical_score: 77,
    matched_skills: ['Vue.js', 'JavaScript', 'HTML/CSS', 'REST API', 'Tailwind CSS', 'Vite'],
    missing_skills: ['TypeScript'],
    summary_reason:
      'Kandidat memenuhi 4 dari 5 skill wajib dan 2 dari 4 skill tambahan (Tailwind CSS, Vite) dengan 2 tahun pengalaman yang memenuhi syarat minimal 1 tahun; belum terlihat pengalaman TypeScript pada CV.',
    status: 'Hire',
    screening_mode: 'fallback',
    screened_at: '2026-12-20T08:16:00.000Z',
    created_at: '2026-12-19T14:20:00.000Z',
  },
  {
    id: 'app-ahmad',
    job_id: 'job-backend-se',
    applicant_id: 'demo-app-3',
    applicant_name: 'Ahmad Fauzi',
    applicant_email: 'ahmad.fauzi@demo.mail',
    portfolio_url: 'https://github.com/ahmadfauzi-demo',
    years_experience: 1,
    cv_file_path: 'seed/CV_Ahmad_Fauzi.pdf',
    cv_file_name: 'CV_Ahmad_Fauzi.pdf',
    cv_extracted_text:
      'Ahmad Fauzi — Junior Web Developer (1 tahun pengalaman). Skill Utama: PHP, Laravel, MySQL, WordPress, jQuery, HTML, CSS, Git. Membuat website company profile WordPress dan aplikasi CRUD inventory Laravel.',
    technical_score: 21,
    matched_skills: ['Git'],
    missing_skills: ['Python', 'FastAPI', 'PostgreSQL', 'REST API'],
    summary_reason:
      'Kandidat hanya memenuhi 1 dari 5 skill wajib (Git) karena latar belakang fokus pada PHP/Laravel dan WordPress, serta pengalaman 1 tahun masih di bawah syarat minimal 2 tahun.',
    status: 'No Go',
    screening_mode: 'fallback',
    screened_at: '2026-12-20T08:17:00.000Z',
    created_at: '2026-12-19T10:05:00.000Z',
  },
];

const demoCvFiles = new Map<string, Blob>();

export function saveDemoCvFile(path: string, file: Blob): void {
  demoCvFiles.set(path, file);
}

export function getDemoCvFile(path: string): Blob | null {
  return demoCvFiles.get(path) ?? null;
}

export function buildDemoCvFallbackBlob(app: Application): { blob: Blob; fileName: string } {
  const content = [
    `CV Ringkas (Demo Mode) — ${app.applicant_name}`,
    `Email: ${app.applicant_email}`,
    `Pengalaman: ${app.years_experience} tahun`,
    app.portfolio_url ? `Portfolio: ${app.portfolio_url}` : '',
    `File: ${app.cv_file_name}`,
    '',
    'Isi Teks CV:',
    app.cv_extracted_text || '(Tidak ada teks CV tersimpan)',
  ]
    .filter(Boolean)
    .join('\n');

  const baseName = app.cv_file_name.replace(/\.pdf$/i, '') || 'CV_Demo';
  return {
    blob: new Blob([content], { type: 'text/plain;charset=utf-8' }),
    fileName: `${baseName}.txt`,
  };
}
