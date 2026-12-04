import { createPinia, defineStore, getActivePinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import type { Theme } from './theme.ts'
import type { ToastLabels, ToastType } from './toast.ts'

type Toast = { id: string; type: ToastType; title: string; description?: string; count: number }

const toastPinia = createPinia()
const defineToastNotifications = defineStore('center-toast-notifications', () => {
  const labels = ref<ToastLabels>({ region: 'Notifications', dismiss: 'Close' })
  const theme = ref<Theme>()
  const toasts = ref<Toast[]>([])
  const status = ref('')
  const alert = ref('')
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  let lastId = 0
  let paused = false

  function clearTimer(id: string) {
    clearTimeout(timers.get(id))
    timers.delete(id)
  }

  function dismiss(id: string) {
    clearTimer(id)
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }

  function schedule(item: Toast) {
    clearTimer(item.id)
    if (!paused && item.type !== 'error' && item.type !== 'loading') {
      timers.set(
        item.id,
        setTimeout(() => dismiss(item.id), 5000),
      )
    }
  }

  function setPaused(value: boolean) {
    paused = value
    for (const item of toasts.value) schedule(item)
  }

  function show(type: ToastType, title: string, description?: string): string {
    const last = toasts.value.at(-1)
    let item: Toast
    if (last?.type === type && last.title === title && last.description === description) {
      last.count++
      item = last
    } else {
      for (const visible of toasts.value) {
        if (visible.type === 'loading') dismiss(visible.id)
      }
      item = { id: `toast-${++lastId}`, type, title, description, count: 1 }
      toasts.value.push(item)
    }
    const message = description ? `${title}. ${description}` : title
    const announcement = item.count % 2 ? message : message + '\u00a0'
    if (type === 'error') alert.value = announcement
    else status.value = announcement
    schedule(item)
    return item.id
  }

  return { labels, theme, toasts, status, alert, show, dismiss, setPaused }
})

/** Provides the notification channel for callers that can notify before Vue mounts. */
export function useToastNotifications() {
  const previous = getActivePinia()
  try {
    return defineToastNotifications(toastPinia)
  } finally {
    setActivePinia(previous)
  }
}
