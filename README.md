# HC Copilot

A multi-role recruitment and automated technical CV screening portal built for **PT Nusantara Tech Digital**.

**Live Demo:** [hc-copilot-six.vercel.app](https://hc-copilot-six.vercel.app) *(click **DEMO** on the login page for 1-click HR and applicant access)*

---

## Problem Background

Early-stage technical hiring often breaks down as application volume grows:

- **Manual, repetitive CV review:** HR teams spend hours reading PDF resumes across multiple open roles, leading to slow turnaround times.
- **Inconsistent screening criteria:** Without a structured rubric tied to each role's required skills and experience, candidate shortlisting becomes subjective and hard to audit.
- **Scattered files and weak privacy boundaries:** Managing CVs in spreadsheets or shared folders risks exposing internal HR notes/decisions and makes duplicate applications difficult to prevent.

## What HC Copilot Solves

HC Copilot unifies candidate applications and objective technical screening in a single role-based web portal:

- **Self-Service Applicant Portal:** Applicants browse open roles, upload PDF/TXT CVs (one application per role enforced at the database level), download their submitted CVs anytime, and view a neutral submission status—while internal HR scores and verdicts stay strictly hidden at the UI, API, and database RLS layers.
- **Automated Technical Screening:** HR runs single or batch screening directly on uploaded CVs (`unpdf` text extraction) to produce a **0–100 Technical Score**, matched/missing skills, concise reasoning, and a clear tier (`Strong Hire`, `Hire`, `No Go`).
- **AI + Fail-Safe Fallback Engine:** Supports OpenAI-compatible AI APIs and Google Gemini out of the box, with automatic fallback to a deterministic rule-based scorer so screening never blocks even without an AI key or during API downtime.
- **Multi-Role HR Workspace:** Manage open/closed job postings, filter applicants by role or screening status, inspect per-candidate skill breakdowns, and download original candidate PDFs securely via private Supabase Storage.

---

## Screenshots

### Portal Login & Demo Fast-Login
![HC Copilot Login Portal](./SS/01_login.png)

### HR Recruitment Dashboard
![HC Copilot HR Recruitment Dashboard](./SS/06_hr_dashboard.png)

---

## Tech Stack

- **Frontend:** Vue 3, TypeScript, Vite, Vue Router, Tailwind CSS
- **Backend:** Vercel Serverless Functions (`/api/health`, `/api/screen`, `/api/screen-batch`), `unpdf`
- **Database, Auth & Storage:** Supabase (PostgreSQL with Row Level Security, Auth, private `cvs` Storage bucket)
- **Screening Providers:** OpenAI-compatible AI / Google Gemini (`@google/genai`) + deterministic rule-based fallback

## Quick Start

```bash
npm install
cp .env.example .env.local   # Add Supabase keys (and optional AI_API_KEY / GEMINI_API_KEY)
npm run dev                  # Runs Vite + local /api/* middleware
```

Run database schema & optional seed in the Supabase SQL Editor:
1. [`supabase/schema.sql`](./supabase/schema.sql)
2. [`supabase/seed_dummy.sql`](./supabase/seed_dummy.sql)

Run tests and production build:
```bash
npm test
npm run build
```
