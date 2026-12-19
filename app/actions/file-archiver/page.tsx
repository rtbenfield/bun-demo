import type { Handle } from 'remix/component'
import { css } from 'remix/component'

import { routes } from '../../routes.ts'
import { Document } from '../document.tsx'
import {
  type ArchiveListing,
  DEFAULT_PACK_FORMAT,
  formatBytes,
  MAX_EXTRACT_BYTES,
  PACK_FORMATS,
  type PackFormat,
} from './archive.ts'

export interface FileArchiverPageProps {
  format?: PackFormat
  packError?: string
  extractError?: string
  listing?: ArchiveListing
}

const PACK_FORMAT_KEYS = Object.keys(PACK_FORMATS) as PackFormat[]

export function FileArchiverPage(handle: Handle<FileArchiverPageProps>) {
  return () => {
    let { format = DEFAULT_PACK_FORMAT, packError, extractError, listing } = handle.props

    return (
      <Document title="File Archiver">
        <main mix={pageStyle}>
          <h1 mix={headingStyle}>File Archiver</h1>
          <p mix={introStyle}>
            Pack files into a zip, tar, or tar.gz archive, or list what is inside one, with{' '}
            <code>Bun.Archive</code>. Everything runs in-process with Bun's native archiver.
          </p>
          {/* data-rmx-document opts out of frame navigation so the browser
              handles the attachment response as a download. */}
          <form
            method="post"
            action={routes.fileArchiver.action.href()}
            encType="multipart/form-data"
            data-rmx-document
            mix={formStyle}
          >
            <h2 mix={sectionHeadingStyle}>Create an archive</h2>
            <label mix={labelStyle}>
              Files
              <input type="file" name="files" multiple mix={controlStyle} />
            </label>
            <label mix={labelStyle}>
              Format
              <select name="format" value={format} mix={controlStyle}>
                {PACK_FORMAT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {PACK_FORMATS[key].label}
                  </option>
                ))}
              </select>
            </label>
            <p mix={hintStyle}>Many zip tools cannot open zstd-compressed entries yet.</p>
            {packError ? <p mix={errorStyle}>{packError}</p> : null}
            <button type="submit" mix={buttonStyle}>
              Create archive
            </button>
          </form>
          <form
            method="post"
            action={routes.fileArchiver.extract.href()}
            encType="multipart/form-data"
            mix={formStyle}
          >
            <h2 mix={sectionHeadingStyle}>Extract an archive</h2>
            <label mix={labelStyle}>
              Archive
              <input type="file" name="archive" accept=".zip,.tar,.tar.gz,.tgz" mix={controlStyle} />
            </label>
            <label mix={labelStyle}>
              Zip password (optional)
              <input type="password" name="password" autocomplete="off" mix={controlStyle} />
            </label>
            <p mix={hintStyle}>
              Bun detects the format. Encrypted zips (ZipCrypto and WinZip AES) need a password.
              Archives must be {MAX_EXTRACT_BYTES / 1024} KB or smaller.
            </p>
            {extractError ? <p mix={errorStyle}>{extractError}</p> : null}
            <button type="submit" mix={buttonStyle}>
              List contents
            </button>
          </form>
          {listing ? <Listing listing={listing} /> : null}
        </main>
      </Document>
    )
  }
}

function Listing(handle: Handle<{ listing: ArchiveListing }>) {
  return () => {
    let { name, archiveBytes, totalBytes, entries } = handle.props.listing

    return (
      <article mix={resultCardStyle}>
        <h2 mix={resultHeaderStyle}>{name}</h2>
        <p mix={summaryStyle}>
          {entries.length} {entries.length === 1 ? 'file' : 'files'} · {formatBytes(totalBytes)}{' '}
          extracted from {formatBytes(archiveBytes)}
        </p>
        {entries.length > 0 ? (
          <ul mix={entryListStyle}>
            {entries.map((entry) => (
              <li key={entry.path} mix={entryRowStyle}>
                <span mix={entryPathStyle}>{entry.path}</span>
                <span mix={entrySizeStyle}>{formatBytes(entry.size)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p mix={hintStyle}>The archive holds no regular files.</p>
        )}
      </article>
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
  '@media (prefers-color-scheme: dark)': {
    '--surface-0': '#1e2226',
    '--surface-3': '#313539',
    '--surface-4': '#363a3e',
    '--text-primary': '#dee2e6',
    '--text-tertiary': '#94989c',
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

const labelStyle = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  fontWeight: 700,
  fontSize: '12px',
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
})

const sectionHeadingStyle = css({
  margin: 0,
  fontSize: '12px',
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: 'var(--text-tertiary)',
})

const hintStyle = css({
  margin: 0,
  fontSize: '12px',
  color: 'var(--text-tertiary)',
})

const resultCardStyle = css({
  width: '100%',
  maxWidth: '640px',
  boxSizing: 'border-box',
  marginTop: '16px',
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
  wordBreak: 'break-all',
})

const summaryStyle = css({
  margin: 0,
  fontSize: '13px',
})

const entryListStyle = css({
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'flex',
  flexDirection: 'column',
})

const entryRowStyle = css({
  display: 'flex',
  gap: '12px',
  alignItems: 'baseline',
  justifyContent: 'space-between',
  padding: '8px 12px',
  borderRadius: '8px',
  '&:nth-child(odd)': { background: 'var(--surface-4)' },
})

const entryPathStyle = css({
  fontSize: '13px',
  wordBreak: 'break-all',
})

const entrySizeStyle = css({
  flexShrink: 0,
  fontSize: '11px',
  color: 'var(--text-tertiary)',
  whiteSpace: 'nowrap',
})

const controlStyle = css({
  fontFamily: FONT_STACK,
  fontSize: '13px',
  padding: '10px 12px',
  borderRadius: '10px',
  border: '1px solid transparent',
  background: 'var(--surface-4)',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  '&:focus-visible': { outline: 'none', borderColor: 'var(--brand-blue)' },
  '&::file-selector-button': {
    fontFamily: 'inherit',
    fontSize: '12px',
    padding: '6px 12px',
    marginRight: '12px',
    borderRadius: '8px',
    border: 'none',
    cursor: 'pointer',
    background: 'var(--brand-blue)',
    color: '#ffffff',
  },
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

const errorStyle = css({
  margin: 0,
  padding: '12px',
  borderRadius: '10px',
  background: 'var(--surface-4)',
  color: '#e5484d',
  fontSize: '12px',
})
