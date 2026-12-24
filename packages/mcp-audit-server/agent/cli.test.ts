import { describe, expect, it } from 'vitest'
import { CliConfigError, parseCliArgs, readCliConfig } from './cli.ts'

describe('readCliConfig', () => {
  const env = { QA_AGENT_MODEL: 'some-model-id', GOOGLE_GENERATIVE_AI_API_KEY: 'placeholder-value' }

  it('returns the model id and key from the environment', () => {
    expect(readCliConfig(env, '/proj')).toEqual({ modelId: 'some-model-id', apiKey: 'placeholder-value', rootDir: '/proj' })
  })

  it('uses AUDIT_ROOT_DIR when it is set', () => {
    expect(readCliConfig({ ...env, AUDIT_ROOT_DIR: '/other' }, '/proj').rootDir).toBe('/other')
  })

  it('refuses to start when the model id or the key is missing, naming only the variable', () => {
    for (const missing of ['QA_AGENT_MODEL', 'GOOGLE_GENERATIVE_AI_API_KEY'] as const) {
      const partial: Record<string, string> = { ...env }
      delete partial[missing]
      expect(() => readCliConfig(partial, '/proj')).toThrowError(CliConfigError)
      expect(() => readCliConfig(partial, '/proj')).toThrowError(missing)
    }
  })

  it('treats empty and whitespace-only values as missing', () => {
    expect(() => readCliConfig({ ...env, QA_AGENT_MODEL: '   ' }, '/proj')).toThrowError(CliConfigError)
    expect(() => readCliConfig({ ...env, GOOGLE_GENERATIVE_AI_API_KEY: '' }, '/proj')).toThrowError(CliConfigError)
  })

  it('never includes a value in the error message', () => {
    try {
      readCliConfig({ QA_AGENT_MODEL: 'visible-model-id' }, '/proj')
      expect.unreachable('should have thrown')
    } catch (error) {
      expect((error as Error).message).not.toContain('visible-model-id')
    }
  })
})

describe('parseCliArgs', () => {
  it('joins the words into one prompt and starts only the audit server by default', () => {
    expect(parseCliArgs(['Check', 'the', 'feed'])).toEqual({ prompt: 'Check the feed', servers: ['audit'] })
  })

  it('adds browser servers only when their flag is given', () => {
    expect(parseCliArgs(['--playwright', '--devtools', 'go'])).toEqual({
      prompt: 'go',
      servers: ['audit', 'playwright', 'devtools'],
    })
  })

  it('rejects an unknown flag and an empty prompt', () => {
    expect(() => parseCliArgs(['--shell', 'x'])).toThrowError(CliConfigError)
    expect(() => parseCliArgs([])).toThrowError(CliConfigError)
    expect(() => parseCliArgs(['--playwright'])).toThrowError(CliConfigError)
  })
})
