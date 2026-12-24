import type { RouteViolationItem } from '../schemas.ts'

export interface AriaNode {
  role: string
  name?: string
  level?: number
  /** Nesting depth in the snapshot, 0 for top-level nodes. */
  depth: number
}

const LINE = /^(\s*)- (.*)$/
const ROLE = /^([a-z][a-z-]*)/
const LEVEL = /\[level=(\d+)\]/

/** Removes a single-quoted YAML wrapper, in which a quote is written twice. */
function unwrapYamlKey(content: string): string {
  if (!content.startsWith("'")) {
    return content
  }
  let index = 1
  let key = ''
  while (index < content.length) {
    const char = content[index]
    if (char === "'") {
      if (content[index + 1] === "'") {
        key += "'"
        index += 2
        continue
      }
      return key
    }
    key += char
    index += 1
  }
  return key
}

/** Reads a JSON-style quoted name that starts at `start`, or `undefined` if there is none. */
function readQuotedName(text: string, start: number): string | undefined {
  if (text[start] !== '"') {
    return undefined
  }
  let index = start + 1
  while (index < text.length) {
    if (text[index] === '\\') {
      index += 2
      continue
    }
    if (text[index] === '"') {
      try {
        const parsed: unknown = JSON.parse(text.slice(start, index + 1))
        return typeof parsed === 'string' ? parsed : undefined
      } catch {
        return undefined
      }
    }
    index += 1
  }
  return undefined
}

/**
 * Parses the YAML text of Playwright's `ariaSnapshot()` into nodes. Property lines such as
 * `- /url: ...` are skipped. Only the role, the accessible name and the heading level are kept.
 */
export function parseAriaSnapshot(snapshot: string): AriaNode[] {
  const nodes: AriaNode[] = []
  for (const rawLine of snapshot.split(/\r?\n/)) {
    const line = LINE.exec(rawLine)
    if (line === null) {
      continue
    }
    const depth = Math.floor((line[1] ?? '').length / 2)
    const content = unwrapYamlKey(line[2] ?? '')
    const role = ROLE.exec(content)?.[1]
    if (role === undefined) {
      continue
    }
    const name = readQuotedName(content, role.length + 1)
    const afterName = name === undefined ? content.slice(role.length) : content.slice(role.length + JSON.stringify(name).length + 1)
    const level = LEVEL.exec(afterName.split(':')[0] ?? '')?.[1]
    const node: AriaNode = { role, depth }
    if (name !== undefined && name.length > 0) {
      node.name = name
    }
    if (level !== undefined) {
      node.level = Number(level)
    }
    nodes.push(node)
  }
  return nodes
}

const UNNAMED_RULES: Readonly<Record<string, { rule: RouteViolationItem['rule']; message: string }>> = {
  button: { rule: 'button-without-name', message: 'A button has no accessible name. Add visible text or an aria-label.' },
  link: { rule: 'link-without-name', message: 'A link has no accessible name. Add link text or an aria-label.' },
  img: { rule: 'image-without-name', message: 'An image has no text alternative. Add alt text, or alt="" if it is decorative.' },
}

function violation(rule: RouteViolationItem['rule'], node: AriaNode, message: string): RouteViolationItem {
  return node.name === undefined ? { rule, role: node.role, message } : { rule, role: node.role, name: node.name, message }
}

/** Applies the five route rules to the nodes, in document order. */
export function findRouteViolations(nodes: readonly AriaNode[]): RouteViolationItem[] {
  const violations: RouteViolationItem[] = []
  let previousLevel: number | undefined
  let seenH1 = false
  for (const node of nodes) {
    const unnamed = UNNAMED_RULES[node.role]
    if (unnamed !== undefined && node.name === undefined) {
      violations.push(violation(unnamed.rule, node, unnamed.message))
    }
    if (node.role !== 'heading' || node.level === undefined) {
      continue
    }
    if (previousLevel !== undefined && node.level > previousLevel + 1) {
      violations.push(violation('heading-level-skip', node, `A level ${node.level} heading follows a level ${previousLevel} heading. Do not skip heading levels.`))
    }
    if (node.level === 1) {
      if (seenH1) {
        violations.push(violation('multiple-h1', node, 'The page has more than one level 1 heading. Keep one h1 per page.'))
      }
      seenH1 = true
    }
    previousLevel = node.level
  }
  return violations
}
