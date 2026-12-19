import type { Handle } from 'remix/component'
import { css } from 'remix/component'

import { routes } from '../../routes.ts'
import { Document } from '../document.tsx'
import {
  type ApplyResult,
  type CompareInput,
  type CompareResult,
  type Comparison,
  GRANULARITIES,
  type Granularity,
} from './diff.ts'

export const DEFAULT_COMPARE_INPUT: CompareInput = {
  original: 'const runtime = "node"\nconst port = 3000\nconsole.log(`Listening on ${port}`)\n',
  changed: 'const runtime = "bun"\nconst port = 3000\nconst host = "0.0.0.0"\nconsole.log(`Listening on ${host}:${port}`)\n',
  granularity: 'words',
  ignoreCase: false,
  ignoreWhitespace: false,
}

const TOKEN_NAMES: Record<Granularity, string> = {
  lines: 'lines',
  words: 'words',
  chars: 'characters',
}

export interface ApplyInput {
  source: string
  patch: string
}

export interface TextDiffPageProps {
  compare: CompareInput
  compareResult?: CompareResult
  apply?: ApplyInput
  applyResult?: ApplyResult
}

export function TextDiffPage(handle: Handle<TextDiffPageProps>) {
  return () => {
    let { compare, compareResult, apply = { source: '', patch: '' }, applyResult } = handle.props

    return (
      <Document title="Text Diff">
        <main mix={pageStyle}>
          <h1 mix={headingStyle}>Text Diff</h1>
          <p mix={introStyle}>
            Compare two texts by line, word, or character with <code>Bun.diff</code>, then create a
            unified patch and apply it to other text.
          </p>
          <form method="post" action={routes.textDiff.action.href()} mix={formStyle}>
            <h2 mix={sectionHeadingStyle}>Compare</h2>
            <div mix={columnsStyle}>
              <label mix={labelStyle}>
                Original
                <textarea name="original" rows={10} value={compare.original} spellcheck={false} mix={controlStyle} />
              </label>
              <label mix={labelStyle}>
                Changed
                <textarea name="changed" rows={10} value={compare.changed} spellcheck={false} mix={controlStyle} />
              </label>
            </div>
            <div mix={optionsStyle}>
              <label mix={labelStyle}>
                Compare by
                <select name="granularity" value={compare.granularity} mix={controlStyle}>
                  {GRANULARITIES.map((granularity) => (
                    <option key={granularity} value={granularity}>
                      {TOKEN_NAMES[granularity]}
                    </option>
                  ))}
                </select>
              </label>
              <label mix={checkboxLabelStyle}>
                <input type="checkbox" name="ignoreCase" checked={compare.ignoreCase} />
                Ignore case
              </label>
              <label mix={checkboxLabelStyle}>
                <input type="checkbox" name="ignoreWhitespace" checked={compare.ignoreWhitespace} />
                Ignore leading and trailing spaces (lines only)
              </label>
            </div>
            <button type="submit" mix={buttonStyle}>
              Compare texts
            </button>
          </form>
          {compareResult ? <CompareOutput result={compareResult} granularity={compare.granularity} /> : null}
          <form method="post" action={routes.textDiff.apply.href()} mix={formStyle}>
            <h2 mix={sectionHeadingStyle}>Apply a patch</h2>
            <label mix={labelStyle}>
              Source text
              <textarea name="source" rows={6} value={apply.source} spellcheck={false} mix={controlStyle} />
            </label>
            <label mix={labelStyle}>
              Unified diff
              <textarea
                name="patch"
                rows={8}
                value={apply.patch}
                spellcheck={false}
                placeholder={'--- original\n+++ changed\n@@ -1,1 +1,1 @@\n-old line\n+new line'}
                mix={controlStyle}
              />
            </label>
            <button type="submit" mix={buttonStyle}>
              Apply patch
            </button>
          </form>
          {applyResult ? <ApplyOutput result={applyResult} /> : null}
        </main>
      </Document>
    )
  }
}

function CompareOutput(handle: Handle<{ result: CompareResult; granularity: Granularity }>) {
  return () => {
    let { result, granularity } = handle.props
    if ('error' in result) return <p mix={errorCardStyle}>{result.error}</p>
    return <ComparisonView comparison={result.comparison} granularity={granularity} />
  }
}

function ComparisonView(handle: Handle<{ comparison: Comparison; granularity: Granularity }>) {
  return () => {
    let { comparison, granularity } = handle.props
    let { changes, added, removed, patch } = comparison
    let unit = TOKEN_NAMES[granularity]

    return (
      <section mix={resultsStyle}>
        <article mix={resultCardStyle}>
          <h2 mix={resultHeaderStyle}>CHANGES</h2>
          <p mix={summaryStyle}>
            <span mix={addedCountStyle}>+{added}</span> <span mix={removedCountStyle}>−{removed}</span>{' '}
            {unit}
          </p>
          <pre mix={preStyle}>
            {changes.map((change, index) => (
              <ChangeRun key={index} change={change} />
            ))}
          </pre>
        </article>
        <article mix={resultCardStyle}>
          <h2 mix={resultHeaderStyle}>UNIFIED PATCH</h2>
          {patch === '' ? (
            <p mix={summaryStyle}>The texts are identical.</p>
          ) : (
            <>
              <pre mix={preStyle}>{patch}</pre>
              <a
                href={`data:text/x-diff;charset=utf-8,${encodeURIComponent(patch)}`}
                download="changes.patch"
                mix={linkStyle}
              >
                Download changes.patch
              </a>
            </>
          )}
        </article>
      </section>
    )
  }
}

function ChangeRun(handle: Handle<{ change: Bun.diff.Change }>) {
  return () => {
    let { change } = handle.props
    if (change.added) return <ins mix={insStyle}>{change.value}</ins>
    if (change.removed) return <del mix={delStyle}>{change.value}</del>
    return <span>{change.value}</span>
  }
}

function ApplyOutput(handle: Handle<{ result: ApplyResult }>) {
  return () => {
    let { result } = handle.props
    if ('error' in result) return <p mix={errorCardStyle}>{result.error}</p>

    return (
      <section mix={resultsStyle}>
        <article mix={resultCardStyle}>
          <h2 mix={resultHeaderStyle}>PATCHED TEXT</h2>
          <pre mix={preStyle}>{result.output}</pre>
        </article>
      </section>
    )
  }
}

const FONT_STACK =
  "'JetBrains Mono', ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace"

const pageStyle = css({
  '--surface-0': '#dee2e6',
  '--surface-3': '#f0f4f7',
  '--surface-4': '#f7fbff',
  '--text-primary': '#313539',
  '--text-tertiary': '#94989c',
  '--brand-blue': '#2dacf9',
  '--added-bg': 'rgba(48, 164, 108, 0.22)',
  '--added-fg': '#18794e',
  '--removed-bg': 'rgba(229, 72, 77, 0.2)',
  '--removed-fg': '#cd2b31',
  '@media (prefers-color-scheme: dark)': {
    '--surface-0': '#1e2226',
    '--surface-3': '#313539',
    '--surface-4': '#363a3e',
    '--text-primary': '#dee2e6',
    '--text-tertiary': '#94989c',
    '--added-fg': '#4cc38a',
    '--removed-fg': '#ff6369',
  },
  margin: 0,
  padding: '48px 24px',
  minHeight: '100vh',
  background: 'var(--surface-0)',
  color: 'var(--text-primary)',
  fontFamily: FONT_STACK,
  fontSize: '14px',
  lineHeight: 1.5,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '16px',
  maxWidth: '820px',
  marginInline: 'auto',
  width: '100%',
  boxSizing: 'border-box',
})

const headingStyle = css({
  margin: '12px 0 0',
  fontSize: '14px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.1em',
})

const introStyle = css({
  margin: 0,
  color: 'var(--text-tertiary)',
  textAlign: 'center',
  maxWidth: '640px',
  '& code': { color: 'var(--text-primary)' },
})

const formStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  width: '100%',
  maxWidth: '640px',
  marginTop: '24px',
})

const sectionHeadingStyle = css({
  margin: 0,
  fontSize: '12px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: 'var(--text-tertiary)',
})

const columnsStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: '16px',
})

const optionsStyle = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'flex-end',
  gap: '16px',
})

const labelStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  fontWeight: 700,
  fontSize: '12px',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
})

const checkboxLabelStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  paddingBottom: '10px',
  fontSize: '12px',
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
  cursor: 'pointer',
  '& input': { accentColor: 'var(--brand-blue)', width: '16px', height: '16px' },
})

const controlStyle = css({
  fontFamily: FONT_STACK,
  fontSize: '13px',
  padding: '10px 12px',
  borderRadius: '10px',
  border: '1px solid transparent',
  background: 'var(--surface-4)',
  color: 'var(--text-primary)',
  resize: 'vertical',
  '&:focus-visible': { outline: 'none', borderColor: 'var(--brand-blue)' },
})

const buttonStyle = css({
  alignSelf: 'flex-start',
  fontFamily: FONT_STACK,
  fontSize: '13px',
  fontWeight: 700,
  padding: '10px 18px',
  borderRadius: '10px',
  border: 'none',
  cursor: 'pointer',
  background: 'var(--brand-blue)',
  color: '#ffffff',
  '&:hover': { filter: 'brightness(1.1)' },
})

const resultsStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '16px',
  width: '100%',
  maxWidth: '640px',
  marginTop: '16px',
})

const resultCardStyle = css({
  background: 'var(--surface-3)',
  borderRadius: '14px',
  padding: '16px',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
})

const resultHeaderStyle = css({
  margin: 0,
  fontSize: '12px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  color: 'var(--text-tertiary)',
})

const summaryStyle = css({
  margin: 0,
  fontSize: '13px',
})

const addedCountStyle = css({ color: 'var(--added-fg)', fontWeight: 700 })

const removedCountStyle = css({ color: 'var(--removed-fg)', fontWeight: 700 })

const preStyle = css({
  margin: 0,
  padding: '12px',
  borderRadius: '10px',
  background: 'var(--surface-4)',
  overflowX: 'auto',
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  fontSize: '12px',
})

const insStyle = css({
  textDecoration: 'none',
  background: 'var(--added-bg)',
  color: 'var(--added-fg)',
})

const delStyle = css({
  background: 'var(--removed-bg)',
  color: 'var(--removed-fg)',
})

const linkStyle = css({
  alignSelf: 'flex-start',
  fontSize: '12px',
  fontWeight: 700,
  color: 'var(--brand-blue)',
})

const errorCardStyle = css({
  width: '100%',
  maxWidth: '640px',
  boxSizing: 'border-box',
  margin: '16px 0 0',
  padding: '12px',
  borderRadius: '10px',
  background: 'var(--surface-4)',
  color: '#e5484d',
  fontSize: '12px',
})
