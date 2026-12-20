export type UserRole = 'hr' | 'applicant';
export type EmploymentType = 'Full-time' | 'Contract' | 'Internship';
export type JobStatus = 'open' | 'closed';
export type ApplicationStatus = 'Pending' | 'Strong Hire' | 'Hire' | 'No Go';
export type ScreeningMode = 'fallback' | 'gemini' | 'ai';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at?: string;
}

export interface Job {
  id: string;
  title: string;
  department: string;
  employment_type: EmploymentType;
  location: string;
  description: string;
  required_skills: string[];
  preferred_skills: string[];
  min_experience_years: number;
  status: JobStatus;
  created_at: string;
  updated_at?: string;
}

export type JobPayload = Omit<Job, 'id' | 'created_at' | 'updated_at'>;

export interface Application {
  id: string;
  job_id: string;
  applicant_id: string;
  applicant_name: string;
  applicant_email: string;
  portfolio_url: string | null;
  years_experience: number;
  cv_file_path: string;
  cv_file_name: string;
  cv_extracted_text?: string | null;
  technical_score: number | null;
  matched_skills: string[];
  missing_skills: string[];
  summary_reason: string | null;
  status: ApplicationStatus;
  screening_mode: ScreeningMode | null;
  screened_at: string | null;
  created_at: string;
  job?: Pick<Job, 'id' | 'title' | 'department' | 'location' | 'employment_type'>;
}

export interface ScreeningResult {
  technical_score: number;
  matched_skills: string[];
  missing_skills: string[];
  summary_reason: string;
  status: Exclude<ApplicationStatus, 'Pending'>;
  screening_mode: ScreeningMode;
}

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}
