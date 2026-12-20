<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppLayout from '@/components/AppLayout.vue';
import BrandLogo from '@/components/BrandLogo.vue';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';

const route = useRoute();
const router = useRouter();
const { login, isSupabaseConfigured } = useAuth();
const { addToast } = useToast();

const email = ref('');
const password = ref('');
const showPassword = ref(false);
const submitting = ref(false);
const errorMessage = ref<string | null>(null);

async function submitLogin(customEmail?: string, customPassword?: string) {
  errorMessage.value = null;
  submitting.value = true;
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

        <!-- Quick Demo Access (only when Supabase env vars are not configured yet) -->
        <div
          v-if="!isSupabaseConfigured"
          class="mt-5 rounded-md border border-border bg-canvas p-3.5"
        >
          <p class="text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
            Mode Preview Lokal (Tanpa Supabase Key)
          </p>
          <div class="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              class="rounded border border-primary-border bg-primary-soft px-3 py-1.5 text-xs font-semibold text-on-primary-soft transition-colors hover:bg-status-hire"
              @click="submitLogin('hr@nusantaratech.demo', 'DemoHR123!')"
            >
              Masuk sebagai HR
            </button>
            <button
              type="button"
              class="rounded border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-subtle"
              @click="submitLogin('andi.pratama@demo.mail', 'DemoUser123!')"
            >
              Masuk Pelamar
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
