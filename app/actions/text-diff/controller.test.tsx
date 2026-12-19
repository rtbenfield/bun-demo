import { expect } from 'remix/assert'
import { describe, it } from 'remix/test'

import { router } from '../../router.ts'
import { routes } from '../../routes.ts'
import { MAX_EDIT_LENGTH, MAX_TEXT_LENGTH } from './diff.ts'

function compare(fields: Record<string, string>): Promise<Response> {
  let body = new FormData()
  for (let [name, value] of Object.entries(fields)) body.set(name, value)
  return router.fetch('http://localhost' + routes.textDiff.action.href(), { method: 'POST', body })
}

function apply(source: string, patch: string): Promise<Response> {
  let body = new FormData()
  body.set('source', source)
  body.set('patch', patch)
  return router.fetch('http://localhost' + routes.textDiff.apply.href(), { method: 'POST', body })
}

describe('text diff route', () => {
  it('renders the page with a sample comparison', async () => {
    let response = await router.fetch('http://localhost' + routes.textDiff.index.href())

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('Text Diff')
    expect(html).toContain('const runtime')
  })

  it('marks added and removed lines and builds a unified patch', async () => {
    let response = await compare({ original: 'a\nb\n', changed: 'a\nc\n', granularity: 'lines' })

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('>b\n</del>')
    expect(html).toContain('>c\n</ins>')
    expect(html).toContain('+1</span>')
    expect(html).toContain('−1</span>')
    expect(html).toContain('@@ -1,2 +1,2 @@')
    expect(html).toContain('download="changes.patch"')
  })

  it('compares word by word', async () => {
    let response = await compare({ original: 'hello big world', changed: 'hello small world', granularity: 'words' })

    let html = await response.text()
    expect(html).toContain('>big</del>')
    expect(html).toContain('>small</ins>')
    expect(html).toContain('words')
  })

  it('ignores case when asked', async () => {
    let response = await compare({ original: 'Hello', changed: 'hello', granularity: 'chars', ignoreCase: 'on' })

    let html = await response.text()
    expect(html).not.toContain('</ins>')
    expect(html).not.toContain('</del>')
  })

  it('reports identical texts', async () => {
    let response = await compare({ original: 'same\n', changed: 'same\n' })

    expect(await response.text()).toContain('The texts are identical.')
  })

  it('rejects texts over the length limit', async () => {
    let response = await compare({ original: 'x'.repeat(MAX_TEXT_LENGTH + 1), changed: '' })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('The original text must be')
  })

  it('stops when the texts differ by too many edits', async () => {
    let lines = (prefix: string) => Array.from({ length: MAX_EDIT_LENGTH }, (_, i) => `${prefix}${i}`).join('\n')
    let response = await compare({ original: lines('a'), changed: lines('b'), granularity: 'lines' })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain(`more than ${MAX_EDIT_LENGTH} edits`)
  })
})

describe('text diff patch application', () => {
  const PATCH = '--- original\n+++ changed\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n'

  it('applies a unified diff', async () => {
    let response = await apply('a\nb\n', PATCH)

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('PATCHED TEXT')
    expect(html).toContain('a\nc\n')
  })

  it('reports a patch that does not match the source', async () => {
    let response = await apply('x\ny\n', PATCH)

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('The patch does not match the source text.')
  })

  it('reports text that is not a unified diff', async () => {
    let response = await apply('a\n', 'not a patch')

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('The patch is not a valid unified diff.')
  })

  it('asks for a patch when none is given', async () => {
    let response = await apply('a\n', '  ')

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Paste a unified diff to apply.')
  })
})
