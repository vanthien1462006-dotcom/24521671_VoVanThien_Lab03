import { describe, expect, it, vi } from 'vitest'
import { DEVTOOLS_TOOLS, getWebVitals, parsePageId, parseTraceMetrics, WebVitalsError } from './webVitals.ts'
import type { DevtoolsClient, DevtoolsReply } from './webVitals.ts'

// Trimmed from real chrome-devtools-mcp@1.16.0 replies recorded on 2026-12-24.
const NEW_PAGE = '## Pages\n1: about:blank\n2: Lab 6 Evidence Feed (http://127.0.0.1:4179/) [selected]\n'
const NAVIGATION_TRACE = [
  'The performance trace has been stopped.',
  '## insight set id: NAVIGATION_0',
  '',
  'URL: http://127.0.0.1:4179/',
  'Metrics (lab / observed):',
  '  - LCP: 264 ms, event: (eventKey: r-5304, ts: 12886097431), nodeId: 84',
  '  - LCP breakdown:',
  '    - TTFB: 12 ms, bounds: {min: 12885833264µs, max: 12885845743µs}',
  '  - CLS: 0.00, event: (eventKey: c-6396, ts: 12886113774)',
  'Metrics (field / real users): n/a – no data for this page in CrUX',
  '## insight set id: NAVIGATION_1',
  'Metrics (lab / observed):',
  '  - LCP: 9999 ms',
].join('\n')
const INTERACTION_TRACE = [
  '## insight set id: NO_NAVIGATION',
  'Metrics (lab / observed):',
  '  - INP: 40 ms, event: (eventKey: s-2673, ts: 12916045887)',
  '  - CLS: 0.00',
  'Metrics (field / real users): n/a',
].join('\n')

const URL_OK = 'http://127.0.0.1:4179/'

function fakeClient(replies: Partial<Record<string, DevtoolsReply>> = {}) {
  const callTool = vi.fn<DevtoolsClient['callTool']>((name) => {
    const defaults: Record<string, DevtoolsReply> = {
      [DEVTOOLS_TOOLS.newPage]: { text: NEW_PAGE, isError: false },
      [DEVTOOLS_TOOLS.startTrace]: { text: NAVIGATION_TRACE, isError: false },
      [DEVTOOLS_TOOLS.closePage]: { text: '', isError: false },
    }
    return Promise.resolve(replies[name] ?? defaults[name] ?? { text: 'unknown tool', isError: true })
  })
  const close = vi.fn(() => Promise.resolve())
  const client: DevtoolsClient = { callTool, close }
  return { client, callTool, close, connect: vi.fn(() => Promise.resolve(client)) }
}

describe('parsePageId', () => {
  it('reads the selected page id from the page list', () => {
    expect(parsePageId(NEW_PAGE)).toBe(2)
    expect(parsePageId('## Pages\n1: about:blank\n')).toBeNull()
  })
})

describe('parseTraceMetrics', () => {
  it('reads LCP and CLS of the first insight set and reports INP as missing with a reason', () => {
    expect(parseTraceMetrics(NAVIGATION_TRACE)).toEqual({
      lcpMs: 264,
      cls: 0,
      inpMs: null,
      inpReason: 'The trace has no interaction, so INP was not measured.',
    })
  })

  it('reads INP when the trace has an interaction', () => {
    expect(parseTraceMetrics(INTERACTION_TRACE)).toEqual({ lcpMs: null, cls: 0, inpMs: 40, inpReason: null })
  })

  it('converts seconds to milliseconds', () => {
    expect(parseTraceMetrics('Metrics (lab / observed):\n  - LCP: 1.5 s\n  - CLS: 0.12').lcpMs).toBe(1500)
  })
})

describe('getWebVitals', () => {
  it('opens the page, runs a reload trace, closes the page and the client', async () => {
    const fake = fakeClient()
    const result = await getWebVitals(URL_OK, { connect: fake.connect, allowedOrigins: '' })
    expect(result).toEqual({
      url: URL_OK,
      lcpMs: 264,
      cls: 0,
      inpMs: null,
      inpReason: 'The trace has no interaction, so INP was not measured.',
    })
    expect(fake.callTool.mock.calls.map(([name, args]) => [name, args])).toEqual([
      [DEVTOOLS_TOOLS.newPage, { url: URL_OK }],
      [DEVTOOLS_TOOLS.startTrace, { pageId: 2, reload: true, autoStop: true }],
      [DEVTOOLS_TOOLS.closePage, { pageId: 2 }],
    ])
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('refuses a URL outside the audit policy before starting DevTools', async () => {
    const fake = fakeClient()
    await expect(getWebVitals('https://evil.example/', { connect: fake.connect, allowedOrigins: '' })).rejects.toBeInstanceOf(
      WebVitalsError,
    )
    expect(fake.connect).not.toHaveBeenCalled()
  })

  it('closes the client when the trace fails', async () => {
    const fake = fakeClient({ [DEVTOOLS_TOOLS.startTrace]: { text: 'Chrome crashed', isError: true } })
    await expect(getWebVitals(URL_OK, { connect: fake.connect, allowedOrigins: '' })).rejects.toThrow(/trace/)
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('closes the client when the page id cannot be read', async () => {
    const fake = fakeClient({ [DEVTOOLS_TOOLS.newPage]: { text: '## Pages\n1: about:blank', isError: false } })
    await expect(getWebVitals(URL_OK, { connect: fake.connect, allowedOrigins: '' })).rejects.toBeInstanceOf(WebVitalsError)
    expect(fake.close).toHaveBeenCalledTimes(1)
  })

  it('reports a DevTools start failure as a WebVitalsError', async () => {
    const connect = vi.fn(() => Promise.reject(new Error('spawn npx ENOENT')))
    await expect(getWebVitals(URL_OK, { connect, allowedOrigins: '' })).rejects.toBeInstanceOf(WebVitalsError)
  })
})
