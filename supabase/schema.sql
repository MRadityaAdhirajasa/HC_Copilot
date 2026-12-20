-- ============================================================================
-- HC Copilot — Database Schema, Triggers, RLS Policies & Storage Bucket
-- Jalankan script ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Table: profiles (sinkron dengan auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL DEFAULT 'applicant' CHECK (role IN ('hr', 'applicant')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Table: jobs (multi-role untuk 1 perusahaan)
CREATE TABLE IF NOT EXISTS public.jobs (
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
CREATE TABLE IF NOT EXISTS public.applications (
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
    screening_mode TEXT CHECK (screening_mode IS NULL OR screening_mode IN ('fallback', 'gemini', 'ai')),
    screened_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_job_applicant UNIQUE (job_id, applicant_id)
);

-- Indexes untuk performa filter HR & pelamar
CREATE INDEX IF NOT EXISTS idx_jobs_status ON public.jobs(status);
CREATE INDEX IF NOT EXISTS idx_applications_job_id ON public.applications(job_id);
CREATE INDEX IF NOT EXISTS idx_applications_applicant_id ON public.applications(applicant_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON public.applications(status);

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
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Trigger: auto-update updated_at pada tabel jobs
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_jobs_updated_at ON public.jobs;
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

-- Helper SECURITY DEFINER untuk cek apakah path CV masih tertaut ke lamaran milik pemanggil
CREATE OR REPLACE FUNCTION public.is_own_cv_path_linked(path TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.applications
        WHERE cv_file_path = path
          AND applicant_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_own_cv_path_linked(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_own_cv_path_linked(TEXT) TO authenticated;

-- RPC khusus pelamar: hanya mengembalikan metadata lamaran milik sendiri tanpa skor/status evaluasi HR
CREATE OR REPLACE FUNCTION public.get_my_applications()
RETURNS TABLE (
    id UUID,
    job_id UUID,
    applicant_id UUID,
    applicant_name TEXT,
    applicant_email TEXT,
    portfolio_url TEXT,
    years_experience INT,
    cv_file_path TEXT,
    cv_file_name TEXT,
    created_at TIMESTAMPTZ,
    job_title TEXT,
    job_department TEXT,
    job_location TEXT,
    job_employment_type TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        a.id,
        a.job_id,
        a.applicant_id,
        a.applicant_name,
        a.applicant_email,
        a.portfolio_url,
        a.years_experience,
        a.cv_file_path,
        a.cv_file_name,
        a.created_at,
        j.title AS job_title,
        j.department AS job_department,
        j.location AS job_location,
        j.employment_type AS job_employment_type
    FROM public.applications a
    LEFT JOIN public.jobs j ON j.id = a.job_id
    WHERE a.applicant_id = auth.uid()
    ORDER BY a.created_at DESC;
$$;

REVOKE ALL ON FUNCTION public.get_my_applications() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_applications() TO authenticated;

-- 8. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
DROP POLICY IF EXISTS "User dapat membaca profil sendiri atau HR membaca semua" ON public.profiles;
CREATE POLICY "User dapat membaca profil sendiri atau HR membaca semua"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_hr());

DROP POLICY IF EXISTS "User hanya dapat mengubah nama profil sendiri (bukan role)" ON public.profiles;
CREATE POLICY "User hanya dapat mengubah nama profil sendiri (bukan role)"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- Policies: jobs
DROP POLICY IF EXISTS "Siapa pun yang login dapat melihat lowongan open, HR melihat semua" ON public.jobs;
CREATE POLICY "Siapa pun yang login dapat melihat lowongan open, HR melihat semua"
    ON public.jobs FOR SELECT
    USING (status = 'open' OR public.is_hr());

DROP POLICY IF EXISTS "Hanya HR yang dapat menambah lowongan" ON public.jobs;
CREATE POLICY "Hanya HR yang dapat menambah lowongan"
    ON public.jobs FOR INSERT
    WITH CHECK (public.is_hr());

DROP POLICY IF EXISTS "Hanya HR yang dapat mengedit lowongan" ON public.jobs;
CREATE POLICY "Hanya HR yang dapat mengedit lowongan"
    ON public.jobs FOR UPDATE
    USING (public.is_hr())
    WITH CHECK (public.is_hr());

DROP POLICY IF EXISTS "Hanya HR yang dapat menghapus lowongan" ON public.jobs;
CREATE POLICY "Hanya HR yang dapat menghapus lowongan"
    ON public.jobs FOR DELETE
    USING (public.is_hr());

-- Policies: applications
DROP POLICY IF EXISTS "Pelamar melihat lamaran sendiri, HR melihat semua lamaran" ON public.applications;
DROP POLICY IF EXISTS "HR melihat semua lamaran, pelamar hanya melihat lamaran belum dinilai" ON public.applications;
CREATE POLICY "HR melihat semua lamaran, pelamar hanya melihat lamaran belum dinilai"
    ON public.applications FOR SELECT
    USING (
        public.is_hr()
        OR (
            applicant_id = auth.uid()
            AND status = 'Pending'
            AND technical_score IS NULL
            AND screened_at IS NULL
        )
    );

DROP POLICY IF EXISTS "Pelamar hanya dapat melamar atas nama sendiri pada lowongan open" ON public.applications;
CREATE POLICY "Pelamar hanya dapat melamar atas nama sendiri pada lowongan open"
    ON public.applications FOR INSERT
    WITH CHECK (
        applicant_id = auth.uid()
        AND EXISTS (SELECT 1 FROM public.jobs WHERE id = job_id AND status = 'open')
        AND status = 'Pending'
        AND technical_score IS NULL
    );

DROP POLICY IF EXISTS "Hanya HR yang dapat memperbarui status/hasil lamaran" ON public.applications;
CREATE POLICY "Hanya HR yang dapat memperbarui status/hasil lamaran"
    ON public.applications FOR UPDATE
    USING (public.is_hr())
    WITH CHECK (public.is_hr());

-- 9. Supabase Storage: Private Bucket `cvs` (maks 5 MB, PDF & TXT)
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
DROP POLICY IF EXISTS "Pelamar upload CV ke foldernya sendiri" ON storage.objects;
CREATE POLICY "Pelamar upload CV ke foldernya sendiri"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'cvs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Pelamar hanya bisa baca CV sendiri; HR bisa baca seluruh CV
DROP POLICY IF EXISTS "Pelamar baca CV sendiri dan HR baca semua CV" ON storage.objects;
CREATE POLICY "Pelamar baca CV sendiri dan HR baca semua CV"
    ON storage.objects FOR SELECT TO authenticated
    USING (
        bucket_id = 'cvs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_hr()
        )
    );

-- Pelamar dapat menghapus file CV orphan miliknya jika insert lamaran gagal
DROP POLICY IF EXISTS "Pelamar hapus CV orphan di foldernya sendiri" ON storage.objects;
CREATE POLICY "Pelamar hapus CV orphan di foldernya sendiri"
    ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id = 'cvs'
        AND (storage.foldername(name))[1] = auth.uid()::text
        AND NOT public.is_own_cv_path_linked(name)
    );
