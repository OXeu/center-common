import { expect, it, vi } from 'vite-plus/test'
import { createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import SideDrawer from '../../../ui/SideDrawer.vue'
import ToastViewport from '../../../ui/ToastViewport.vue'
import WorkspaceShell from '../../../ui/WorkspaceShell.vue'
import { createToastController } from '../../../ui/toast.ts'
import { useToastHost } from '../../../ui/toast-host.ts'

it('opens a drawer on mount, guards cancellation while busy and detaches on close', async () => {
  const prototype = HTMLDialogElement.prototype
  const show = Object.getOwnPropertyDescriptor(prototype, 'showModal')
  const close = Object.getOwnPropertyDescriptor(prototype, 'close')
  Object.defineProperty(prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true
    },
  })
  Object.defineProperty(prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = false
    },
  })

  const pinia = createPinia()
  const viewport = mount(ToastViewport, { global: { plugins: [pinia] }, attachTo: document.body })
  const { notify } = createToastController()
  const drawer = mount(SideDrawer, {
    props: { title: 'Edit project', open: true, busy: true, size: 'wide' },
    slots: { header: 'Project status', default: 'Editor', footer: 'Save options' },
    global: { plugins: [pinia] },
    attachTo: document.body,
  })
  try {
    await nextTick()
    const dialog = drawer.get<HTMLDialogElement>('dialog')
    const host = useToastHost(pinia)
    expect(dialog.element.open).toBe(true)
    expect(host.target).toBe(dialog.element)
    notify('error', 'Could not save')
    await nextTick()
    expect(dialog.get('.ui-toast-title').text()).toBe('Could not save')
    expect(drawer.get('header').text()).toContain('Project status')
    expect(drawer.get('.drawer-content').text()).toBe('Editor')
    expect(drawer.get('footer').text()).toBe('Save options')
    expect(drawer.get('button[aria-label="Close"]').attributes('disabled')).toBeDefined()

    const busyCancel = new Event('cancel', { cancelable: true })
    dialog.element.dispatchEvent(busyCancel)
    expect(busyCancel.defaultPrevented).toBe(true)
    expect(drawer.emitted('close')).toBeUndefined()

    await drawer.get('button[aria-pressed]').trigger('click')
    expect(dialog.attributes('data-expanded')).toBe('true')
    await drawer.setProps({ busy: false })
    await dialog.trigger('cancel')
    expect(drawer.emitted('close')).toEqual([[]])

    await drawer.setProps({ open: false })
    expect(dialog.element.open).toBe(false)
    expect(dialog.attributes('data-expanded')).toBe('false')
    expect(host.target).toBe('body')
    expect(
      document.body.querySelector(':scope > .ui-toast-host .ui-toast-title')?.textContent?.trim(),
    ).toBe('Could not save')
  } finally {
    document.querySelector<HTMLButtonElement>('.ui-toast [data-toast-dismiss]')?.click()
    viewport.unmount()
    drawer.unmount()
    for (const [name, descriptor] of [
      ['showModal', show],
      ['close', close],
    ] as const) {
      if (descriptor) Object.defineProperty(prototype, name, descriptor)
      else Reflect.deleteProperty(prototype, name)
    }
  }
})

it('persists workspace collapse and uses the same utility slot in docs and auth modes', async () => {
  const key = 'test-workspace-sidebar'
  const props = {
    sidebarStorageKey: key,
    brand: 'Center',
    links: [{ href: '/projects', label: 'Projects', icon: 'ri-folder-line', current: true }],
  }
  const slots = { utilities: 'Theme and language', account: 'Account', default: 'Content' }
  const first = mount(WorkspaceShell, { props, slots })
  try {
    expect(first.get('a[aria-current="page"]').text()).toBe('Projects')
    await first.get('button[aria-expanded="true"]').trigger('click')
    expect(first.attributes('data-sidebar-collapsed')).toBe('true')
    expect(localStorage.getItem(key)).toBe('true')
  } finally {
    first.unmount()
  }

  const shell = mount(WorkspaceShell, { props, slots })
  try {
    await nextTick()
    expect(shell.attributes('data-sidebar-collapsed')).toBe('true')
    await shell.setProps({ mode: 'docs' })
    expect(shell.get('header .workspace-utilities').text()).toBe('Theme and language')
    expect(shell.find('.workspace-docs-nav').exists()).toBe(false)
    expect(shell.find('main').exists()).toBe(false)
    await shell.setProps({ mode: 'auth' })
    expect(shell.find('header').exists()).toBe(false)
    expect(shell.get('.workspace-auth-utilities').text()).toBe('Theme and language')
    expect(shell.get('main').text()).toBe('Content')
  } finally {
    shell.unmount()
    localStorage.removeItem(key)
  }
})

it('renders a collapsible main sidebar alongside the documentation list and footer', async () => {
  const key = 'test-docs-sidebar'
  const shell = mount(WorkspaceShell, {
    props: {
      mode: 'docs',
      sidebarStorageKey: key,
      links: [{ href: '/projects', label: 'Projects', icon: 'ri-folder-line' }],
      secondaryTitle: 'Guides',
      secondaryLinks: [
        { href: '/docs/setup', label: 'Setup', icon: 'ri-book-line', current: true },
        { href: '/docs/usage', label: 'Usage', icon: 'ri-file-text-line' },
      ],
    },
    slots: {
      utilities: 'Theme and language',
      account: 'Account',
      'secondary-footer': '<a href="/docs/setup.md">Raw Markdown</a>',
    },
  })
  try {
    const sidebar = shell.get('header.workspace-sidebar')
    const docs = shell.get('aside.workspace-docs-nav')
    expect(sidebar.element.nextElementSibling).toBe(docs.element)
    expect(sidebar.get('.workspace-nav-link').text()).toBe('Projects')
    expect(sidebar.get('.workspace-utilities').text()).toBe('Theme and language')
    expect(sidebar.get('.workspace-account').text()).toBe('Account')
    expect(docs.get('h2').text()).toBe('Guides')
    const nav = docs.get('nav[aria-label="Documentation"]')
    const [setup, usage] = nav.findAll('.workspace-docs-link')
    expect(setup.text()).toBe('Setup')
    expect(setup.attributes('href')).toBe('/docs/setup')
    expect(setup.attributes('aria-current')).toBe('page')
    expect(setup.get('i.ri-book-line').attributes('aria-hidden')).toBe('true')
    expect(usage.text()).toBe('Usage')
    expect(usage.attributes('aria-current')).toBeUndefined()
    expect(docs.get('footer a[href="/docs/setup.md"]').text()).toBe('Raw Markdown')

    const toggle = sidebar.get('button[aria-label="Collapse sidebar"]')
    expect(toggle.attributes('aria-controls')).toBe(sidebar.get('nav').attributes('id'))
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await toggle.trigger('click')
    expect(shell.attributes('data-sidebar-collapsed')).toBe('true')
    expect(localStorage.getItem(key)).toBe('true')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(toggle.attributes('aria-label')).toBe('Expand sidebar')
    expect(docs.get('[aria-current="page"]').text()).toBe('Setup')
    await toggle.trigger('click')
    expect(shell.attributes('data-sidebar-collapsed')).toBe('false')
  } finally {
    shell.unmount()
    localStorage.removeItem(key)
  }
})

it('accepts a custom secondary navigation slot with a custom landmark label', async () => {
  const shell = mount(WorkspaceShell, {
    props: { mode: 'docs', secondaryNavLabel: 'Product guides' },
    slots: { 'secondary-nav': '<a class="workspace-docs-link" href="/docs/faq">FAQ</a>' },
  })
  try {
    const docs = shell.get('.workspace-docs-nav')
    expect(docs.get('nav[aria-label="Product guides"] a[href="/docs/faq"]').text()).toBe('FAQ')
    expect(docs.find('h2').exists()).toBe(false)
    expect(docs.find('footer').exists()).toBe(false)
    await shell.setProps({ mode: 'workspace' })
    expect(shell.find('.workspace-docs-nav').exists()).toBe(false)
  } finally {
    shell.unmount()
  }
})

it('keeps collapse usable when browser storage is denied', async () => {
  const denied = () => {
    throw new Error('Storage denied')
  }
  const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied)
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied)
  const shell = mount(WorkspaceShell)
  try {
    await shell.get('button[aria-expanded="true"]').trigger('click')
    expect(shell.attributes('data-sidebar-collapsed')).toBe('true')
  } finally {
    shell.unmount()
    read.mockRestore()
    write.mockRestore()
  }
})
