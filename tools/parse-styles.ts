import { parse as parseCss } from 'postcss'
import { parse as parseLess } from 'postcss-less'

export function parseStyles(source: string, less: boolean, filename?: string) {
  const parse = less ? parseLess : parseCss
  return parse(source, { from: filename })
}
