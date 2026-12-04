import { parseStyles } from '../parse-styles.ts'

export function checkButtonStyles(
  source: string,
  filename: string,
  shared: boolean,
  less = filename.endsWith('.less'),
): string[] {
  if (shared && filename === 'ui/theme.less') return []
  const errors: string[] = []
  const report = (line?: number) =>
    errors.push(
      `${filename}:${line ?? 1}: button-no-custom-style: button styles and tokens belong to center-common/ui/theme.less`,
    )
  const root = parseStyles(source, less, filename)
  root.walkRules((rule) => {
    if (
      /(?:^|[^\w-])button(?:$|[^\w-])|\.btn(?:[-\w]*)|\.tabs-trigger|\[role\s*[~|^$*]?=\s*['"]?button|\[class[^\]]*btn/iu.test(
        rule.selector,
      )
    )
      report(rule.source?.start?.line)
  })
  root.walkDecls((declaration) => {
    if (declaration.prop.startsWith('--button-')) report(declaration.source?.start?.line)
  })
  root.walkAtRules('apply', (rule) => {
    if (/\b(?:btn(?:-[\w-]+)?|tabs-trigger)\b/u.test(rule.params)) report(rule.source?.start?.line)
  })
  return [...new Set(errors)]
}
