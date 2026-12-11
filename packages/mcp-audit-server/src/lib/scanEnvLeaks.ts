export type LeakRule = 'key-assignment' | 'aws-access-key' | 'private-key-block' | 'cloudinary-url' | 'heroku-url'

export interface LeakFinding {
  file: string
  line: number
  rule: LeakRule
  /** At most four leading characters of the match, then `***`. Never the whole value. */
  maskedValue: string
}

const MASK_VISIBLE = 4

export function maskSecret(value: string): string {
  return value.length <= MASK_VISIBLE ? '***' : `${value.slice(0, MASK_VISIBLE)}***`
}

// Some patterns are assembled from parts so that this file does not itself
// contain a string that the repository's own leak checks look for.
const PRIVATE_KEY_HEADER = new RegExp(['-----BEGIN ', '(?:[A-Z]+ )*PRIVATE', ' KEY-----'].join(''))
const CLOUDINARY_URL = new RegExp(['cloudinary', ':\\/\\/', '[^\\s:@]+:[^\\s@]+@\\S+'].join(''))
const HEROKU_HOST = new RegExp(['[a-z0-9-]+\\.herokuapp', '\\.com'].join(''), 'i')
const AWS_KEY = /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/
const KEY_ASSIGNMENT =
  /(?:api[_-]?key|secret|token|password|passwd|private[_-]?key|access[_-]?key)["']?\s*[:=]\s*["']?([A-Za-z0-9_\-/+=.]{12,})/i

const PLACEHOLDER_HINTS = ['changeme', 'your_', 'your-', 'example', 'placeholder', 'xxxx', 'dummy', 'replace']
const LOOKUP_PREFIXES = ['process.', 'import.meta.', 'env.', 'config.', 'secrets.']

function looksLikePlaceholder(value: string): boolean {
  const lower = value.toLowerCase()
  return (
    PLACEHOLDER_HINTS.some((hint) => lower.includes(hint)) || LOOKUP_PREFIXES.some((prefix) => lower.startsWith(prefix))
  )
}

/**
 * Scans text for secret-looking content. It only reads the string it is given;
 * it never executes or imports it. Findings carry file, line, rule and a masked prefix.
 */
export function scanText(file: string, text: string): LeakFinding[] {
  const findings: LeakFinding[] = []
  const lines = text.split(/\r?\n/)

  lines.forEach((content, index) => {
    const line = index + 1
    const add = (rule: LeakRule, value: string) => {
      findings.push({ file, line, rule, maskedValue: maskSecret(value) })
    }

    const assignment = KEY_ASSIGNMENT.exec(content)
    if (assignment?.[1] !== undefined && !looksLikePlaceholder(assignment[1])) {
      add('key-assignment', assignment[1])
    }
    const aws = AWS_KEY.exec(content)
    if (aws) {
      add('aws-access-key', aws[0])
    }
    const pem = PRIVATE_KEY_HEADER.exec(content)
    if (pem) {
      add('private-key-block', pem[0])
    }
    const cloud = CLOUDINARY_URL.exec(content)
    if (cloud) {
      // The secret sits inside the URL, so only the scheme-less prefix is reported.
      add('cloudinary-url', cloud[0])
    }
    const heroku = HEROKU_HOST.exec(content)
    if (heroku) {
      add('heroku-url', heroku[0])
    }
  })

  return findings
}

const PLACEHOLDER_ENV_FILES = new Set(['.env.example'])

function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1)
}

function isEnvFile(path: string): boolean {
  const name = basename(path)
  return (name === '.env' || name.startsWith('.env.')) && !PLACEHOLDER_ENV_FILES.has(name)
}

function escapeRegex(char: string): string {
  return /[.+^${}()|[\]\\]/.test(char) ? `\\${char}` : char
}

/** Converts one gitignore glob to a regular expression over a slash-separated path. */
function globToRegex(pattern: string): RegExp {
  let source = ''
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern.charAt(index)
    if (char === '*') {
      if (pattern.charAt(index + 1) === '*') {
        index += 1
        if (pattern.charAt(index + 1) === '/') {
          index += 1
          source += '(?:.*/)?'
        } else {
          source += '.*'
        }
      } else {
        source += '[^/]*'
      }
    } else if (char === '?') {
      source += '[^/]'
    } else {
      source += escapeRegex(char)
    }
  }
  return new RegExp(`^${source}$`)
}

interface IgnoreRule {
  negated: boolean
  pattern: RegExp
  /** A pattern with no slash matches the file name at any depth. */
  nameOnly: boolean
}

function parseGitignore(text: string): IgnoreRule[] {
  const rules: IgnoreRule[] = []
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim()
    if (line === '' || line.startsWith('#')) {
      continue
    }
    const negated = line.startsWith('!')
    if (negated) {
      line = line.slice(1)
    }
    const anchored = line.startsWith('/')
    if (anchored) {
      line = line.slice(1)
    }
    rules.push({
      negated,
      pattern: globToRegex(line),
      nameOnly: !anchored && !line.includes('/'),
    })
  }
  return rules
}

function isIgnored(path: string, rules: readonly IgnoreRule[]): boolean {
  let ignored = false
  for (const rule of rules) {
    const target = rule.nameOnly ? basename(path) : path
    if (rule.pattern.test(target)) {
      ignored = !rule.negated
    }
  }
  return ignored
}

/**
 * Returns the env files (`.env`, `.env.*`, never `.env.example`) that the given
 * ignore rules do not cover. This is a text-only approximation of Git's rules:
 * it handles comments, negation, `*`, `?`, `**` and anchored paths.
 */
export function findUnignoredEnvFiles(files: readonly string[], gitignoreText: string): string[] {
  const rules = parseGitignore(gitignoreText)
  return files.filter((file) => isEnvFile(file) && !isIgnored(file, rules))
}
