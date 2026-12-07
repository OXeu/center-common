import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { nextTick } from 'vue'
import { parse } from 'postcss'
import ToastViewport from '../../../ui/ToastViewport.vue'
import { useToastHost } from '../../../ui/toast-host.ts'
import { useToastNotifications } from '../../../ui/toast-state.ts'
import themeCss from '../../../ui/theme.less?inline'

const state = useToastNotifications()
let wrapper: VueWrapper | undefined

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  for (const item of state.toasts) state.dismiss(item.id)
  state.setPaused(false)
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function mountViewport() {
  const pinia = createPinia()
  wrapper = mount(ToastViewport, { global: { plugins: [pinia] }, attachTo: document.body })
  return useToastHost(pinia)
}

function card(index = 0) {
  return document.querySelectorAll<HTMLElement>('.ui-toast')[index]!
}

function dismissButton(index = 0) {
  return card(index).querySelector<HTMLButtonElement>('[data-toast-dismiss]')!
}

function pointer(element: Element, event: 'pointerenter' | 'pointerleave', type = 'mouse') {
  // jsdom does not implement PointerEvent in every supported version.
  const pointerEvent = Object.assign(new Event(event), { pointerType: type })
  element.dispatchEvent(pointerEvent)
}

async function advance(ms: number) {
  vi.advanceTimersByTime(ms)
  await nextTick()
}

describe('toast timers', () => {
  it.each([
    ['success', 4000],
    ['info', 4000],
    ['warning', 6000],
    ['error', 8000],
  ] as const)('dismisses %s at exactly %i ms', (type, duration) => {
    const id = state.show(type, 'Message')
    expect(state.toasts).toStrictEqual([{ id, type, title: 'Message', count: 1 }])
    vi.advanceTimersByTime(duration - 1)
    expect(state.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(state.toasts).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('keeps loading notifications until explicitly dismissed or replaced by another tone', () => {
    const first = state.show('loading', 'Preparing')
    const second = state.show('loading', 'Uploading')
    vi.advanceTimersByTime(60000)
    expect(state.toasts.map((item) => item.id)).toEqual([first, second])
    expect(vi.getTimerCount()).toBe(0)
    state.dismiss(first)
    expect(state.toasts.map((item) => item.id)).toEqual([second])
    const done = state.show('success', 'Done')
    expect(state.toasts.map((item) => item.id)).toEqual([done])
    vi.advanceTimersByTime(4000)
    expect(state.toasts).toEqual([])
  })

  it('preserves individual remaining durations across repeated pauses', () => {
    const success = state.show('success', 'Saved')
    vi.advanceTimersByTime(1000)
    const error = state.show('error', 'Failed')
    vi.advanceTimersByTime(500)
    state.setPaused(true)
    vi.advanceTimersByTime(20000)
    state.setPaused(true)
    expect(state.toasts.map((item) => item.id)).toEqual([success, error])
    state.setPaused(false)
    vi.advanceTimersByTime(500)
    state.setPaused(false)
    state.setPaused(true)
    vi.advanceTimersByTime(10000)
    state.setPaused(false)
    vi.advanceTimersByTime(1999)
    expect(state.toasts).toHaveLength(2)
    vi.advanceTimersByTime(1)
    expect(state.toasts.map((item) => item.id)).toEqual([error])
    vi.advanceTimersByTime(4999)
    expect(state.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(state.toasts).toEqual([])
  })

  it('grants at least one second on resume when nearly expired', () => {
    state.show('success', 'Saved')
    vi.advanceTimersByTime(3900)
    state.setPaused(true)
    vi.advanceTimersByTime(10000)
    state.setPaused(false)
    vi.advanceTimersByTime(999)
    expect(state.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(state.toasts).toEqual([])
  })

  it.each([false, true])('deduplicates and resets to full duration (paused: %s)', (paused) => {
    const id = state.show('warning', 'Warning', 'Details')
    vi.advanceTimersByTime(5500)
    state.setPaused(paused)
    expect(state.show('warning', 'Warning', 'Details')).toBe(id)
    expect(state.toasts).toStrictEqual([
      { id, type: 'warning', title: 'Warning', description: 'Details', count: 2 },
    ])
    if (paused) {
      vi.advanceTimersByTime(10000)
      state.setPaused(false)
    }
    vi.advanceTimersByTime(5999)
    expect(state.toasts).toHaveLength(1)
    vi.advanceTimersByTime(1)
    expect(state.toasts).toEqual([])
  })

  it('starts new timed toasts at full duration after resuming an existing toast', () => {
    const first = state.show('success', 'Saved')
    vi.advanceTimersByTime(2000)
    state.setPaused(true)
    const second = state.show('info', 'New')
    vi.advanceTimersByTime(10000)
    state.setPaused(false)
    vi.advanceTimersByTime(2000)
    expect(state.toasts.map((item) => item.id)).toEqual([second])
    expect(state.toasts.some((item) => item.id === first)).toBe(false)
    vi.advanceTimersByTime(2000)
    expect(state.toasts).toEqual([])
  })

  it('resets pause when empty, including an explicit pause request on an empty list', () => {
    const id = state.show('loading', 'Wait')
    state.setPaused(true)
    state.dismiss(id)
    state.setPaused(true)
    state.show('success', 'Saved')
    vi.advanceTimersByTime(4000)
    expect(state.toasts).toEqual([])
  })

  it('resets pause and clears timers when the public list is cleared', () => {
    state.show('error', 'Failed')
    state.setPaused(true)
    state.toasts = []
    state.show('success', 'Saved')
    vi.advanceTimersByTime(4000)
    expect(state.toasts).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('toast viewport interactions', () => {
  it('pauses on card hover only and preserves elapsed time', async () => {
    mountViewport()
    state.show('error', 'Failed')
    await advance(3000)
    pointer(document.querySelector('.ui-toast-host')!, 'pointerenter')
    pointer(document.querySelector('.ui-toast-list')!, 'pointerenter')
    await advance(1000)
    pointer(card(), 'pointerenter')
    await advance(20000)
    expect(state.toasts).toHaveLength(1)
    pointer(card(), 'pointerleave')
    await advance(3999)
    expect(state.toasts).toHaveLength(1)
    await advance(1)
    expect(state.toasts).toEqual([])
  })

  it('ignores touch pointerenter and pointerleave', async () => {
    mountViewport()
    state.show('success', 'Saved')
    await nextTick()
    pointer(card(), 'pointerenter', 'touch')
    await advance(4000)
    expect(state.toasts).toEqual([])

    state.show('success', 'Saved again')
    await nextTick()
    pointer(card(), 'pointerenter', 'mouse')
    pointer(card(), 'pointerleave', 'touch')
    await advance(10000)
    expect(state.toasts).toHaveLength(1)
    pointer(card(), 'pointerleave', 'mouse')
    await advance(4000)
    expect(state.toasts).toEqual([])
  })

  it('does not resume while moving keyboard focus between cards or while still hovered', async () => {
    mountViewport()
    state.show('success', 'Saved')
    state.show('warning', 'Warning')
    await advance(1000)
    pointer(card(), 'pointerenter')
    dismissButton().focus()
    pointer(card(), 'pointerleave')
    dismissButton(1).focus()
    await advance(20000)
    expect(state.toasts).toHaveLength(2)
    pointer(card(1), 'pointerenter')
    dismissButton(1).blur()
    await advance(20000)
    expect(state.toasts).toHaveLength(2)
    pointer(card(1), 'pointerleave')
    await advance(3000)
    expect(state.toasts.map((item) => item.type)).toEqual(['warning'])
    await advance(2000)
    expect(state.toasts).toEqual([])
  })

  it.each(['hover', 'focus', 'both'])(
    'resumes the other toast after dismissing a %s card',
    async (interaction) => {
      mountViewport()
      state.show('error', 'Failed')
      const remaining = state.show('success', 'Saved')
      await advance(1500)
      const button = dismissButton()
      if (interaction !== 'focus') pointer(card(), 'pointerenter')
      if (interaction !== 'hover') button.focus()
      await advance(20000)
      button.click()
      await nextTick()
      expect(state.toasts.map((item) => item.id)).toEqual([remaining])
      await advance(2499)
      expect(state.toasts).toHaveLength(1)
      await advance(1)
      expect(state.toasts).toEqual([])
    },
  )

  it('clears hover and focus after an external dismissal', async () => {
    mountViewport()
    const hovered = state.show('warning', 'Warning')
    state.show('info', 'Info')
    await nextTick()
    pointer(card(), 'pointerenter')
    dismissButton().focus()
    await advance(10000)
    state.dismiss(hovered)
    await nextTick()
    await advance(4000)
    expect(state.toasts).toEqual([])
  })

  it('keeps the remaining toast paused if its dismiss button still has focus', async () => {
    mountViewport()
    state.show('warning', 'Warning')
    state.show('success', 'Saved')
    await nextTick()
    await advance(1000)
    const focusedButton = dismissButton(1)
    focusedButton.focus()
    dismissButton().click()
    await nextTick()
    expect(document.activeElement).toBe(focusedButton)
    await advance(10000)
    expect(state.toasts).toHaveLength(1)
    focusedButton.blur()
    await advance(3000)
    expect(state.toasts).toEqual([])
  })

  it('clears stale interactions when a loading card is replaced without a length change', async () => {
    mountViewport()
    state.show('warning', 'Warning')
    state.show('loading', 'Working')
    await nextTick()
    pointer(card(1), 'pointerenter')
    dismissButton(1).focus()
    await advance(10000)
    state.show('success', 'Done')
    await nextTick()
    await advance(4000)
    expect(state.toasts.map((item) => item.type)).toEqual(['warning'])
    await advance(2000)
    expect(state.toasts).toEqual([])
  })

  it.each(['blur', 'visibilitychange'])(
    'resumes hovered and focused toasts on %s',
    async (event) => {
      mountViewport()
      state.show('error', 'Failed')
      await advance(2000)
      pointer(card(), 'pointerenter')
      dismissButton().focus()
      await advance(10000)
      if (event === 'blur') {
        window.dispatchEvent(new Event('blur'))
      } else {
        const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
        document.dispatchEvent(new Event('visibilitychange'))
        await advance(10000)
        expect(state.toasts).toHaveLength(1)
        hidden.mockReturnValue(true)
        document.dispatchEvent(new Event('visibilitychange'))
      }
      await advance(5999)
      expect(state.toasts).toHaveLength(1)
      await advance(1)
      expect(state.toasts).toEqual([])
    },
  )

  it('resets interaction after removing the last card, even before the next render', async () => {
    mountViewport()
    const id = state.show('loading', 'Working')
    await nextTick()
    pointer(card(), 'pointerenter')
    dismissButton().focus()
    state.dismiss(id)
    state.show('info', 'New')
    await advance(4000)
    expect(state.toasts).toEqual([])
  })

  it('retains Alt+T and Escape keyboard behavior', async () => {
    mountViewport()
    state.show('success', 'Saved')
    state.show('warning', 'Warning')
    await nextTick()
    window.dispatchEvent(new KeyboardEvent('keydown', { altKey: true, code: 'KeyT' }))
    expect(document.activeElement).toBe(dismissButton())
    dismissButton().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(state.toasts.map((item) => item.type)).toEqual(['warning'])
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(state.toasts).toEqual([])
  })

  it('resets interactions when the host moves and resumes on unmount', async () => {
    const host = mountViewport()
    state.show('success', 'Saved')
    await advance(1000)
    pointer(card(), 'pointerenter')
    dismissButton().focus()
    const dialog = document.createElement('dialog')
    document.body.append(dialog)
    const detach = host.attach(dialog)
    await nextTick()
    expect(dialog.querySelector('.ui-toast')).toBe(card())
    await advance(1000)
    detach()
    await nextTick()
    expect(document.body.querySelector(':scope > .ui-toast-host')).not.toBeNull()
    pointer(card(), 'pointerenter')
    await advance(10000)
    wrapper?.unmount()
    wrapper = undefined
    await advance(1999)
    expect(state.toasts).toHaveLength(1)
    await advance(1)
    expect(state.toasts).toEqual([])
  })

  it('removes global event listeners on unmount', async () => {
    mountViewport()
    wrapper?.unmount()
    wrapper = undefined
    state.show('success', 'Saved')
    state.setPaused(true)
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    window.dispatchEvent(new Event('blur'))
    document.dispatchEvent(new Event('visibilitychange'))
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await advance(10000)
    expect(state.toasts).toHaveLength(1)
    state.setPaused(false)
    await advance(4000)
    expect(state.toasts).toEqual([])
  })
})

it('provides shadow clearance, scrollable overflow and click-through toast gutters', () => {
  const theme = parse(themeCss)
  function declarations(selector: string) {
    const result: Record<string, string> = {}
    theme.walkRules(selector, (rule) => {
      rule.walkDecls((decl) => {
        result[decl.prop] = decl.value
      })
    })
    return result
  }
  expect(declarations('.ui-toast-host')).toMatchObject({
    position: 'fixed',
    'z-index': '60',
    right: '0',
    bottom: '0',
    width: 'min(calc(23rem + 3.5rem), 100vw)',
    'max-height': '100dvh',
    'pointer-events': 'none',
    overflow: 'visible',
  })
  expect(declarations('.ui-toast-list')).toMatchObject({
    display: 'grid',
    gap: '0.5rem',
    'max-height': '100dvh',
    padding:
      '2rem max(1.25rem, env(safe-area-inset-right)) max(1.5rem, env(safe-area-inset-bottom)) 2.25rem',
    'overflow-y': 'auto',
    'overscroll-behavior': 'contain',
    'pointer-events': 'none',
  })
  expect(declarations('.ui-toast-list')).not.toHaveProperty('margin')
  const toast = declarations('.ui-toast')
  expect(toast).toMatchObject({
    'pointer-events': 'auto',
    border: '1px solid var(--color-border)',
    animation: 'toast-enter 160ms ease-out',
  })
  expect(toast['box-shadow']).toContain('light-dark(')
  const shadows = [
    ...toast['box-shadow'].matchAll(/0\s+(\d+)px\s+(\d+)px\s+(-\d+)px\s+light-dark/gu),
  ]
  expect(shadows).toHaveLength(2)
  for (const [, offsetY, blur, spread] of shadows) {
    const extent = 1.5 * Number(blur) + Number(spread)
    expect(extent).toBeLessThan(20)
    expect(extent + Number(offsetY) + 2).toBeLessThanOrEqual(24)
    expect(extent - Number(offsetY)).toBeLessThan(32)
  }
  expect(toast).not.toHaveProperty('outline-offset')
})
