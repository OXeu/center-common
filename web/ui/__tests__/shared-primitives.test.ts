import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { api, createApi, timeOnly } from '../../../ui/http.ts'
import { createCopyFactory, interpolateMessage } from '../../../ui/i18n.ts'
import { describeError } from '../../../ui/errors.ts'
import { createDangerAction } from '../../../ui/danger.ts'
import { createToastController } from '../../../ui/toast.ts'
import { createPageFactory } from '../../../ui/page.ts'
import {
  addScopeDraft,
  excludeScopeDraft,
  limitScopePermissions,
  permissionsForScope,
  type ScopeFormState,
} from '../../../ui/form-base.ts'
import { checkFormFeedback, formFeedback } from '../../../tools/oxlint/form-feedback.ts'
import DangerActions from '../../../ui/DangerActions.vue'
import ToastViewport from '../../../ui/ToastViewport.vue'
import ModalDialog from '../../../ui/ModalDialog.vue'
import AuthCard from '../../../ui/AuthCard.vue'
import ConsentCard from '../../../ui/ConsentCard.vue'

afterEach(() => {
  document.body.replaceChildren()
  vi.unstubAllGlobals()
})

describe('shared UI helpers and components', () => {
  it('formats timestamps, messages and structured API errors', () => {
    expect(timeOnly('0001-01-01T00:00:00Z')).toBe('')
    expect(timeOnly(null)).toBe('')
    expect(timeOnly('2026-04-01T12:34:56Z')).not.toBe('')
    expect(interpolateMessage('Hello {{.name}} and {{other}}', { name: 'A', other: 'B' })).toBe(
      'Hello A and B',
    )

    const createCopy = createCopyFactory({
      en: {
        'error.title': 'Error',
        'error.notFound': 'Item not found',
        'error.network': 'Network failure',
        'authError.invalid_code': 'Invalid verification code',
      },
    })
    const { msg } = createCopy('en')
    expect(describeError(msg, new Error('missing', { cause: 404 }))).toBe('Item not found')
    expect(describeError(msg, new Error('offline'))).toBe('Network failure')
    expect(
      describeError(msg, new Error('invalid_code', { cause: 400 }), {
        knownCodes: ['invalid_code'],
      }),
    ).toBe('Invalid verification code')

    const notified: [string, string][] = []
    const createPage = createPageFactory({
      createCopy,
      describeError,
      notifyError: (title, desc) => notified.push([title, desc]),
    })
    const page = createPage({ lang: 'en', csrf: 'token-1' })
    page.report(new Error('missing', { cause: 404 }))
    expect(notified).toEqual([['Error', 'Item not found']])
  })

  it('sends CSRF headers via createApi and manages scope drafts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('{"ok":true}', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"error":"denied"}', { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)

    const authApi = createApi({ 'X-Authcenter-Request': '1' })
    await expect(
      authApi('/api/items', { method: 'POST', csrf: 'c1', body: { a: 1 } }),
    ).resolves.toEqual({ ok: true })
    await expect(api('/api/items')).rejects.toThrow('denied')

    const state: ScopeFormState = {
      busy: false,
      scopes: [],
      scopeProjects: [
        { value: '*', label: 'All' },
        { value: 'app', label: 'App' },
      ],
      scopePermissions: [
        { value: 'read', label: 'Read' },
        { value: 'admin', label: 'Admin' },
      ],
      globalPermissions: ['admin'],
      nextScopeId: 1,
    }
    addScopeDraft(state)
    addScopeDraft(state)
    expect(state.scopes).toHaveLength(2)
    expect(permissionsForScope(state, state.scopes![0]!)).toHaveLength(2)
    state.scopes![0]!.permissions = ['read', 'admin']
    state.scopes![0]!.project = 'app'
    limitScopePermissions(state, state.scopes![0]!)
    expect(state.scopes![0]!.permissions).toEqual(['read'])
    excludeScopeDraft(state, state.scopes![0]!.id)
    expect(state.scopes).toHaveLength(1)
  })

  it('mounts ToastViewport, ModalDialog and DangerActions and checks form feedback', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const { mountToasts, notify, setToastTheme } = createToastController(() => ({
      region: 'Notifications',
      dismiss: 'Dismiss',
    }))
    mountToasts('fr', 'csp-nonce', 'light')
    const id = notify('success', 'Saved', 'Changes applied')
    expect(notify('success', 'Saved', 'Changes applied')).toBe(id)

    const viewport = mount(ToastViewport, {
      global: { plugins: [pinia] },
      attachTo: document.body,
    })
    await nextTick()
    const host = document.body.querySelector('.ui-toast-host')!
    expect(host.getAttribute('aria-label')).toBe('Notifications')
    expect(host.getAttribute('data-toast-theme')).toBe('light')
    expect(host.querySelector('.ui-toast-description')?.textContent).toBe('Changes applied')
    expect(host.querySelector('.ui-toast-count')?.textContent).toBe('×2')
    expect(document.head.querySelector('style[nonce="csp-nonce"]')).toBeNull()
    setToastTheme('dark')
    await nextTick()
    expect(host.getAttribute('data-toast-theme')).toBe('dark')
    host.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]')?.click()
    await nextTick()
    expect(host.querySelector('.ui-toast')).toBeNull()
    viewport.unmount()

    const formTarget = {
      danger: false,
      description: '',
      show: vi.fn(),
    }
    const action = createDangerAction(
      formTarget,
      'deleteItem',
      'Delete',
      'item-1',
      async () => {},
      { description: 'Permanent' },
    )
    const dangerWrapper = mount(DangerActions, {
      props: { actions: [action], disabled: false, label: 'More' },
      global: { plugins: [pinia] },
    })
    await dangerWrapper.find('button').trigger('click')
    await dangerWrapper.find('[data-danger-action="deleteItem"]').trigger('click')
    expect(formTarget.show).toHaveBeenCalledOnce()
    expect(formTarget.danger).toBe(true)
    expect(formTarget.description).toBe('Permanent')
    dangerWrapper.unmount()

    const modal = mount(ModalDialog, {
      props: { open: false, title: 'Settings', closeLabel: 'Close' },
      global: { plugins: [pinia] },
      attachTo: document.body,
    })
    const dialogEl = modal.find('dialog').element as HTMLDialogElement
    dialogEl.showModal = vi.fn(() => dialogEl.setAttribute('open', ''))
    dialogEl.close = vi.fn(() => dialogEl.removeAttribute('open'))
    await modal.setProps({ open: true })
    await nextTick()
    expect(dialogEl.showModal).toHaveBeenCalledOnce()
    await modal.setProps({ open: false })
    await nextTick()
    expect(dialogEl.close).toHaveBeenCalledOnce()
    modal.unmount()

    expect(checkFormFeedback('<p>{{ form.error }}</p>')).toEqual(['form-feedback-requires-toast'])
    expect(formFeedback('const saveError = ref("")')('saveError', false)).toBe(true)
  })

  it('keeps the modal open when a file picker is canceled', async () => {
    const modal = mount(ModalDialog, {
      props: { title: 'Settings', open: false },
      slots: { default: '<input type="file" />' },
      global: { plugins: [createPinia()] },
    })
    const dialog = modal.get<HTMLDialogElement>('dialog').element
    dialog.showModal = () => {
      dialog.open = true
    }
    dialog.close = () => {
      dialog.open = false
    }

    try {
      await modal.setProps({ open: true })
      modal.get('input[type="file"]').element.dispatchEvent(new Event('cancel', { bubbles: true }))
      expect(dialog.open).toBe(true)
      expect(modal.emitted('close')).toBeUndefined()

      const dialogCancel = new Event('cancel', { cancelable: true })
      dialog.dispatchEvent(dialogCancel)
      expect(dialogCancel.defaultPrevented).toBe(true)
      expect(modal.emitted('close')).toEqual([[]])
      await modal.setProps({ open: false })
      expect(dialog.open).toBe(false)
    } finally {
      modal.unmount()
    }
  })

  it('renders the standard OAuth action without a default login emblem', () => {
    const authCard = mount(AuthCard, {
      props: {
        title: 'AuthCenter',
        subtitle: 'Sign in with OAuth',
        oauthHref: '/auth/login',
        oauthLabel: 'Continue with GitHub',
      },
      global: { plugins: [createPinia()] },
    })
    expect(authCard.get('.auth-title').text()).toBe('AuthCenter')
    expect(authCard.get('.auth-subtitle').text()).toBe('Sign in with OAuth')
    expect(authCard.find('.auth-brand').exists()).toBe(false)
    expect(authCard.find('header i').exists()).toBe(false)
    const action = authCard.get('a.btn-normal.btn-primary.btn-block')
    expect(action.attributes('href')).toBe('/auth/login')
    expect(action.text()).toBe('Continue with GitHub')
    authCard.unmount()
  })

  it('renders login branding, body content and the custom footer', async () => {
    const authCard = mount(AuthCard, {
      props: {
        title: 'Sign in',
        eyebrow: 'AuthCenter',
        logoSrc: '/brand.webp',
        logoSrcset: '/brand@2x.webp 2x',
        icon: 'ri-apps-2-line',
        description: 'Continue to your account',
        subtitle: 'Sign in with OAuth',
        footerText: 'Default footer',
      },
      slots: { body: 'Account options', footer: 'Register an account' },
    })
    const brand = authCard.get('.auth-brand')
    expect(brand.get('.auth-eyebrow').text()).toBe('AuthCenter')
    expect(brand.get('img').attributes()).toMatchObject({
      src: '/brand.webp',
      srcset: '/brand@2x.webp 2x',
      alt: '',
    })
    expect(brand.find('i').exists()).toBe(false)
    expect(authCard.get('.auth-subtitle').text()).toBe('Continue to your account')
    expect(authCard.get('.auth-body').text()).toBe('Account options')
    expect(authCard.get('footer.auth-foot').text()).toBe('Register an account')

    await authCard.setProps({ logoSrc: '' })
    expect(brand.find('img').exists()).toBe(false)
    expect(brand.get('.auth-brand-icon svg').attributes('aria-hidden')).toBe('true')
    authCard.unmount()
  })

  it('displays the consent identity, scopes and detail formats', () => {
    const consentCard = mount(ConsentCard, {
      props: {
        title: '  configCenter',
        eyebrow: 'Authorization request',
        brandLogoSrc: '/brand.webp',
        brandLogoSrcset: '/brand@2x.webp 2x',
        subtitle: 'https://config.example.com',
        description: 'This application requests access to:',
        scopes: ['OpenID identity', 'Email address'],
        details: [
          { label: 'Account', value: 'Example User' },
          { label: 'Callback', value: 'https://config.example.com/callback', mono: true },
        ],
        allowLabel: 'Allow',
        denyLabel: 'Deny',
      },
    })
    const eyebrow = consentCard.get('.consent-eyebrow')
    expect(eyebrow.text()).toBe('Authorization request')
    expect(eyebrow.get('img').attributes()).toMatchObject({
      src: '/brand.webp',
      srcset: '/brand@2x.webp 2x',
      alt: '',
    })
    expect(consentCard.find('.consent-logo').exists()).toBe(false)
    expect(consentCard.get('.consent-fallback').text()).toBe('C')
    expect(consentCard.get('.consent-origin').text()).toBe('https://config.example.com')
    expect(consentCard.get('.consent-section-label').text()).toBe(
      'This application requests access to:',
    )
    expect(consentCard.findAll('.consent-scope-list li').map((scope) => scope.text())).toEqual([
      'OpenID identity',
      'Email address',
    ])
    expect(consentCard.get('dd.consent-meta-value').text()).toBe('Example User')
    expect(consentCard.get('dd.consent-meta-mono').text()).toBe(
      'https://config.example.com/callback',
    )
    consentCard.unmount()
  })

  it('orders consent actions and emits the corresponding decision', async () => {
    const consentCard = mount(ConsentCard, {
      props: {
        title: 'ConfigCenter',
        description: 'This application requests access to:',
        allowLabel: 'Allow',
        denyLabel: 'Deny',
      },
    })
    expect(consentCard.findAll('button').map((button) => button.text())).toEqual(['Allow', 'Deny'])

    await consentCard.setProps({ denyFirst: true })
    expect(consentCard.findAll('button').map((button) => button.text())).toEqual(['Deny', 'Allow'])
    await consentCard.get('button.btn-normal.btn-secondary').trigger('click')
    await consentCard.get('button.btn-normal.btn-primary').trigger('click')
    expect(consentCard.emitted('deny')).toEqual([[]])
    expect(consentCard.emitted('allow')).toEqual([[]])

    await consentCard.setProps({ busy: true })
    expect(consentCard.findAll('button:disabled')).toHaveLength(2)
    consentCard.unmount()
  })
})
