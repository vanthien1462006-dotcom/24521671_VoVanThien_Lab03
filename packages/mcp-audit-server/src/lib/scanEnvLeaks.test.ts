import { describe, expect, it } from 'vitest'
import { findUnignoredEnvFiles, maskSecret, scanText } from './scanEnvLeaks.ts'

// Every "secret" below is assembled at run time from harmless pieces, so no
// secret-looking literal exists in this source file.
const awsKey = ['AKIA', 'ABCDEFGH', 'IJKLMNOP'].join('')
const pemHeader = ['-----BEGIN ', 'RSA PRIVATE', ' KEY-----'].join('')
const cloudinaryUrl = ['cloudinary', '://', 'a1b2c3d4e5', ':', 'zyxwvutsrq0987', '@', 'demo-cloud'].join('')
const herokuHost = ['my-sample-app', '.herokuapp', '.com'].join('')
const longValue = ['abcd', 'efgh', 'ijkl', 'mnop'].join('')

describe('maskSecret', () => {
  it('keeps at most four leading characters and hides the rest', () => {
    expect(maskSecret(longValue)).toBe('abcd***')
    expect(maskSecret('abc')).toBe('***')
    expect(maskSecret('')).toBe('***')
  })
})

describe('scanText', () => {
  it('finds a key-like assignment and masks the value', () => {
    const findings = scanText('src/config.ts', `const x = 1\nconst api_key = "${longValue}"\n`)
    expect(findings).toHaveLength(1)
    expect(findings[0]).toEqual({ file: 'src/config.ts', line: 2, rule: 'key-assignment', maskedValue: 'abcd***' })
  })

  it('finds assignments in env-file and object syntax, with different key names', () => {
    const text = [`SECRET_TOKEN=${longValue}`, `password: '${longValue}'`, `"apiKey": "${longValue}"`].join('\n')
    const findings = scanText('.env', text)
    expect(findings.map((finding) => finding.line)).toEqual([1, 2, 3])
    expect(new Set(findings.map((finding) => finding.rule))).toEqual(new Set(['key-assignment']))
  })

  it('ignores empty values, placeholders and environment lookups', () => {
    const text = [
      'API_KEY=',
      'API_KEY=changeme-changeme',
      'api_key: process.env.API_KEY_FROM_HOST',
      'const secret = import.meta.env.VITE_SOMETHING_LONG',
      'token: "your_token_goes_here"',
      'password: "<your-password-here>"',
      'apiKey: z.string().min(1)',
    ].join('\n')
    expect(scanText('src/a.ts', text)).toEqual([])
  })

  it('finds an AWS-style access key', () => {
    const findings = scanText('notes.txt', `id ${awsKey} end`)
    expect(findings).toEqual([{ file: 'notes.txt', line: 1, rule: 'aws-access-key', maskedValue: 'AKIA***' }])
  })

  it('finds a PEM private key header', () => {
    const findings = scanText('key.pem', `${pemHeader}\nMIIB...`)
    expect(findings).toHaveLength(1)
    expect(findings[0]?.rule).toBe('private-key-block')
    expect(findings[0]?.line).toBe(1)
  })

  it('finds a cloudinary URL and never prints its secret part', () => {
    const findings = scanText('.env', `CLOUDINARY_URL=${cloudinaryUrl}`)
    const urlFinding = findings.find((finding) => finding.rule === 'cloudinary-url')
    expect(urlFinding).toBeDefined()
    expect(JSON.stringify(findings)).not.toContain('zyxwvutsrq0987')
    expect(JSON.stringify(findings)).not.toContain('a1b2c3d4e5')
  })

  it('finds a herokuapp host', () => {
    const findings = scanText('src/api.ts', `const base = 'https://${herokuHost}/api'`)
    expect(findings.map((finding) => finding.rule)).toContain('heroku-url')
  })

  it('never returns a full secret in any field', () => {
    const text = [`api_key = "${longValue}"`, awsKey, cloudinaryUrl, herokuHost].join('\n')
    const output = JSON.stringify(scanText('x.txt', text))
    for (const secret of [longValue, awsKey, cloudinaryUrl, herokuHost]) {
      expect(output).not.toContain(secret)
    }
  })

  it('returns nothing for clean text and reports correct line numbers across CRLF', () => {
    expect(scanText('a.ts', 'export const a = 1\n')).toEqual([])
    const findings = scanText('a.ts', `one\r\ntwo\r\n${awsKey}\r\n`)
    expect(findings[0]?.line).toBe(3)
  })
})

describe('findUnignoredEnvFiles', () => {
  it('reports env files that no ignore rule covers, and never .env.example', () => {
    const files = ['.env', '.env.local', '.env.example', 'apps/api/.env', 'src/index.ts']
    expect(findUnignoredEnvFiles(files, 'node_modules\n')).toEqual(['.env', '.env.local', 'apps/api/.env'])
  })

  it('treats files covered by ignore rules as safe', () => {
    const gitignore = ['# secrets', '.env', '.env.*', '!.env.example'].join('\n')
    expect(findUnignoredEnvFiles(['.env', '.env.local', '.env.example', 'apps/api/.env.production'], gitignore)).toEqual([])
  })

  it('lets a later negation re-include a file', () => {
    expect(findUnignoredEnvFiles(['.env.local'], '.env.*\n!.env.local\n')).toEqual(['.env.local'])
  })

  it('supports wildcards, directory prefixes and anchored paths', () => {
    expect(findUnignoredEnvFiles(['apps/api/.env'], 'apps/api/.env\n')).toEqual([])
    expect(findUnignoredEnvFiles(['apps/web/.env'], 'apps/api/.env\n')).toEqual(['apps/web/.env'])
    expect(findUnignoredEnvFiles(['deep/er/.env'], '**/.env\n')).toEqual([])
    expect(findUnignoredEnvFiles(['.env.staging'], '.env*\n')).toEqual([])
  })

  it('ignores blank lines, comments and CRLF line endings', () => {
    expect(findUnignoredEnvFiles(['.env'], '\r\n# c\r\n.env\r\n')).toEqual([])
  })
})
