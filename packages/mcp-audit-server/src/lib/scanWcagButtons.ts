import ts from 'typescript'

export type WcagRule = 'clickable-non-button' | 'button-without-name' | 'button-without-type'

export interface WcagViolation {
  file: string
  line: number
  rule: WcagRule
  message: string
}

const MESSAGES: Record<WcagRule, string> = {
  'clickable-non-button':
    'This element has onClick but is not a button, so keyboard and screen reader users cannot use it. Use <button type="button">.',
  'button-without-name':
    'This button has no accessible name. Add text, aria-label or aria-labelledby.',
  'button-without-type': 'This button has no type, so inside a form it submits. Add type="button" or type="submit".',
}

const CLICKABLE_TAGS = new Set(['div', 'span', 'li', 'a'])

type Opening = ts.JsxOpeningElement | ts.JsxSelfClosingElement
type Element = ts.JsxElement | ts.JsxSelfClosingElement

/** Files that cannot hold JSX, such as `.ts`, are not scanned. */
function scriptKindFor(file: string): ts.ScriptKind | undefined {
  if (file.endsWith('.tsx')) {
    return ts.ScriptKind.TSX
  }
  return /\.[cm]?jsx?$/.test(file) ? ts.ScriptKind.JSX : undefined
}

function openingOf(element: Element): Opening {
  return ts.isJsxElement(element) ? element.openingElement : element
}

/** The tag name of a plain DOM element; `undefined` for components and custom elements. */
function domTag(opening: Opening): string | undefined {
  const { tagName } = opening
  return ts.isIdentifier(tagName) && /^[a-z][a-z0-9]*$/.test(tagName.text) ? tagName.text : undefined
}

function attribute(opening: Opening, name: string): ts.JsxAttribute | undefined {
  return opening.attributes.properties.find(
    (property): property is ts.JsxAttribute => ts.isJsxAttribute(property) && property.name.getText() === name,
  )
}

/** A spread may supply any attribute, so a missing one proves nothing. */
function hasSpread(opening: Opening): boolean {
  return opening.attributes.properties.some(ts.isJsxSpreadAttribute)
}

/** The value written in the source, or `undefined` when only the running program knows it. */
function writtenValue({ initializer }: ts.JsxAttribute): string | undefined {
  if (initializer === undefined) {
    return 'true'
  }
  const node = ts.isJsxExpression(initializer) ? initializer.expression : initializer
  return node !== undefined && ts.isStringLiteralLike(node) ? node.text : undefined
}

/** True when the attribute is present and is either dynamic or not blank. */
function hasValue(opening: Opening, name: string): boolean {
  const found = attribute(opening, name)
  return found !== undefined && writtenValue(found)?.trim() !== ''
}

function hasLabel(opening: Opening): boolean {
  return hasValue(opening, 'aria-label') || hasValue(opening, 'aria-labelledby')
}

function expressionMayRenderText(expression: ts.Expression | undefined): boolean {
  if (expression === undefined) {
    return false
  }
  if (ts.isStringLiteralLike(expression)) {
    return expression.text.trim() !== ''
  }
  const rendersNothing =
    expression.kind === ts.SyntaxKind.NullKeyword ||
    expression.kind === ts.SyntaxKind.TrueKeyword ||
    expression.kind === ts.SyntaxKind.FalseKeyword ||
    (ts.isIdentifier(expression) && expression.text === 'undefined')
  return !rendersNothing
}

/** Whether a child may contribute to the accessible name of the element around it. */
function mayName(child: ts.JsxChild): boolean {
  if (ts.isJsxText(child)) {
    return child.text.trim() !== ''
  }
  if (ts.isJsxExpression(child)) {
    return expressionMayRenderText(child.expression)
  }
  if (ts.isJsxFragment(child)) {
    return child.children.some(mayName)
  }

  const opening = openingOf(child)
  const hidden = attribute(opening, 'aria-hidden')
  if (hidden !== undefined && writtenValue(hidden) === 'true') {
    return false
  }
  const tag = domTag(opening)
  if (tag === undefined || hasSpread(opening) || hasLabel(opening)) {
    return true
  }
  if (tag === 'img') {
    return hasValue(opening, 'alt')
  }
  return ts.isJsxElement(child) && child.children.some(mayName)
}

function buttonHasName(element: Element): boolean {
  const opening = openingOf(element)
  if (hasSpread(opening) || hasLabel(opening)) {
    return true
  }
  if (attribute(opening, 'children') !== undefined) {
    return true
  }
  return ts.isJsxElement(element) && element.children.some(mayName)
}

function isClickableNonButton(tag: string, opening: Opening): boolean {
  if (!CLICKABLE_TAGS.has(tag) || attribute(opening, 'onClick') === undefined) {
    return false
  }
  if (tag === 'a' && (attribute(opening, 'href') !== undefined || hasSpread(opening))) {
    return false
  }
  const role = attribute(opening, 'role')
  if (role === undefined) {
    return true
  }
  const value = writtenValue(role)
  return value !== undefined && value !== 'button'
}

function rulesBrokenBy(element: Element): WcagRule[] {
  const opening = openingOf(element)
  const tag = domTag(opening)
  if (tag === undefined) {
    return []
  }
  if (tag !== 'button') {
    return isClickableNonButton(tag, opening) ? ['clickable-non-button'] : []
  }
  const rules: WcagRule[] = []
  if (attribute(opening, 'type') === undefined && !hasSpread(opening)) {
    rules.push('button-without-type')
  }
  if (!buttonHasName(element)) {
    rules.push('button-without-name')
  }
  return rules
}

/**
 * Finds button accessibility defects in the JSX of one source file. It parses the
 * string with the TypeScript compiler and never executes or imports it. Only DOM
 * elements are judged; what a custom component renders is unknown.
 */
export function scanWcagButtons(file: string, text: string): WcagViolation[] {
  const scriptKind = scriptKindFor(file)
  if (scriptKind === undefined) {
    return []
  }
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind)
  const violations: WcagViolation[] = []

  const visit = (node: ts.Node): void => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1
      for (const rule of rulesBrokenBy(node)) {
        violations.push({ file, line, rule, message: MESSAGES[rule] })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)

  return violations
}
