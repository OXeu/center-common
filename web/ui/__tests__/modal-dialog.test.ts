import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { parse } from 'postcss'
import { expect, it } from 'vite-plus/test'
import ModalDialog from '../../../ui/ModalDialog.vue'
import themeCss from '../../../ui/theme.less?inline'

it.each([
  { maxWidthClass: undefined, maxWidth: '28rem' },
  { maxWidthClass: 'max-w-sm', maxWidth: '24rem' },
  { maxWidthClass: 'max-w-md', maxWidth: '28rem' },
  { maxWidthClass: 'max-w-lg', maxWidth: '32rem' },
])('constrains modal width to $maxWidth with class $maxWidthClass', (options) => {
  const style = document.createElement('style')
  style.textContent = parse(themeCss)
    .nodes.flatMap((node) =>
      node.type === 'atrule' && node.name === 'layer' ? (node.nodes ?? []) : [node],
    )
    .join('\n')
  const modal = mount(ModalDialog, {
    props: { open: false, title: 'Confirm', maxWidthClass: options.maxWidthClass },
    global: { plugins: [createPinia()] },
    attachTo: document.body,
  })
  document.head.append(style)

  try {
    const { width, maxWidth } = getComputedStyle(modal.get('dialog').element)
    expect(width).toBe('calc(100% - 2rem)')
    expect(maxWidth).toBe(options.maxWidth)
  } finally {
    modal.unmount()
    style.remove()
  }
})
