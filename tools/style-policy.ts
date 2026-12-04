import { extname } from 'node:path'
import { NodeTypes, parse as parseTemplate, type TemplateChildNode } from '@vue/compiler-dom'
import { parse as parseVue } from '@vue/compiler-sfc'
import { CssSyntaxError } from 'postcss'
import { parseStyles } from './parse-styles.ts'
import ts from 'typescript'

const rule = 'no-outline-offset'
const message = 'The outline-offset property is forbidden.'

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
  const errors = new Map<number, string>()

  function stylesheet(content: string, start: number, less = false) {
    try {
      parseStyles(content, less, filename).walkDecls(/^outline-offset$/iu, (declaration) => {
        errors.set(start + (declaration.source?.start?.offset ?? 0), message)
      })
    } catch (error) {
      if (!(error instanceof CssSyntaxError)) throw error
      errors.set(start, error.reason)
    }
  }

  function script(content: string, start: number, inlineStyle = false) {
    const file = ts.createSourceFile('style.ts', content, ts.ScriptTarget.Latest, true)
    function check(node: ts.Node, computed = false) {
      if (isOutlineOffset(propertyName(node, computed)))
        errors.set(start + node.getStart(file), message)
    }
    function visit(node: ts.Node) {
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
    .map(([offset, reason]) => {
      const lines = source.slice(0, offset).split(/\r\n?|\n/u)
      return `${filename}:${lines.length}:${(lines.at(-1)?.length ?? 0) + 1}: ${rule}: ${reason}`
    })
}
