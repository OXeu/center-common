import { extname } from 'node:path'
import { NodeTypes, parse as parseTemplate, type TemplateChildNode } from '@vue/compiler-dom'
import { parse as parseVue } from '@vue/compiler-sfc'
import { CssSyntaxError, list, type Container, type Document, type Rule } from 'postcss'
import { parseStyles } from './parse-styles.ts'
import ts from 'typescript'

const rule = 'no-outline-offset'
const message = 'The outline-offset property is forbidden.'
const accentRule = 'no-rounded-left-border-accent'
const accentMessage = 'Left-border accent highlights on rounded elements are forbidden.'
const radiusProperty =
  /^(?:border-radius|border-(?:top-left|bottom-left|start-start|end-start)-radius)$/u
const accentProperty = /^border-(?:left|inline-start)(?:-width|-color)?$/u
const zeroValue = /^[+-]?(?:0+(?:\.0*)?|\.0+)(?:[a-z]+|%)?$/iu
const modifierSuffix = /^(?:--[\w-]+|[.#][\w-]+|\[[^\]]+\]|:[\w-]+(?:\([^)]*\))?)*$/u
const statusModifier =
  /\[(?:data-tone|data-status)\s*=|\.(?:[\w-]*-)?(?:success|error|warning|danger|info|loading|pending|failed|failure|active|disabled)(?![\w-])/u

function cssProperty(name: string | undefined): string {
  if (!name) return ''
  return name.includes('-')
    ? name.toLowerCase()
    : name.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)
}

function hasRadius(value: string): boolean {
  return list
    .space(value.toLowerCase().replaceAll('/', ' '))
    .some((part) => part !== 'none' && !zeroValue.test(part))
}

function hasVisibleAccent(value: string): boolean {
  const parts = list.space(value.toLowerCase())
  return (
    parts.length > 0 &&
    !parts.some((part) => ['none', 'transparent', 'hidden'].includes(part) || zeroValue.test(part))
  )
}

function resolvedSelectors(container: Container | Document | undefined): string[] {
  if (!container) return []
  const parents = resolvedSelectors(container.parent)
  if (container.type !== 'rule') return parents
  const selectors = list.comma((container as Rule).selector)
  return (
    parents.length
      ? parents.flatMap((parent) =>
          selectors.map((selector) =>
            selector.includes('&') ? selector.replaceAll('&', parent) : `${parent} ${selector}`,
          ),
        )
      : selectors
  ).map((selector) =>
    list
      .space(selector)
      .join(' ')
      .replace(/\s*([>+~])\s*/gu, '$1'),
  )
}

function isSelectorModifier(selector: string, base: string): boolean {
  return selector.startsWith(base) && modifierSuffix.test(selector.slice(base.length))
}

function propertyName(node: ts.Node, computed: boolean): string | undefined {
  if (ts.isComputedPropertyName(node)) return propertyName(node.expression, true)
  if (ts.isStringLiteralLike(node) || (!computed && ts.isIdentifier(node))) return node.text
  return undefined
}

function isOutlineOffset(name: string | undefined): boolean {
  return name === 'outlineOffset' || name?.toLowerCase() === 'outline-offset'
}

/** Checks stylesheet declarations and static style properties in Vue and TypeScript sources. */
export function checkStylePolicy(source: string, filename: string): string[] {
  const errors = new Map<number, { rule: string; reason: string }>()

  function report(offset: number, reason: string, ruleName = rule) {
    errors.set(offset, { rule: ruleName, reason })
  }

  function reportAccent(offset: number) {
    report(offset, accentMessage, accentRule)
  }

  function stylesheet(content: string, start: number, less = false) {
    try {
      const root = parseStyles(content, less, filename)
      root.walkDecls(/^outline-offset$/iu, (declaration) => {
        report(start + (declaration.source?.start?.offset ?? 0), message)
      })
      const rounded = new Set<Container>()
      const roundedSelectors = new Set<string>()
      root.walkDecls((declaration) => {
        if (
          !declaration.parent ||
          !radiusProperty.test(declaration.prop.toLowerCase()) ||
          !hasRadius(declaration.value)
        )
          return
        rounded.add(declaration.parent)
        for (const selector of resolvedSelectors(declaration.parent)) roundedSelectors.add(selector)
      })
      root.walkDecls((declaration) => {
        const property = declaration.prop.toLowerCase()
        if (!accentProperty.test(property) || !hasVisibleAccent(declaration.value)) return
        const selectors = resolvedSelectors(declaration.parent)
        if (
          (declaration.parent && rounded.has(declaration.parent)) ||
          selectors.some(
            (selector) =>
              [...roundedSelectors].some((base) => isSelectorModifier(selector, base)) ||
              (property.endsWith('-color') && statusModifier.test(selector)),
          )
        )
          reportAccent(start + (declaration.source?.start?.offset ?? 0))
      })
    } catch (error) {
      if (!(error instanceof CssSyntaxError)) throw error
      report(start, error.reason)
    }
  }

  function script(content: string, start: number, inlineStyle = false) {
    const file = ts.createSourceFile('style.ts', content, ts.ScriptTarget.Latest, true)
    function check(node: ts.Node, computed = false) {
      if (isOutlineOffset(propertyName(node, computed)))
        report(start + node.getStart(file), message)
    }
    function visit(node: ts.Node) {
      if (ts.isObjectLiteralExpression(node)) {
        const properties = node.properties.filter(ts.isPropertyAssignment).map((property) => {
          const value = property.initializer
          return {
            name: cssProperty(propertyName(property.name, false)),
            value:
              ts.isStringLiteralLike(value) || ts.isNumericLiteral(value)
                ? value.text
                : value.getText(file),
            offset: start + property.name.getStart(file),
          }
        })
        if (properties.some(({ name, value }) => radiusProperty.test(name) && hasRadius(value))) {
          for (const { name, value, offset } of properties)
            if (accentProperty.test(name) && hasVisibleAccent(value)) reportAccent(offset)
        }
      }
      if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) check(node.name)
      if (ts.isPropertyAccessExpression(node)) check(node.name)
      if (ts.isElementAccessExpression(node)) check(node.argumentExpression, true)
      if (ts.isCallExpression(node) && node.arguments.length) {
        const callee = node.expression
        const method = ts.isPropertyAccessExpression(callee)
          ? callee.name.text
          : ts.isElementAccessExpression(callee)
            ? propertyName(callee.argumentExpression, true)
            : undefined
        if (method === 'setProperty') check(node.arguments[0], true)
      }
      ts.forEachChild(node, visit)
    }
    visit(file)

    const statement = file.statements[0]
    if (inlineStyle && statement && ts.isExpressionStatement(statement)) {
      let value = statement.expression
      while (ts.isParenthesizedExpression(value)) value = value.expression
      if (ts.isStringLiteralLike(value)) stylesheet(value.text, start + value.getStart(file) + 1)
    }
  }

  function template(content: string, start: number) {
    function visit(node: TemplateChildNode) {
      if (node.type !== NodeTypes.ELEMENT) return
      for (const prop of node.props) {
        if (prop.type === NodeTypes.ATTRIBUTE && prop.name === 'style' && prop.value) {
          const value = prop.value
          const quoted = /^['"]/u.test(value.loc.source)
          stylesheet(value.content, start + value.loc.start.offset + Number(quoted))
        }
        if (
          prop.type === NodeTypes.DIRECTIVE &&
          !['for', 'slot'].includes(prop.name) &&
          prop.exp?.type === NodeTypes.SIMPLE_EXPRESSION
        ) {
          const { content, loc } = prop.exp
          const offset = start + loc.start.offset
          const isStyle =
            prop.name === 'bind' &&
            prop.arg?.type === NodeTypes.SIMPLE_EXPRESSION &&
            prop.arg.isStatic &&
            prop.arg.content === 'style'
          if (prop.name === 'on') script(content, offset)
          else script(`(${content})`, offset - 1, isStyle)
        }
      }
      node.children.forEach(visit)
    }
    parseTemplate(content, { onError() {} }).children.forEach(visit)
  }

  const extension = extname(filename).toLowerCase()
  if (extension === '.css' || extension === '.less') stylesheet(source, 0, extension === '.less')
  if (extension === '.ts') script(source, 0)
  if (extension === '.vue') {
    const { descriptor } = parseVue(source, { filename })
    for (const block of descriptor.styles)
      stylesheet(block.content, block.loc.start.offset, block.lang === 'less')
    for (const block of [descriptor.script, descriptor.scriptSetup])
      if (block) script(block.content, block.loc.start.offset)
    if (descriptor.template)
      template(descriptor.template.content, descriptor.template.loc.start.offset)
  }

  return [...errors.entries()]
    .sort(([a], [b]) => a - b)
    .map(([offset, { rule, reason }]) => {
      const lines = source.slice(0, offset).split(/\r\n?|\n/u)
      return `${filename}:${lines.length}:${(lines.at(-1)?.length ?? 0) + 1}: ${rule}: ${reason}`
    })
}
