/** Caps each text field so one request cannot pin the CPU on a huge diff. */
export const MAX_TEXT_LENGTH = 50_000

/**
 * `Bun.diff` returns `undefined` once a diff adds and removes more tokens than
 * this, which bounds the work for two very different inputs.
 */
export const MAX_EDIT_LENGTH = 5_000

export const GRANULARITIES = ['lines', 'words', 'chars'] as const

export type Granularity = (typeof GRANULARITIES)[number]

export function parseGranularity(value: FormDataEntryValue | null): Granularity {
  return GRANULARITIES.find((granularity) => granularity === value) ?? 'lines'
}

export interface CompareInput {
  original: string
  changed: string
  granularity: Granularity
  ignoreCase: boolean
  ignoreWhitespace: boolean
}

export interface Comparison {
  changes: Bun.diff.Change[]
  added: number
  removed: number
  patch: string
}

export type CompareResult = { comparison: Comparison } | { error: string }

type Differ = (original: string, changed: string, options: Bun.diff.LinesOptions) => Bun.diff.Change[] | undefined

// `ignoreWhitespace` is a line option only. Word and character diffs ignore it.
const DIFFERS: Record<Granularity, Differ> = {
  lines: Bun.diff.lines,
  words: Bun.diff.words,
  chars: Bun.diff.chars,
}

/**
 * Compares two texts at the chosen granularity, and always builds a line-based
 * unified patch, because patches only describe whole lines.
 */
export function compareTexts(input: CompareInput): CompareResult {
  let tooLong = findTooLong({ original: input.original, changed: input.changed })
  if (tooLong) return { error: tooLong }

  let options: Bun.diff.LinesOptions = {
    ignoreCase: input.ignoreCase,
    ignoreWhitespace: input.ignoreWhitespace,
    maxEditLength: MAX_EDIT_LENGTH,
  }
  let changes = DIFFERS[input.granularity](input.original, input.changed, options)
  let patch = Bun.diff.createPatch(input.original, input.changed, {
    ...options,
    oldFileName: 'original',
    newFileName: 'changed',
  })

  if (changes === undefined || patch === undefined) {
    return { error: `The texts differ by more than ${MAX_EDIT_LENGTH} edits. Compare smaller texts.` }
  }

  return {
    comparison: {
      changes,
      added: countTokens(changes, (change) => change.added),
      removed: countTokens(changes, (change) => change.removed),
      patch,
    },
  }
}

export type ApplyResult = { output: string } | { error: string }

/** Applies a unified diff for one file to `source`. */
export function applyPatchTo(source: string, patch: string): ApplyResult {
  let tooLong = findTooLong({ source, patch })
  if (tooLong) return { error: tooLong }
  if (patch.trim() === '') return { error: 'Paste a unified diff to apply.' }

  try {
    return { output: Bun.diff.applyPatch(source, patch) }
  } catch (error) {
    return { error: describeApplyError(error) }
  }
}

function describeApplyError(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  if ((error as Error & { code?: unknown }).code === 'ERR_PATCH_DOES_NOT_APPLY') {
    return `The patch does not match the source text. ${error.message}`
  }
  if (error instanceof SyntaxError) return `The patch is not a valid unified diff. ${error.message}`
  return error.message
}

function countTokens(changes: Bun.diff.Change[], include: (change: Bun.diff.Change) => boolean): number {
  return changes.filter(include).reduce((sum, change) => sum + change.count, 0)
}

function findTooLong(fields: Record<string, string>): string | undefined {
  let name = Object.keys(fields).find((key) => fields[key]!.length > MAX_TEXT_LENGTH)
  return name ? `The ${name} text must be ${MAX_TEXT_LENGTH.toLocaleString('en-US')} characters or fewer.` : undefined
}
