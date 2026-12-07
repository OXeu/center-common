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

const accentForbidden =
  'no-rounded-left-border-accent: Left-border accent highlights on rounded elements are forbidden.'

describe('no-rounded-left-border-accent', () => {
  it('reports visible physical and logical accents on rounded CSS rules in source order', () => {
    const css = `.card {
  border-inline-start: 3px solid green;
  outline-offset: 2px;
  border-radius: 8px;
  BORDER-LEFT-COLOR: red;
}
.box {
  border-top-left-radius: 4px;
  border-left-width: 2px;
}
.panel {
  border-end-start-radius: var(--radius-md);
  border-inline-start-width: 2px;
}`
    expect(checkStylePolicy(css, 'styles.css')).toEqual([
      `styles.css:2:3: ${accentForbidden}`,
      `styles.css:3:3: ${forbidden}`,
      `styles.css:5:3: ${accentForbidden}`,
      `styles.css:9:3: ${accentForbidden}`,
      `styles.css:13:3: ${accentForbidden}`,
    ])
  })

  it('resolves nested Less rules, parent modifiers, selector lists and at-rules', () => {
    const less = `.mapping-result {
  li.mapping-step, .card {
    border-radius: @radius;
    border-left: 3px solid green;
    &[data-tone='success'] {
      border-inline-start-color: green;
    }
    &--error {
      border-left-color: red;
    }
    @media (min-width: 600px) {
      border-inline-start-width: 2px;
    }
    .child {
      border-left-width: 2px;
    }
  }
  .panel {
    border-start-start-radius: 4px;
    border-inline-start: 2px solid red;
  }
}`
    expect(checkStylePolicy(less, 'styles.less')).toEqual(
      ['4:5', '6:7', '9:7', '12:7', '20:5'].map(
        (position) => `styles.less:${position}: ${accentForbidden}`,
      ),
    )
  })

  it('finds cross-rule accents on base selectors and modifiers regardless of declaration order', () => {
    const css = `.mapping-result li.mapping-step[data-tone='success'] {
  border-inline-start-color: green;
}
.mapping-result li.mapping-step, .card { border-radius: var(--radius-md); }
.card--error {
  border-left: 3px solid red;
}
.card {
  border-left-width: 2px;
}
.card.selected {
  border-inline-start-width: 3px;
}
.cardinals { border-left-width: 2px; }
.card .child { border-left-width: 2px; }
.cardinal--notice { border-left: 3px solid red; }`
    expect(checkStylePolicy(css, 'styles.css')).toEqual(
      ['2:3', '6:3', '9:3', '12:3'].map((position) => `styles.css:${position}: ${accentForbidden}`),
    )
  })

  it('reports standalone status color overrides without requiring a local radius', () => {
    const css = `.step[data-tone='success'] {
  border-inline-start-color: green;
}
.step--error {
  border-left-color: red;
}
.step.is-warning {
  border-left-color: orange;
}
.step[data-status='pending'] {
  border-inline-start-color: blue;
}
.step[data-tone='neutral'] { border-left-color: transparent; }
.quote { border-left-color: gray; }`
    expect(checkStylePolicy(css, 'styles.css')).toEqual(
      ['2:3', '5:3', '8:3', '11:3'].map((position) => `styles.css:${position}: ${accentForbidden}`),
    )
  })

  it('reports original Vue locations for static attributes, bindings and style blocks', () => {
    const vue = `<template>
  <UiBox style="border-radius: 8px; border-left: 3px solid green" />
  <UiBox :style="{ borderRadius: '8px', borderLeft: '3px solid green' }" />
  <UiBox :style="'border-radius: 8px; border-inline-start: 3px solid green'" />
</template>
<style scoped>
  .card { border-radius: 8px; border-left-color: red; }
</style>
<style lang="less">
  .card {
    border-radius: 8px;
    &.active { border-inline-start-color: green; }
  }
</style>`
    expect(checkStylePolicy(vue, 'Example.vue')).toEqual(
      ['2:37', '3:41', '4:39', '7:31', '12:16'].map(
        (position) => `Example.vue:${position}: ${accentForbidden}`,
      ),
    )
  })

  it('checks each static TypeScript object independently, including quoted and computed keys', () => {
    const script = `const style = {
  borderRadius: 8,
  borderLeftWidth: 3,
  borderInlineStartColor: 'red',
}
const logical = {
  'border-bottom-left-radius': '4px',
  ['border-inline-start']: '3px solid green',
}
const nested = { style: { borderStartStartRadius: '8px', borderLeftColor: 'red' } }
const valid = { borderRadius: '8px', nested: { borderLeft: '3px solid green' } }
const dynamicKey = { borderRadius: '8px', [borderLeft]: '3px solid green' }`
    expect(checkStylePolicy(script, 'styles.ts')).toEqual(
      ['3:3', '4:3', '8:3', '10:58'].map((position) => `styles.ts:${position}: ${accentForbidden}`),
    )
  })

  it('allows typographic borders, uniform rounded borders and invisible accents', () => {
    const css = `.document-content blockquote { border-left-width: 2px; }
.card { border: 1px solid var(--color-border); border-radius: var(--radius-md); }
.disabled { border-radius: 8px; border-inline-start: none; }
.transparent { border-radius: 8px; border-left-color: transparent; }
.zero-width { border-radius: 8px; border-left: 0px solid red; }
.square { border-radius: 0; border-inline-start: 3px solid red; }
.square--other { border-radius: 0px 0px / 0 0; border-left-width: 2px; }
.square--none { border-radius: none; border-left: 3px solid red; }`
    expect(checkStylePolicy(css, 'styles.css')).toEqual([])
    expect(
      checkStylePolicy(
        `const styles = [
  { borderRadius: 0, borderLeft: '3px solid red' },
  { borderRadius: '8px', borderInlineStart: 'none' },
  { borderRadius: '8px', borderLeftWidth: 0 },
  { borderRadius: '8px', borderLeftColor: 'transparent' },
  { borderRadius: '8px', border: '1px solid gray' },
]`,
        'styles.ts',
      ),
    ).toEqual([])
  })
})
