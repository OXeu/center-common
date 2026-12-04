import { onBeforeUnmount, watch, type Ref } from 'vue'
import { useToastHost } from './toast-host.ts'

/** Synchronizes a controlled native dialog and the application's toast target. */
export function useModalDialog(
  dialog: Ref<HTMLDialogElement | null>,
  open: () => boolean,
  busy: () => boolean,
  emitClose: () => void,
) {
  const toastHost = useToastHost()
  let detachToast: (() => void) | undefined

  function releaseToastHost() {
    detachToast?.()
    detachToast = undefined
  }

  function syncDialog(element: HTMLDialogElement | null, visible: boolean) {
    if (!element) return
    if (visible) {
      if (!element.open) element.showModal()
      detachToast ??= toastHost.attach(element)
    } else {
      releaseToastHost()
      if (element.open) element.close()
    }
  }

  watch([dialog, open], ([element, visible]) => syncDialog(element, visible), { flush: 'post' })
  onBeforeUnmount(() => syncDialog(dialog.value, false))

  function requestClose() {
    if (open() && !busy()) emitClose()
  }

  function onNativeClose() {
    const element = dialog.value
    if (element?.open) return
    releaseToastHost()
    if (open() && busy()) syncDialog(element, true)
    else requestClose()
  }

  return { requestClose, onNativeClose }
}
