import { createPinia, defineStore, getActivePinia, setActivePinia } from 'pinia'
import { ref, watch } from 'vue'
import type { Theme } from './theme.ts'
import type { ToastLabels, ToastType } from './toast.ts'

type Toast = { id: string; type: ToastType; title: string; description?: string; count: number }
type Timer = { remaining: number; deadline?: number; timeout?: ReturnType<typeof setTimeout> }

const durations = { success: 4000, info: 4000, warning: 6000, error: 8000 }

const toastPinia = createPinia()
const defineToastNotifications = defineStore('center-toast-notifications', () => {
  const labels = ref<ToastLabels>({ region: 'Notifications', dismiss: 'Close' })
  const theme = ref<Theme>()
  const toasts = ref<Toast[]>([])
  const status = ref('')
  const alert = ref('')
  const timers = new Map<string, Timer>()
  let lastId = 0
  let paused = false

  function clearTimer(id: string) {
    clearTimeout(timers.get(id)?.timeout)
    timers.delete(id)
  }

  function dismiss(id: string) {
    clearTimer(id)
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }

  watch(
    () => toasts.value.length,
    (length) => {
      if (length) return
      paused = false
      for (const id of timers.keys()) clearTimer(id)
    },
    { flush: 'sync' },
  )

  function schedule(id: string, timer: Timer) {
    timer.deadline = Date.now() + timer.remaining
    timer.timeout = setTimeout(() => dismiss(id), timer.remaining)
  }

  function resetTimer(item: Toast) {
    clearTimer(item.id)
    if (item.type === 'loading') return
    const timer: Timer = { remaining: durations[item.type] }
    timers.set(item.id, timer)
    if (!paused) schedule(item.id, timer)
  }

  function setPaused(value: boolean) {
    value = value && toasts.value.length > 0
    if (paused === value) return
    paused = value
    for (const [id, timer] of timers) {
      if (paused) {
        clearTimeout(timer.timeout)
        timer.remaining = Math.max(0, (timer.deadline ?? Date.now()) - Date.now())
        timer.deadline = undefined
        timer.timeout = undefined
      } else {
        timer.remaining = Math.max(1000, timer.remaining)
        schedule(id, timer)
      }
    }
  }

  function show(type: ToastType, title: string, description?: string): string {
    const last = toasts.value.at(-1)
    let item: Toast
    if (last?.type === type && last.title === title && last.description === description) {
      last.count++
      item = last
    } else {
      if (type !== 'loading') {
        for (const visible of toasts.value) {
          if (visible.type === 'loading') dismiss(visible.id)
        }
      }
      item = { id: `toast-${++lastId}`, type, title, count: 1 }
      if (description !== undefined) item.description = description
      toasts.value.push(item)
    }
    const message = description ? `${title}. ${description}` : title
    const announcement = item.count % 2 ? message : message + '\u00a0'
    if (type === 'error') alert.value = announcement
    else status.value = announcement
    resetTimer(item)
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
