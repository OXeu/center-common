import type { Theme } from './theme.ts'
import { useToastNotifications } from './toast-state.ts'

export type ToastType = 'success' | 'error' | 'warning' | 'info' | 'loading'
export type ToastLabels = { region: string; dismiss: string }

/** Creates a toast controller for the shared ToastViewport component. */
export function createToastController(
  resolveLabels: (lang: string) => ToastLabels = () => ({
    region: 'Notifications',
    dismiss: 'Close',
  }),
) {
  const notifications = useToastNotifications()
  let mounted = false

  function mountToasts(lang: string, _nonce = '', theme: Theme = 'dark'): void {
    notifications.labels = resolveLabels(lang)
    notifications.theme = theme
    mounted = true
  }

  function notify(type: ToastType, title: string, description?: string): string {
    if (!mounted) mountToasts('en')
    return notifications.show(type, title, description || undefined)
  }

  function setToastTheme(theme: Theme): void {
    notifications.theme = theme
  }

  return { mountToasts, notify, setToastTheme }
}
