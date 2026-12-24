import { describe, expect, it } from 'vitest'
import { isSourceFile, scanAstSecrets, scanEnvSecrets } from './scanEnvSecrets.ts'

// Planted values are assembled at run time so that no secret-looking literal is committed.
const planted = ['Zq7', 'Lm2', 'Vx9', 'Pt4', 'Hr6', 'Wn8'].join('')
const quoted = `'${planted}'`

describe('scanAstSecrets', () => {
  it('flags a long string assigned to a variable whose name says key, secret, token or password', () => {
    const text = [
      `const stripeKey = ${quoted}`,
      `let clientSecret = ${quoted}`,
      `var authToken = \`${planted}\``,
      `const DB_PASSWORD = ${quoted}`,
    ].join('\n')
    const findings = scanAstSecrets('a.ts', text)
    expect(findings.map((finding) => finding.line)).toEqual([1, 2, 3, 4])
    expect(findings.every((finding) => finding.rule === 'ast-secret-literal')).toBe(true)
  })

  it('flags object properties, class fields and assignments to members', () => {
    const text = [
      `const config = { apiKey: ${quoted}, 'refresh-token': ${quoted} }`,
      `class Client { private secret = ${quoted} }`,
      `settings.password = ${quoted}`,
      `accessToken = ${quoted}`,
    ].join('\n')
    expect(scanAstSecrets('a.tsx', text).map((finding) => finding.line)).toEqual([1, 1, 2, 3, 4])
  })

  it('masks the value and never returns it whole', () => {
    const [finding] = scanAstSecrets('a.ts', `const apiKey = ${quoted}`)
    expect(finding).toEqual({ file: 'a.ts', line: 1, rule: 'ast-secret-literal', maskedValue: `${planted.slice(0, 4)}***` })
    expect(JSON.stringify(finding)).not.toContain(planted)
  })

  it('ignores short values, placeholders, other names and computed values', () => {
    const text = [
      `const apiKey = 'short-value'`,
      `const apiKey2 = 'your-api-key-goes-here-now'`,
      `const token = 'https://example.com/some/long/path'`,
      `const secret = 'changeme-changeme-changeme'`,
      `const password = '<paste the password here>'`,
      `const username = ${quoted}`,
      `const apiKey3 = process.env.API_KEY ?? ''`,
      `const tokenUrl = \`\${base}/${planted}\``,
    ].join('\n')
    expect(scanAstSecrets('a.ts', text)).toEqual([])
  })

  it('does not run or import the code it reads', () => {
    expect(scanAstSecrets('a.ts', `import './side-effect'\nthrow new Error('never runs')`)).toEqual([])
  })
})

describe('scanEnvSecrets', () => {
  it('combines the regular-expression rules with the AST rule in line order, without duplicates', () => {
    const awsKey = ['AKIA', 'Q3XW', 'P7RT', 'K2LM', 'N8VB'].join('')
    const text = [`const apiKey = ${quoted}`, `const region = 'eu'`, `const id = '${awsKey}'`].join('\n')
    const findings = scanEnvSecrets('src/a.ts', text)
    expect(findings.map((finding) => [finding.line, finding.rule])).toEqual([
      [1, 'key-assignment'],
      [1, 'ast-secret-literal'],
      [3, 'aws-access-key'],
    ])
    expect(JSON.stringify(findings)).not.toContain(planted)
    expect(JSON.stringify(findings)).not.toContain(awsKey)
  })

  it('applies only the regular-expression rules to files that are not source code', () => {
    const findings = scanEnvSecrets('.env.local', `API_KEY=${planted}`)
    expect(findings.map((finding) => finding.rule)).toEqual(['key-assignment'])
  })
})

describe('isSourceFile', () => {
  it('recognises TypeScript and JavaScript extensions', () => {
    for (const file of ['a.ts', 'a.tsx', 'a.mts', 'a.cts', 'a.js', 'a.jsx', 'a.mjs', 'a.cjs']) {
      expect(isSourceFile(file), file).toBe(true)
    }
    for (const file of ['a.json', '.env', 'a.md', 'a.d.ts.map']) {
      expect(isSourceFile(file), file).toBe(false)
    }
  })
})
