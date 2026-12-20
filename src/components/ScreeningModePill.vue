<script setup lang="ts">
import { computed } from 'vue';
import { useApplications } from '@/composables/useApplications';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useToast } from '@/composables/useToast';

const { screeningMode, screeningModel, setDemoScreeningMode } = useApplications();
const { addToast } = useToast();

const isAiActive = computed(() => screeningMode.value === 'ai' || screeningMode.value === 'gemini');
const pillLabel = computed(() => {
  if (screeningMode.value === 'ai') return `Screening Mode: AI Active (${screeningModel.value})`;
  if (screeningMode.value === 'gemini') return 'Screening Mode: Gemini AI Active';
  return 'Screening Mode: Rule-Based Fallback (No AI Key)';
});

function handleToggle() {
  if (isSupabaseConfigured) return;
  const next = screeningMode.value === 'fallback' ? 'gemini' : 'fallback';
  setDemoScreeningMode(next);
  addToast(
    next === 'gemini'
      ? 'Simulasi Mode AI aktif: Gemini AI Active (gemini-2.5-flash).'
      : 'Simulasi kembali ke Rule-Based Fallback (No AI Key).',
    'info',
  );
}
</script>

<template>
  <button
    v-if="!isSupabaseConfigured"
    type="button"
    role="status"
    title="Klik untuk beralih simulasi mode Fallback / Gemini AI Active"
    class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    :class="
      isAiActive
        ? 'bg-mode-ai border-[#C4B5FD] text-on-mode-ai hover:bg-[#DDD6FE]'
        : 'bg-mode-fallback border-border text-on-mode-fallback hover:bg-border/60'
    "
    @click="handleToggle"
  >
    <span
      v-if="isAiActive"
      class="material-symbols-outlined text-[16px]"
      aria-hidden="true"
    >
      auto_awesome
    </span>
    <span v-else class="h-2 w-2 rounded-full bg-text-subtle" aria-hidden="true" />
    <span>{{ pillLabel }}</span>
  </button>

  <span
    v-else
    role="status"
    class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[13px] font-medium"
    :class="
      isAiActive
        ? 'bg-mode-ai border-[#C4B5FD] text-on-mode-ai'
        : 'bg-mode-fallback border-border text-on-mode-fallback'
    "
  >
    <span
      v-if="isAiActive"
      class="material-symbols-outlined text-[16px]"
      aria-hidden="true"
    >
      auto_awesome
    </span>
    <span v-else class="h-2 w-2 rounded-full bg-text-subtle" aria-hidden="true" />
    <span>{{ pillLabel }}</span>
  </span>
</template>
