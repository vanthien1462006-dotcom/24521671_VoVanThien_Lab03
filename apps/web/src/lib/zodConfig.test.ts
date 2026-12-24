import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod/v4'

describe('zodConfig', () => {
  it('turns off the Zod JIT, so parsing never probes Function() under the CSP', async () => {
    const probe = vi.spyOn(globalThis, 'Function')
    await import('./zodConfig.ts')
    expect(z.config().jitless).toBe(true)
    const schema = z.object({ a: z.string(), b: z.number() })
    expect(schema.parse({ a: 'x', b: 1 })).toEqual({ a: 'x', b: 1 })
    expect(probe).not.toHaveBeenCalled()
    probe.mockRestore()
  })
})
