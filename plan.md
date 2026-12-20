# Master Refactor Plan: HC Copilot (Multi-Role Recruitment & Screening Portal)

## 1. Latar Belakang & Tujuan Refactor
Project **HC Copilot** sebelumnya adalah aplikasi demo single-role berbasis **Streamlit** dengan unggah CSV manual oleh HR dan penilaian AI menggunakan dua metrik (`technical_score` & `culture_score`).

Refactor ini mengubah aplikasi menjadi **sistem rekrutmen web modern untuk 1 perusahaan** yang membuka **banyak posisi/role** sekaligus dan dapat diakses langsung oleh **banyak pelamar** secara mandiri, siap di-deploy ke **Vercel**, dengan **Supabase** sebagai database/autentikasi/penyimpanan CV, serta **Vue.js 3** sebagai frontend.

### Perubahan Utama dari Versi Lama ke Versi Baru
| Aspek | Versi Lama (Streamlit) | Versi Baru (Refactor) |
| :--- | :--- | :--- |
| **Frontend** | Streamlit (Python) | **Vue.js 3** (Vite + Vue Router + Tailwind CSS) |
| **Backend / API** | Script lokal `backend.py` | **Vercel Serverless Functions** (`/api/*`, Node.js/TypeScript) |
| **Database & Auth** | Supabase REST (tanpa login, 1 tabel `candidates`) | **Supabase** (Auth + PostgreSQL RLS + Storage CV, 3 tabel: `profiles`, `jobs`, `applications`) |
| **User & Akses** | 1 user internal (tanpa autentikasi) | **2 Role Login:** `HR` (kelola lowongan & screening) dan `Pelamar` (pilih role & upload CV) |
| **Cakupan Lowongan** | Hardcoded 1 role | **1 Perusahaan, Banyak Role (Multi-Job), Banyak Pelamar** |
| **Metrik Penilaian** | `technical_score` + `culture_score` | **Hanya `technical_score`** (`culture_score` dihapus sepenuhnya) |
| **Screening Engine** | Gemini legacy endpoint | **Mode Fallback Rule-Based (aktif awal)** + **Siap plug-in Gemini API** cukup dengan mengisi API key |
| **Deployment** | Streamlit Community Cloud | **Vercel** |

---

## 2. Ruang Lingkup & Kebutuhan Fungsional

### A. Role 1: HR (`role = 'hr'`)
- Login ke portal HR (`/login` → otomatis diarahkan ke `/hr/dashboard`).
- **Manajemen Lowongan (CRUD Jobs):**
  - Membuat lowongan kerja baru (judul posisi, departemen, lokasi, tipe kerja, deskripsi pekerjaan, `required_skills`, `preferred_skills`, minimal pengalaman).
  - Mengedit detail lowongan dan mengubah status lowongan (`open` / `closed`).
- **Monitoring & Screening Pelamar:**
  - Melihat ringkasan metrik (total lowongan aktif, total pelamar masuk, menunggu screening, jumlah `Strong Hire` / `Hire` / `No Go`).
  - Memfilter daftar lamaran berdasarkan lowongan/role dan status.
  - Melihat detail lamaran, hasil skor teknis, daftar `matched_skills` & `missing_skills`, ringkasan alasan screening, serta mengunduh/membuka file CV pelamar.
  - Menjalankan screening satuan maupun massal (*Run Screening*) untuk lamaran berstatus `Pending` (atau *Re-screen* setelah nanti beralih ke mode AI).

### B. Role 2: Pelamar Kerja (`role = 'applicant'`)
- Registrasi akun baru (`/register`, otomatis mendapat role `applicant` via database trigger) dan Login (`/login`).
- **Eksplorasi Lowongan:** Melihat semua lowongan berstatus `open` milik perusahaan beserta deskripsi pekerjaan dan kualifikasi teknisnya.
- **Melamar Pekerjaan & Upload CV:**
  - Memilih lowongan yang diinginkan dan mengunggah CV (PDF, maks 5 MB; mendukung teks ringkas/URL portfolio opsional).
  - Satu pelamar dapat melamar **beberapa role berbeda**, tetapi tidak dapat melamar **role yang sama lebih dari sekali** (dijaga dengan constraint `UNIQUE (job_id, applicant_id)`).
- **Lacak Lamaran (`/my-applications`):**
  - Melihat riwayat role yang sudah dilamar dan status lamaran miliknya sendiri (terisolasi dengan RLS sehingga tidak bisa melihat data pelamar lain).

### C. Screening Engine (Tanpa `culture_score` & Mode Fallback Awal)
- `culture_score` **dihilangkan total** dari database, backend, prompt AI, dan antarmuka UI.
- **Tahap Awal (Sekarang):** Menggunakan **Fallback Rule-Based Engine** (`screening_mode = "fallback"`) tanpa membutuhkan API key AI. Mesin mengekstrak teks CV dan menghitung `technical_score` (0–100) secara deterministik berdasarkan kecocokan `required_skills`, `preferred_skills`, dan pengalaman terhadap lowongan yang dilamar.
- **Tahap Berikutnya (Saat Key AI Diisi):** Cukup tambahkan `GEMINI_API_KEY` di environment variable lokal/Vercel, maka backend otomatis menggunakan **Gemini API** (`screening_mode = "gemini"`) dengan kontrak output JSON yang identik—tanpa perlu mengubah kode frontend maupun skema database.
- **Klasifikasi Status:**
  - `Strong Hire`: `technical_score >= 80`
  - `Hire`: `60 <= technical_score < 80`
  - `No Go`: `technical_score < 60`
  - `Pending`: Belum diproses screening

---

## 3. Arsitektur & Tech Stack Target

```mermaid
flowchart LR
    U1["HR User"] --> VUE["Vue 3 SPA (Vite + Tailwind)\nHosted on Vercel"]
    U2["Pelamar Kerja"] --> VUE
    VUE -- "Auth, Jobs CRUD, My Applications\n(Supabase JS + RLS)" --> SB_DB["Supabase\nAuth + PostgreSQL"]
    VUE -- "Upload / Signed Download CV" --> SB_ST["Supabase Storage\n(Private Bucket: cvs)"]
    VUE -- "POST /api/screen\n(Bearer JWT)" --> API["Vercel Serverless Functions\n(/api/* - Node.js/TS)"]
    API -- "Baca Job + CV PDF & Simpan Skor\n(Service Role Key)" --> SB_DB
    API -- "Unduh File CV untuk Ekstraksi Teks" --> SB_ST
    API --> ENG{"Screening Provider"}
    ENG -- "Default (Sekarang)" --> FB["Fallback Rule Engine\n(Tanpa AI Key)"]
    ENG -- "Saat GEMINI_API_KEY Diisi" --> GEM["Google Gemini API\n(gemini-2.5-flash)"]
```

### Rincian Stack
- **Frontend:** Vue 3 (`<script setup>`), Vite, Vue Router 4, Tailwind CSS, `@supabase/supabase-js`.
- **Backend API:** Vercel Serverless Functions (`/api/*.ts`), `pdf-parse` (ekstraksi teks PDF CV), `@google/genai` (opsional aktif saat key diisi).
- **Database, Auth & Storage:** Supabase (PostgreSQL + Row Level Security + Supabase Auth + Private Storage bucket `cvs`).
- **Deployment:** Vercel (1 repository tunggal: static build Vue + serverless `/api/*`).
- **Testing:** Vitest (unit test untuk Fallback Screening Engine, validator payload, dan helper) + verifikasi E2E alur HR & Pelamar.

> Detail rancangan teknis lengkap tersedia pada dokumen pendamping:
> - Rancangan Database, RLS, API, Screening Engine & SQL Seed: [`backend.md`](./backend.md)
> - Rancangan UI/UX, Routing, Komponen & Integrasi Vue.js: [`frontend.md`](./frontend.md)

---

## 4. Study Case Awal & Data Dummy Uji Coba

Untuk validasi end-to-end sejak hari pertama, sistem dilengkapi 1 skenario perusahaan (**PT Nusantara Tech Digital**) dengan **2 jenis role** dan **3 pelamar dummy** yang dirancang menghasilkan ketiga kategori keputusan (`Strong Hire`, `Hire`, `No Go`) secara deterministik saat diuji dengan Fallback Engine:

### A. 2 Role Dummy (`jobs`)
1. **Backend Software Engineer (Junior–Mid)** — *Engineering* | Hybrid - Jakarta | Min. 2 tahun
   - **Required Skills:** `Python`, `FastAPI`, `PostgreSQL`, `REST API`, `Git`
   - **Preferred Skills:** `Docker`, `Redis`, `Node.js`, `CI/CD`
2. **Frontend Engineer (Vue.js)** — *Product Engineering* | Remote - Indonesia | Min. 1 tahun
   - **Required Skills:** `Vue.js`, `JavaScript`, `TypeScript`, `HTML/CSS`, `REST API`
   - **Preferred Skills:** `Tailwind CSS`, `Vite`, `Pinia`, `Vitest`

### B. 3 Pelamar Dummy (`applications`) & Ekspektasi Hasil Fallback
| # | Pelamar | Role Dilamar | Ringkasan Skill CV | Estimasi Skor Teknis | Target Status |
| :---: | :--- | :--- | :--- | :---: | :--- |
| 1 | **Andi Pratama** (3 thn) | Backend Software Engineer | Python, FastAPI, Django, PostgreSQL, REST API, Docker, Redis, Git | **~90–95** | `Strong Hire` |
| 2 | **Sari Dewi Kusuma** (2 thn) | Frontend Engineer (Vue.js) | Vue.js, JavaScript, HTML/CSS, Tailwind CSS, REST API, Vite | **~75–79** | `Hire` |
| 3 | **Ahmad Fauzi** (1 thn) | Backend Software Engineer | PHP, Laravel, MySQL, WordPress, jQuery | **~20–35** | `No Go` |

*(Detail teks lengkap Job Description, isi CV dummy, dan script SQL seed tersedia di [`backend.md`](./backend.md#7-study-case--data-dummy-awal-2-role--3-pelamar).)*

---

## 5. Rencana Setup Ulang Supabase Key & Deployment Vercel

### A. Pembuatan Ulang Key Supabase (Wajib)
Karena skema database dan arsitektur autentikasi berubah total dari versi Streamlit:
1. Buat **project Supabase baru** (atau reset database & rotasi key pada project lama di *Supabase Dashboard → Project Settings → API*).
2. Jalankan migrasi SQL (`profiles`, `jobs`, `applications`, trigger, RLS policies, dan bucket Storage `cvs`) dari [`backend.md`](./backend.md).
3. Catat dan pisahkan kredensial secara ketat:
   - **Public (Frontend Vue, prefix `VITE_`):**
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY` *(aman di browser karena akses dikunci oleh RLS)*
   - **Private (Hanya Vercel Serverless Functions, JANGAN diberi prefix `VITE_`):**
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `GEMINI_API_KEY` *(biarkan kosong terlebih dahulu agar berjalan di mode fallback)*

### B. Persiapan Publish ke Vercel
1. Hubungkan repository GitHub ke **Vercel** (Framework Preset: **Vite**).
2. Tambahkan `vercel.json` agar rute SPA Vue Router (`/hr/*`, `/jobs/*`, `/my-applications`) di-rewrite ke `/index.html` tanpa mengganggu endpoint `/api/*`.
3. Masukkan seluruh Environment Variables (public & private) di *Vercel Project Settings → Environment Variables*.
4. Di *Supabase Dashboard → Authentication → URL Configuration*, daftarkan:
   - **Site URL:** `https://<nama-project>.vercel.app`
   - **Redirect URLs:** `http://localhost:5173/**` dan `https://<nama-project>.vercel.app/**`

---

## 6. Struktur Repository Target

```text
HC_Copilot/
├── api/                          # Vercel Serverless Functions (Node.js/TS)
│   ├── _lib/
│   │   ├── supabaseAdmin.ts      # Supabase service-role client & JWT verifier
│   │   ├── pdfExtractor.ts       # Ekstraksi teks dari CV PDF/TXT
│   │   ├── screeningFallback.ts  # Fallback rule-based engine (aktif sekarang)
│   │   ├── screeningGemini.ts    # Adapter Gemini API (siap aktif saat key diisi)
│   │   └── screeningService.ts   # Orchestrator (pilih Gemini atau Fallback)
│   ├── health.ts                 # GET /api/health
│   ├── screen.ts                 # POST /api/screen (1 lamaran)
│   └── screen-batch.ts           # POST /api/screen-batch (semua Pending per role/global)
├── src/                          # Frontend Vue 3 + Vite
│   ├── assets/                   # Styling Tailwind & tema biru-putih
│   ├── components/               # Navbar, StatusBadge, ScoreBar, JobCard, CVUploader, Modal
│   ├── composables/              # useAuth.ts, useJobs.ts, useApplications.ts
│   ├── lib/
│   │   └── supabase.ts           # Supabase browser client (anon key)
│   ├── router/
│   │   └── index.ts              # Route definitions & role-based navigation guards
│   ├── views/
│   │   ├── auth/                 # LoginView.vue, RegisterView.vue
│   │   ├── applicant/            # JobListView.vue, JobDetailApplyView.vue, MyApplicationsView.vue
│   │   └── hr/                   # HrDashboardView.vue, HrJobsView.vue, HrJobFormView.vue, HrApplicantsView.vue
│   ├── App.vue
│   └── main.ts
├── supabase/
│   ├── schema.sql                # DDL tabel, trigger, RLS policies, dan storage bucket
│   └── seed_dummy.sql            # Seed 2 role dummy + helper akun & 3 pelamar dummy
├── tests/
│   └── screeningFallback.test.ts # Unit test Vitest untuk engine fallback & validasi skor
├── .env.example                  # Template variabel lokal (Vite + API)
├── index.html
├── package.json
├── vercel.json
├── vite.config.ts
├── plan.md                       # Master Plan (dokumen ini)
├── backend.md                    # Desain Backend, Database, RLS & Screening Engine
└── frontend.md                   # Desain UI/UX & Arsitektur Vue.js
```

> **Catatan Migrasi File Lama:** Saat masuk tahap implementasi, buat branch baru (mis. `refactor/vue-supabase-vercel`) lalu bersihkan file peninggalan Streamlit (`app.py`, `backend.py`, `requirements.txt`, `.streamlit/`, `tests/test_backend.py`, `debug-1.txt`) setelah kerangka Vue + API baru berjalan.

---

## 7. Roadmap Implementasi Bertahap

| Fase | Fokus Pekerjaan | Deliverable & Kriteria Selesai |
| :--- | :--- | :--- |
| **Fase 1: Fondasi & Supabase** | Setup project Vite + Vue 3 + Tailwind + `vercel.json`; buat ulang project/key Supabase; jalankan `schema.sql` & `seed_dummy.sql`. | Database punya 3 tabel dengan RLS aktif, bucket `cvs` terbuat, 1 akun HR + 2 role dummy + 3 pelamar dummy siap diuji. |
| **Fase 2: Auth & Routing** | Implementasi Login/Register dengan Supabase Auth, `useAuth`, dan navigation guard untuk role `hr` vs `applicant`. | HR otomatis masuk `/hr/dashboard`; Pelamar masuk `/jobs`; pelamar ditolak jika akses `/hr/*`. |
| **Fase 3: Portal HR (Jobs CRUD)** | Halaman daftar lowongan HR, form tambah/edit lowongan, toggle status `open`/`closed`. | HR bisa input & update role baru dan langsung tampil di sisi pelamar. |
| **Fase 4: Portal Pelamar (Browse & Apply)** | Halaman katalog lowongan, detail JD, form upload CV ke Storage `cvs`, dan halaman `My Applications`. | Pelamar bisa pilih role, unggah CV PDF, dicegah apply ganda di role sama, dan melihat riwayat lamaran sendiri. |
| **Fase 5: Screening Engine (Fallback + Siap AI)** | Bangun `/api/screen`, `/api/screen-batch`, `pdfExtractor`, `screeningFallback` (tanpa `culture_score`), dan adapter `screeningGemini` siap pakai. | HR bisa klik *Run Screening*, skor teknis + matched/missing skills + status (`Strong Hire`/`Hire`/`No Go`) tersimpan ke Supabase; unit test Vitest lulus. |
| **Fase 6: Polish & Deploy Vercel** | Uji coba 2 role + 3 pelamar dummy end-to-end, set Env Vars di Vercel & Redirect URL di Supabase, deploy live. | Aplikasi live di URL Vercel, semua fitur HR & Pelamar berjalan mulus di production. |
| **Fase 7: Aktivasi AI (Nanti)** | User memasukkan `GEMINI_API_KEY` di Vercel Environment Variables dan redeploy. | `GET /api/health` melaporkan mode `gemini`; screening otomatis memakai Gemini API dengan fallback tetap siaga. |
