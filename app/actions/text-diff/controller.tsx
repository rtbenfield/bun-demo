import { createController } from 'remix/router'

import { routes } from '../../routes.ts'
import { applyPatchTo, compareTexts, type CompareInput, parseGranularity } from './diff.ts'
import { DEFAULT_COMPARE_INPUT, TextDiffPage } from './page.tsx'

/**
 * Form submission turns every textarea newline into CRLF, so this restores LF.
 * Without it, every diffed line and every patch line would end in `\r`.
 */
function readText(form: FormData, name: string): string {
  let value = form.get(name)
  return typeof value === 'string' ? value.replaceAll('\r\n', '\n') : ''
}

export default createController(routes.textDiff, {
  actions: {
    index(context) {
      return context.render(<TextDiffPage compare={DEFAULT_COMPARE_INPUT} />)
    },
    async action(context) {
      let form = await context.request.formData()
      let compare: CompareInput = {
        original: readText(form, 'original'),
        changed: readText(form, 'changed'),
        granularity: parseGranularity(form.get('granularity')),
        ignoreCase: form.get('ignoreCase') === 'on',
        ignoreWhitespace: form.get('ignoreWhitespace') === 'on',
      }
      let result = compareTexts(compare)

      return context.render(<TextDiffPage compare={compare} compareResult={result} />, {
        status: 'error' in result ? 400 : 200,
      })
    },
    async apply(context) {
      let form = await context.request.formData()
      let apply = { source: readText(form, 'source'), patch: readText(form, 'patch') }
      let result = applyPatchTo(apply.source, apply.patch)

      return context.render(
        <TextDiffPage compare={DEFAULT_COMPARE_INPUT} apply={apply} applyResult={result} />,
        { status: 'error' in result ? 400 : 200 },
      )
    },
  },
})
