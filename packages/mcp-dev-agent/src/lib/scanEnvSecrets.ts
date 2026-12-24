import ts from 'typescript'
import { maskSecret, scanText } from '@uits3t/mcp-audit-server'
import type { LeakRule } from '@uits3t/mcp-audit-server'

export type SecretRule = LeakRule | 'ast-secret-literal'

export interface SecretFinding {
  file: string
  line: number
  rule: SecretRule
  /** At most four leading characters of the value, then `***`. Never the whole value. */
  maskedValue: string
}

const SECRET_NAME = /key|secret|token|password/i
const MIN_SECRET_LENGTH = 16
const PLACEHOLDER_HINTS = ['your-', 'example', 'changeme']
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?)$/i

export function isSourceFile(file: string): boolean {
  return SOURCE_FILE.test(file)
}

function looksLikePlaceholder(value: string): boolean {
  const lower = value.toLowerCase()
  const bracketed = lower.startsWith('<') && lower.endsWith('>')
  return bracketed || PLACEHOLDER_HINTS.some((hint) => lower.includes(hint))
}

function scriptKind(file: string): ts.ScriptKind {
  const lower = file.toLowerCase()
  if (lower.endsWith('.tsx')) return ts.ScriptKind.TSX
  if (lower.endsWith('.jsx')) return ts.ScriptKind.JSX
  if (/\.[cm]?js$/.test(lower)) return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

/** The name an assignment target or declaration carries, when it is a plain name. */
function nameOf(node: ts.Node): string | undefined {
  if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node) || ts.isStringLiteral(node)) {
    return node.text
  }
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text
  }
  return undefined
}

/** The literal text of a plain string, or `undefined` for anything computed. */
function literalOf(node: ts.Node | undefined): ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | undefined {
  if (node !== undefined && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))) {
    return node
  }
  return undefined
}

/**
 * Parses the text with the TypeScript compiler API, never running it, and flags string
 * literals of at least 16 characters assigned to a name that says key, secret, token or password.
 */
export function scanAstSecrets(file: string, text: string): SecretFinding[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, false, scriptKind(file))
  const findings: SecretFinding[] = []

  const check = (name: string | undefined, value: ts.Node | undefined) => {
    const literal = literalOf(value)
    if (name === undefined || literal === undefined || !SECRET_NAME.test(name)) {
      return
    }
    if (literal.text.length < MIN_SECRET_LENGTH || looksLikePlaceholder(literal.text)) {
      return
    }
    const { line } = source.getLineAndCharacterOfPosition(literal.getStart(source))
    findings.push({ file, line: line + 1, rule: 'ast-secret-literal', maskedValue: maskSecret(literal.text) })
  }

  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node) || ts.isPropertyAssignment(node)) {
      check(nameOf(node.name), node.initializer)
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      check(nameOf(node.left), node.right)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return findings
}

/** The regular-expression rules for every file, plus the AST rule for TypeScript and JavaScript. */
export function scanEnvSecrets(file: string, text: string): SecretFinding[] {
  const findings: SecretFinding[] = [...scanText(file, text)]
  if (isSourceFile(file)) {
    findings.push(...scanAstSecrets(file, text))
  }
  const seen = new Set<string>()
  return findings
    .filter((finding) => {
      const id = `${finding.line}|${finding.rule}|${finding.maskedValue}`
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
    .sort((a, b) => a.line - b.line)
}
