import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

/** Keeps modal toast ownership within the current application. */
export const useToastHost = defineStore('center-toast-host', () => {
  const target = shallowRef<HTMLElement | string>('body')
  const stack: { dialog: HTMLDialogElement }[] = []

  function attach(dialog: HTMLDialogElement): () => void {
    const entry = { dialog }
    stack.push(entry)
    target.value = dialog
    return () => {
      const index = stack.indexOf(entry)
      if (index === -1) return
      stack.splice(index, 1)
      target.value = stack.at(-1)?.dialog ?? 'body'
    }
  }

  return { target, attach }
})
