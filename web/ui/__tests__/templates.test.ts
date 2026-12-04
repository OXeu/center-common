import { readdirSync, readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vite-plus/test'
import { checkTemplate } from '../../../tools/oxlint/templates.ts'
import { checkDangerTemplate } from '../../../tools/oxlint/danger.ts'
import { checkDropdownStyles } from '../../../tools/oxlint/dropdown.ts'
import { checkIconLabels } from '../../../tools/oxlint/icon-labels.ts'
import { checkButtonTemplate } from '../../../tools/oxlint/button-template.ts'

it.each(['NavigationLink', 'navigation-link', 'RouterLink', 'router-link'])(
  'keeps link accessibility and icon label rules for %s',
  (component) => {
    expect(checkTemplate(`<${component} href="/projects" />`)).toContain('unnamed-control')
    expect(
      checkTemplate(`<${component} href="/projects" target="_blank">Projects</${component}>`),
    ).toContain('unsafe-link')
    expect(
      checkIconLabels(
        `<${component} href="/projects"><i class="ri-key-line" />A very long navigation label</${component}>`,
        '',
        { en: {} },
      ),
    ).toContain('icon-button-label-too-long:en:A very long navigation label')
  },
)

it('accepts a runtime account name next to an avatar', () => {
  const template = `
    <WorkspaceShell>
      <template #account>
        <DropdownMenu :label="identityLabel" :trigger-label="data.me.name" block>
          <template #trigger>
            <span class="user-avatar"><i class="ri-user-line" aria-hidden="true" /></span>
          </template>
          <Button href="/account" variant="ghost">Account</Button>
        </DropdownMenu>
      </template>
    </WorkspaceShell>`
  const filename = 'web/ui/src/PageHeader.vue'
  expect(checkTemplate(template, filename)).toEqual([])
  expect(checkIconLabels(template, '', { en: {}, zh: {} })).toEqual([])
  expect(checkButtonTemplate(template, filename, false, new Set(['Button']))).toEqual([])
})

describe('shared components obey the consumer UI contracts', () => {
  for (const file of readdirSync('ui').filter((name) => name.endsWith('.vue'))) {
    it(file, () => {
      const source = readFileSync(`ui/${file}`, 'utf8')
      const { descriptor } = parse(source)
      const template = descriptor.template?.content ?? ''
      const filename = `web/ui/src/${file}`
      expect(checkTemplate(template, filename)).toEqual([])
      expect(checkDangerTemplate(template, filename, {})).toEqual([])
      expect(checkIconLabels(template, descriptor.scriptSetup?.content ?? '', {})).toEqual([])
      expect(descriptor.styles.flatMap((style) => checkDropdownStyles(style.content))).toEqual([])
      expect(source.split('\n').filter((line) => line.trim()).length).toBeLessThanOrEqual(400)
    })
  }
})
