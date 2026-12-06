/** @typedef {import('./agentTools.contract.js').ToolInputSchema} ToolInputSchema */

// General category Cc: C0 controls (U+0000-U+001F), DEL and C1 controls (U+007F-U+009F).
const CONTROL_CHARACTERS = /\p{Cc}/gu
// U+202A-U+202E and U+2066-U+2069 (embeddings, overrides, isolates), plus the LRM, RLM and ALM marks.
const BIDI_CONTROL_CHARACTERS = /[\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/g
const LINE_BREAKS_AND_TABS = /[\t\n\r]/g

const SCHEMA_KEYWORDS = new Set([
  'type', 'description', 'properties', 'required', 'minLength', 'maxLength', 'pattern', 'enum', 'additionalProperties',
])

/** Removes control and bidi characters and trims. Tabs and line breaks become a space first, so words stay apart. */
function cleanText(value) {
  return value
    .replace(LINE_BREAKS_AND_TABS, ' ')
    .replace(CONTROL_CHARACTERS, '')
    .replace(BIDI_CONTROL_CHARACTERS, '')
    .trim()
}

/**
 * Makes agent-supplied text safe to show as plain text: trims, removes control and bidirectional control
 * characters, and rejects (never truncates) text longer than `maxLength` after cleaning. Instruction-like
 * words are left alone; the text is data and is never interpreted.
 * @param {string} value
 * @param {number} maxLength
 * @returns {string}
 */
export function sanitizeToolText(value, maxLength) {
  if (typeof value !== 'string') throw new TypeError('text must be a string')
  if (!Number.isInteger(maxLength) || maxLength < 1) throw new RangeError('maxLength must be a positive integer')
  const cleaned = cleanText(value)
  if (cleaned.length > maxLength) throw new RangeError(`text must be at most ${maxLength} characters`)
  return cleaned
}

/** Fails closed on anything the validator does not implement, so a schema typo cannot disable a check. */
function assertSupportedSchema(schema, label) {
  if (!schema || typeof schema !== 'object') throw new Error(`Unsupported schema at ${label}`)
  for (const keyword of Object.keys(schema)) {
    if (!SCHEMA_KEYWORDS.has(keyword)) throw new Error(`Unsupported schema keyword "${keyword}" at ${label}`)
  }
  if (schema.type !== 'object' && schema.type !== 'string') throw new Error(`Unsupported schema type at ${label}`)
  if (schema.type === 'object') {
    for (const [name, child] of Object.entries(schema.properties ?? {})) assertSupportedSchema(child, `${label}.${name}`)
  }
}

function validateString(schema, value, label) {
  if (typeof value !== 'string') throw new TypeError(`${label} must be a string`)
  const cleaned = cleanText(value)
  if (schema.minLength !== undefined && cleaned.length < schema.minLength) {
    throw new RangeError(`${label} must be at least ${schema.minLength} characters`)
  }
  if (schema.maxLength !== undefined && cleaned.length > schema.maxLength) {
    throw new RangeError(`${label} must be at most ${schema.maxLength} characters`)
  }
  if (schema.pattern !== undefined && !new RegExp(`^(?:${schema.pattern})$`, 'u').test(cleaned)) {
    throw new TypeError(`${label} has an invalid format`)
  }
  if (schema.enum !== undefined && !schema.enum.includes(cleaned)) {
    throw new TypeError(`${label} is not an allowed value`)
  }
  return cleaned
}

function validateObject(schema, value, label) {
  if (Object.prototype.toString.call(value) !== '[object Object]') throw new TypeError(`${label} must be an object`)
  const properties = schema.properties ?? {}
  const keys = Object.keys(value)
  // Anything not declared is rejected unless the schema says `additionalProperties: true`.
  if (schema.additionalProperties !== true) {
    for (const key of keys) {
      if (!Object.hasOwn(properties, key)) throw new TypeError(`${label}.${key} is not allowed`)
    }
  }
  for (const name of schema.required ?? []) {
    if (!Object.hasOwn(value, name)) throw new TypeError(`${label}.${name} is required`)
  }
  /** @type {Record<string, unknown>} */
  const result = {}
  for (const name of Object.keys(properties)) {
    if (!Object.hasOwn(value, name)) continue
    result[name] = validateValue(properties[name], value[name], `${label}.${name}`)
  }
  return result
}

function validateValue(schema, value, label) {
  return schema.type === 'object' ? validateObject(schema, value, label) : validateString(schema, value, label)
}

/**
 * Validates and sanitises tool input against the supported JSON Schema subset, before any approval or
 * state change. Returns a new, cleaned value and never modifies the input. Errors name the property,
 * never its value. Undeclared properties are rejected unless the schema opts in.
 * @param {ToolInputSchema} schema
 * @param {unknown} input
 * @returns {unknown}
 */
export function validateToolInput(schema, input) {
  assertSupportedSchema(schema, 'input')
  return validateValue(schema, input, 'input')
}
