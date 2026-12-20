<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'solid' | 'soft'; size?: 'sm' | 'md' }>(), {
  variant: 'solid',
  size: 'sm',
});
</script>

<template>
  <div
    aria-hidden="true"
    class="inline-flex shrink-0 items-center justify-center"
    :class="[
      size === 'md' ? 'h-12 w-12 rounded-md' : 'h-9 w-9 rounded',
      variant === 'solid'
        ? 'bg-primary text-on-primary shadow-sm'
        : 'bg-primary-soft border border-primary-border text-primary',
    ]"
  >
    <svg
      :class="size === 'md' ? 'h-6 w-6' : 'h-5 w-5'"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M5 4H11V10H5V4Z" fill="currentColor" />
      <path d="M13 4H19V10H13V4Z" fill="currentColor" :fill-opacity="variant === 'solid' ? '0.45' : '0.35'" />
      <path d="M5 12H11V20H5V12Z" fill="currentColor" :fill-opacity="variant === 'solid' ? '0.75' : '0.7'" />
      <path d="M13 14L19 12V20H13V14Z" fill="currentColor" />
    </svg>
  </div>
</template>
