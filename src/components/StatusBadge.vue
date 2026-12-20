<script setup lang="ts">
import { computed } from 'vue';
import type { ApplicationStatus } from '@/types';

const props = withDefaults(
  defineProps<{
    status: ApplicationStatus;
    friendlyPending?: boolean;
  }>(),
  { friendlyPending: false },
);

const label = computed(() =>
  props.status === 'Pending' && props.friendlyPending ? 'Sedang Ditinjau' : props.status,
);

const classes = computed(() => {
  switch (props.status) {
    case 'Strong Hire':
      return 'bg-status-strong-hire text-on-status-strong-hire';
    case 'Hire':
      return 'bg-status-hire text-on-status-hire';
    case 'No Go':
      return 'bg-status-no-go text-on-status-no-go';
    default:
      return 'bg-status-pending text-on-status-pending';
  }
});
</script>

<template>
  <span
    role="status"
    class="inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 font-label text-xs font-semibold tabular-nums"
    :class="classes"
  >
    {{ label }}
  </span>
</template>
