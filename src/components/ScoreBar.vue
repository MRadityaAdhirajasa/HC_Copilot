<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  score: number | null;
}>();

const clamped = computed(() => (props.score === null ? 0 : Math.max(0, Math.min(100, props.score))));
const barColor = computed(() => (clamped.value >= 60 ? 'bg-primary' : 'bg-error'));
</script>

<template>
  <div v-if="score === null" class="text-[13px] italic text-text-subtle">Belum dinilai</div>
  <div v-else class="flex items-center gap-3 min-w-[128px]">
    <div class="h-2 flex-1 overflow-hidden rounded-full bg-surface-subtle">
      <div
        class="h-full rounded-full transition-all duration-200"
        :class="barColor"
        :style="{ width: `${clamped}%` }"
      />
    </div>
    <span class="w-7 text-right font-mono text-[13px] font-medium text-text-primary tabular-nums">
      {{ clamped }}
    </span>
  </div>
</template>
