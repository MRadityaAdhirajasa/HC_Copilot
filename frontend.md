# Frontend Design Blueprint: HC Copilot (Vue.js 3 + Tailwind CSS)

Dokumen ini mendefinisikan desain antarmuka, alur pengguna (*user flow*), struktur rute (*routing*), hirarki komponen **Vue.js 3**, serta integrasi dengan Supabase dan Vercel API untuk dua jenis pengguna: **HR** dan **Pelamar Kerja**.

---

## 1. Identitas Visual & Design System

Mempertahankan nuansa profesional, bersih, dan korporat (dominasi **biru muda–navy & putih**), dibangun dengan **Tailwind CSS**:

### Palet Warna
| Token | Hex | Penggunaan |
| :--- | :--- | :--- |
| **Primary** | `#2563EB` (`blue-600`) | Tombol utama (*Apply*, *Run Screening*, *Simpan Lowongan*), link aktif |
| **Primary Soft** | `#EFF6FF` (`blue-50`) | Latar kartu sorotan, tab aktif, chip skill |
| **Canvas Background** | `#F8FAFC` (`slate-50`) | Latar halaman utama |
| **Surface / Card** | `#FFFFFF` (`white`) | Kartu lowongan, tabel kandidat, modal/drawer detail |
| **Text Primary** | `#0F172A` (`slate-900`) | Judul halaman, angka metrik, nama kandidat |
| **Text Muted** | `#475569` (`slate-600`) | Subjudul, metadata lokasi/departemen, caption |
| **Border** | `#E2E8F0` (`slate-200`) | Garis pemisah tabel & outline kartu |

### Badge Status Lamaran
- `Strong Hire`: Latar `#DCFCE7` (`green-100`), teks `#166534` (`green-800`)
- `Hire`: Latar `#DBEAFE` (`blue-100`), teks `#1E40AF` (`blue-800`)
- `No Go`: Latar `#FEE2E2` (`red-100`), teks `#991B1B` (`red-800`)
- `Pending`: Latar `#FEF3C7` (`amber-100`), teks `#92400E` (`amber-800`)

### Indikator Mode Screening (Khusus HR)
Banner/pill kecil di header dashboard HR agar HR selalu tahu engine mana yang sedang aktif (mengambil dari `GET /api/health`):
- **Mode Fallback (Sekarang):** Pill abu-biru — `Screening Mode: Rule-Based Fallback (No AI Key)`
- **Mode AI (Setelah Key Diisi):** Pill biru-ungu — `Screening Mode: Gemini AI Active`

> **Aturan Tampilan:** Tidak ada lagi kolom, kartu, grafik, atau label **Culture Score** di seluruh antarmuka. Penilaian hanya menampilkan **Technical Score (0–100)**, kecocokan skill, dan ringkasan alasan.

---

## 2. Sitemap, Routing & Role Guard (`Vue Router 4`)

Aplikasi menggunakan 1 codebase Vue SPA dengan navigasi terpisah berdasarkan `profile.role`:

| Path | View Component | Akses Role | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `/` | *(Redirect)* | Public | Jika belum login → `/jobs` (atau `/login`); jika `hr` → `/hr/dashboard`; jika `applicant` → `/jobs` |
| `/login` | `LoginView.vue` | Guest only | Form login email & password (HR dan Pelamar login di halaman yang sama) |
| `/register` | `RegisterView.vue` | Guest only | Pendaftaran akun baru khusus **Pelamar Kerja** (otomatis `role = 'applicant'`) |
| `/jobs` | `JobListView.vue` | Public / `applicant` | Katalog semua lowongan aktif (`status = 'open'`) milik perusahaan |
| `/jobs/:id` | `JobDetailApplyView.vue` | Public / `applicant` | Detail lengkap JD + Form Apply & Upload CV PDF (wajib login `applicant` untuk submit) |
| `/my-applications` | `MyApplicationsView.vue` | `applicant` only | Daftar lamaran yang sudah dikirim pelamar + status & file CV yang diunggah |
| `/hr/dashboard` | `HrDashboardView.vue` | `hr` only | Ringkasan KPI rekrutmen, mode screening aktif, dan shortcut aksi cepat |
| `/hr/jobs` | `HrJobsView.vue` | `hr` only | Tabel & daftar seluruh lowongan (`open` & `closed`), tombol tambah/edit/tutup lowongan |
| `/hr/jobs/new` | `HrJobFormView.vue` | `hr` only | Form input lowongan/role baru (JD, required skills, preferred skills, pengalaman) |
| `/hr/jobs/:id/edit` | `HrJobFormView.vue` | `hr` only | Form update lowongan yang sudah ada |
| `/hr/applicants` | `HrApplicantsView.vue` | `hr` only | Tabel seluruh pelamar lintas role, filter per role/status, tombol *Run Screening*, dan Drawer Detail Kandidat |

### Aturan Navigation Guard (`router.beforeEach`)
1. Pastikan sesi Supabase & profil (`useAuth().init()`) selesai dimuat sebelum mengevaluasi rute.
2. Rute dengan `meta.requiresAuth` mengarahkan tamu ke `/login?redirect=<path>`.
3. Rute dengan `meta.role === 'hr'` menolak user `applicant` dan mengarahkannya kembali ke `/jobs`.
4. Rute dengan `meta.role === 'applicant'` mengarahkan user `hr` ke `/hr/dashboard` (atau menampilkan banner mode HR jika HR meninjau `/jobs`).

---

## 3. User Flow & Wireframe Struktural

### A. Alur Autentikasi (`/login` & `/register`)
```text
┌───────────────────────────────────────────────┐
│              HC Copilot Portal                │
│         PT Nusantara Tech Digital             │
│                                               │
│   Email      [ ____________________________ ] │
│   Password   [ ____________________________ ] │
│                                               │
│            [       Masuk       ]              │
│                                               │
│   Belum punya akun pelamar? Daftar di sini    │
└───────────────────────────────────────────────┘
```
- Setelah login, aplikasi membaca `profiles.role`:
  - `role === 'hr'` → redirect ke `/hr/dashboard`.
  - `role === 'applicant'` → redirect ke `/jobs` (atau URL `redirect` sebelumnya).

---

### B. Portal Pelamar Kerja (`applicant`)

#### 1. Katalog Lowongan (`/jobs`)
- **Top Navbar:** Logo perusahaan (`HC Copilot — PT Nusantara Tech Digital`), menu `Lowongan`, `Lamaran Saya`, nama user & tombol `Keluar`.
- **Filter Bar:** Pencarian judul posisi/skill + filter departemen (`Semua`, `Engineering`, `Product Engineering`, dst.).
- **Grid Kartu Lowongan (2 kolom di desktop, 1 kolom di mobile):**
  - Judul Role (mis. *Backend Software Engineer (Junior–Mid)*)
  - Metadata: Departemen, Lokasi (*Hybrid - Jakarta*), Tipe (*Full-time*), Min. Pengalaman
  - Chip *Required Skills* (maks 5 chip)
  - Indikator jika pelamar sudah melamar role tersebut (`✓ Sudah Dilamar`)
  - Tombol CTA: `Lihat Detail & Lamar`

#### 2. Detail Lowongan & Upload CV (`/jobs/:id`)
Layout 2 kolom (kiri 7/12: Detail JD, kanan 5/12: Sticky Panel Lamaran):
```text
┌────────────────────────────────────┬─────────────────────────────┐
│ ← Kembali ke Daftar Lowongan       │ Lamar Posisi Ini            │
│                                    │                             │
│ Backend Software Engineer          │ Nama Lengkap                │
│ Engineering · Hybrid · Min 2 thn   │ [ Andi Pratama            ] │
│                                    │                             │
│ Deskripsi Pekerjaan                │ Pengalaman Kerja (Tahun)    │
│ • Membangun RESTful API...         │ [ 3                       ] │
│ • Optimasi PostgreSQL...           │                             │
│                                    │ Portfolio / GitHub (Ops.)   │
│ Required Skills                    │ [ https://github.com/...  ] │
│ [Python] [FastAPI] [PostgreSQL]    │                             │
│ [REST API] [Git]                   │ Upload CV (PDF, maks 5 MB)  │
│                                    │ ┌─────────────────────────┐ │
│ Preferred Skills                   │ │  Drag & drop PDF di sini│ │
│ [Docker] [Redis] [Node.js] [CI/CD] │ │  atau Pilih File        │ │
│                                    │ └─────────────────────────┘ │
│                                    │                             │
│                                    │ [    Kirim Lamaran     ]    │
└────────────────────────────────────┴─────────────────────────────┘
```
- **Validasi Sisi Klien:**
  - Wajib pilih file `.pdf` (atau `.txt` untuk uji cepat) dengan ukuran `<= 5 MB`.
  - Jika pelamar sudah pernah melamar `job_id` ini, form otomatis diganti kartu status: *"Anda sudah melamar posisi ini — Lihat di Lamaran Saya"*.
- **Alur Submit:**
  1. Upload file CV ke Supabase Storage (`cvs/{user_id}/{job_id}_{timestamp}.pdf`).
  2. Insert record baru ke `applications` (status `Pending`).
  3. *(Opsional / konfigurabel)* Langsung memanggil `POST /api/screen` di background atau biarkan berstatus `Pending` agar HR dapat men-trigger screening dari dashboard.
  4. Tampilkan toast sukses & arahkan ke `/my-applications`.

#### 3. Lamaran Saya (`/my-applications`)
- Daftar kartu/tabel lamaran milik pelamar sendiri:
  - Nama Role & Departemen
  - Tanggal Melamar
  - Nama File CV yang diunggah + tombol `Unduh CV Saya` (via Signed URL)
  - Status Lamaran (`Pending` ditampilkan ramah sebagai *"Sedang Ditinjau"*, atau status hasil review)

---

### C. Portal HR (`hr`)

Menggunakan **Sidebar Kiri Tetap (Desktop)** / **Drawer Menu (Mobile)** dengan navigasi:
1. `Dashboard` (`/hr/dashboard`)
2. `Kelola Lowongan` (`/hr/jobs`)
3. `Pelamar & Screening` (`/hr/applicants`)

#### 1. HR Dashboard (`/hr/dashboard`)
- **Header:** Judul *"HR Recruitment Dashboard"* + Pill indikator mode screening (`Fallback` / `Gemini AI`) + tombol cepat `+ Buat Lowongan Baru`.
- **4 Kartu KPI:**
  1. **Lowongan Aktif** (jumlah `jobs` berstatus `open`)
  2. **Total Pelamar Masuk**
  3. **Menunggu Screening (`Pending`)**
  4. **Kandidat Lolos Awal (`Strong Hire` + `Hire`)**
- **Ringkasan Per Role:** Daftar singkat setiap role dengan jumlah pelamar masuk dan tombol menuju `/hr/applicants?job=<id>`.

#### 2. Manajemen Lowongan (`/hr/jobs` & `/hr/jobs/new` & `/hr/jobs/:id/edit`)
- **Halaman Daftar (`/hr/jobs`):**
  - Tabel lowongan berisi: Judul Role, Departemen, Lokasi, Jumlah Pelamar, Status (`open` / `closed`), dan Aksi (`Edit`, `Tutup/Buka Lowongan`, `Lihat Pelamar`).
- **Form Input & Update Lowongan (`HrJobFormView.vue`):**
  - Input: Judul Role, Departemen, Tipe Pekerjaan (`Full-time` / `Contract` / `Internship`), Lokasi, Minimal Pengalaman (tahun), Status (`open` / `closed`).
  - Textarea Deskripsi Pekerjaan (Job Description lengkap).
  - **Tag Input Interaktif** untuk `Required Skills` (wajib minimal 1 skill, enter/koma untuk tambah chip) dan `Preferred Skills` (opsional).
  - Tombol `Simpan Lowongan` & `Batal`.

#### 3. Tabel Pelamar & Screening (`/hr/applicants`)
```text
┌────────────────────────────────────────────────────────────────────────┐
│ Filter Role: [Semua Role ▾]   Status: [Semua ▾]   Cari: [Nama/Email]  │
│                                     [ ⚡ Run Screening Pending (3) ]   │
├──────────────┬───────────────────┬────────────┬───────────┬────────────┤
│ Pelamar      │ Role Dilamar      │ Tech Score │ Status    │ Aksi       │
├──────────────┼───────────────────┼────────────┼───────────┼────────────┤
│ Andi Pratama │ Backend Engineer  │ ████░ 90   │ StrongHire│ Detail | CV│
│ Sari Dewi K. │ Frontend (Vue.js) │ ███░░ 77   │ Hire      │ Detail | CV│
│ Ahmad Fauzi  │ Backend Engineer  │ █░░░░ 21   │ No Go     │ Detail | CV│
└──────────────┴───────────────────┴────────────┴───────────┴────────────┘
```
- **Tombol Batch Screening:** Memanggil `POST /api/screen-batch` (sesuai filter role aktif atau seluruh role) dengan indikator loading & toast ringkasan hasil.
- **Drawer / Modal Detail Kandidat** (muncul saat baris atau tombol `Detail` diklik):
  - Identitas pelamar: Nama, Email, Pengalaman (tahun), Link Portfolio, Role yang dilamar.
  - **Technical Score Progress Bar (0–100)** + Badge Status + Label engine (`Fallback` / `Gemini`).
  - **Matched Skills** (chip hijau) & **Missing Required Skills** (chip merah muda).
  - **Ringkasan Alasan (`summary_reason`)**.
  - **Aksi HR:**
    - `Buka / Unduh CV (PDF)` (Signed URL 60 detik dari Supabase Storage).
    - `Jalankan Ulang Screening` (memanggil `POST /api/screen` untuk kandidat ini saja—sangat berguna saat nanti sudah beralih dari Fallback ke Gemini AI).

---

## 4. Arsitektur Komponen & State Management (Vue 3)

Mengikuti prinsip minimalisme (**tanpa library state berat** seperti Vuex; cukup Composition API composables reaktif yang rapi):

### Composables (`src/composables/`)
1. **`useAuth.ts`**
   - State reaktif bersama (`user`, `profile`, `loading`, `isAuthenticated`, `isHr`, `isApplicant`).
   - Method: `init()`, `login(email, password)`, `register(fullName, email, password)`, `logout()`.
   - Mendengarkan `supabase.auth.onAuthStateChange` agar sesi selalu sinkron.
2. **`useJobs.ts`**
   - CRUD terhadap tabel `jobs` via Supabase client: `fetchJobs(onlyOpen)`, `fetchJobById(id)`, `createJob(payload)`, `updateJob(id, payload)`, `toggleJobStatus(id, status)`.
3. **`useApplications.ts`**
   - Operasi lamaran & screening:
     - `fetchMyApplications()` (pelamar)
     - `fetchAllApplications(filters)` (HR, join dengan `jobs(title, department)`)
     - `submitApplication({ jobId, yearsExperience, portfolioUrl, cvFile })` (upload CV + insert DB)
     - `getCvSignedUrl(cvFilePath)` (generate URL sementara 60 detik)
     - `screenApplication(applicationId)` → memanggil `POST /api/screen` dengan header Bearer JWT
     - `screenBatchApplications(jobId?)` → memanggil `POST /api/screen-batch`

### Komponen Reusable (`src/components/`)
| Komponen | Props Utama | Tanggung Jawab |
| :--- | :--- | :--- |
| `AppLayout.vue` | `mode: 'hr' \| 'applicant' \| 'auth'` | Shell navigasi (Sidebar untuk HR, Topbar untuk Pelamar) |
| `StatusBadge.vue` | `status: ApplicationStatus` | Render badge warna konsisten (`Pending`, `Strong Hire`, `Hire`, `No Go`) |
| `ScoreBar.vue` | `score: number \| null` | Visualisasi progress bar **Technical Score** 0–100 |
| `SkillTagInput.vue` | `modelValue: string[]`, `placeholder` | Input chip dinamis untuk `required_skills` & `preferred_skills` di form HR |
| `CvUploader.vue` | `modelValue: File \| null`, `maxSizeMb` | Dropzone upload PDF/TXT dengan validasi tipe & ukuran file |
| `CandidateDetailDrawer.vue` | `application`, `open` | Slide-over panel detail skor teknis, matched/missing skills, alasan, download CV, & re-screen |
| `ToastContainer.vue` | — | Notifikasi instan sukses/gagal (upload CV, simpan job, selesai screening) |

---

## 5. UX Edge Cases & Penanganan Error
- **Upload CV Gagal / Terlalu Besar:** Validasi sebelum upload (format selain `.pdf`/`.txt` atau `> 5 MB` ditolak langsung di form dengan pesan jelas). Jika insert DB gagal setelah upload Storage, lakukan cleanup file di Storage.
- **Lamaran Ganda di Role yang Sama:** Dicegah di UI (`Sudah Dilamar`) sekaligus dijaga constraint DB (`unique_job_applicant`), menampilkan pesan informatif bila tetap terpicu.
- **Screening Sedang Berjalan:** Tombol *Run Screening* dinonaktifkan (*disabled* + spinner) untuk mencegah klik ganda.
- **Empty States:** Setiap tabel/daftar kosong (belum ada lowongan, belum ada pelamar, filter tidak cocok) menampilkan ilustrasi/teks panduan + tombol aksi yang relevan.
- **Responsif:** Seluruh halaman Pelamar (`/jobs`, `/jobs/:id`, `/my-applications`) mobile-first; tabel HR dapat di-scroll horizontal secara halus di layar kecil.
