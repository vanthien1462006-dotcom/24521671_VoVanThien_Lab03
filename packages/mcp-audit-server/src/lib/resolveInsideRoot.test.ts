import { resolve, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PathOutsideRootError, resolveInsideRoot } from './resolveInsideRoot.ts'

const root = resolve('/srv/project')

describe('resolveInsideRoot', () => {
  it('resolves a relative path inside the root', () => {
    expect(resolveInsideRoot(root, 'apps/web')).toBe(resolve(root, 'apps', 'web'))
  })

  it('resolves "." and the empty string to the root itself', () => {
    expect(resolveInsideRoot(root, '.')).toBe(root)
    expect(resolveInsideRoot(root, '')).toBe(root)
  })

  it('allows a ".." that stays inside the root', () => {
    expect(resolveInsideRoot(root, 'apps/web/../api')).toBe(resolve(root, 'apps', 'api'))
  })

  it('refuses a path that climbs out with ".."', () => {
    expect(() => resolveInsideRoot(root, '..')).toThrowError(PathOutsideRootError)
    expect(() => resolveInsideRoot(root, '../other')).toThrowError(PathOutsideRootError)
    expect(() => resolveInsideRoot(root, 'apps/../../etc')).toThrowError(PathOutsideRootError)
  })

  it('refuses an absolute path outside the root', () => {
    expect(() => resolveInsideRoot(root, resolve('/etc'))).toThrowError(PathOutsideRootError)
    expect(() => resolveInsideRoot(root, resolve('/srv/project-other'))).toThrowError(PathOutsideRootError)
  })

  it('accepts an absolute path that is inside the root', () => {
    expect(resolveInsideRoot(root, resolve(root, 'apps'))).toBe(resolve(root, 'apps'))
  })

  it('does not treat a sibling that shares a prefix as inside', () => {
    expect(() => resolveInsideRoot(root, `..${sep}project2`)).toThrowError(PathOutsideRootError)
  })

  it('accepts a folder whose name merely starts with two dots', () => {
    expect(resolveInsideRoot(root, '..cache/data')).toBe(resolve(root, '..cache', 'data'))
  })

  it('gives an error message that does not reveal the resolved path', () => {
    try {
      resolveInsideRoot(root, '../secret')
      expect.unreachable('should have thrown')
    } catch (error) {
      expect((error as Error).message).toBe('The path is outside the allowed root')
    }
  })
})
