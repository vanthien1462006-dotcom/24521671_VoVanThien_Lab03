import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

// Prisma 7 does not read .env by itself, and dotenv is not an approved package, so the
// repository-root .env is loaded with Node's own loader when it exists.
const rootEnv = new URL('../../.env', import.meta.url)
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv)
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Empty is fine for `prisma generate`; migrate commands need the real URL.
  datasource: { url: process.env.DATABASE_URL ?? '' },
})
