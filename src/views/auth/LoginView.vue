<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppLayout from '@/components/AppLayout.vue';
import BrandLogo from '@/components/BrandLogo.vue';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';

const route = useRoute();
const router = useRouter();
const { login } = useAuth();
const { addToast } = useToast();

interface DemoAccount {
  label: string;
  roleBadge: string;
  subtitle: string;
  email: string;
  password: string;
  isHr?: boolean;
}

// shortcut: hardcoded demo credentials for live presentation; remove before production launch with real tenant data
const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: 'Rina HR Lead',
    roleBadge: 'HR',
    subtitle: 'Portal HR · Kelola lowongan & screening',
    email: 'hr@nusantaratech.demo',
    password: 'DemoHR123!',
    isHr: true,
  },
  {
    label: 'Andi Pratama',
    roleBadge: 'Pelamar 1',
    subtitle: 'Backend Engineer · 3 thn (Strong Hire)',
    email: 'andi.pratama@demo.mail',
    password: 'DemoUser123!',
  },
  {
    label: 'Sari Dewi Kusuma',
    roleBadge: 'Pelamar 2',
    subtitle: 'Frontend Vue.js · 2 thn (Hire)',
    email: 'sari.dewi@demo.mail',
    password: 'DemoUser123!',
  },
  {
    label: 'Ahmad Fauzi',
    roleBadge: 'Pelamar 3',
    subtitle: 'Junior Web Dev · 1 thn (No Go)',
    email: 'ahmad.fauzi@demo.mail',
    password: 'DemoUser123!',
  },
];

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const showDemoPanel = ref(false);
const activeDemoEmail = ref<string | null>(null);
const submitting = ref(false);
const errorMessage = ref<string | null>(null);

async function submitLogin(customEmail?: string, customPassword?: string) {
  errorMessage.value = null;
  submitting.value = true;
  activeDemoEmail.value = customEmail ?? null;
  try {
    const loggedIn = await login(customEmail ?? email.value, customPassword ?? password.value);
    addToast(`Selamat datang kembali, ${loggedIn.full_name}.`, 'success');
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '';
    if (redirect) {
      await router.replace(redirect);
    } else {
      await router.replace(loggedIn.role === 'hr' ? '/hr/dashboard' : '/jobs');
    }
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Gagal masuk ke portal.';
  } finally {
    submitting.value = false;
    activeDemoEmail.value = null;
  }
}
</script>

<template>
  <AppLayout mode="auth" auth-badge="Portal HR & Pelamar Kerja">
    <div class="w-full max-w-[440px]">
      <article
        class="w-full rounded-lg border border-border bg-surface p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_12px_32px_-8px_rgba(15,23,42,0.07)]"
      >
        <header class="mb-7 flex flex-col items-center text-center">
          <BrandLogo variant="soft" size="md" class="mb-4" />
          <h1 class="font-headline text-[22px] font-bold leading-snug text-text-primary">
            HC Copilot Portal
          </h1>
          <p class="mt-1 text-sm text-text-muted">PT Nusantara Tech Digital</p>
          <p class="mt-2 max-w-xs text-xs leading-relaxed text-text-subtle">
            Masuk untuk mengakses dashboard rekrutmen HR atau memantau status lamaran Anda.
          </p>
        </header>

        <form class="flex flex-col gap-5" novalidate @submit.prevent="submitLogin()">
          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-medium text-text-primary">Email</span>
            <div class="relative flex items-center">
              <span
                aria-hidden="true"
                class="material-symbols-outlined pointer-events-none absolute left-3.5 text-[18px] text-text-subtle"
              >
                mail
              </span>
              <input
                v-model="email"
                type="email"
                autocomplete="email"
                required
                placeholder="nama@nusantaratech.co.id"
                class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-text-primary placeholder:text-text-subtle transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
            </div>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-medium text-text-primary">Password</span>
            <div class="relative flex items-center">
              <span
                aria-hidden="true"
                class="material-symbols-outlined pointer-events-none absolute left-3.5 text-[18px] text-text-subtle"
              >
                lock
              </span>
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                placeholder="Masukkan kata sandi Anda"
                class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-11 text-sm text-text-primary placeholder:text-text-subtle transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
              <button
                type="button"
                :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'"
                class="absolute right-2 inline-flex items-center justify-center rounded-sm p-1.5 text-text-subtle transition-colors hover:bg-surface-subtle hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                @click="showPassword = !showPassword"
              >
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {{ showPassword ? 'visibility_off' : 'visibility' }}
                </span>
              </button>
            </div>
          </label>

          <div
            v-if="errorMessage"
            role="alert"
            class="flex items-center gap-2 rounded border border-[#FCA5A5] bg-error-soft px-3.5 py-2.5 text-xs font-medium text-on-error-soft"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">error</span>
            <span>{{ errorMessage }}</span>
          </div>

          <button
            type="submit"
            :disabled="submitting"
            class="inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            {{ submitting ? 'Memproses...' : 'Masuk' }}
          </button>
        </form>

        <!-- Fast Login Demo -->
        <div class="mt-4">
          <button
            type="button"
            :aria-expanded="showDemoPanel"
            aria-controls="demo-fast-login-panel"
            :disabled="submitting"
            class="inline-flex w-full items-center justify-center gap-2 rounded border border-primary-border bg-primary-soft/60 px-4 py-2.5 text-sm font-semibold text-on-primary-soft transition-colors duration-150 hover:bg-primary-soft disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            @click="showDemoPanel = !showDemoPanel"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bolt</span>
            <span>DEMO</span>
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
              {{ showDemoPanel ? 'expand_less' : 'expand_more' }}
            </span>
          </button>

          <div
            v-if="showDemoPanel"
            id="demo-fast-login-panel"
            class="mt-3 flex flex-col gap-2 rounded-md border border-border bg-canvas p-3"
          >
            <p class="px-1 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
              Fast Login Akun Demo (1 HR &middot; 3 Pelamar)
            </p>
            <button
              v-for="account in DEMO_ACCOUNTS"
              :key="account.email"
              type="button"
              :disabled="submitting"
              class="flex w-full items-center justify-between gap-3 rounded border px-3 py-2.5 text-left transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              :class="
                account.isHr
                  ? 'border-primary-border bg-primary-soft/50 hover:bg-primary-soft'
                  : 'border-border bg-surface hover:bg-surface-subtle'
              "
              @click="submitLogin(account.email, account.password)"
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="truncate text-xs font-semibold text-text-primary">{{ account.label }}</span>
                  <span
                    class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    :class="
                      account.isHr
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-subtle text-on-surface-subtle'
                    "
                  >
                    {{ account.roleBadge }}
                  </span>
                </div>
                <p class="mt-0.5 truncate text-[11px] text-text-muted">{{ account.subtitle }}</p>
              </div>
              <span
                class="material-symbols-outlined shrink-0 text-[18px] text-primary"
                :class="{ 'animate-spin': activeDemoEmail === account.email }"
                aria-hidden="true"
              >
                {{ activeDemoEmail === account.email ? 'progress_activity' : 'login' }}
              </span>
            </button>
          </div>
        </div>

        <footer class="mt-6 border-t border-border pt-5 text-center">
          <RouterLink
            to="/register"
            class="text-sm font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
          >
            Belum punya akun pelamar? Daftar di sini
          </RouterLink>
        </footer>
      </article>
    </div>
  </AppLayout>
</template>
