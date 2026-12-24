import { describe, expect, it } from 'vitest'
import { scanWcagButtons } from './scanWcagButtons.ts'

const rulesOf = (source: string, file = 'Sample.tsx') => scanWcagButtons(file, source).map((item) => item.rule)
const component = (jsx: string) => `export const Sample = () => (\n  ${jsx}\n)\n`

describe('clickable-non-button', () => {
  it.each([
    ['div', '<div onClick={save}>Save</div>'],
    ['span', '<span onClick={save}>Save</span>'],
    ['li', '<li onClick={save}>Save</li>'],
    ['anchor without href', '<a onClick={save}>Save</a>'],
    ['self-closing div', '<div onClick={save} />'],
    ['another role', '<div role="tab" onClick={save}>Save</div>'],
    ['another role as an expression', "<div role={'presentation'} onClick={save}>Save</div>"],
  ])('flags a clickable %s', (_name, jsx) => {
    expect(rulesOf(component(jsx))).toEqual(['clickable-non-button'])
  })

  it.each([
    ['no click handler', '<div>Save</div>'],
    ['button role', '<div role="button" onClick={save}>Save</div>'],
    ['button role as an expression', "<span role={'button'} onClick={save}>Save</span>"],
    ['role only known at run time', '<div role={role} onClick={save}>Save</div>'],
    ['anchor with href', '<a href="/home" onClick={save}>Home</a>'],
    ['anchor whose spread may give href', '<a {...link} onClick={save}>Home</a>'],
    ['custom component', '<Card onClick={save}>Save</Card>'],
    ['member component', '<motion.div onClick={save}>Save</motion.div>'],
    ['dialog backdrop element', '<dialog onClick={close}>Text</dialog>'],
  ])('does not flag: %s', (_name, jsx) => {
    expect(rulesOf(component(jsx))).toEqual([])
  })
})

describe('button-without-name', () => {
  it.each([
    ['no children', '<button type="button" />'],
    ['whitespace only', '<button type="button">\n    </button>'],
    ['comment only', '<button type="button">{/* icon later */}</button>'],
    ['empty string', "<button type=\"button\">{''}</button>"],
    ['nothing rendered', '<button type="button">{null}{false}{undefined}</button>'],
    ['icon without a label', '<button type="button"><svg /></button>'],
    ['hidden text only', '<button type="button"><span aria-hidden="true">x</span></button>'],
    ['bare aria-hidden', '<button type="button"><span aria-hidden>x</span></button>'],
    ['image with empty alt', '<button type="button"><img src="a.png" alt="" /></button>'],
    ['empty aria-label', '<button type="button" aria-label="  "><svg /></button>'],
    ['empty fragment', '<button type="button"><></></button>'],
    ['title attribute only', '<button type="button" title="Close"><svg /></button>'],
  ])('flags a button with %s', (_name, jsx) => {
    expect(rulesOf(component(jsx))).toEqual(['button-without-name'])
  })

  it.each([
    ['text', '<button type="button">Save</button>'],
    ['text in a child element', '<button type="button"><strong>Save</strong></button>'],
    ['text in a fragment', '<button type="button"><>Save</></button>'],
    ['an expression', '<button type="button">{label}</button>'],
    ['a conditional', "<button type=\"button\">{busy ? 'Wait' : 'Save'}</button>"],
    ['aria-label', '<button type="button" aria-label="Close"><svg /></button>'],
    ['dynamic aria-label', '<button type="button" aria-label={label}><svg /></button>'],
    ['aria-labelledby', '<button type="button" aria-labelledby="heading-id" />'],
    ['image alt text', '<button type="button"><img src="a.png" alt="Close" /></button>'],
    ['svg title', '<button type="button"><svg><title>Close</title></svg></button>'],
    ['a labelled child', '<button type="button"><svg aria-label="Close" /></button>'],
    ['a custom component child', '<button type="button"><CloseLabel /></button>'],
    ['a spread that may name it', '<button type="button" {...rest} />'],
    ['a children prop', '<button type="button" children="Save" />'],
  ])('accepts a button with %s', (_name, jsx) => {
    expect(rulesOf(component(jsx))).toEqual([])
  })
})

describe('button-without-type', () => {
  it('flags a button without type', () => {
    expect(rulesOf(component('<button onClick={save}>Save</button>'))).toEqual(['button-without-type'])
  })

  it('accepts submit, a dynamic type and a spread', () => {
    expect(rulesOf(component('<button type="submit">Send</button>'))).toEqual([])
    expect(rulesOf(component('<button type={kind}>Send</button>'))).toEqual([])
    expect(rulesOf(component('<button {...rest}>Send</button>'))).toEqual([])
  })

  it('reports both problems of one button', () => {
    expect(rulesOf(component('<button><svg /></button>'))).toEqual(['button-without-type', 'button-without-name'])
  })
})

describe('report', () => {
  it('gives the file, the 1-based line of the opening tag and a message', () => {
    const source = [
      'export function Sample() {',
      '  return (',
      '    <section>',
      '      <div',
      '        onClick={save}',
      '      >',
      '        <button type="button" />',
      '      </div>',
      '    </section>',
      '  )',
      '}',
    ].join('\r\n')
    const violations = scanWcagButtons('src/Sample.tsx', source)
    expect(violations.map(({ file, line, rule }) => ({ file, line, rule }))).toEqual([
      { file: 'src/Sample.tsx', line: 4, rule: 'clickable-non-button' },
      { file: 'src/Sample.tsx', line: 7, rule: 'button-without-name' },
    ])
    for (const violation of violations) {
      expect(violation.message.length).toBeGreaterThan(20)
    }
  })

  it('reads JSX in .jsx and .js files', () => {
    const source = component('<div onClick={save}>Save</div>')
    expect(rulesOf(source, 'Sample.jsx')).toEqual(['clickable-non-button'])
    expect(rulesOf(source, 'sample.js')).toEqual(['clickable-non-button'])
  })

  it('ignores JSX-looking text in strings, comments and files that cannot hold JSX', () => {
    expect(rulesOf("const html = '<div onClick={save}></div>'\n// <button />\n", 'note.ts')).toEqual([])
    expect(rulesOf('<div onClick={save}></div>', 'readme.md')).toEqual([])
    expect(rulesOf('const value = <number>input\n', 'cast.ts')).toEqual([])
  })

  it('never runs the code it reads', () => {
    const marker = 'scanWcagButtonsRan'
    const source = `Reflect.set(globalThis, '${marker}', true)\n${component('<div onClick={save} />')}`
    expect(rulesOf(source)).toEqual(['clickable-non-button'])
    expect(Reflect.has(globalThis, marker)).toBe(false)
  })
})
