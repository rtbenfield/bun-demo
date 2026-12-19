import os from 'node:os'

import type { Handle, RemixNode } from 'remix/component'
import { css } from 'remix/component'

import { entryHref, entryPreloads } from '../assets.ts'

export interface DocumentProps {
  children?: RemixNode
  head?: RemixNode
  title?: string
}

const DEFAULT_TITLE = readAppDisplayName('Bun%20Demo')

export function Document(handle: Handle<DocumentProps>) {
  return () => {
    let { children, head, title = DEFAULT_TITLE } = handle.props

    return (
      <html lang="en">
        <head>
          <meta charSet="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <meta name="color-scheme" content="light dark" />
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <title>{title}</title>
          {head}
          {entryPreloads.map((href) => (
            <link key={href} rel="modulepreload" href={href} />
          ))}
          <script type="module" src={entryHref}></script>
        </head>
        <body mix={css({ margin: 0 })}>
          {children}
          <RuntimeFooter />
        </body>
      </html>
    )
  }
}

/**
 * Reports the machine's CPUs and memory next to what the process may use.
 * The machine values come from the kernel, so they show the VM allocation.
 * The usable values apply cgroup quotas and CPU affinity, so a gap between the two
 * shows a limit inside the VM. Both are fixed for the process lifetime, so they are read once.
 */
const COMPUTE_RESOURCES = describeComputeResources()

function describeComputeResources(): string {
  let totalMemory = os.totalmem()
  let memoryLimit = process.constrainedMemory()
  let usableMemory = memoryLimit > 0 ? Math.min(memoryLimit, totalMemory) : totalMemory

  return (
    `${os.cpus().length} vCPU (${os.availableParallelism()} usable) · ` +
    `${formatGibibytes(totalMemory)} RAM (${formatGibibytes(usableMemory)} usable)`
  )
}

function formatGibibytes(bytes: number): string {
  return `${(bytes / 1024 ** 3).toFixed(1)} GiB`
}

/**
 * Identifies the Bun build, host, and compute allocation serving the page,
 * so a deployed release can be matched to its runtime and instance.
 * The host name is read on every render rather than once, because an instance
 * restored from a shared snapshot would otherwise report the snapshot's host.
 */
function RuntimeFooter() {
  return () => (
    <footer
      mix={css({
        padding: '16px 24px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '12px',
        textAlign: 'center',
        color: '#94989c',
      })}
    >
      Bun {Bun.version} · revision {Bun.revision} · host {os.hostname()} · {COMPUTE_RESOURCES}
    </footer>
  )
}

function readAppDisplayName(value: string): string {
  return value.startsWith('%%') ? 'Remix App' : decodeURIComponent(value)
}
