import { h, nextTick } from 'vue'
import { describe, expect, it, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import Button from '../../../ui/Button.vue'
import DropdownSelect from '../../../ui/DropdownSelect.vue'
import Icon from '../../../ui/Icon.vue'
import DropdownMenu from '../../../ui/DropdownMenu.vue'

function dropdown() {
  return mount(DropdownSelect, {
    props: {
      id: 'environment',
      label: 'Environment',
      modelValue: 'development',
      options: [
        { value: 'development', label: 'Development' },
        { value: 'staging', label: 'Staging' },
        { value: 'production', label: 'Production' },
      ],
    },
  })
}

describe('dropdown selection', () => {
  it('selects with the keyboard without submitting the form', async () => {
    const wrapper = dropdown()
    const trigger = wrapper.get('[role="combobox"]')
    expect(trigger.attributes('type')).toBe('button')
    expect(trigger.text()).toBe('Development')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    expect(trigger.attributes('aria-expanded')).toBe('true')
    await trigger.trigger('keydown', { key: 'ArrowDown' })
    await trigger.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toEqual([['staging']])
    expect(trigger.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('supports boundaries, typeahead, Escape and Tab', async () => {
    const wrapper = dropdown()
    const trigger = wrapper.get('[role="combobox"]')
    await trigger.trigger('keydown', { key: 'End' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Production')
    await trigger.trigger('keydown', { key: 'Home' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Development')
    await trigger.trigger('keydown', { key: 's' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Staging')
    await trigger.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await trigger.trigger('click')
    await trigger.trigger('keydown', { key: 'Tab' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('selects by pointer, closes on blur and disables while saving', async () => {
    const wrapper = dropdown()
    const trigger = wrapper.get('[role="combobox"]')
    await trigger.trigger('click')
    expect(wrapper.get('[aria-selected="true"]').text()).toBe('Development')
    await wrapper.findAll('[role="option"]')[1].trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([['staging']])
    await trigger.trigger('click')
    await trigger.trigger('blur')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await trigger.trigger('click')
    await wrapper.setProps({ disabled: true })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    expect(trigger.attributes('disabled')).toBeDefined()
    wrapper.unmount()
  })
})

const comboboxOptions = [
  { value: 'dev', label: 'Development space' },
  { value: 'stage-42', label: 'Staging' },
  { value: 'prod', label: 'Production space' },
]

function combobox(props: Partial<InstanceType<typeof DropdownSelect>['$props']> = {}) {
  return mount(DropdownSelect, {
    props: {
      id: 'environment',
      label: 'Environment',
      modelValue: 'dev',
      options: comboboxOptions,
      allowCustom: true,
      ...props,
    },
  })
}

function keydown(element: HTMLElement, key: string) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  element.dispatchEvent(event)
  return event
}

describe('editable and searchable dropdown selection', () => {
  it('uses one editable control and accepts arbitrary values without options', async () => {
    const wrapper = combobox({ options: [], placeholder: 'Enter an environment', required: true })
    const input = wrapper.get<HTMLInputElement>('input[role="combobox"]')
    expect(wrapper.findAll('[role="combobox"]')).toHaveLength(1)
    expect(wrapper.get('.input.dropdown-combobox').element.contains(input.element)).toBe(true)
    expect(wrapper.find('.dropdown-trigger').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
    expect(input.attributes('id')).toBe('environment')
    expect(input.attributes('placeholder')).toBe('Enter an environment')
    expect(input.element.required).toBe(true)
    expect(input.element.value).toBe('dev')
    await input.trigger('focus')
    expect(input.attributes('aria-expanded')).toBe('false')
    expect(keydown(input.element, ' ').defaultPrevented).toBe(false)
    await input.setValue('custom environment')
    expect(wrapper.emitted('update:modelValue')).toEqual([['custom environment']])
    expect(input.element.value).toBe('custom environment')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await wrapper.setProps({ options: comboboxOptions })
    expect(wrapper.get('.dropdown-toggle').attributes('tabindex')).toBe('-1')
    expect(input.attributes('aria-expanded')).toBe('false')
    await wrapper.setProps({ disabled: true })
    expect(input.element.disabled).toBe(true)
    expect(wrapper.get<HTMLButtonElement>('.dropdown-toggle').element.disabled).toBe(true)
    wrapper.unmount()
  })

  it('filters labels and values case-insensitively, then browses the full list', async () => {
    const wrapper = combobox()
    const input = wrapper.get<HTMLInputElement>('input')
    const toggle = wrapper.get('.dropdown-toggle')
    const labels = () => wrapper.findAll('[role="option"]').map((option) => option.text())
    await input.setValue(' SPACE ')
    expect(labels()).toEqual(['Development space', 'Production space'])
    expect(wrapper.get('[data-active="true"]').text()).toBe('Development space')
    await input.setValue('GE-42')
    expect(labels()).toEqual(['Staging'])
    expect(input.attributes('aria-activedescendant')).toBe(
      wrapper.get('[role="option"]').attributes('id'),
    )
    await toggle.trigger('click')
    expect(labels()).toEqual(comboboxOptions.map((option) => option.label))
    expect(input.element.value).toBe('GE-42')
    await wrapper.findAll('[role="option"]')[2].trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[' SPACE '], ['GE-42'], ['prod']])
    expect(input.element.value).toBe('prod')
    expect(input.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(labels()).toEqual(comboboxOptions.map((option) => option.label))
    await toggle.trigger('click')
    expect(input.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('supports keyboard selection, cursor movement and closing without bubbling Escape', async () => {
    const wrapper = combobox()
    document.body.append(wrapper.element)
    const input = wrapper.get<HTMLInputElement>('input')
    const parentKeydown = vi.fn()
    wrapper.element.addEventListener('keydown', parentKeydown)
    wrapper.vm.focus()
    expect(document.activeElement).toBe(input.element)
    for (const key of ['Enter', 'Home', 'End', ' ']) {
      expect(keydown(input.element, key).defaultPrevented).toBe(false)
    }
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Development space')
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Production space')
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Development space')
    await input.trigger('keydown', { key: 'End' })
    expect(wrapper.get('[data-active="true"]').text()).toBe('Production space')
    await input.trigger('keydown', { key: 'Home' })
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(keydown(input.element, 'Enter').defaultPrevented).toBe(true)
    await nextTick()
    expect(wrapper.emitted('update:modelValue')).toEqual([['stage-42']])
    expect(input.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(input.element)
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(keydown(input.element, ' ').defaultPrevented).toBe(false)
    parentKeydown.mockClear()
    expect(keydown(input.element, 'Escape').defaultPrevented).toBe(true)
    expect(parentKeydown).not.toHaveBeenCalled()
    await nextTick()
    expect(input.attributes('aria-expanded')).toBe('false')
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(keydown(input.element, 'Tab').defaultPrevented).toBe(false)
    await nextTick()
    expect(input.attributes('aria-expanded')).toBe('false')
    await input.trigger('keydown', { key: 'ArrowDown' })
    await input.trigger('blur')
    expect(input.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
    wrapper.element.remove()
  })

  it('opens after remote options arrive and positions against the unified wrapper', async () => {
    const wrapper = combobox({ options: [], modelValue: 'remote' })
    const anchor = wrapper.get('.dropdown-combobox').element
    vi.spyOn(anchor, 'getBoundingClientRect').mockReturnValue({
      x: 30,
      y: 40,
      left: 30,
      top: 40,
      right: 330,
      bottom: 78,
      width: 300,
      height: 38,
      toJSON: () => ({}),
    })
    await wrapper.vm.open()
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    const update = wrapper.setProps({ options: comboboxOptions })
    await wrapper.vm.open()
    await update
    const panel = wrapper.get<HTMLElement>('[role="listbox"]')
    expect(wrapper.findAll('[role="option"]')).toHaveLength(3)
    expect(panel.element.style.width).toBe('300px')
    expect(panel.element.style.left).toBe('30px')
    await wrapper.setProps({ options: [comboboxOptions[1]] })
    expect(wrapper.findAll('[role="option"]')).toHaveLength(1)
    wrapper.vm.close()
    await nextTick()
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('searches without committing custom values and restores the selected label on dismissal', async () => {
    const wrapper = combobox({ allowCustom: false, searchable: true })
    const input = wrapper.get<HTMLInputElement>('input')
    expect(input.element.value).toBe('Development space')
    await input.setValue('stage-42')
    expect(wrapper.get('[role="option"]').text()).toBe('Staging')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await input.trigger('blur')
    expect(input.element.value).toBe('Development space')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await input.setValue('production')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toEqual([['prod']])
    expect(input.element.value).toBe('Production space')
    await input.setValue('no matches')
    expect(input.element.value).toBe('no matches')
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await input.trigger('blur')
    expect(input.element.value).toBe('Production space')
    wrapper.unmount()
  })

  it.each([true, false])('shows an optional empty row with allowCustom=%s', async (allowCustom) => {
    const wrapper = combobox({ allowCustom, searchable: true, emptyLabel: 'No matches' })
    const input = wrapper.get<HTMLInputElement>('input')
    await input.setValue('missing')
    expect(wrapper.get('[role="listbox"] .dropdown-empty').text()).toBe('No matches')
    expect(wrapper.find('[role="option"]').exists()).toBe(false)
    expect(input.attributes('aria-activedescendant')).toBeUndefined()
    await wrapper.get('.dropdown-toggle').trigger('click')
    expect(wrapper.find('.dropdown-empty').exists()).toBe(false)
    expect(wrapper.findAll('[role="option"]')).toHaveLength(3)
    await wrapper.setProps({ options: [] })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
    await input.setValue('another missing value')
    expect(wrapper.find('.dropdown-empty').exists()).toBe(false)
    wrapper.unmount()
  })
})

describe('dropdown menu', () => {
  it('renders a unified select trigger and closes after selecting an action', async () => {
    const onClick = vi.fn()
    const wrapper = mount(DropdownMenu, {
      props: { label: 'Environment', triggerLabel: 'Production', appearance: 'select' },
      slots: { default: () => h(Button, { onClick }, () => 'Staging') },
      attachTo: document.body,
    })
    try {
      const trigger = wrapper.get<HTMLButtonElement>('button.dropdown-menu-select')
      expect(wrapper.findAll('button')).toHaveLength(1)
      expect(trigger.get('.dropdown-chevron').attributes('aria-hidden')).toBe('true')
      expect(trigger.get('.dropdown-trigger-label').text()).toBe('Production')
      expect(trigger.attributes('aria-label')).toBe('Environment')
      expect(trigger.attributes('title')).toBeUndefined()
      expect(trigger.attributes('type')).toBe('button')
      expect(trigger.attributes('aria-expanded')).toBe('false')

      await trigger.get('.dropdown-chevron').trigger('click')
      expect(trigger.attributes('aria-expanded')).toBe('true')
      expect(document.activeElement).toBe(trigger.element)
      const panel = wrapper.get('.dropdown-content')
      expect(panel.attributes('id')).toBe(trigger.attributes('aria-controls'))
      await panel.get('button').trigger('click')
      expect(onClick).toHaveBeenCalledOnce()
      expect(trigger.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('.dropdown-content').exists()).toBe(false)
      expect(document.activeElement).toBe(trigger.element)

      await wrapper.setProps({ triggerLabel: 'Staging' })
      expect(trigger.text()).toBe('Staging')
      await trigger.trigger('click')
      await trigger.trigger('keydown', { key: 'Escape' })
      expect(trigger.attributes('aria-expanded')).toBe('false')
      await trigger.trigger('click')
      await wrapper.setProps({ disabled: true })
      expect(trigger.element.disabled).toBe(true)
      expect(trigger.attributes('aria-expanded')).toBe('false')
    } finally {
      wrapper.unmount()
    }
  })

  it('clamps the intrinsic width without locking it or retaining positioning on reopen', async () => {
    const measuredStyles: string[] = []
    let anchorRight = window.innerWidth + 20
    const measure = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.classList.contains('dropdown-content')) {
          measuredStyles.push(this.style.cssText)
          return new DOMRect(0, 0, 200.25, 80)
        }
        return new DOMRect(anchorRight - 40, 40, 40, 38)
      })
    const wrapper = mount(DropdownMenu, {
      props: { label: 'Account' },
      slots: { default: () => h(Button, { block: true }, () => 'Account details') },
    })
    try {
      const trigger = wrapper.get('button[aria-controls]')
      await trigger.trigger('click')
      const panel = wrapper.get<HTMLElement>('.dropdown-content')
      expect(panel.element.style.width).toBe('')
      expect(panel.element.style.left).toBe(`${window.innerWidth - 201 - 8}px`)
      expect(panel.element.style.top).toBe('82px')
      expect(panel.element.style.maxHeight).not.toBe('')

      await trigger.trigger('click')
      expect(wrapper.find('.dropdown-content').exists()).toBe(false)
      anchorRight = 40
      await trigger.trigger('click')
      expect(measuredStyles).toEqual(['', ''])
      const reopened = wrapper.get<HTMLElement>('.dropdown-content')
      expect(reopened.element.style.width).toBe('')
      expect(reopened.element.style.left).toBe('8px')
    } finally {
      wrapper.unmount()
      measure.mockRestore()
    }
  })

  it('prevents pointerdown from blurring the trigger before an action click', async () => {
    const onClick = vi.fn()
    const wrapper = mount(DropdownMenu, {
      props: { label: 'Account' },
      slots: { default: () => h(Button, { onClick }, () => 'Sign out') },
      attachTo: document.body,
    })
    try {
      const trigger = wrapper.get<HTMLButtonElement>('button[aria-controls]')
      await trigger.trigger('click')
      expect(document.activeElement).toBe(trigger.element)
      const action = wrapper.get('.dropdown-panel button')
      const pointerdown = new MouseEvent('pointerdown', { bubbles: true, cancelable: true })
      if (action.element.dispatchEvent(pointerdown)) trigger.element.blur()
      await nextTick()
      expect(pointerdown.defaultPrevented).toBe(true)
      expect(wrapper.find('.dropdown-panel').exists()).toBe(true)
      expect(document.activeElement).toBe(trigger.element)
      await action.trigger('click')
      expect(onClick).toHaveBeenCalledOnce()
      expect(wrapper.find('.dropdown-panel').exists()).toBe(false)
      expect(document.activeElement).toBe(trigger.element)
    } finally {
      wrapper.unmount()
    }
  })

  it('renders a full-width account trigger with an avatar and a reactive display name', async () => {
    const wrapper = mount(DropdownMenu, {
      props: {
        label: 'Account actions for Ada Lovelace',
        block: true,
        triggerLabel: 'Ada Lovelace',
      },
      slots: {
        trigger:
          '<span class="user-avatar"><img class="avatar-image" src="/ada.png" alt="" /></span>',
        default: '<p>Account details</p>',
      },
    })
    const trigger = wrapper.get('button')
    expect(wrapper.classes()).toContain('dropdown-block')
    expect(trigger.classes()).toEqual(
      expect.arrayContaining(['btn-block', 'btn-start', 'btn-icon-text']),
    )
    expect(trigger.get('.btn-symbol[aria-hidden="true"] img').attributes('src')).toBe('/ada.png')
    expect(trigger.get('.btn-label').text()).toBe('Ada Lovelace')
    expect(trigger.attributes('aria-label')).toBe('Account actions for Ada Lovelace')
    expect(trigger.attributes('title')).toBe('Ada Lovelace')
    await wrapper.setProps({ triggerLabel: 'Ada Byron', label: 'Account actions for Ada Byron' })
    expect(trigger.get('.btn-label').text()).toBe('Ada Byron')
    expect(trigger.attributes('aria-label')).toBe('Account actions for Ada Byron')
    await trigger.trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(wrapper.get('.dropdown-content').text()).toBe('Account details')
    wrapper.unmount()
  })

  it.each([false, true])('preserves legacy trigger rendering with compact=%s', (compact) => {
    const wrapper = mount(DropdownMenu, {
      props: { label: 'Account', compact },
      slots: { trigger: () => h(Icon, { name: 'user-line' }) },
    })
    const trigger = wrapper.get('button')
    expect(wrapper.classes()).not.toContain('dropdown-block')
    expect(trigger.classes()).not.toContain('btn-block')
    expect(trigger.find('.btn-symbol').exists()).toBe(compact)
    expect(trigger.text()).toBe(compact ? '' : 'Account')
    expect(trigger.attributes('aria-label')).toBe('Account')
    wrapper.unmount()
  })

  it('stays open when clicking the panel, account details or disabled actions', async () => {
    const wrapper = mount(DropdownMenu, {
      props: { label: 'Account' },
      slots: { default: '<p>Account details</p><button disabled>Unavailable</button>' },
      attachTo: document.body,
    })
    const trigger = wrapper.get('button[aria-controls]')
    await trigger.trigger('click')
    const panel = wrapper.get<HTMLElement>('.dropdown-content')
    panel.element.focus()
    await panel.trigger('click')
    await panel.get('p').trigger('click')
    await panel.get('button').trigger('click')
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('.dropdown-content').exists()).toBe(true)
    await panel.trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('.dropdown-content').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger.element)
    wrapper.unmount()
  })

  it.each(['a', 'button'])('closes when selecting nested content in a %s action', async (tag) => {
    const wrapper = mount(DropdownMenu, {
      props: { label: 'Account' },
      slots: {
        default: '<a href="#keys"><span>API keys</span></a><button><span>Sign out</span></button>',
      },
      attachTo: document.body,
    })
    const trigger = wrapper.get('button[aria-controls]')
    await trigger.trigger('click')
    await wrapper.get(`.dropdown-content ${tag} span`).trigger('click')
    expect(wrapper.find('.dropdown-content').exists()).toBe(false)
    expect(trigger.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger.element)
    wrapper.unmount()
  })
})
