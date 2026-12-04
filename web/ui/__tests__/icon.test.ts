import { mount } from '@vue/test-utils'
import { expect, it } from 'vite-plus/test'
import ExtraIcon from '~icons/ri/heart-line'
import Icon from '../../../ui/Icon.vue'
import { iconComponents } from '../../../ui/icons.ts'

it('renders the same decorative SVG for both icon name formats', async () => {
  const icon = mount(Icon, { props: { name: 'ri-check-line' } })
  const svg = icon.get('svg')
  expect(svg.attributes('aria-hidden')).toBe('true')
  expect(svg.attributes('focusable')).toBe('false')
  const path = svg.get('path').attributes('d')
  expect(path).toBeTruthy()

  await icon.setProps({ name: 'check-line' })
  expect(icon.get('svg path').attributes('d')).toBe(path)
  await icon.setProps({ name: 'missing-icon' })
  expect(icon.find('svg').exists()).toBe(false)
})

it('uses application-provided icons alongside the built-in registry', async () => {
  const icon = mount(Icon, {
    props: { name: 'ri-heart-line' },
    global: { provide: { [iconComponents]: { 'heart-line': ExtraIcon } } },
  })
  const heart = icon.get('svg path').attributes('d')
  await icon.setProps({ name: 'check-line' })
  expect(icon.get('svg path').attributes('d')).not.toBe(heart)
})
