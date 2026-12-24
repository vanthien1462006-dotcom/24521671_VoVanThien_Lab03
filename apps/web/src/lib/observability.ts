import type { ErrorInfo } from 'react'
import type { RootOptions } from 'react-dom/client'
import type { PublicConfig } from './env.ts'

type ReactErrorHook = (error: unknown, errorInfo: ErrorInfo) => void

/** The members of `@sentry/react` this module uses. Tests inject a fake. */
export interface SentryLike<I> {
  init(options: { dsn: string; integrations: I[]; tracesSampleRate: number; tracePropagationTargets: string[] }): unknown
  browserTracingIntegration(): I
  reactErrorHandler(): ReactErrorHook
}

export type ObservabilityEnv = Pick<PublicConfig, 'sentryDsn' | 'sentryTracesSampleRate'>

/** True only for a DSN that is a valid `https:` URL. Anything else means Sentry stays off. */
export function shouldInitSentry(env: Pick<PublicConfig, 'sentryDsn'>): boolean {
  const dsn = env.sentryDsn
  return dsn !== undefined && URL.canParse(dsn) && new URL(dsn).protocol === 'https:'
}

export interface InitObservabilityOptions<I> {
  env: ObservabilityEnv
  sentry: SentryLike<I>
  /** The API origin; trace headers are added to requests to it and to nothing else. */
  apiOrigin: string
}

/**
 * Starts Sentry error and performance reporting when a DSN is configured. Browser tracing
 * registers the web vitals integration by itself, so LCP, INP and CLS are reported with no
 * extra code. Returns whether Sentry was started; without a DSN nothing is sent and nothing throws.
 */
export function initObservability<I>({ env, sentry, apiOrigin }: InitObservabilityOptions<I>): boolean {
  if (!shouldInitSentry(env) || env.sentryDsn === undefined) {
    return false
  }
  try {
    sentry.init({
      dsn: env.sentryDsn,
      integrations: [sentry.browserTracingIntegration()],
      tracesSampleRate: env.sentryTracesSampleRate,
      tracePropagationTargets: [apiOrigin],
    })
    return true
  } catch {
    return false
  }
}

/** The `createRoot` options: React's three error hooks go to Sentry only when it was started. */
export function createRootOptions<I>(initialised: boolean, sentry: SentryLike<I>): RootOptions {
  if (!initialised) {
    return {}
  }
  return {
    onUncaughtError: sentry.reactErrorHandler(),
    onCaughtError: sentry.reactErrorHandler(),
    onRecoverableError: sentry.reactErrorHandler(),
  }
}
