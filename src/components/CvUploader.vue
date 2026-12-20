<script setup lang="ts">
import { ref } from 'vue';
import { MAX_CV_SIZE_MB, validateCvFile } from '@/lib/fallbackScorer';

const props = withDefaults(
  defineProps<{
    modelValue: File | null;
    maxSizeMb?: number;
  }>(),
  { maxSizeMb: MAX_CV_SIZE_MB },
);

const emit = defineEmits<{ 'update:modelValue': [file: File | null] }>();
const fileInput = ref<HTMLInputElement | null>(null);
const dragging = ref(false);
const errorMessage = ref<string | null>(null);

function handleFile(file: File | null) {
  errorMessage.value = null;
  if (!file) {
    emit('update:modelValue', null);
    return;
  }
  const err = validateCvFile(file);
  if (err) {
    errorMessage.value = err;
    emit('update:modelValue', null);
    return;
  }
  emit('update:modelValue', file);
}

function onInputChange(e: Event) {
  const target = e.target as HTMLInputElement;
  handleFile(target.files?.[0] ?? null);
  target.value = '';
}

function onDrop(e: DragEvent) {
  dragging.value = false;
  handleFile(e.dataTransfer?.files?.[0] ?? null);
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <input
      ref="fileInput"
      type="file"
      accept=".pdf,.txt,application/pdf,text/plain"
      class="sr-only"
      @change="onInputChange"
    />

    <div
      v-if="!props.modelValue"
      role="button"
      tabindex="0"
      class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed px-4 py-6 text-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      :class="
        dragging
          ? 'border-primary bg-primary-soft/70'
          : 'border-border-strong bg-canvas hover:border-primary/60 hover:bg-primary-soft/30'
      "
      @click="fileInput?.click()"
      @keydown.enter.prevent="fileInput?.click()"
      @keydown.space.prevent="fileInput?.click()"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <span class="flex h-10 w-10 items-center justify-center rounded bg-primary-soft text-primary">
        <span class="material-symbols-outlined text-[22px]" aria-hidden="true">upload_file</span>
      </span>
      <p class="text-sm font-semibold text-text-primary">Drag &amp; drop PDF di sini atau Pilih File</p>
      <p class="text-xs text-text-subtle">Format .pdf / .txt, maks {{ maxSizeMb }} MB</p>
    </div>

    <div
      v-else
      class="flex items-center justify-between gap-3 rounded-md border border-primary-border bg-primary-soft/60 px-3.5 py-3"
    >
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="material-symbols-outlined shrink-0 text-[20px] text-primary" aria-hidden="true">
          description
        </span>
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-text-primary">{{ props.modelValue.name }}</p>
          <p class="font-mono text-xs text-text-muted tabular-nums">{{ formatSize(props.modelValue.size) }}</p>
        </div>
      </div>
      <button
        type="button"
        class="shrink-0 rounded px-2 py-1 text-xs font-semibold text-text-muted hover:bg-surface hover:text-error"
        @click="handleFile(null)"
      >
        Ganti
      </button>
    </div>

    <p v-if="errorMessage" role="alert" class="text-xs font-medium text-error">
      {{ errorMessage }}
    </p>
  </div>
</template>
