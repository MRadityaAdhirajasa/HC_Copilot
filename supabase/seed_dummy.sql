-- ============================================================================
-- HC Copilot — Seed Data Dummy Awal (PT Nusantara Tech Digital)
-- 2 Role Dummy + 3 Pelamar Dummy (Strong Hire, Hire, No Go)
--
-- Prasyarat: Buat akun berikut terlebih dahulu via Supabase Auth / halaman Register:
--   HR:         hr@nusantaratech.demo   (DemoHR123!)
--   Pelamar 1:  andi.pratama@demo.mail  (DemoUser123!)
--   Pelamar 2:  sari.dewi@demo.mail     (DemoUser123!)
--   Pelamar 3:  ahmad.fauzi@demo.mail   (DemoUser123!)
-- ============================================================================

-- 1. Promosikan akun HR setelah dibuat di Supabase Auth
UPDATE public.profiles
SET role = 'hr', full_name = 'Rina HR Lead'
WHERE email = 'hr@nusantaratech.demo';

-- 2. Seed 2 Lowongan Dummy (idempotent berdasarkan title)
INSERT INTO public.jobs (
    title, department, employment_type, location, description,
    required_skills, preferred_skills, min_experience_years, status, created_by
)
SELECT
    'Backend Software Engineer (Junior–Mid)',
    'Engineering',
    'Full-time',
    'Hybrid - Jakarta',
    E'PT Nusantara Tech Digital mencari Backend Software Engineer untuk merancang dan mengembangkan layanan API yang skalabel dan mudah dipelihara.\n\nTanggung Jawab:\n- Membangun dan memelihara RESTful API menggunakan Python (FastAPI) dan integrasi database PostgreSQL.\n- Mengoptimalkan query SQL, desain skema relasional, serta keamanan autentikasi backend.\n- Menulis unit test/integration test dan mengikuti alur kerja Git kolaboratif (code review & CI/CD).\n\nKualifikasi:\n- Minimal 2 tahun pengalaman membangun layanan backend produksi.\n- Menguasai Python, FastAPI, PostgreSQL, REST API, dan Git.\n- Nilai tambah jika berpengalaman dengan Docker, Redis, Node.js, atau pipeline CI/CD.',
    ARRAY['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git'],
    ARRAY['Docker', 'Redis', 'Node.js', 'CI/CD'],
    2,
    'open',
    (SELECT id FROM public.profiles WHERE email = 'hr@nusantaratech.demo' LIMIT 1)
WHERE NOT EXISTS (
    SELECT 1 FROM public.jobs WHERE title = 'Backend Software Engineer (Junior–Mid)'
);

INSERT INTO public.jobs (
    title, department, employment_type, location, description,
    required_skills, preferred_skills, min_experience_years, status, created_by
)
SELECT
    'Frontend Engineer (Vue.js)',
    'Product Engineering',
    'Full-time',
    'Remote - Indonesia',
    E'PT Nusantara Tech Digital mencari Frontend Engineer untuk membangun antarmuka web modern yang cepat, responsif, dan ramah pengguna menggunakan Vue.js 3.\n\nTanggung Jawab:\n- Mengembangkan komponen UI modular menggunakan Vue 3 (Composition API), TypeScript, dan Tailwind CSS.\n- Mengintegrasikan aplikasi frontend dengan REST API backend serta mengelola state aplikasi secara bersih.\n- Memastikan responsivitas lintas perangkat, performa loading, dan kualitas kode lewat automated testing.\n\nKualifikasi:\n- Minimal 1 tahun pengalaman pengembangan frontend modern dengan Vue.js.\n- Menguasai Vue.js, JavaScript, TypeScript, HTML/CSS, dan integrasi REST API.\n- Nilai tambah jika terbiasa dengan Tailwind CSS, Vite, Pinia, dan Vitest.',
    ARRAY['Vue.js', 'JavaScript', 'TypeScript', 'HTML/CSS', 'REST API'],
    ARRAY['Tailwind CSS', 'Vite', 'Pinia', 'Vitest'],
    1,
    'open',
    (SELECT id FROM public.profiles WHERE email = 'hr@nusantaratech.demo' LIMIT 1)
WHERE NOT EXISTS (
    SELECT 1 FROM public.jobs WHERE title = 'Frontend Engineer (Vue.js)'
);

-- 3. Seed 3 Lamaran Dummy (hanya dimasukkan jika akun pelamar sudah terdaftar di profiles)
-- Pelamar 1: Andi Pratama -> Target Fallback: 90 (Strong Hire)
INSERT INTO public.applications (
    job_id, applicant_id, applicant_name, applicant_email, portfolio_url,
    years_experience, cv_file_path, cv_file_name, cv_extracted_text, status
)
SELECT
    j.id,
    p.id,
    'Andi Pratama',
    'andi.pratama@demo.mail',
    'https://github.com/andipratama-demo',
    3,
    p.id::text || '/CV_Andi_Pratama.pdf',
    'CV_Andi_Pratama.pdf',
    'Andi Pratama — Backend Software Engineer (3 tahun pengalaman). Skill Utama: Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git, Linux. Pengalaman: Backend Developer di FinTech Nusantara (2023–2026) — merancang REST API pembayaran menggunakan FastAPI dan PostgreSQL untuk 50.000+ pengguna aktif, mengelola caching Redis, containerization dengan Docker, serta workflow Git pull request.',
    'Pending'
FROM public.jobs j
JOIN public.profiles p ON p.email = 'andi.pratama@demo.mail'
WHERE j.title = 'Backend Software Engineer (Junior–Mid)'
ON CONFLICT (job_id, applicant_id) DO NOTHING;

-- Pelamar 2: Sari Dewi Kusuma -> Target Fallback: 77 (Hire)
INSERT INTO public.applications (
    job_id, applicant_id, applicant_name, applicant_email, portfolio_url,
    years_experience, cv_file_path, cv_file_name, cv_extracted_text, status
)
SELECT
    j.id,
    p.id,
    'Sari Dewi Kusuma',
    'sari.dewi@demo.mail',
    'https://github.com/saridewi-demo',
    2,
    p.id::text || '/CV_Sari_Dewi_Kusuma.pdf',
    'CV_Sari_Dewi_Kusuma.pdf',
    'Sari Dewi Kusuma — Frontend Developer (2 tahun pengalaman). Skill Utama: Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API, Figma. Pengalaman: Frontend Engineer di TokoCepat E-Commerce (2024–2026) — membangun halaman katalog & checkout berbasis Vue 3 dan Vite dengan styling Tailwind CSS, integrasi REST API pembayaran, serta meningkatkan skor performa halaman sebesar 35%.',
    'Pending'
FROM public.jobs j
JOIN public.profiles p ON p.email = 'sari.dewi@demo.mail'
WHERE j.title = 'Frontend Engineer (Vue.js)'
ON CONFLICT (job_id, applicant_id) DO NOTHING;

-- Pelamar 3: Ahmad Fauzi -> Target Fallback: 21 (No Go)
INSERT INTO public.applications (
    job_id, applicant_id, applicant_name, applicant_email, portfolio_url,
    years_experience, cv_file_path, cv_file_name, cv_extracted_text, status
)
SELECT
    j.id,
    p.id,
    'Ahmad Fauzi',
    'ahmad.fauzi@demo.mail',
    'https://github.com/ahmadfauzi-demo',
    1,
    p.id::text || '/CV_Ahmad_Fauzi.pdf',
    'CV_Ahmad_Fauzi.pdf',
    'Ahmad Fauzi — Junior Web Developer (1 tahun pengalaman). Skill Utama: PHP, Laravel, MySQL, WordPress, jQuery, HTML, CSS, Git. Pengalaman: Web Developer di Digital Agency Surabaya (2025–2026) — membuat website company profile WordPress dan aplikasi CRUD inventory sederhana dengan Laravel serta MySQL.',
    'Pending'
FROM public.jobs j
JOIN public.profiles p ON p.email = 'ahmad.fauzi@demo.mail'
WHERE j.title = 'Backend Software Engineer (Junior–Mid)'
ON CONFLICT (job_id, applicant_id) DO NOTHING;
