import * as z from 'zod/v4'

// Zod 4 probes `Function('')` before its JIT fast path. The production CSP has no 'unsafe-eval',
// so that probe is reported as a violation (D43). Imported first in main.tsx, before any parse.
z.config({ jitless: true })
