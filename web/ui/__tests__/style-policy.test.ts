import { describe, expect, it } from 'vite-plus/test'
import { checkStylePolicy } from '../../../tools/style-policy.ts'

const forbidden = 'no-outline-offset: The outline-offset property is forbidden.'

describe('no-outline-offset', () => {
  it('finds case-insensitive CSS declarations and allows selectors, comments and custom properties', () => {
    const css = `/* outline-offset: 2px */
.outline-offset:focus-visible {
  outline: 2px solid;
  OUTLINE-OFFSET /* folded name */ : 2px;
  --outline-offset: 3px;
}`
    expect(checkStylePolicy(css, 'styles.css')).toEqual([`styles.css:4:3: ${forbidden}`])
  })

  it('reads Less variables, nested rules and comments', () => {
    const less = `@offset: 2px;
// outline-offset: 2px;
.example {
  &:focus { outline: 2px solid; outline-offset: @offset; }
}`
    expect(checkStylePolicy(less, 'styles.less')).toEqual([`styles.less:4:33: ${forbidden}`])
  })

  it('reports original Vue locations for inline styles, bindings, scripts and style blocks', () => {
    const vue = `<template>
  <UiBox style="outline-offset: 2px" />
  <UiBox :style="{ outlineOffset: '2px' }" />
  <UiBox :style="'outline-offset: 2px'" />
  <UiBox :style="{ outline: '2px solid' }" />
  <UiBox v-bind="{ style: { outlineOffset: 0 } }" />
</template>
<script setup lang="ts">
const style = { outlineOffset: '2px' }
</script>
<style scoped>
  button { outline-offset: -2px }
</style>
<style lang="less">
  @offset: 2px;
  button { &:focus { outline-offset: @offset; } }
</style>`
    expect(checkStylePolicy(vue, 'Example.vue')).toEqual(
      ['2:17', '3:20', '4:19', '6:29', '9:17', '12:12', '16:22'].map(
        (position) => `Example.vue:${position}: ${forbidden}`,
      ),
    )
  })

  it('finds static script properties and CSSOM setters while ignoring text and dynamic keys', () => {
    const script = `
const style = { 'outline-offset': '2px', [outlineOffset]: value }
element.style.outlineOffset = '2px'
element.style['OUTLINE-OFFSET'] = '2px'
element.style.setProperty('outline-offset', '2px')
element.style['setProperty']('outline-offset', '2px')
element.style.outline = '2px solid'
const message = 'outline-offset: 2px'
element.style[outlineOffset] = message
`
    expect(checkStylePolicy(script, 'styles.ts')).toEqual(
      ['2:17', '3:15', '4:15', '5:27', '6:30'].map(
        (position) => `styles.ts:${position}: ${forbidden}`,
      ),
    )
  })
})
