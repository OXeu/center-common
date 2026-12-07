import { parse } from '@vue/compiler-dom'
import { overridesDropdownPosition } from './dropdown.ts'
import { checkDialogTemplate, isDialog } from './dialog-template.ts'

function isSharedComponent(filename: string, ...names: string[]): boolean {
  const normalized = filename.replaceAll('\\', '/')
  return names.some(
    (name) =>
      normalized === `ui/${name}` ||
      normalized.endsWith(`/ui/${name}`) ||
      normalized === `web/ui/src/${name}` ||
      normalized.endsWith(`/web/ui/src/${name}`),
  )
}

export function checkTemplate(
  source: string,
  filename = '',
  feedback: (expression: string, field: boolean) => boolean = () => false,
): string[] {
  const errors: string[] = checkDialogTemplate(source)
  const emoji = /\p{Extended_Pictographic}/u
  /** @param {any} node @param {boolean} dialog */
  function walk(node: any, dialog: boolean = false, field: boolean = false) {
    if (node.type === 5 && feedback(node.content.content, field))
      errors.push('form-feedback-use-toast')
    if (node.type === 2 && emoji.test(node.content)) errors.push('inline-icon')
    if (node.type === 1) {
      const attrs = Object.fromEntries(
        node.props
          .filter((p: any) => p.type === 6)
          .map((p: any) => [p.name, p.value?.content ?? '']),
      )
      dialog ||= isDialog(node)
      const sharedComboboxInput =
        isSharedComponent(filename, 'DropdownSelect.vue') &&
        node.tag === 'input' &&
        attrs.type === 'text' &&
        attrs.role === 'combobox'
      if (
        [
          'input',
          'select',
          'textarea',
          'DropdownSelect',
          'dropdown-select',
          'CheckboxField',
          'checkbox-field',
        ].includes(node.tag) &&
        !dialog &&
        !sharedComboboxInput
      )
        errors.push('input-outside-dialog')
      const element = node.tag.toLowerCase()
      const dynamicTag = node.props.find((p: any) => p.arg?.content === 'is')?.exp?.content
      const input =
        element === 'input' ||
        element === 'component' ||
        attrs.is?.toLowerCase() === 'input' ||
        /^['"]input['"]$/iu.test(dynamicTag ?? '')
      const boundType = node.props.find((p: any) => p.arg?.content === 'type')
      const literalType = boundType?.exp?.content.match(/^(['"])([^'"]*)\1$/u)?.[2]
      const spread = node.props.some((p: any) => p.type === 7 && p.name === 'bind' && !p.arg)
      if (
        input &&
        (attrs.type?.toLowerCase() === 'checkbox' ||
          (boundType && (literalType === undefined || literalType.toLowerCase() === 'checkbox')) ||
          spread)
      )
        errors.push('no-native-checkbox: use CheckboxField instead')
      if (attrs.role === 'checkbox' && !isSharedComponent(filename, 'CheckboxField.vue'))
        errors.push('checkbox-use-shared-component')
      const classes = (attrs.class ?? '').split(/\s+/u)
      field ||= dialog && classes.includes('field')
      if (/^(?:Alert|Notification|FormFeedback|SubmitResult|SubmissionResult)$/iu.test(node.tag))
        errors.push('form-feedback-use-toast')
      if (
        /\b(?:form|submit|submission)-(?:error|success|result|feedback)\b/u.test(attrs.class ?? '')
      )
        errors.push('form-feedback-use-toast')
      const panel =
        classes.some((name: string) =>
          ['dropdown-panel', 'dropdown-content', 'dropdown-options'].includes(name),
        ) || ['listbox', 'menu'].includes(attrs.role)
      if (panel) {
        if (!isSharedComponent(filename, 'DropdownMenu.vue', 'DropdownSelect.vue'))
          errors.push('dropdown-use-shared-component')
        if (!classes.includes('dropdown-panel')) errors.push('dropdown-requires-overlay')
        if (
          overridesDropdownPosition(attrs.class ?? '') ||
          attrs.style !== undefined ||
          spread ||
          node.props.some(
            (p: any) =>
              p.type === 7 &&
              (p.arg?.content === 'class' ||
                (p.arg?.content === 'style' && p.exp?.content !== 'position')),
          )
        )
          errors.push('dropdown-no-position-override')
      }
      if (
        ['select', 'option', 'optgroup', 'selector'].includes(element) ||
        attrs.is?.toLowerCase() === 'select' ||
        /^['"]select['"]$/iu.test(dynamicTag ?? '')
      )
        errors.push('no-native-select: use DropdownSelect instead')
      if (node.tag === 'svg') errors.push('inline-icon')
      if (attrs['aria-live'] && attrs['aria-live'] !== 'off') errors.push('inline-message')
      if (
        ['alert', 'status', 'log', 'tooltip'].includes(attrs.role) &&
        !isSharedComponent(filename, 'ToastViewport.vue')
      )
        errors.push('inline-message')
      if (
        /\b(alert|notice|callout|tooltip|popover|inline-error|toast-container)\b/u.test(
          attrs.class ?? '',
        )
      )
        errors.push('inline-message')
      if (Object.keys(attrs).some((name) => /tooltip|popover|^data-toggle/u.test(name)))
        errors.push('inline-message')
      if (attrs.href?.startsWith('javascript:')) errors.push('unsafe-url')
      if (attrs.target === '_blank' && !attrs.rel?.split(' ').includes('noopener'))
        errors.push('unsafe-link')
      for (const prop of node.props.filter((p: any) => p.type === 7)) {
        if (!['on', 'model', 'for'].includes(prop.name) && feedback(prop.exp?.content ?? '', field))
          errors.push('form-feedback-use-toast')
        if ((prop.exp?.content.length ?? 0) > 50) errors.push('long-expression')
        if (prop.name === 'html') errors.push('unsafe-html')
        if (/document\.|innerHTML|outerHTML|insertAdjacentHTML/u.test(prop.exp?.content ?? ''))
          errors.push('raw-dom')
      }
      if (
        [
          'button',
          'Button',
          'a',
          'NavigationLink',
          'navigation-link',
          'RouterLink',
          'router-link',
        ].includes(node.tag) &&
        !node.children.length &&
        !attrs['aria-label'] &&
        !attrs['aria-labelledby'] &&
        !node.props.some((p: any) => ['aria-label', 'aria-labelledby'].includes(p.arg?.content))
      )
        errors.push('unnamed-control')
    }
    for (const child of node.children ?? []) walk(child, dialog, field)
  }
  walk(parse(source))
  return errors
}
