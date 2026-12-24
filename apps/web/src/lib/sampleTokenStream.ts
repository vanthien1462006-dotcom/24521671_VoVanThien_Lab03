/** Shown next to every piece of streamed text. No model is called. */
export const SAMPLE_AI_LABEL = 'Sample AI text, not real model output'

export const SAMPLE_SUMMARY_TEXT =
  'This is a sample summary of the evidence feed. Recent posts show match photos, training notes and ' +
  'stadium shots shared by the community. Moderators verified several posts, and the most liked ' +
  'evidence came from weekend fixtures. The text arrives in small bursts to show how the page stays ' +
  'responsive while tokens stream in.'

export interface StreamTimer {
  setInterval: (callback: () => void, ms: number) => number
  clearInterval: (id: number) => void
}

export interface TokenStreamHandlers {
  onToken: (token: string) => void
  /** Called once with the full text when every token has been sent; never after `stop`. */
  onDone: (text: string) => void
}

export interface SampleTokenStream {
  readonly running: boolean
  start: (handlers: TokenStreamHandlers) => void
  stop: () => void
}

export interface SampleTokenStreamOptions {
  timer: StreamTimer
  text?: string
  /** Tokens per tick; several per tick imitate the bursts of a real model stream. */
  tokensPerTick?: number
  intervalMs?: number
}

const DEFAULT_TOKENS_PER_TICK = 4
const DEFAULT_INTERVAL_MS = 50

/** Splits after each whitespace run, so joining the tokens gives the text back exactly. */
function tokenize(text: string): string[] {
  return text.split(/(?<=\s)/).filter((token) => token !== '')
}

/** A labelled, local token stream driven by an injected timer (Bonus 4, INP demo). */
export function createSampleTokenStream(options: SampleTokenStreamOptions): SampleTokenStream {
  const text = options.text ?? SAMPLE_SUMMARY_TEXT
  const tokens = tokenize(text)
  const perTick = Math.max(1, options.tokensPerTick ?? DEFAULT_TOKENS_PER_TICK)
  const intervalMs = options.intervalMs ?? DEFAULT_INTERVAL_MS
  let timerId: number | undefined

  function stop(): void {
    if (timerId !== undefined) {
      options.timer.clearInterval(timerId)
      timerId = undefined
    }
  }

  function start(handlers: TokenStreamHandlers): void {
    stop()
    let next = 0
    timerId = options.timer.setInterval(() => {
      const end = Math.min(next + perTick, tokens.length)
      for (; next < end; next += 1) {
        handlers.onToken(tokens[next] ?? '')
      }
      if (next >= tokens.length) {
        stop()
        handlers.onDone(text)
      }
    }, intervalMs)
  }

  return {
    get running() {
      return timerId !== undefined
    },
    start,
    stop,
  }
}
