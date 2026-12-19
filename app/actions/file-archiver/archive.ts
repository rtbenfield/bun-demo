export const MAX_FILE_BYTES = 2 * 1024 * 1024
export const MAX_TOTAL_BYTES = 10 * 1024 * 1024
export const MAX_FILES = 20

/**
 * `Bun.Archive` holds every extracted file in memory. It rejects archives that
 * expand to more than 1,032 times their size, so this cap bounds one
 * extraction at about 258 MiB.
 */
export const MAX_EXTRACT_BYTES = 256 * 1024

interface PackFormatSpec {
  label: string
  filename: string
  contentType: string
  options?: Bun.ArchiveOptions | Bun.ZipArchiveOptions
}

export const PACK_FORMATS = {
  zip: {
    label: 'zip (deflate)',
    filename: 'archive.zip',
    contentType: 'application/zip',
    options: { format: 'zip', compress: 'deflate' },
  },
  'zip-zstd': {
    label: 'zip (zstd)',
    filename: 'archive.zip',
    contentType: 'application/zip',
    options: { format: 'zip', compress: 'zstd' },
  },
  'tar.gz': {
    label: 'tar.gz',
    filename: 'archive.tar.gz',
    contentType: 'application/gzip',
    options: { compress: 'gzip' },
  },
  tar: {
    label: 'tar',
    filename: 'archive.tar',
    contentType: 'application/x-tar',
  },
} satisfies Record<string, PackFormatSpec>

export type PackFormat = keyof typeof PACK_FORMATS

export const DEFAULT_PACK_FORMAT: PackFormat = 'zip'

export function parsePackFormat(value: FormDataEntryValue | null): PackFormat {
  return typeof value === 'string' && Object.hasOwn(PACK_FORMATS, value)
    ? (value as PackFormat)
    : DEFAULT_PACK_FORMAT
}

export interface CollectedFiles {
  files: File[]
  error?: string
}

export function collectFiles(form: FormData): CollectedFiles {
  let submitted = form.getAll('files').filter((entry): entry is File => entry instanceof File)
  let files = submitted.filter((file) => file.size > 0)

  if (files.length === 0) {
    return { files: [], error: 'Choose at least one file to archive.' }
  }
  if (files.length > MAX_FILES) {
    return { files: [], error: `Archive at most ${MAX_FILES} files at a time.` }
  }
  for (let file of files) {
    if (file.size > MAX_FILE_BYTES) {
      return { files: [], error: `"${file.name}" is larger than ${MAX_FILE_BYTES / (1024 * 1024)} MB.` }
    }
  }
  let total = files.reduce((sum, file) => sum + file.size, 0)
  if (total > MAX_TOTAL_BYTES) {
    return { files: [], error: `Total upload must be ${MAX_TOTAL_BYTES / (1024 * 1024)} MB or smaller.` }
  }

  return { files }
}

export interface ArchiveResult {
  blob: Blob
  filename: string
  contentType: string
}

export async function createArchive(files: File[], format: PackFormat): Promise<ArchiveResult> {
  // Duplicate basenames would silently overwrite each other in the object form
  // of `new Bun.Archive`, so namespace entries by their upload order.
  let data: Bun.ArchiveInput = {}
  let seen = new Map<string, number>()
  for (let file of files) {
    let count = seen.get(file.name) ?? 0
    seen.set(file.name, count + 1)
    data[count === 0 ? file.name : `${file.name}.${count}`] = file
  }

  let spec: PackFormatSpec = PACK_FORMATS[format]
  let blob = await new Bun.Archive(data, spec.options).blob()
  return { blob, filename: spec.filename, contentType: spec.contentType }
}

export interface ArchiveEntry {
  path: string
  size: number
}

export interface ArchiveListing {
  name: string
  archiveBytes: number
  totalBytes: number
  entries: ArchiveEntry[]
}

export type ListingResult = { listing: ArchiveListing } | { error: string }

const READ_ERROR_MESSAGES: Record<string, string> = {
  ERR_ZIP_MISSING_PASSWORD: 'This zip archive is encrypted. Enter its password.',
  ERR_ZIP_INVALID_PASSWORD: 'The password does not match this zip archive.',
}

/**
 * Lists the regular files in an uploaded tar, tar.gz, or zip archive.
 * `Bun.Archive` detects the format and decrypts ZipCrypto and WinZip AES
 * entries when given a password.
 */
export async function listArchive(upload: FormDataEntryValue | null, password: string): Promise<ListingResult> {
  if (!(upload instanceof File) || upload.size === 0) {
    return { error: 'Choose an archive to extract.' }
  }
  if (upload.size > MAX_EXTRACT_BYTES) {
    return { error: `Archives to extract must be ${MAX_EXTRACT_BYTES / 1024} KB or smaller.` }
  }

  try {
    let archive = new Bun.Archive(upload, password ? { password } : undefined)
    let files = await archive.files()
    let entries = [...files].map(([path, file]) => ({ path, size: file.size }))
    entries.sort((a, b) => a.path.localeCompare(b.path))
    let totalBytes = entries.reduce((sum, entry) => sum + entry.size, 0)
    return { listing: { name: upload.name, archiveBytes: upload.size, totalBytes, entries } }
  } catch (error) {
    return { error: describeReadError(error) }
  }
}

function describeReadError(error: unknown): string {
  if (!(error instanceof Error)) return `Could not read the archive: ${String(error)}`
  let code = (error as Error & { code?: unknown }).code
  let known = typeof code === 'string' ? READ_ERROR_MESSAGES[code] : undefined
  return known ?? `Could not read the archive: ${error.message}`
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
