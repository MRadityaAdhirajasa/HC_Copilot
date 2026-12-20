import { createRouter, createWebHistory } from 'vue-router';
import { useAuth } from '@/composables/useAuth';
import type { UserRole } from '@/types';

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean;
    guestOnly?: boolean;
    role?: UserRole;
    title?: string;
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      redirect: () => {
        const { isHr } = useAuth();
        return isHr.value ? '/hr/dashboard' : '/jobs';
      },
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/auth/LoginView.vue'),
      meta: { guestOnly: true, title: 'Masuk — HC Copilot' },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/auth/RegisterView.vue'),
      meta: { guestOnly: true, title: 'Daftar Pelamar — HC Copilot' },
    },
    {
      path: '/jobs',
      name: 'jobs',
      component: () => import('@/views/applicant/JobListView.vue'),
      meta: { title: 'Katalog Lowongan — HC Copilot' },
    },
    {
      path: '/jobs/:id',
      name: 'job-detail',
      component: () => import('@/views/applicant/JobDetailApplyView.vue'),
      meta: { title: 'Detail Lowongan — HC Copilot' },
    },
    {
      path: '/my-applications',
      name: 'my-applications',
      component: () => import('@/views/applicant/MyApplicationsView.vue'),
      meta: { requiresAuth: true, role: 'applicant', title: 'Lamaran Saya — HC Copilot' },
    },
    {
      path: '/hr/dashboard',
      name: 'hr-dashboard',
      component: () => import('@/views/hr/HrDashboardView.vue'),
      meta: { requiresAuth: true, role: 'hr', title: 'HR Dashboard — HC Copilot' },
    },
    {
      path: '/hr/jobs',
      name: 'hr-jobs',
      component: () => import('@/views/hr/HrJobsView.vue'),
      meta: { requiresAuth: true, role: 'hr', title: 'Kelola Lowongan — HC Copilot' },
    },
    {
      path: '/hr/jobs/new',
      name: 'hr-job-new',
      component: () => import('@/views/hr/HrJobFormView.vue'),
      meta: { requiresAuth: true, role: 'hr', title: 'Buat Lowongan Baru — HC Copilot' },
    },
    {
      path: '/hr/jobs/:id/edit',
      name: 'hr-job-edit',
      component: () => import('@/views/hr/HrJobFormView.vue'),
      meta: { requiresAuth: true, role: 'hr', title: 'Edit Lowongan — HC Copilot' },
    },
    {
      path: '/hr/applicants',
      name: 'hr-applicants',
      component: () => import('@/views/hr/HrApplicantsView.vue'),
      meta: { requiresAuth: true, role: 'hr', title: 'Pelamar & Screening — HC Copilot' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/jobs',
    },
  ],
});

router.beforeEach(async (to) => {
  const { init, isAuthenticated, isHr, isApplicant } = useAuth();
  await init();

  if (to.meta.guestOnly && isAuthenticated.value) {
    return isHr.value ? '/hr/dashboard' : '/jobs';
  }

  if (to.meta.requiresAuth && !isAuthenticated.value) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }

  if (to.meta.role === 'hr' && !isHr.value) {
    return '/jobs';
  }

  if (to.meta.role === 'applicant' && !isApplicant.value) {
    return '/hr/dashboard';
  }

  if (to.meta.title) {
    document.title = to.meta.title;
  }

  return true;
});

export default router;
