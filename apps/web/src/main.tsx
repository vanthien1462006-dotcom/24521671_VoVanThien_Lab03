import './lib/zodConfig.ts'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import * as Sentry from '@sentry/react'
import { App } from './App'
import { readEnv } from './lib/env.ts'
import { createRootOptions, initObservability } from './lib/observability.ts'
import './styles/tokens.css'
import './styles/reset.css'
import './styles/layout.css'

const container = document.getElementById('root')
if (!container) {
  throw new Error('Root container #root is missing')
}

/** Without a valid public configuration the app still runs; it just reports nothing to Sentry. */
function startObservability(): boolean {
  try {
    const config = readEnv()
    const apiOrigin = config.apiBaseUrl === '' ? window.location.origin : new URL(config.apiBaseUrl).origin
    return initObservability({ env: config, sentry: Sentry, apiOrigin })
  } catch {
    return false
  }
}

createRoot(container, createRootOptions(startObservability(), Sentry)).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
