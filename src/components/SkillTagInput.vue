<script setup lang="ts">
import { ref } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: string[];
    placeholder?: string;
    variant?: 'required' | 'preferred';
    inputId?: string;
  }>(),
  {
    placeholder: 'Ketik skill lalu tekan Enter...',
    variant: 'required',
    inputId: undefined,
  },
);

const emit = defineEmits<{ 'update:modelValue': [skills: string[]] }>();
const draft = ref('');

function addSkill() {
  const parts = draft.value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return;

  const existingLower = new Set(props.modelValue.map((s) => s.toLowerCase()));
  const next = [...props.modelValue];
  for (const part of parts) {
    if (!existingLower.has(part.toLowerCase())) {
      next.push(part);
      existingLower.add(part.toLowerCase());
    }
  }
  emit('update:modelValue', next);
  draft.value = '';
}

function removeSkill(index: number) {
  emit(
    'update:modelValue',
    props.modelValue.filter((_, i) => i !== index),
  );
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault();
    addSkill();
  } else if (e.key === 'Backspace' && draft.value === '' && props.modelValue.length > 0) {
    removeSkill(props.modelValue.length - 1);
  }
}
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-2 rounded border border-border bg-surface px-3 py-2 transition-colors duration-150 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-soft"
  >
    <span
      v-for="(skill, idx) in modelValue"
      :key="skill"
      class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
      :class="
        variant === 'required'
          ? 'bg-primary-soft text-on-primary-soft border border-primary-border/70'
          : 'bg-surface-subtle text-on-surface-subtle border border-border'
      "
    >
      <span>{{ skill }}</span>
      <button
        type="button"
        :aria-label="`Hapus ${skill}`"
        class="ml-0.5 inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10 focus-visible:outline-none"
        @click="removeSkill(idx)"
      >
        ×
      </button>
    </span>

    <input
      :id="inputId"
      v-model="draft"
      type="text"
      :placeholder="placeholder"
      class="min-w-[180px] flex-1 border-0 bg-transparent p-0.5 text-sm text-text-primary placeholder:text-text-subtle focus:outline-none focus:ring-0"
      @keydown="onKeydown"
      @blur="addSkill"
    />
  </div>
</template>
