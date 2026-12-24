import { isAbsolute, relative, resolve, sep } from 'node:path'

export class PathOutsideRootError extends Error {
  constructor() {
    super('The path is outside the allowed root')
    this.name = 'PathOutsideRootError'
  }
}

/**
 * Resolves `requested` against `rootDir` and refuses anything that lands outside
 * it, whether by `..` or by an absolute path. Purely lexical: it does not touch
 * the file system, so it cannot be fooled by what exists. The error message does
 * not include the resolved path.
 */
export function resolveInsideRoot(rootDir: string, requested: string): string {
  const root = resolve(rootDir)
  const target = resolve(root, requested)
  const fromRoot = relative(root, target)
  if (fromRoot === '') {
    return target
  }
  if (fromRoot === '..' || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot)) {
    throw new PathOutsideRootError()
  }
  return target
}
