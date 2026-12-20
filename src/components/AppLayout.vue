<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BrandLogo from '@/components/BrandLogo.vue';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';

defineProps<{
  mode: 'hr' | 'applicant' | 'auth';
  authBadge?: string;
}>();

const route = useRoute();
const router = useRouter();
const { profile, isAuthenticated, isHr, logout } = useAuth();
const { addToast } = useToast();
const mobileSidebarOpen = ref(false);

const initials = computed(() => {
  const name = profile.value?.full_name?.trim() || 'U';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
});

const hrNav = [
  { to: '/hr/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/hr/jobs', label: 'Kelola Lowongan', icon: 'work' },
  { to: '/hr/applicants', label: 'Pelamar & Screening', icon: 'fact_check' },
];

function isHrNavActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}

async function handleLogout() {
  await logout();
  addToast('Anda telah keluar dari portal.', 'info');
  router.push('/login');
}
</script>

<template>
  <!-- AUTH LAYOUT -->
  <div v-if="mode === 'auth'" class="flex min-h-screen flex-col justify-between bg-canvas px-6 py-8">
    <header class="mx-auto flex w-full max-w-6xl items-center justify-between">
      <RouterLink to="/jobs" class="flex items-center gap-2.5">
        <BrandLogo />
        <div class="flex flex-col">
          <span class="font-label text-sm font-semibold leading-tight text-text-primary">HC Copilot</span>
          <span class="text-xs leading-tight text-text-muted">PT Nusantara Tech Digital</span>
        </div>
      </RouterLink>
      <div class="hidden sm:flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5">
        <span class="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
        <span class="text-xs text-text-muted">{{ authBadge || 'Portal HR & Pelamar Kerja' }}</span>
      </div>
    </header>

    <main class="flex flex-1 items-center justify-center py-8">
      <slot />
    </main>

    <footer class="mx-auto w-full max-w-6xl text-center">
      <p class="text-xs text-text-subtle">
        &copy; 2026 PT Nusantara Tech Digital &middot; Sistem Rekrutmen &amp; Technical Screening
      </p>
    </footer>
  </div>

  <!-- APPLICANT LAYOUT (TOP NAVBAR) -->
  <div v-else-if="mode === 'applicant'" class="flex min-h-screen flex-col bg-canvas">
    <header class="sticky top-0 z-30 border-b border-border bg-surface">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
        <div class="flex items-center gap-6">
          <RouterLink to="/jobs" class="flex items-center gap-2.5">
            <BrandLogo />
            <span class="text-sm text-text-muted">
              <strong class="font-semibold text-text-primary">HC Copilot</strong>
              <span class="hidden sm:inline"> — PT Nusantara Tech Digital</span>
            </span>
          </RouterLink>

          <nav aria-label="Navigasi Pelamar" class="flex items-center gap-1.5">
            <RouterLink
              to="/jobs"
              class="rounded px-3.5 py-2 text-[13px] font-medium transition-colors duration-150"
              :class="
                route.path.startsWith('/jobs')
                  ? 'bg-primary-soft font-semibold text-on-primary-soft'
                  : 'text-text-muted hover:bg-surface-subtle hover:text-text-primary'
              "
            >
              Lowongan
            </RouterLink>
            <RouterLink
              v-if="isAuthenticated && !isHr"
              to="/my-applications"
              class="rounded px-3.5 py-2 text-[13px] font-medium transition-colors duration-150"
              :class="
                route.path === '/my-applications'
                  ? 'bg-primary-soft font-semibold text-on-primary-soft'
                  : 'text-text-muted hover:bg-surface-subtle hover:text-text-primary'
              "
            >
              Lamaran Saya
            </RouterLink>
            <RouterLink
              v-if="isHr"
              to="/hr/dashboard"
              class="rounded bg-primary-soft px-3.5 py-2 text-[13px] font-semibold text-on-primary-soft"
            >
              Kembali ke Portal HR
            </RouterLink>
          </nav>
        </div>

        <div class="flex items-center gap-3">
          <template v-if="isAuthenticated && profile">
            <div class="flex items-center gap-2">
              <span
                class="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-on-primary-soft"
                aria-hidden="true"
              >
                {{ initials }}
              </span>
              <span class="hidden sm:inline text-[13px] font-semibold text-text-primary">
                {{ profile.full_name }}
              </span>
            </div>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-[13px] font-medium text-text-primary transition-colors duration-150 hover:bg-surface-subtle"
              @click="handleLogout"
            >
              <span class="material-symbols-outlined text-[16px] text-text-muted" aria-hidden="true">logout</span>
              Keluar
            </button>
          </template>
          <template v-else>
            <RouterLink
              to="/login"
              class="rounded border border-border bg-surface px-3.5 py-1.5 text-[13px] font-medium text-text-primary hover:bg-surface-subtle"
            >
              Masuk
            </RouterLink>
            <RouterLink
              to="/register"
              class="rounded bg-primary px-3.5 py-1.5 text-[13px] font-semibold text-on-primary hover:bg-primary-hover"
            >
              Daftar Pelamar
            </RouterLink>
          </template>
        </div>
      </div>
    </header>

    <main class="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
      <slot />
    </main>

    <footer class="border-t border-border bg-surface">
      <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-6 py-4 text-xs text-text-subtle">
        <span>&copy; 2026 PT Nusantara Tech Digital &middot; HC Copilot Portal</span>
        <span>Evaluasi berbasis kesesuaian teknis &amp; pengalaman kerja</span>
      </div>
    </footer>
  </div>

  <!-- HR LAYOUT (FIXED LEFT SIDEBAR + MOBILE DRAWER) -->
  <div v-else class="flex min-h-screen bg-canvas">
    <!-- Mobile Sidebar Overlay -->
    <div v-if="mobileSidebarOpen" class="fixed inset-0 z-40 flex lg:hidden">
      <div class="fixed inset-0 bg-navy/30" @click="mobileSidebarOpen = false" />
      <aside class="relative z-10 flex w-64 flex-col justify-between bg-surface border-r border-border">
        <div>
          <div class="flex items-center justify-between border-b border-border p-5">
            <div class="flex items-center gap-2.5">
              <BrandLogo />
              <div class="flex flex-col">
                <span class="text-sm font-semibold leading-tight text-text-primary">HC Copilot</span>
                <span class="text-xs leading-tight text-text-muted">PT Nusantara Tech Digital</span>
              </div>
            </div>
            <button
              type="button"
              aria-label="Tutup menu"
              class="rounded p-1 text-text-subtle hover:bg-surface-subtle"
              @click="mobileSidebarOpen = false"
            >
              <span class="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
          <nav aria-label="Navigasi HR Mobile" class="flex flex-col gap-1 p-4">
            <RouterLink
              v-for="item in hrNav"
              :key="item.to"
              :to="item.to"
              class="flex items-center gap-2.5 rounded px-3.5 py-2.5 text-[13px] font-medium transition-colors"
              :class="
                isHrNavActive(item.to)
                  ? 'bg-primary-soft font-semibold text-on-primary-soft'
                  : 'text-text-muted hover:bg-surface-subtle hover:text-text-primary'
              "
              @click="mobileSidebarOpen = false"
            >
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ item.icon }}</span>
              <span>{{ item.label }}</span>
            </RouterLink>
          </nav>
        </div>
        <div class="border-t border-border p-4">
          <button
            type="button"
            class="flex w-full items-center justify-center gap-1.5 rounded border border-border bg-surface px-3.5 py-2 text-[13px] font-medium text-text-primary hover:bg-surface-subtle"
            @click="handleLogout"
          >
            <span class="material-symbols-outlined text-[18px] text-text-muted" aria-hidden="true">logout</span>
            Keluar
          </button>
        </div>
      </aside>
    </div>

    <!-- Desktop Fixed Left Sidebar -->
    <aside class="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-border bg-surface sticky top-0 h-screen">
      <div>
        <div class="flex items-center gap-2.5 border-b border-border p-6">
          <BrandLogo />
          <div class="flex min-w-0 flex-col">
            <span class="text-sm font-semibold leading-tight text-text-primary">HC Copilot</span>
            <span class="truncate text-xs leading-tight text-text-muted">PT Nusantara Tech Digital</span>
          </div>
        </div>

        <nav aria-label="Navigasi HR" class="flex flex-col gap-1 p-4">
          <RouterLink
            v-for="item in hrNav"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-2.5 rounded px-3.5 py-2.5 text-[13px] font-medium transition-colors duration-150"
            :class="
              isHrNavActive(item.to)
                ? 'bg-primary-soft font-semibold text-on-primary-soft'
                : 'text-text-muted hover:bg-surface-subtle hover:text-text-primary'
            "
          >
            <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ item.icon }}</span>
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <div class="flex flex-col gap-3 border-t border-border p-4">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-semibold text-on-navy"
            aria-hidden="true"
          >
            {{ initials }}
          </div>
          <div class="flex min-w-0 flex-col">
            <span class="truncate text-[13px] font-semibold leading-tight text-text-primary">
              {{ profile?.full_name || 'Rina HR Lead' }}
            </span>
            <span class="truncate text-xs leading-tight text-text-subtle">
              {{ profile?.email || 'hr@nusantaratech.demo' }}
            </span>
          </div>
        </div>
        <button
          type="button"
          class="inline-flex w-full items-center justify-center gap-1.5 rounded border border-border bg-surface px-3.5 py-2 text-[13px] font-medium text-text-primary transition-colors duration-150 hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          @click="handleLogout"
        >
          <span class="material-symbols-outlined text-[18px] text-text-muted" aria-hidden="true">logout</span>
          Keluar
        </button>
      </div>
    </aside>

    <!-- HR Main Workspace -->
    <div class="flex min-w-0 flex-1 flex-col">
      <!-- Mobile top bar -->
      <div class="flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
        <div class="flex items-center gap-2">
          <BrandLogo />
          <span class="text-sm font-semibold text-text-primary">HC Copilot HR</span>
        </div>
        <button
          type="button"
          aria-label="Buka menu navigasi"
          class="inline-flex items-center justify-center rounded border border-border p-1.5 text-text-primary"
          @click="mobileSidebarOpen = true"
        >
          <span class="material-symbols-outlined text-[22px]">menu</span>
        </button>
      </div>

      <slot />
    </div>
  </div>
</template>
