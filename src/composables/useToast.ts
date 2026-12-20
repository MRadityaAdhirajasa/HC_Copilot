import { ref } from 'vue';
import type { ToastItem } from '@/types';

const toasts = ref<ToastItem[]>([]);
let nextId = 1;

export function useToast() {
  function addToast(message: string, type: ToastItem['type'] = 'info', durationMs = 4000) {
    const id = nextId++;
    toasts.value.push({ id, type, message });
    if (durationMs > 0) {
      setTimeout(() => removeToast(id), durationMs);
    }
  }

  function removeToast(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  return { toasts, addToast, removeToast };
}
