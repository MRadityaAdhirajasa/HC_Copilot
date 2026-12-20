# Backend Architecture Design: HC Copilot (Supabase + Vercel Functions)

Dokumen ini mendefinisikan rancangan backend, skema database PostgreSQL di **Supabase**, kebijakan keamanan **Row Level Security (RLS)**, **Supabase Storage** untuk file CV, endpoint **Vercel Serverless Functions**, mesin **Screening Fallback & Gemini AI** (tanpa `culture_score`), konfigurasi ulang key, serta **data dummy uji coba (2 role + 3 pelamar)**.

---

## 1. Prinsip Arsitektur Backend

Untuk meminimalkan kompleksitas infrastruktur dan memaksimalkan kompatibilitas **Vercel**, backend dibagi menjadi dua lapis yang tegas:

1. **Direct-to-Supabase (dari Vue Frontend dengan `ANON_KEY` + RLS):**
   - Autentikasi (`signUp`, `signInWithPassword`, `signOut`, session refresh).
   - CRUD lowongan (`jobs`) khusus `hr` & membaca lowongan `open` oleh `applicant`.
   - Upload CV ke bucket privat `cvs` dan submit baris baru di `applications` oleh `applicant`.
   - Membaca daftar lamaran (`applicant` hanya melihat miliknya; `hr` melihat semua) & membuat Signed URL untuk mengunduh CV.
2. **Vercel Serverless Functions (`/api/*` dengan `SERVICE_ROLE_KEY` & `GEMINI_API_KEY`):**
   - Menjalankan proses sensitif di sisi server: membaca file CV PDF dari Storage, mengekstrak teks CV, menghitung skor (Fallback Rule Engine sekarang / Gemini AI nanti), dan memperbarui hasil screening pada tabel `applications`.
   - Setiap endpoint `/api/*` yang mengubah data **wajib memverifikasi Bearer JWT** dari Supabase Auth dan memastikan role user di tabel `profiles` sesuai otorisasinya.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    PROFILES ||--o{ JOBS : "creates (hr)"
    PROFILES ||--o{ APPLICATIONS : "submits (applicant)"
    JOBS ||--o{ APPLICATIONS : "receives"

    PROFILES {
        uuid id PK "FK -> auth.users.id"
        text full_name
        text email UK
        text role "hr | applicant"
        timestamptz created_at
    }

    JOBS {
        uuid id PK
        text title
        text department
        text employment_type
        text location
        text description
        text[] required_skills
        text[] preferred_skills
        int min_experience_years
        text status "open | closed"
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    APPLICATIONS {
        uuid id PK
        uuid job_id FK
        uuid applicant_id FK
        text applicant_name
        text applicant_email
        text portfolio_url
        int years_experience
        text cv_file_path
        text cv_file_name
        text cv_extracted_text
        int technical_score "0-100 (tanpa culture_score)"
        text[] matched_skills
        text[] missing_skills
        text summary_reason
        text status "Pending | Strong Hire | Hire | No Go"
        text screening_mode "fallback | gemini"
        timestamptz screened_at
        timestamptz created_at
    }
```

> **Catatan Desain:** Kolom `culture_score` dihapus sepenuhnya. Satu pelamar bebas melamar banyak lowongan berbeda, namun constraint `UNIQUE (job_id, applicant_id)` mencegah duplikasi lamaran pada lowongan yang sama.

---

## 3. Skema SQL Database, Trigger & RLS (`supabase/schema.sql`)

Skrip berikut dijalankan di **Supabase Dashboard → SQL Editor** pada project Supabase yang baru dibuat:

```sql
-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Table: profiles (sinkron dengan auth.users)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL DEFAULT 'applicant' CHECK (role IN ('hr', 'applicant')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Table: jobs (multi-role untuk 1 perusahaan)
CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    department TEXT NOT NULL,
    employment_type TEXT NOT NULL DEFAULT 'Full-time'
        CHECK (employment_type IN ('Full-time', 'Contract', 'Internship')),
    location TEXT NOT NULL DEFAULT 'Hybrid - Jakarta',
    description TEXT NOT NULL,
    required_skills TEXT[] NOT NULL DEFAULT '{}',
    preferred_skills TEXT[] NOT NULL DEFAULT '{}',
    min_experience_years INT NOT NULL DEFAULT 0 CHECK (min_experience_years >= 0),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Table: applications (lamaran pelamar ke role tertentu, tanpa culture_score)
CREATE TABLE public.applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
    applicant_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    applicant_name TEXT NOT NULL,
    applicant_email TEXT NOT NULL,
    portfolio_url TEXT,
    years_experience INT NOT NULL DEFAULT 0 CHECK (years_experience >= 0),
    cv_file_path TEXT NOT NULL,
    cv_file_name TEXT NOT NULL,
    cv_extracted_text TEXT,
    technical_score INT CHECK (technical_score IS NULL OR (technical_score BETWEEN 0 AND 100)),
    matched_skills TEXT[] NOT NULL DEFAULT '{}',
    missing_skills TEXT[] NOT NULL DEFAULT '{}',
    summary_reason TEXT,
    status TEXT NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending', 'Strong Hire', 'Hire', 'No Go')),
    screening_mode TEXT CHECK (screening_mode IS NULL OR screening_mode IN ('fallback', 'gemini')),
    screened_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_job_applicant UNIQUE (job_id, applicant_id)
);

-- Indexes untuk performa filter HR & pelamar
CREATE INDEX idx_jobs_status ON public.jobs(status);
CREATE INDEX idx_applications_job_id ON public.applications(job_id);
CREATE INDEX idx_applications_applicant_id ON public.applications(applicant_id);
CREATE INDEX idx_applications_status ON public.applications(status);

-- 5. Trigger: auto-create profile saat user mendaftar via Supabase Auth
-- Role selalu dipaksa 'applicant' demi mencegah privilege escalation dari frontend
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, role)
    VALUES (
        NEW.id,
        COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
        NEW.email,
        'applicant'
    );
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Trigger: auto-update updated_at pada tabel jobs
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_jobs_updated_at
    BEFORE UPDATE ON public.jobs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Helper function untuk cek apakah user saat ini adalah HR
CREATE OR REPLACE FUNCTION public.is_hr()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'hr'
    );
$$;

-- 8. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
CREATE POLICY "User dapat membaca profil sendiri atau HR membaca semua"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_hr());

CREATE POLICY "User hanya dapat mengubah nama profil sendiri (bukan role)"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- Policies: jobs
CREATE POLICY "Siapa pun yang login dapat melihat lowongan open, HR melihat semua"
    ON public.jobs FOR SELECT
    USING (status = 'open' OR public.is_hr());

CREATE POLICY "Hanya HR yang dapat menambah lowongan"
    ON public.jobs FOR INSERT
    WITH CHECK (public.is_hr());

CREATE POLICY "Hanya HR yang dapat mengedit lowongan"
    ON public.jobs FOR UPDATE
    USING (public.is_hr())
    WITH CHECK (public.is_hr());

CREATE POLICY "Hanya HR yang dapat menghapus lowongan"
    ON public.jobs FOR DELETE
    USING (public.is_hr());

-- Policies: applications
CREATE POLICY "Pelamar melihat lamaran sendiri, HR melihat semua lamaran"
    ON public.applications FOR SELECT
    USING (applicant_id = auth.uid() OR public.is_hr());

CREATE POLICY "Pelamar hanya dapat melamar atas nama sendiri pada lowongan open"
    ON public.applications FOR INSERT
    WITH CHECK (
        applicant_id = auth.uid()
        AND EXISTS (SELECT 1 FROM public.jobs WHERE id = job_id AND status = 'open')
        AND status = 'Pending'
        AND technical_score IS NULL
    );

CREATE POLICY "Hanya HR yang dapat memperbarui status/hasil lamaran"
    ON public.applications FOR UPDATE
    USING (public.is_hr())
    WITH CHECK (public.is_hr());
```

### Kebijakan Supabase Storage (Private Bucket `cvs`)
Buat bucket privat bernama `cvs` (batas ukuran file: `5 MB`, MIME diizinkan: `application/pdf`, `text/plain`) dengan konvensi path `{applicant_id}/{job_id}_{timestamp}.pdf`:

```sql
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'cvs',
    'cvs',
    FALSE,
    5242880,
    ARRAY['application/pdf', 'text/plain']
)
ON CONFLICT (id) DO NOTHING;

-- Pelamar hanya bisa upload ke folder dengan prefix user ID-nya sendiri
CREATE POLICY "Pelamar upload CV ke foldernya sendiri"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'cvs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Pelamar hanya bisa baca CV sendiri; HR bisa baca seluruh CV
CREATE POLICY "Pelamar baca CV sendiri dan HR baca semua CV"
    ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'cvs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_hr()
        )
    );
```

---

## 4. Kontrak API Vercel Serverless Functions (`/api/*`)

Semua endpoint berada di folder `api/` dan di-deploy otomatis oleh Vercel bersama frontend Vue.js.

| Endpoint | Method | Akses | Deskripsi |
| :--- | :---: | :--- | :--- |
| `/api/health` | `GET` | Public | Cek status API dan provider screening aktif (`fallback` atau `gemini`). |
| `/api/screen` | `POST` | `hr` (atau `applicant` pemilik lamaran untuk auto-screen awal) | Mengekstrak teks CV dari Storage, menjalankan screening engine, dan menyimpan skor & status ke `applications`. |
| `/api/screen-batch` | `POST` | `hr` only | Menjalankan screening untuk seluruh lamaran `Pending` (opsional difilter berdasarkan `job_id`). |

### Detail Kontrak `POST /api/screen`
- **Headers:**
  - `Authorization: Bearer <supabase_access_token>`
  - `Content-Type: application/json`
- **Request Body:**
  ```json
  {
    "application_id": "uuid-lamaran"
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "application_id": "uuid-lamaran",
    "technical_score": 88,
    "matched_skills": ["Python", "FastAPI", "PostgreSQL", "REST API", "Git", "Docker", "Redis"],
    "missing_skills": ["Node.js", "CI/CD"],
    "summary_reason": "Kandidat memenuhi 5 dari 5 skill wajib dan 2 dari 4 skill tambahan dengan 3 tahun pengalaman yang sesuai syarat minimal 2 tahun.",
    "status": "Strong Hire",
    "screening_mode": "fallback",
    "screened_at": "2026-12-20T07:40:00.000Z"
  }
  ```
- **Error Responses:**
  - `401 Unauthorized` — Token JWT hilang atau tidak valid.
  - `403 Forbidden` — User bukan HR dan bukan pemilik lamaran.
  - `404 Not Found` — `application_id` atau file CV tidak ditemukan.
  - `422 Unprocessable Entity` — File CV rusak/tidak memiliki teks yang dapat dibaca (jika `cv_extracted_text` juga kosong).

### Detail Kontrak `POST /api/screen-batch`
- **Headers:** `Authorization: Bearer <hr_access_token>`
- **Request Body:**
  ```json
  {
    "job_id": "uuid-lowongan-opsional",
    "include_rescreen": false
  }
  ```
- **Response `200 OK`:**
  ```json
  {
    "processed": 3,
    "failed": 0,
    "screening_mode": "fallback",
    "results": [
      { "application_id": "...", "technical_score": 92, "status": "Strong Hire" }
    ]
  }
  ```

---

## 5. Desain Screening Engine (Fallback Sekarang → Gemini AI Nanti)

Engine dibangun dengan **Strategy Interface tunggal** (`ScreeningResult`) sehingga pergantian dari Fallback ke Gemini AI **tidak mengubah satu baris pun di frontend atau database**.

### A. Kontrak Output Tunggal (`ScreeningResult` — Tanpa `culture_score`)
```ts
export type ApplicationStatus = 'Pending' | 'Strong Hire' | 'Hire' | 'No Go';

export interface ScreeningResult {
  technical_score: number;     // Integer 0..100
  matched_skills: string[];    // Skill dari job yang ditemukan di CV
  missing_skills: string[];    // Required skill yang tidak ditemukan di CV
  summary_reason: string;      // 2-3 kalimat alasan penilaian
  status: Exclude<ApplicationStatus, 'Pending'>;
  screening_mode: 'fallback' | 'gemini';
}
```

### B. Aturan Penentuan Status
- `technical_score >= 80` → **`Strong Hire`**
- `60 <= technical_score < 80` → **`Hire`**
- `technical_score < 60` → **`No Go`**

### C. Mode 1 — Fallback Rule-Based Engine (Aktif Awal, Tanpa AI Key)
Berjalan otomatis jika `GEMINI_API_KEY` belum diisi (atau `SCREENING_PROVIDER=fallback`):

1. **Normalisasi Teks & Alias Skill:**
   Teks hasil ekstraksi PDF (`pdf-parse`) + catatan pelamar dinormalisasi ke lowercase, dengan kamus alias ringan agar pencocokan akurat:
   - `PostgreSQL` ↔ `postgres`, `psql`
   - `Vue.js` ↔ `vue`, `vuejs`, `vue 3`
   - `Node.js` ↔ `nodejs`, `node`
   - `JavaScript` ↔ `js`, `es6`
   - `TypeScript` ↔ `ts`
   - `REST API` ↔ `restful`, `rest api`, `openapi`
   - `HTML/CSS` ↔ `html`, `css`, `html5`, `css3`
2. **Formula Skor Deterministik (Total 100 Poin):**
   - **Required Skills Match (Bobot 65 poin):**
     `requiredScore = (matchedRequiredCount / totalRequiredSkills) * 65`
   - **Preferred Skills Match (Bobot 20 poin):**
     `preferredScore = (matchedPreferredCount / totalPreferredSkills) * 20` *(jika `preferred_skills` kosong, bobot dialihkan ke Required Skills)*
   - **Experience & Role Relevance (Bobot 15 poin):**
     - Pengalaman memenuhi syarat (`years_experience >= job.min_experience_years`): `15` poin.
     - Mendekati (`years_experience === job.min_experience_years - 1`): `8` poin.
     - Di bawah syarat: `3` poin.
   - `technical_score = Math.round(clamp(requiredScore + preferredScore + expScore, 0, 100))`
3. **Generasi `summary_reason` Otomatis (Bahasa Indonesia):**
   Menyusun 2 kalimat objektif yang merinci jumlah skill wajib terpenuhi, skill tambahan yang cocok, skill wajib yang belum terlihat di CV, serta kesesuaian tahun pengalaman.

### D. Mode 2 — Gemini AI Engine (Siap Diaktifkan Saat Key Diisi)
Saat user sudah mengisi `GEMINI_API_KEY` di `.env.local` / Vercel Environment Variables:
- Menggunakan SDK resmi **`@google/genai`** dengan model **`gemini-2.5-flash`** dan `responseMimeType: "application/json"`.
- **Prompt System & User (khusus evaluasi teknis & JD, tanpa budaya/culture):**
  ```text
  Anda adalah Technical Recruiter senior. Evaluasi kecocokan kandidat berdasarkan Job Description dan daftar skill yang dibutuhkan.
  Fokus HANYA pada kesesuaian teknis, pengalaman relevan, dan kualifikasi pekerjaan. JANGAN menilai atau membuat skor budaya (culture).

  Data Lowongan:
  - Posisi: {job.title}
  - Deskripsi: {job.description}
  - Required Skills: {job.required_skills}
  - Preferred Skills: {job.preferred_skills}
  - Minimal Pengalaman: {job.min_experience_years} tahun

  Data Kandidat:
  - Nama: {application.applicant_name}
  - Pengalaman: {application.years_experience} tahun
  - Isi CV: {application.cv_extracted_text}

  Kembalikan HANYA JSON valid dengan skema persis berikut:
  {
    "technical_score": <integer 0-100>,
    "matched_skills": ["..."],
    "missing_skills": ["..."],
    "summary_reason": "<2-3 kalimat ringkas dalam Bahasa Indonesia>",
    "status": "<Strong Hire (>=80) | Hire (60-79) | No Go (<60)>"
  }
  ```
- **Fail-safe:** Jika panggilan Gemini gagal (timeout 25 detik, rate limit, atau JSON tidak valid), `screeningService.ts` otomatis jatuh kembali ke `screeningFallback.ts` dan menandai `screening_mode = "fallback"` sehingga proses HR tidak pernah terhenti.

---

## 6. Setup Ulang Key Supabase & Konfigurasi Vercel

### A. Daftar Environment Variables (`.env.example`)
```env
# --- PUBLIC (Dibaca oleh Frontend Vue/Vite - aman karena dikunci RLS) ---
VITE_SUPABASE_URL=https://<new-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<new-supabase-anon-key>

# --- PRIVATE (HANYA Vercel Serverless Functions /api/* - JANGAN pakai prefix VITE_) ---
SUPABASE_URL=https://<new-project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<new-supabase-service-role-key>

# --- AI SCREENING (Kosongkan dulu untuk menggunakan Fallback Engine) ---
# Isi nanti saat siap mengaktifkan model AI Gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

### B. Checklist Pembuatan Ulang Key Supabase
1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard) (atau lakukan *Rotate Keys* di **Project Settings → API**).
2. Salin **Project URL**, **anon public key**, dan **service_role secret key** ke `.env.local` (lokal) serta **Vercel Project Settings → Environment Variables**.
3. Pastikan file `.env` dan `.env.local` terdaftar di `.gitignore` agar key tidak pernah ter-commit ke GitHub.
4. Aktifkan *Email Provider* di **Authentication → Providers** (untuk uji coba cepat, *Confirm email* bisa dimatikan sementara agar pendaftaran akun dummy langsung aktif).

### C. Konfigurasi `vercel.json`
```json
{
  "rewrites": [
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```

---

## 7. Study Case & Data Dummy Awal (2 Role + 3 Pelamar)

Skenario uji coba mewakili 1 perusahaan: **PT Nusantara Tech Digital**.

### A. Akun Uji Coba
| Role | Email | Password Uji Coba | Catatan |
| :--- | :--- | :--- | :--- |
| **HR** | `hr@nusantaratech.demo` | `DemoHR123!` | Buat via Supabase Auth lalu update `profiles.role = 'hr'` |
| **Pelamar 1** | `andi.pratama@demo.mail` | `DemoUser123!` | Melamar Backend Engineer |
| **Pelamar 2** | `sari.dewi@demo.mail` | `DemoUser123!` | Melamar Frontend Engineer (Vue.js) |
| **Pelamar 3** | `ahmad.fauzi@demo.mail` | `DemoUser123!` | Melamar Backend Engineer |

### B. Data Dummy 2 Jenis Role (`jobs`)

#### Role 1: Backend Software Engineer (Junior–Mid)
- **Department:** `Engineering` | **Type:** `Full-time` | **Location:** `Hybrid - Jakarta` | **Min Experience:** `2` tahun
- **Required Skills:** `["Python", "FastAPI", "PostgreSQL", "REST API", "Git"]`
- **Preferred Skills:** `["Docker", "Redis", "Node.js", "CI/CD"]`
- **Job Description:**
  > PT Nusantara Tech Digital mencari Backend Software Engineer untuk merancang dan mengembangkan layanan API yang skalabel dan mudah dipelihara.
  >
  > **Tanggung Jawab:**
  > - Membangun dan memelihara RESTful API menggunakan Python (FastAPI) dan integrasi database PostgreSQL.
  > - Mengoptimalkan query SQL, desain skema relasional, serta keamanan autentikasi backend.
  > - Menulis unit test/integration test dan mengikuti alur kerja Git kolaboratif (code review & CI/CD).
  >
  > **Kualifikasi:**
  > - Minimal 2 tahun pengalaman membangun layanan backend produksi.
  > - Menguasai Python, FastAPI, PostgreSQL, REST API, dan Git.
  > - Nilai tambah jika berpengalaman dengan Docker, Redis, Node.js, atau pipeline CI/CD.

#### Role 2: Frontend Engineer (Vue.js)
- **Department:** `Product Engineering` | **Type:** `Full-time` | **Location:** `Remote - Indonesia` | **Min Experience:** `1` tahun
- **Required Skills:** `["Vue.js", "JavaScript", "TypeScript", "HTML/CSS", "REST API"]`
- **Preferred Skills:** `["Tailwind CSS", "Vite", "Pinia", "Vitest"]`
- **Job Description:**
  > PT Nusantara Tech Digital mencari Frontend Engineer untuk membangun antarmuka web modern yang cepat, responsif, dan ramah pengguna menggunakan Vue.js 3.
  >
  > **Tanggung Jawab:**
  > - Mengembangkan komponen UI modular menggunakan Vue 3 (Composition API), TypeScript, dan Tailwind CSS.
  > - Mengintegrasikan aplikasi frontend dengan REST API backend serta mengelola state aplikasi secara bersih.
  > - Memastikan responsivitas lintas perangkat, performa loading, dan kualitas kode lewat automated testing.
  >
  > **Kualifikasi:**
  > - Minimal 1 tahun pengalaman pengembangan frontend modern dengan Vue.js.
  > - Menguasai Vue.js, JavaScript, TypeScript, HTML/CSS, dan integrasi REST API.
  > - Nilai tambah jika terbiasa dengan Tailwind CSS, Vite, Pinia, dan Vitest.

### C. Data Dummy 3 Pelamar (`applications` & Teks CV Uji Coba)

1. **Andi Pratama** (`andi.pratama@demo.mail`) — Melamar **Backend Software Engineer**
   - **Pengalaman:** `3` tahun | **Portfolio:** `https://github.com/andipratama-demo`
   - **File CV Dummy:** `CV_Andi_Pratama.pdf`
   - **Isi Teks CV (`cv_extracted_text`):**
     > Andi Pratama — Backend Software Engineer (3 tahun pengalaman).
     > Skill Utama: Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git, Linux.
     > Pengalaman: Backend Developer di FinTech Nusantara (2023–2026) — merancang REST API pembayaran menggunakan FastAPI dan PostgreSQL untuk 50.000+ pengguna aktif, mengelola caching Redis, containerization dengan Docker, serta workflow Git pull request.
   - **Simulasi Hasil Fallback Engine:**
     - Required match: 5/5 (`65` poin) + Preferred match: 2/4 (`10` poin: Docker, Redis) + Experience 3 ≥ 2 (`15` poin) = **`90` (`Strong Hire`)**.

2. **Sari Dewi Kusuma** (`sari.dewi@demo.mail`) — Melamar **Frontend Engineer (Vue.js)**
   - **Pengalaman:** `2` tahun | **Portfolio:** `https://github.com/saridewi-demo`
   - **File CV Dummy:** `CV_Sari_Dewi_Kusuma.pdf`
   - **Isi Teks CV (`cv_extracted_text`):**
     > Sari Dewi Kusuma — Frontend Developer (2 tahun pengalaman).
     > Skill Utama: Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API, Figma.
     > Pengalaman: Frontend Engineer di TokoCepat E-Commerce (2024–2026) — membangun halaman katalog & checkout berbasis Vue 3 dan Vite dengan styling Tailwind CSS, integrasi REST API pembayaran, serta meningkatkan skor performa halaman sebesar 35%.
   - **Simulasi Hasil Fallback Engine:**
     - Required match: 4/5 (`52` poin — kurang `TypeScript`) + Preferred match: 2/4 (`10` poin: Tailwind CSS, Vite) + Experience 2 ≥ 1 (`15` poin) = **`77` (`Hire`)**.

3. **Ahmad Fauzi** (`ahmad.fauzi@demo.mail`) — Melamar **Backend Software Engineer**
   - **Pengalaman:** `1` tahun | **Portfolio:** `https://github.com/ahmadfauzi-demo`
   - **File CV Dummy:** `CV_Ahmad_Fauzi.pdf`
   - **Isi Teks CV (`cv_extracted_text`):**
     > Ahmad Fauzi — Junior Web Developer (1 tahun pengalaman).
     > Skill Utama: PHP, Laravel, MySQL, WordPress, jQuery, HTML, CSS, Git.
     > Pengalaman: Web Developer di Digital Agency Surabaya (2025–2026) — membuat website company profile WordPress dan aplikasi CRUD inventory sederhana dengan Laravel serta MySQL.
   - **Simulasi Hasil Fallback Engine:**
     - Required match: 1/5 (`13` poin — hanya `Git`) + Preferred match: 0/4 (`0` poin) + Experience 1 vs min 2 (`8` poin) = **`21` (`No Go`)**.

### D. Contoh SQL Seed Awal (`supabase/seed_dummy.sql`)
```sql
-- 1. Promosikan akun HR setelah dibuat di Supabase Auth
UPDATE public.profiles
SET role = 'hr', full_name = 'Rina HR Lead'
WHERE email = 'hr@nusantaratech.demo';

-- 2. Seed 2 Lowongan Dummy
INSERT INTO public.jobs (
    title, department, employment_type, location, description,
    required_skills, preferred_skills, min_experience_years, status, created_by
)
VALUES
(
    'Backend Software Engineer (Junior–Mid)',
    'Engineering',
    'Full-time',
    'Hybrid - Jakarta',
    'PT Nusantara Tech Digital mencari Backend Software Engineer untuk merancang dan mengembangkan layanan RESTful API berbasis Python (FastAPI) dan PostgreSQL yang skalabel serta mudah diuji.',
    ARRAY['Python', 'FastAPI', 'PostgreSQL', 'REST API', 'Git'],
    ARRAY['Docker', 'Redis', 'Node.js', 'CI/CD'],
    2,
    'open',
    (SELECT id FROM public.profiles WHERE email = 'hr@nusantaratech.demo' LIMIT 1)
),
(
    'Frontend Engineer (Vue.js)',
    'Product Engineering',
    'Full-time',
    'Remote - Indonesia',
    'PT Nusantara Tech Digital mencari Frontend Engineer untuk membangun antarmuka web modern yang cepat, modular, dan responsif menggunakan Vue.js 3, TypeScript, dan integrasi REST API.',
    ARRAY['Vue.js', 'JavaScript', 'TypeScript', 'HTML/CSS', 'REST API'],
    ARRAY['Tailwind CSS', 'Vite', 'Pinia', 'Vitest'],
    1,
    'open',
    (SELECT id FROM public.profiles WHERE email = 'hr@nusantaratech.demo' LIMIT 1)
);

-- 3. Seed 3 Lamaran Dummy (setelah 3 akun pelamar terdaftar di Supabase Auth)
INSERT INTO public.applications (
    job_id, applicant_id, applicant_name, applicant_email, portfolio_url,
    years_experience, cv_file_path, cv_file_name, cv_extracted_text, status
)
VALUES
(
    (SELECT id FROM public.jobs WHERE title = 'Backend Software Engineer (Junior–Mid)' LIMIT 1),
    (SELECT id FROM public.profiles WHERE email = 'andi.pratama@demo.mail' LIMIT 1),
    'Andi Pratama',
    'andi.pratama@demo.mail',
    'https://github.com/andipratama-demo',
    3,
    'seed/CV_Andi_Pratama.pdf',
    'CV_Andi_Pratama.pdf',
    'Andi Pratama - Backend Software Engineer (3 tahun). Skill: Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git. Merancang REST API pembayaran FastAPI & PostgreSQL untuk 50.000+ user.',
    'Pending'
),
(
    (SELECT id FROM public.jobs WHERE title = 'Frontend Engineer (Vue.js)' LIMIT 1),
    (SELECT id FROM public.profiles WHERE email = 'sari.dewi@demo.mail' LIMIT 1),
    'Sari Dewi Kusuma',
    'sari.dewi@demo.mail',
    'https://github.com/saridewi-demo',
    2,
    'seed/CV_Sari_Dewi_Kusuma.pdf',
    'CV_Sari_Dewi_Kusuma.pdf',
    'Sari Dewi Kusuma - Frontend Developer (2 tahun). Skill: Vue.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite, REST API. Membangun katalog dan checkout e-commerce berbasis Vue 3 dan Vite.',
    'Pending'
),
(
    (SELECT id FROM public.jobs WHERE title = 'Backend Software Engineer (Junior–Mid)' LIMIT 1),
    (SELECT id FROM public.profiles WHERE email = 'ahmad.fauzi@demo.mail' LIMIT 1),
    'Ahmad Fauzi',
    'ahmad.fauzi@demo.mail',
    'https://github.com/ahmadfauzi-demo',
    1,
    'seed/CV_Ahmad_Fauzi.pdf',
    'CV_Ahmad_Fauzi.pdf',
    'Ahmad Fauzi - Junior Web Developer (1 tahun). Skill: PHP, Laravel, MySQL, WordPress, jQuery, HTML, CSS, Git. Mengembangkan website agency dan aplikasi CRUD inventory Laravel.',
    'Pending'
);
```
