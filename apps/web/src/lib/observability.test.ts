import { describe, expect, it, vi } from 'vitest'
import { createRootOptions, initObservability, shouldInitSentry } from './observability.ts'
import type { SentryLike } from './observability.ts'

const DSN = ['https://', 'publickey', '@o0.ingest.example.invalid/1'].join('')

function fakeSentry() {
  const integration = { name: 'BrowserTracing' }
  const handlers = [vi.fn(), vi.fn(), vi.fn()]
  let next = 0
  const sentry = {
    init: vi.fn(),
    browserTracingIntegration: vi.fn(() => integration),
    reactErrorHandler: vi.fn(() => handlers[next++] ?? vi.fn()),
  } satisfies SentryLike<typeof integration>
  return { sentry, integration, handlers }
}

describe('shouldInitSentry', () => {
  it('is true only for a valid https DSN', () => {
    expect(shouldInitSentry({ sentryDsn: DSN })).toBe(true)
    for (const sentryDsn of [undefined, '', 'not a url', DSN.replace('https://', 'http://'), 'javascript:void(0)']) {
      expect(shouldInitSentry({ sentryDsn }), String(sentryDsn)).toBe(false)
    }
  })
})

describe('initObservability', () => {
  it('does nothing and returns false without a DSN', () => {
    const { sentry } = fakeSentry()
    expect(initObservability({ env: { sentryDsn: undefined, sentryTracesSampleRate: 0.1 }, sentry, apiOrigin: 'https://api.example.invalid' })).toBe(false)
    expect(sentry.init).not.toHaveBeenCalled()
    expect(sentry.browserTracingIntegration).not.toHaveBeenCalled()
  })

  it('initialises once with browser tracing, the sample rate and only the API origin as trace target', () => {
    const { sentry, integration } = fakeSentry()
    const result = initObservability({ env: { sentryDsn: DSN, sentryTracesSampleRate: 0.25 }, sentry, apiOrigin: 'https://api.example.invalid' })
    expect(result).toBe(true)
    expect(sentry.init).toHaveBeenCalledTimes(1)
    expect(sentry.init).toHaveBeenCalledWith({
      dsn: DSN,
      integrations: [integration],
      tracesSampleRate: 0.25,
      tracePropagationTargets: ['https://api.example.invalid'],
    })
  })

  it('keeps LCP, INP and CLS: browser tracing gets no option that ignores a web vital', () => {
    const { sentry } = fakeSentry()
    initObservability({ env: { sentryDsn: DSN, sentryTracesSampleRate: 0.1 }, sentry, apiOrigin: 'https://api.example.invalid' })
    const calls: unknown[][] = sentry.browserTracingIntegration.mock.calls
    expect(calls).toEqual([[]])
  })

  it('returns false instead of throwing when init throws', () => {
    const { sentry } = fakeSentry()
    sentry.init.mockImplementation(() => {
      throw new Error('bad dsn')
    })
    expect(initObservability({ env: { sentryDsn: DSN, sentryTracesSampleRate: 0.1 }, sentry, apiOrigin: 'https://api.example.invalid' })).toBe(false)
  })
})

describe('createRootOptions', () => {
  it('returns no options when Sentry is not initialised', () => {
    const { sentry } = fakeSentry()
    expect(createRootOptions(false, sentry)).toEqual({})
    expect(sentry.reactErrorHandler).not.toHaveBeenCalled()
  })

  it('wires the three React error hooks to reactErrorHandler when Sentry is initialised', () => {
    const { sentry, handlers } = fakeSentry()
    const options = createRootOptions(true, sentry)
    expect(sentry.reactErrorHandler).toHaveBeenCalledTimes(3)
    expect(options).toEqual({ onUncaughtError: handlers[0], onCaughtError: handlers[1], onRecoverableError: handlers[2] })
  })
})
