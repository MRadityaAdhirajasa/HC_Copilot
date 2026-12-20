<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import AppLayout from '@/components/AppLayout.vue';
import BrandLogo from '@/components/BrandLogo.vue';
import { useAuth } from '@/composables/useAuth';
import { useToast } from '@/composables/useToast';

const router = useRouter();
const { register } = useAuth();
const { addToast } = useToast();

const fullName = ref('');
const email = ref('');
const password = ref('');
const confirmPassword = ref('');
const showPassword = ref(false);
const showConfirm = ref(false);
const submitting = ref(false);
const errorMessage = ref<string | null>(null);

async function handleSubmit() {
  errorMessage.value = null;
  if (!fullName.value.trim() || !email.value.trim()) {
    errorMessage.value = 'Nama lengkap dan email wajib diisi.';
    return;
  }
  if (password.value.length < 8) {
    errorMessage.value = 'Password minimal 8 karakter.';
    return;
  }
  if (password.value !== confirmPassword.value) {
    errorMessage.value = 'Konfirmasi password tidak cocok.';
    return;
  }

  submitting.value = true;
  try {
    const created = await register(fullName.value, email.value, password.value);
    addToast(`Akun pelamar ${created.full_name} berhasil dibuat.`, 'success');
    await router.replace('/jobs');
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : 'Gagal mendaftarkan akun.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <AppLayout mode="auth" auth-badge="Pendaftaran Pelamar Kerja">
    <div class="w-full max-w-[460px]">
      <article
        class="w-full rounded-lg border border-border bg-surface p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_12px_32px_-8px_rgba(15,23,42,0.07)]"
      >
        <header class="mb-7 flex flex-col items-center text-center">
          <BrandLogo variant="soft" size="md" class="mb-4" />
          <h1 class="font-headline text-[22px] font-bold leading-snug text-text-primary">
            Daftar Akun Pelamar
          </h1>
          <p class="mt-1 text-sm text-text-muted">PT Nusantara Tech Digital — HC Copilot</p>
          <p class="mt-2 max-w-xs text-xs leading-relaxed text-text-subtle">
            Buat akun pelamar untuk menjelajahi lowongan aktif, mengunggah CV, dan memantau progres lamaran Anda.
          </p>
        </header>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="handleSubmit">
          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-medium text-text-primary">Nama Lengkap</span>
            <div class="relative flex items-center">
              <span
                aria-hidden="true"
                class="material-symbols-outlined pointer-events-none absolute left-3.5 text-[18px] text-text-subtle"
              >
                person
              </span>
              <input
                v-model="fullName"
                type="text"
                autocomplete="name"
                required
                placeholder="Contoh: Andi Pratama"
                class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-text-primary placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
            </div>
          </label>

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
                placeholder="andi.pratama@email.com"
                class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-3.5 text-sm text-text-primary placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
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
                autocomplete="new-password"
                required
                placeholder="Minimal 8 karakter"
                class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-11 text-sm text-text-primary placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
              <button
                type="button"
                aria-label="Tampilkan atau sembunyikan password"
                class="absolute right-2 rounded-sm p-1.5 text-text-subtle hover:bg-surface-subtle hover:text-text-primary"
                @click="showPassword = !showPassword"
              >
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {{ showPassword ? 'visibility_off' : 'visibility' }}
                </span>
              </button>
            </div>
          </label>

          <label class="flex flex-col gap-1.5">
            <span class="text-[13px] font-medium text-text-primary">Konfirmasi Password</span>
            <div class="relative flex items-center">
              <span
                aria-hidden="true"
                class="material-symbols-outlined pointer-events-none absolute left-3.5 text-[18px] text-text-subtle"
              >
                verified_user
              </span>
              <input
                v-model="confirmPassword"
                :type="showConfirm ? 'text' : 'password'"
                autocomplete="new-password"
                required
                placeholder="Ulangi password Anda"
                class="w-full rounded border border-border bg-surface py-2.5 pl-10 pr-11 text-sm text-text-primary placeholder:text-text-subtle focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
              />
              <button
                type="button"
                aria-label="Tampilkan atau sembunyikan konfirmasi password"
                class="absolute right-2 rounded-sm p-1.5 text-text-subtle hover:bg-surface-subtle hover:text-text-primary"
                @click="showConfirm = !showConfirm"
              >
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {{ showConfirm ? 'visibility_off' : 'visibility' }}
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
            class="mt-1 inline-flex w-full items-center justify-center rounded bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition-colors duration-150 hover:bg-primary-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            {{ submitting ? 'Mendaftarkan...' : 'Daftar Sekarang' }}
          </button>
        </form>

        <footer class="mt-6 border-t border-border pt-5 text-center">
          <RouterLink
            to="/login"
            class="text-sm font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
          >
            Sudah punya akun? Masuk di sini
          </RouterLink>
        </footer>
      </article>
    </div>
  </AppLayout>
</template>
