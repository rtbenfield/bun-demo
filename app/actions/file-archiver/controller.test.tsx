import * as path from 'node:path'

import { expect } from 'remix/assert'
import { describe, it } from 'remix/test'

import { router } from '../../router.ts'
import { routes } from '../../routes.ts'

const ENCRYPTED_ZIP = path.join(import.meta.dir, '../../../test/fixtures/encrypted.zip')
const ENCRYPTED_ZIP_PASSWORD = 'bun-1.5'

function fileForm(format?: string): FormData {
  let body = new FormData()
  body.append('files', new File(['hello'], 'hello.txt'))
  body.append('files', new File(['world'], 'world.txt'))
  if (format) body.set('format', format)
  return body
}

function pack(body: FormData): Promise<Response> {
  return router.fetch('http://localhost' + routes.fileArchiver.action.href(), { method: 'POST', body })
}

async function extract(archive: Blob, name: string, password?: string): Promise<Response> {
  let body = new FormData()
  body.set('archive', new File([archive], name))
  if (password !== undefined) body.set('password', password)
  return router.fetch('http://localhost' + routes.fileArchiver.extract.href(), { method: 'POST', body })
}

async function entryNames(blob: Blob): Promise<string[]> {
  let entries = await new Bun.Archive(blob).files()
  return [...entries.keys()].sort()
}

describe('file archiver route', () => {
  it('renders the empty archiver page', async () => {
    let response = await router.fetch('http://localhost' + routes.fileArchiver.index.href())
    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('File Archiver')
    expect(html).toContain('Extract an archive')
  })

  it('rejects a submission with no files', async () => {
    let response = await pack(new FormData())

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Choose at least one file')
  })

  it('returns a deflate zip attachment by default', async () => {
    let response = await pack(fileForm())

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/zip')
    expect(response.headers.get('Content-Disposition')).toContain('archive.zip')

    let blob = await response.blob()
    expect(await blob.slice(0, 2).text()).toBe('PK')
    expect(await entryNames(blob)).toEqual(['hello.txt', 'world.txt'])
  })

  it('returns a zstd zip attachment when requested', async () => {
    let response = await pack(fileForm('zip-zstd'))

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/zip')

    let entries = await new Bun.Archive(await response.blob()).files()
    expect(await entries.get('hello.txt')?.text()).toBe('hello')
  })

  it('returns a plain tar attachment when requested', async () => {
    let response = await pack(fileForm('tar'))

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/x-tar')
    expect(response.headers.get('Content-Disposition')).toContain('archive.tar')

    let entries = await new Bun.Archive(await response.blob()).files()
    expect([...entries.keys()].sort()).toEqual(['hello.txt', 'world.txt'])
    expect(entries.get('hello.txt')?.size).toBe(5)
  })

  it('returns a gzipped tar archive when requested', async () => {
    let response = await pack(fileForm('tar.gz'))

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/gzip')
    expect(response.headers.get('Content-Disposition')).toContain('archive.tar.gz')
    expect(await entryNames(await response.blob())).toEqual(['hello.txt', 'world.txt'])
  })

  it('falls back to zip for an unknown format', async () => {
    let response = await pack(fileForm('rar'))

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe('application/zip')
  })
})

describe('file archiver extraction', () => {
  it('lists the files in a zip archive', async () => {
    let zip = await new Bun.Archive({ 'docs/readme.md': '# hi', 'a.txt': 'abc' }, { format: 'zip' }).blob()
    let response = await extract(zip, 'bundle.zip')

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('bundle.zip')
    expect(html).toContain('docs/readme.md')
    expect(html).toContain('a.txt')
    expect(html).toContain('2 files')
  })

  it('lists the files in a tar.gz archive', async () => {
    let tgz = await new Bun.Archive({ 'notes.txt': 'notes' }, { compress: 'gzip' }).blob()
    let response = await extract(tgz, 'notes.tar.gz')

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('notes.txt')
    expect(html).toContain('1 file ')
  })

  it('asks for a password for an encrypted zip', async () => {
    let response = await extract(Bun.file(ENCRYPTED_ZIP), 'encrypted.zip')

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('This zip archive is encrypted')
  })

  it('rejects the wrong password for an encrypted zip', async () => {
    let response = await extract(Bun.file(ENCRYPTED_ZIP), 'encrypted.zip', 'wrong')

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('The password does not match')
  })

  it('lists an encrypted zip with the right password', async () => {
    let response = await extract(Bun.file(ENCRYPTED_ZIP), 'encrypted.zip', ENCRYPTED_ZIP_PASSWORD)

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('secret.txt')
  })

  it('rejects a submission with no archive', async () => {
    let response = await router.fetch('http://localhost' + routes.fileArchiver.extract.href(), {
      method: 'POST',
      body: new FormData(),
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Choose an archive to extract')
  })

  it('rejects data that is not an archive', async () => {
    let response = await extract(new Blob(['plain text, not an archive']), 'notes.zip')

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Could not read the archive')
  })

  it('rejects an archive over the extraction size limit', async () => {
    let response = await extract(new Blob([new Uint8Array(256 * 1024 + 1)]), 'big.zip')

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('256 KB or smaller')
  })
})
