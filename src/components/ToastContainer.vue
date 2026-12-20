<script setup lang="ts">
import { useToast } from '@/composables/useToast';

const { toasts, removeToast } = useToast();
</script>

<template>
  <div
    aria-live="polite"
    class="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-full max-w-sm flex-col gap-2.5"
  >
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="pointer-events-auto flex items-start justify-between gap-3 rounded-md border px-4 py-3 text-[13px] font-medium shadow-md"
      :class="{
        'border-[#86EFAC] bg-status-strong-hire text-on-status-strong-hire': toast.type === 'success',
        'border-[#FCA5A5] bg-status-no-go text-on-status-no-go': toast.type === 'error',
        'border-primary-border bg-primary-soft text-on-primary-soft': toast.type === 'info',
      }"
    >
      <span>{{ toast.message }}</span>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        class="shrink-0 opacity-70 hover:opacity-100"
        @click="removeToast(toast.id)"
      >
        ×
      </button>
    </div>
  </div>
</template>
