import { readFile, realpath, writeFile } from 'node:fs/promises'
import { relative, sep } from 'node:path'
import { tool } from 'ai'
import * as z from 'zod/v4'
import { PathOutsideRootError, resolveInsideRoot } from '../src/lib/resolveInsideRoot.ts'

const MAX_PATCH_FILE_BYTES = 1024 * 1024

export interface PatchEdit {
  find: string
  replace: string
}

export type EditResult = { ok: true; text: string } | { ok: false; reason: 'empty-find' | 'no-match' | 'multiple-matches' }

/**
 * Replaces `find` with `replace` only when `find` occurs exactly once.
 * Both are plain text: no pattern, no `$` replacement template.
 */
export function applyEditsToText(text: string, edit: PatchEdit): EditResult {
  if (edit.find === '') {
    return { ok: false, reason: 'empty-find' }
  }
  const first = text.indexOf(edit.find)
  if (first === -1) {
    return { ok: false, reason: 'no-match' }
  }
  // Step by one character so overlapping candidates count as more than one match.
  if (text.indexOf(edit.find, first + 1) !== -1) {
    return { ok: false, reason: 'multiple-matches' }
  }
  return { ok: true, text: text.slice(0, first) + edit.replace + text.slice(first + edit.find.length) }
}

export type PathCheck = { ok: true; path: string } | { ok: false; reason: 'outside-root' | 'protected-path' }

const PROTECTED_DIRECTORIES = new Set(['node_modules', '.git'])

function isProtected(relativePath: string): boolean {
  const parts = relativePath.split(/[\\/]/)
  if (parts.some((part) => PROTECTED_DIRECTORIES.has(part))) {
    return true
  }
  const name = parts[parts.length - 1] ?? ''
  return (name === '.env' || name.startsWith('.env.')) && name !== '.env.example'
}

/** Lexical check: inside the root, and not a `.env*` file, `node_modules` or `.git`. */
export function checkPatchPath(rootDir: string, requested: string): PathCheck {
  let path: string
  try {
    path = resolveInsideRoot(rootDir, requested)
  } catch (error) {
    if (error instanceof PathOutsideRootError) {
      return { ok: false, reason: 'outside-root' }
    }
    throw error
  }
  return isProtected(relative(rootDir, path)) ? { ok: false, reason: 'protected-path' } : { ok: true, path }
}

export interface ApplyPatchResult {
  applied: boolean
  message: string
}

const REASON_TEXT: Record<string, string> = {
  'outside-root': 'The path is outside the allowed root',
  'protected-path': 'The path is protected (.env files, node_modules and .git cannot be changed)',
  'empty-find': 'The find text is empty',
  'no-match': 'The find text was not found in the file',
  'multiple-matches': 'The find text matches more than one place; give more surrounding text so it matches once',
}

export interface ApplyPatchToolOptions {
  rootDir: string
}

export const ApplyPatchInput = z.object({
  path: z.string().describe('File to change, relative to the project root'),
  find: z.string().describe('Exact text to replace. It must occur exactly once in the file'),
  replace: z.string().describe('Text that replaces it'),
})

/** The safe edit itself. It never throws for a refusal; it returns `applied: false` and a plain reason. */
export async function patchFile(
  rootDir: string,
  input: z.infer<typeof ApplyPatchInput>,
  realpathImpl: (path: string) => Promise<string> = realpath,
): Promise<ApplyPatchResult> {
  const refused = (message: string): ApplyPatchResult => ({ applied: false, message })

  const checked = checkPatchPath(rootDir, input.path)
  if (!checked.ok) {
    return refused(REASON_TEXT[checked.reason] ?? 'The path is not allowed')
  }

  let text: string
  try {
    // A symbolic link may point outside the root, so compare real paths too.
    const [realRoot, realTarget] = await Promise.all([realpathImpl(rootDir), realpathImpl(checked.path)])
    const fromRoot = relative(realRoot, realTarget)
    if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || fromRoot === '') {
      return refused(REASON_TEXT['outside-root'] ?? 'The path is outside the allowed root')
    }
    if (isProtected(fromRoot)) {
      return refused(REASON_TEXT['protected-path'] ?? 'The path is protected')
    }
    const buffer = await readFile(checked.path)
    if (buffer.length > MAX_PATCH_FILE_BYTES || buffer.includes(0)) {
      return refused('The file is too large or is not a text file')
    }
    text = buffer.toString('utf8')
  } catch {
    return refused('The file was not found or could not be read')
  }

  const edited = applyEditsToText(text, input)
  if (!edited.ok) {
    return refused(REASON_TEXT[edited.reason] ?? 'The edit was refused')
  }

  try {
    await writeFile(checked.path, edited.text, 'utf8')
  } catch {
    return refused('The file could not be written')
  }
  return { applied: true, message: `Changed ${input.path}` }
}

/** The one tool that changes files. The agent marks it `user-approval`; this wrapper only does the safe edit. */
export function applyPatchTool({ rootDir }: ApplyPatchToolOptions) {
  return tool({
    description:
      'Replace one exact piece of text in one project file. The find text must occur exactly once. A person approves each call. Never edits .env files, node_modules or .git.',
    inputSchema: ApplyPatchInput,
    execute: (input) => patchFile(rootDir, input),
  })
}
