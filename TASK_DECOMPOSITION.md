# TASK_DECOMPOSITION.md: Lab 3

Work breakdown of the whole lab, one Part per assignment. Every commit in git log maps to exactly one row of a WBS table below, and each row is committed before the commit it describes. Read `Agent.md` and `project-rules.md` before any task.

## Part 1. Exercise 1: Semantic Engineer & Pro-Gamer Profile Card

### 1. Overview

- **Deliverable:** two React components, `DeveloperCard` and `SkillBadge`, rendered inside one `<main>` landmark.
- **Stack:** React 19 + Vite. JavaScript with JSX. Contracts are written as JSDoc typedefs. No TypeScript.
- **Styling:** CSS Modules for components (`Name.module.css`). Global files only for tokens, reset and layout, in `src/styles/`.
- **Goals:**
  - Zero `div` in the two component files. The only `div` in the project is `<div id="root">` in `index.html`.
  - HTTPS only. No `http://` anywhere in `src/`.
  - No horizontal scroll at 375px (and at 320px).
  - Lighthouse Accessibility score of 100, measured by the author in the browser.

### 2. Contract

This block is copied into `src/contracts/developer-card.contract.js` in E1-T05. The contract is committed before any component code.

```js
/**
 * @typedef {'Core' | 'Awareness' | 'Later'} SkillTier
 */

/**
 * @typedef {Object} Skill
 * @property {string} id      Stable unique id. Used as the React key.
 * @property {string} name
 * @property {SkillTier} tier
 */

/**
 * @typedef {Object} DeveloperCardProps
 * @property {string} [fullName]
 * @property {string} [role]
 * @property {string} [avatarUrl]  HTTPS only.
 * @property {Record<string, string | number>} [metrics]  Rendered as dt/dd pairs.
 * @property {Skill[]} [skills]
 */

/**
 * @typedef {Object} SkillBadgeProps
 * @property {string} name
 * @property {SkillTier} [tier]
 */

export {};
```

### 3. Invariants

1. `DeveloperCard` and `SkillBadge` are pure function components. Defaults are ES6 parameter defaults. No `defaultProps`.
2. `DeveloperCard.jsx` and `SkillBadge.jsx` contain none of these strings, not even in a comment: `<div`, `http://`, `style=`, `key={index}`.
3. The card root is `<article aria-labelledby={headingId}>`, with `headingId` from `useId()`. The card title is an `h2`.
4. The only state is `failedUrl` (the avatar URL that failed to load). Whether the initials show is a derived value: `failedUrl === avatarUrl`. No `useEffect`.
5. The avatar `<img>` has explicit `width="64"` and `height="64"`.

### 4. Default data

| Field | Value |
| --- | --- |
| `fullName` | `Võ Văn Thiện` |
| `role` | `Student at the University of Information Technology – VNU-HCM` |
| `avatarUrl` | `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=240` |
| `metrics` | `{ commits: 0, vdomNodes: 0, a11yScore: 0 }`. Placeholders, replaced by measured values in E1-T19. |
| `skills` | `sk-1` "React 19 createRoot + StrictMode" (Core); `sk-2` "Hooks: useState, useEffect, useId" (Core); `sk-3` "Semantic JSX" (Core); `sk-4` "React.memo" (Awareness) |

### 5. Work breakdown structure

One row is one task, one prompt and (except E1-T17 and E1-T20) one atomic commit. Commit messages are exact.

| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| E1-T01 | Verify the Vite scaffold and make the first commit | Vite scaffold, `Agent.md`, `project-rules.md` | `npm run build` and `npm run lint` pass. `npm ls --depth=0` lists only the template packages. Files staged by explicit path. | `chore: init react19 vite & rules` |
| E1-T02 | Write this WBS, contract and invariants | `TASK_DECOMPOSITION.md` | 20 WBS rows. Commit messages match the git log one to one. Commit lists exactly one file. | `docs(spec): add ex1 task decomposition and contract` |
| E1-T03 | Remove the Vite demo | `git rm` of `src/App.css`, `src/index.css`, `public/icons.svg`, `src/assets/*`; rewrite `src/main.jsx`, `src/App.jsx` | Build and lint pass. `main.jsx` uses `createRoot` inside `StrictMode`. `App` is a named export that returns `<main />`. No import points at a deleted file. | `chore(scaffold): remove Vite demo files` |
| E1-T04 | Set page title and description | `index.html` | Title is "Developer Profile Card". Meta description added. `<div id="root">`, favicon, charset, viewport and `lang="en"` kept. Build passes. | `chore(html): set page title and description` |
| E1-T05 | Commit the JSDoc contract | `src/contracts/developer-card.contract.js` | Exactly the four typedefs from section 2, then `export {};`. No functions, logic or imports. No `<div` or `http://` in comments. | `docs(ex1): add DeveloperCard JSDoc contract` |
| E1-T06 | Add the test script | `package.json` | `"test": "node --test \"src/**/*.test.js\""` added. Other scripts unchanged. No new dependency. Build passes. | `chore(test): add node test script` |
| E1-T07 | Add the `getInitials` helper, test first | `src/utils/getInitials.js`, `src/utils/getInitials.test.js` | First test run fails because the function is missing. Then all cases pass: `Võ Văn Thiện` gives `VT`, extra spaces are trimmed, one word gives one letter, `đặng văn lâm` gives `ĐL`, empty or non-string input gives `?`. Pure named export. Uses `Array.from`. | `feat(ex1): add getInitials helper with unit tests` |
| E1-T08 | Add the `SkillBadge` component | `src/components/SkillBadge.jsx`, `src/components/SkillBadge.module.css` | Named export. ES6 default `tier = 'Core'`. Returns `<li>` with name and tier as plain text. No `key` on the `<li>`. JSDoc points at `SkillBadgeProps`. CSS Module is minimal: one real declaration per class. Checks C1 to C4 print nothing. | `feat(ex1): add SkillBadge component` |
| E1-T09 | Add the semantic `DeveloperCard` structure | `src/components/DeveloperCard.jsx`, `src/components/DeveloperCard.module.css` | `article` with `aria-labelledby` from `useId()`, `header`, `hgroup` with `h2` and `p`, `img` with `width="64"` and `height="64"`, `dl` built with `Object.entries` and `<Fragment key={k}>`, `ul` of `SkillBadge` keyed by `skill.id`. Defaults match section 4. JSDoc points at `DeveloperCardProps`. No initials logic yet. CSS Module is minimal. C1 to C4 print nothing. | `feat(ex1): implement semantic DeveloperCard and SkillBadge` |
| E1-T10 | Render the card inside `<main>` | `src/App.jsx` | `App` returns `<main>` with exactly one `<h1>` and `<DeveloperCard />` with default props. Named export kept. Build and lint pass. C1 to C3 print nothing. | `feat(ex1): render DeveloperCard inside main landmark` |
| E1-T11 | Show initials when the avatar fails to load | `src/components/DeveloperCard.jsx` (and `.initials` in `DeveloperCard.module.css` if needed) | One `useState`: `failedUrl`. `showInitials` is `failedUrl === avatarUrl`. No `useEffect`, no second state. On `onError` the `img` is replaced by `<span role="img" aria-label={fullName}>` with `getInitials(fullName)`. `width` and `height` kept. Build, lint, test pass. C1 to C4 print nothing. | `feat(ex1): show initials when avatar fails to load` |
| E1-T12 | Add design tokens | `src/styles/tokens.css`, `src/main.jsx` | Colors, spacing, radii, font sizes, system font stack and card max width declared in `:root`. `main.jsx` gains one import line. Text contrast at least 4.5:1 and UI contrast at least 3:1, computed in the session. No CDN or web font. Build and lint pass. | `style(ex1): add design tokens` |
| E1-T13 | Add the box-sizing reset | `src/styles/reset.css`, `src/main.jsx` | `border-box` on all elements. Margins and list styles reset. `img` is `display: block` with `max-width: 100%`. Body uses tokens only. `main.jsx` gains one import line. C4 prints nothing. | `style(ex1): add box-sizing reset` |
| E1-T14 | Add the main landmark layout | `src/styles/layout.css`, `src/main.jsx` | Mobile-first styles for `main` and `h1` using tokens only. No component class selectors. `main.jsx` gains one import line. C4 prints nothing. | `style(ex1): add main landmark layout` |
| E1-T15 | Style the SkillBadge pills | `src/components/SkillBadge.module.css` | Pill style with tokens only. Long names wrap (`overflow-wrap`). `SkillBadge.jsx` untouched. C4 prints nothing. | `style(ex1): style SkillBadge tier badges` |
| E1-T16 | Add the responsive 375px CSS module | `src/components/DeveloperCard.module.css` | Mobile-first. Avatar and initials are `4rem` square. `overflow-wrap` on long text, no `white-space: nowrap`. Metrics in a grid, skills in a wrapping flex row. Tokens only. No `.jsx` change. Build, lint, test pass. C1 to C4 print nothing. User confirms no horizontal scroll at 375px and 320px. | `style(ex1): add responsive 375px CSS module` |
| E1-T17 | Run Lighthouse and fix findings (conditional) | Files named by the finding | The author runs Lighthouse on `npm run preview` (port 4173) and pastes the finding text. One fix per finding, no extra refactor. Build, lint, test and C1 to C4 pass. No commit if there is no finding. | `fix(a11y): <finding>` |
| E1-T18 | Document usage and checks | `README.md` | English README: commands and ports, `src` layout, constraints, the four text checks (PowerShell and Git Bash), known limits. No score or number that was not produced in the session. Build passes. | `docs(readme): document ex1 usage and checks` |
| E1-T19 | Replace placeholder metrics with measured values | `src/components/DeveloperCard.jsx` | Only the default `metrics` value changes. `commits` is `git rev-list --count HEAD` plus 1, and `a11yScore` is the Lighthouse score, both supplied by the author. `vdomNodes` stays `0`. Build, lint, test pass. C1 to C4 print nothing. | `feat(ex1): replace placeholder metrics with measured values` |
| E1-T20 | Final audit | No file changes | `npm run build`, `npm run lint`, `npm test` pass. `git status` is clean. `git log --oneline` matches this table one to one. C1 to C4 print nothing. | No commit |

### 6. Verification gate

Run before every commit, from the repo root. If any item fails, do not commit; report the failure.

1. `npm run build`
2. `npm run lint`
3. `npm test` (from E1-T06, once test files exist)
4. Four text checks. Each must print nothing.
   - **C1, no div in the components:** `<div` in `src/components/DeveloperCard.jsx` and `src/components/SkillBadge.jsx`.
   - **C2, no insecure URL:** `http://` in `src/**/*.{jsx,js,css}`.
   - **C3, no legacy API:** `React.Component`, `ReactDOM.render`, `defaultProps`, `import * as React`, `keyCode`, `alert(`, `dangerouslySetInnerHTML`, `innerHTML`, `style={{`, `key={i}`, `key={idx}`, `key={index}` in `src/**/*.{jsx,js}`.
   - **C4, no hard-coded color outside `tokens.css`:** hex colors, `rgb(`, `rgba(`, `hsl(`, `hsla(` in `src/**/*.css` except `tokens.css`.
5. `git show --stat HEAD` after the commit. It must list only the files named in the task.

PowerShell versions, run from `lab3-react19\`:

```powershell
# C1
Select-String -Path src\components\DeveloperCard.jsx, src\components\SkillBadge.jsx -Pattern '<div'
# C2
Get-ChildItem src -Recurse -Include *.jsx,*.js,*.css | Select-String -Pattern 'http://'
# C3
Get-ChildItem src -Recurse -Include *.jsx,*.js | Select-String -Pattern 'React\.Component|ReactDOM\.render|defaultProps|import \* as React|keyCode|alert\(|dangerouslySetInnerHTML|innerHTML|style=\{\{|key=\{(i|idx|index)\}'
# C4
Get-ChildItem src -Recurse -Include *.css | Where-Object Name -ne 'tokens.css' | Select-String -Pattern '#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\('
```

Git Bash equivalent of C1 and C2 (the literal slide 13 check):

```sh
grep -n '<div' src/components/DeveloperCard.jsx
grep -n 'http://' src/components/DeveloperCard.jsx
```

**Author's browser checks.** These are done by the author, not by the AI. The AI never reports a result for them.

- Serve the app through Vite (`npm run dev` on 5173, `npm run preview` on 4173). Never open it through `file://`.
- Elements panel: the Accessibility tree shows `article` (named by the heading), `h2`, a description list and a list named "Engineered Skills" with four items. The only `div` in the DOM is `#root`.
- Device toolbar at 375px and 320px: `document.documentElement.scrollWidth <= document.documentElement.clientWidth` prints `true`.
- Network panel: block the avatar request and reload. The initials `VT` appear and the layout does not jump.
- React DevTools Profiler: with the avatar blocked, `DeveloperCard` commits twice (mount and one update after `onError`). With the avatar allowed, it commits once.
- Console: no warning or error.
- Lighthouse on the preview build (Accessibility, Best Practices, Performance, including Cumulative Layout Shift), mobile and desktop.

### 7. Working rules

1. One sub-task per prompt. Do not start the next task.
2. Contract before code. This file (E1-T02) and the JSDoc contract (E1-T05) are committed before any component.
3. Do not commit if a check fails. Report the failure instead.
4. Stage files by explicit path. Never `git add .`, `git add -A` or `git commit -a`. Never push.
5. Never write a score, contrast ratio, render count or test result that was not produced in the same session. Mark it "not verified".

## Part 2. Repository layout

Document-only tasks that organise the repository for the whole lab: evidence and prompt logs per assignment in docs/, layout rules, README. No source file changes. The three slide 34 files stay at the root.

### Work breakdown structure

| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L-T01 | Write this WBS for the layout and Exercise 2 | `TASK_DECOMPOSITION.md` | Part 1 text unchanged except the title, intro and heading levels. Part 2 has 4 rows, Part 3 has 21 rows. Commit lists one file. | `docs(spec): add layout and ex2 task decomposition` |
| L-T02 | Archive Exercise 1 evidence and prompt log | `docs/evidence/EX1_DeveloperCard/*.png`, `docs/prompt_logs/EX1_DeveloperCard.txt` | 9 PNG files copied with their names, 1 log. Originals outside the repo untouched. | `docs(evidence): archive ex1 screenshots and prompt log` |
| L-T03 | Add repository layout rules | `project-rules.md` | New section 14 appended. Sections 1 to 13 unchanged. | `docs(rules): add repository layout rules` |
| L-T04 | Document the layout in the README | `README.md` | Lab-wide title, Repository layout section, Exercise 1 text unchanged except heading levels. | `docs(readme): document lab 3 repository layout` |

## Part 3. Exercise 2: Interactive Scientist & Pioneer Directory

### 3.1 Overview

- **Deliverable:** one React component, `ScientistDirectory` (`src/components/ScientistDirectory.jsx`), rendered as a `<section>` with the heading `<h2>Pioneer Directory</h2>`. Source: slides 18 and 19.
- **Features:**
  - Search by name, case-insensitive.
  - Minimum IQ filter, read with `valueAsNumber`.
  - Sort by `iq-desc` or `age-asc`, with `.toSorted()`.
  - A Delete button on every row, and a Reset button that restores the full list.
  - The result count is shown in `<output role="status" aria-live="polite">`.
- **Goals:**
  - No `useEffect`. Filtered and sorted rows are computed during render.
  - 100% of `input` and `select` elements have a `<label>`, with ids from `useId()`.
  - No horizontal scroll at 375px (and at 320px).

### 3.2 Contract

This block is copied into `src/contracts/scientist-directory.contract.js` in E2-T02. The contract is committed before any component code.

```js
/**
 * @typedef {Object} Pioneer
 * @property {string} id    Stable unique id. Used as the React key.
 * @property {string} name
 * @property {number} age
 * @property {number} iq
 */

/**
 * @typedef {'iq-desc' | 'age-asc'} PioneerSortKey
 */

/**
 * @typedef {Object} PioneerFilter
 * @property {string} query  Matched case-insensitively, after trimming.
 * @property {number} minIq
 * @property {PioneerSortKey} sortBy
 */

/**
 * @typedef {Object} ScientistDirectoryProps
 * @property {readonly Pioneer[]} [initialData]  Defaults to SMART_PEOPLE.
 */

export {};
```

### 3.3 Invariants

1. `ScientistDirectory` is a pure function component. The default is the ES6 parameter default `initialData = SMART_PEOPLE`. No `defaultProps`.
2. Exactly four `useState`: `people`, `query`, `minIq` (default `160`) and `sortBy` (default `'iq-desc'`).
3. `visible = selectVisiblePeople(people, { query, minIq, sortBy })` is computed during render. No `useEffect` in the file. No second list in state.
4. `selectVisiblePeople` is pure, never mutates its input, and uses `.filter` and `.toSorted`.
5. Delete is `setPeople(prev => prev.filter(p => p.id !== id))`. Reset is `setPeople(initialData)`. `SMART_PEOPLE` is frozen.
6. Every `input` and `select` has a `<label htmlFor={id}>`, with the id from `useId()`. The number input is read with `valueAsNumber`, and `NaN` becomes `0`.
7. The count is rendered in `<output role="status" aria-live="polite">`.
8. Rows are keyed by `p.id`. Every `button` has `type="button"`.
9. The file contains none of these strings: `<div`, `style=`, `.sort(`.
10. After a delete, focus moves to the Delete button of the next visible row, else of the previous one, else to the Search input. This happens in the click handler with `flushSync` and refs, not in an effect.

### 3.4 Data

`SMART_PEOPLE`, frozen, in this order:

| `id` | `name` | `age` | `iq` |
| --- | --- | --- | --- |
| `sp-1` | Johann Goethe | 82 | 210 |
| `sp-2` | Albert Einstein | 76 | 205 |
| `sp-3` | Leonardo da Vinci | 67 | 180 |
| `sp-4` | Isaac Newton | 84 | 190 |
| `sp-5` | James Maxwell | 48 | 190 |
| `sp-6` | William Sidis | 46 | 200 |

**Expected results** of `selectVisiblePeople(SMART_PEOPLE, filter)`. Fields not listed keep their defaults (`query: ''`, `minIq: 160`, `sortBy: 'iq-desc'`).

| Filter | Visible ids, in order |
| --- | --- |
| `minIq: 160`, `sortBy: 'iq-desc'` | `sp-1`, `sp-2`, `sp-6`, `sp-4`, `sp-5`, `sp-3` |
| `minIq: 160`, `sortBy: 'age-asc'` | `sp-6`, `sp-5`, `sp-3`, `sp-2`, `sp-1`, `sp-4` |
| `query: 'EIN'` | `sp-2` |
| `query: '  newton '` | `sp-4` |
| `minIq: 200` | `sp-1`, `sp-2`, `sp-6` |
| `minIq: 211` | empty |

### 3.5 Work breakdown structure

One row is one task, one prompt and (except E2-T16, E2-T18 and E2-T20) one atomic commit. Commit messages are exact.

| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| E2-T01 | Add the Exercise 2 rules for forms, lists and focus | `project-rules.md` | New section 15 appended: form labels, list keys and immutable updates, focus after delete. Sections 1 to 14 unchanged. | `docs(rules): add ex2 form, list and focus rules` |
| E2-T02 | Commit the JSDoc contract | `src/contracts/scientist-directory.contract.js` | Exactly the four typedefs from section 3.2, then `export {};`. No functions, logic or imports. No `<div` in comments. | `docs(ex2): add ScientistDirectory JSDoc contract` |
| E2-T03 | Add the sample data with stable ids, test first | `src/data/smartPeople.js`, `src/data/smartPeople.test.js` | First test run fails because the module is missing. Named export `SMART_PEOPLE` with the six rows of section 3.4, in that order. The array and every entry are frozen with `Object.freeze`. Each entry has exactly `id`, `name`, `age`, `iq`. Tests check six entries, unique `sp-N` ids, positive integer `age` and `iq`, and frozen array and entries. Build, lint and test pass. | `feat(ex2): normalize smartPeople schema with stable IDs` |
| E2-T04 | Add the `selectVisiblePeople` helper, test first | `src/utils/selectVisiblePeople.js`, `src/utils/selectVisiblePeople.test.js` | First test run fails because the function is missing. Then every row of the Expected results table passes, and a test proves the frozen input is not mutated. Pure named export. Uses `.filter` and `.toSorted`, no `.sort(`. | `feat(ex2): add selectVisiblePeople helper with unit tests` |
| E2-T05 | Render the directory list | `src/components/ScientistDirectory.jsx`, `src/components/ScientistDirectory.module.css` | Named export. ES6 default `initialData = SMART_PEOPLE`. `<section>` with `<h2>Pioneer Directory</h2>` and a `<ul>` of `<li key={p.id}>` showing name, age and IQ. One `useState`: `people`. JSDoc points at `ScientistDirectoryProps`. CSS Module is minimal. C1 to C5 print nothing. | `feat(ex2): render ScientistDirectory list with stable keys` |
| E2-T06 | Retitle the page for the whole lab | `index.html`, `src/App.jsx` | `<title>` and the only `<h1>` read "Lab 3: React 19 Exercises". In `App.jsx` only the `<h1>` text changes. Meta description covers both exercises. `<div id="root">`, favicon, charset, viewport and `lang="en"` kept. Build passes. | `chore(page): retitle page for lab 3 exercises` |
| E2-T07 | Render the directory inside `<main>` | `src/App.jsx` | `App` returns `<main>` with exactly one `<h1>`, then `<DeveloperCard />` and `<ScientistDirectory />` with default props. Named export kept. Build and lint pass. C1 to C3 print nothing. | `feat(ex2): render ScientistDirectory inside main landmark` |
| E2-T08 | Add search, minimum IQ filter and sort | `src/components/ScientistDirectory.jsx` | `query`, `minIq` (`160`) and `sortBy` (`'iq-desc'`) states added. Search `input`, number `input` and `select` each have a `<label htmlFor>` with an id from `useId()`. Number input uses `valueAsNumber`, `NaN` becomes `0`. Rows come from `selectVisiblePeople` during render. No `useEffect`, no second list in state. Build, lint, test pass. C1 to C5 print nothing. | `feat(ex2): add search, IQ filter & toSorted` |
| E2-T09 | Add Delete, Reset and the live count | `src/components/ScientistDirectory.jsx` | Each row has a Delete `<button type="button">` whose accessible name includes the person's name. Delete uses `prev.filter`. A Reset `<button type="button">` calls `setPeople(initialData)`. The visible count is in `<output role="status" aria-live="polite">`. Exactly four `useState`. Build, lint, test pass. C1 to C5 print nothing. | `feat(ex2): add delete/reset & live status` |
| E2-T10 | Add the `pickNextFocusId` helper, test first | `src/utils/pickNextFocusId.js`, `src/utils/pickNextFocusId.test.js` | First test run fails because the function is missing. Then all cases pass: given the visible ids and the deleted id it returns the next id, else the previous id, else `null`; an unknown id returns `null`. Pure named export. Input not mutated. | `feat(ex2): add pickNextFocusId helper with unit tests` |
| E2-T11 | Move focus after a delete | `src/components/ScientistDirectory.jsx` | In the Delete click handler: compute the target with `pickNextFocusId`, update state inside `flushSync`, then focus the target row's Delete button through a ref map, or the Search input through its ref when the result is `null`. No `useEffect`. Exactly four `useState`. Build, lint, test pass. C1 to C5 print nothing. | `feat(a11y): move focus to next row after delete` |
| E2-T12 | Add form control tokens | `src/styles/tokens.css` | Tokens for control border, background, text and focus ring color, control padding and minimum target size added to `:root`. Existing tokens unchanged. Text contrast at least 4.5:1, borders and focus ring at least 3:1, computed in the session. Build passes. | `style(ex2): add form control tokens` |
| E2-T13 | Add a global focus-visible outline | `src/styles/reset.css` | One `:focus-visible` rule using the focus ring tokens. No component class selectors. C4 prints nothing. | `style(a11y): add global focus-visible outline` |
| E2-T14 | Style the search form controls | `src/components/ScientistDirectory.module.css` | Labels, inputs, select and buttons styled with tokens only. Targets at least 24 by 24 CSS pixels. `ScientistDirectory.jsx` untouched. C4 prints nothing. | `style(ex2): style search form controls` |
| E2-T15 | Add the responsive 375px directory layout | `src/components/ScientistDirectory.module.css` | Mobile-first. Controls stack at 375px, `min-width` media query only if needed. `overflow-wrap` on names, no `white-space: nowrap`. Tokens only. No `.jsx` change. Build, lint, test pass. C1 to C5 print nothing. User confirms no horizontal scroll at 375px and 320px. | `style(ex2): add responsive 375px directory layout` |
| E2-T16 | Run Lighthouse and fix findings (conditional) | Files named by the finding | The author runs Lighthouse on `npm run preview` (port 4173) and pastes the finding text. One fix per finding, no extra refactor. Build, lint, test and C1 to C5 pass. No commit if there is no finding. | `fix(a11y): <finding>` |
| E2-T17 | Document Exercise 2 usage and checks | `README.md` | Exercise 2 section: features, `src` files, constraints, check C5 (PowerShell), known limits. Exercise 1 and layout sections unchanged. No score or number that was not produced in the session. Build passes. | `docs(readme): document ex2 usage and checks` |
| E2-T18 | Record AI failures (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that really happened in this repo, each with Prompt, AI Code, Bug, DevTools Proof, Engineering Fix and commit hash. No commit if no real AI failure was logged. | `docs(audit): record ex2 ai failures` |
| E2-T19 | Sync the commits metric with git history | `src/components/DeveloperCard.jsx` | Only `metrics.commits` changes, to `git rev-list --count HEAD` plus 2 (this commit and the E2-T21 evidence commit that follows), supplied by the author. After E2-T21, `git rev-list --count HEAD` equals the card value. Build, lint, test pass. C1 to C4 print nothing. | `fix(ex1): sync commits metric with git history` |
| E2-T20 | Final audit | No file changes | `npm run build`, `npm run lint`, `npm test` pass. `git status` is clean. `git log --oneline` matches the WBS tables of Parts 1 to 3 one to one. C1 to C5 print nothing. | No commit |
| E2-T21 | Archive Exercise 2 evidence and prompt log | `docs/evidence/EX2_ScientistDirectory/*.png`, `docs/prompt_logs/EX2_ScientistDirectory.txt` | Screenshots copied with their names, 1 log. Originals outside the repo untouched. No source file changes. | `docs(evidence): archive ex2 screenshots and prompt log` |

### 3.6 Verification gate

Run before every commit, from the repo root. If any item fails, do not commit; report the failure.

1. `npm run build`
2. `npm run lint`
3. `npm test`
4. Five text checks. Each must print nothing.
   - **C1, no div in the components:** `<div` in every file of `src/components/*.jsx`.
   - **C2, no insecure URL:** as in Exercise 1.
   - **C3, no legacy API:** as in Exercise 1.
   - **C4, no hard-coded color outside `tokens.css`:** as in Exercise 1.
   - **C5, no effect and no in-place sort:** `useEffect` in `src/components/ScientistDirectory.jsx`, `src/utils/selectVisiblePeople.js` and `src/utils/pickNextFocusId.js`; `.sort(` anywhere in `src/**/*.{jsx,js}`.
5. `git show --stat HEAD` after the commit. It must list only the files named in the task.

PowerShell versions of the new or changed checks, run from `lab3-react19\`. C2 to C4 use the Exercise 1 commands.

```powershell
# C1
Get-ChildItem src\components -Filter *.jsx | Select-String -Pattern '<div'
# C5
Select-String -Path src\components\ScientistDirectory.jsx, src\utils\selectVisiblePeople.js, src\utils\pickNextFocusId.js -Pattern 'useEffect' -ErrorAction SilentlyContinue
Get-ChildItem src -Recurse -Include *.jsx,*.js | Select-String -Pattern '\.sort\('
```

**Author's browser checks.** These are done by the author, not by the AI. The AI never reports a result for them.

- React DevTools Profiler: typing one character in the Search input gives exactly one commit.
- Delete Johann Goethe: only that `<li>` disappears from the Elements panel, and focus moves to the Delete button of the next visible row.
- Accessibility pane: every `input` and `select` has a name that comes from its label.
- Device toolbar at 375px and 320px: no horizontal scroll.
- Console: no warning or error.
- Lighthouse on the preview build (`npm run preview`, port 4173), mobile and desktop.

## Part 4. Exercise 3: KRAFTON PUBG VN Live Match Telemetry

### 4.1 Overview
`PubgMatchTelemetry` (src/components/PubgMatchTelemetry.jsx) shows live PVS telemetry for three Vietnamese squads (CES, TE, GE). A selector inside the component switches squads. A four-state machine (IDLE, LOADING, SUCCESS, ERROR) drives the view. Each squad switch or retry starts a real fetch of a local JSON file with an AbortController; the previous request is aborted in the effect cleanup. 35% simulated packet loss leads to an accessible error alert with a Reconnect Satellite button. Source: slides 20 to 23.

### 4.2 Contract
```js
/**
 * @typedef {Object} PubgSquad
 * @property {string} id        Stable id: 'ces', 'te' or 'ge'. React key and payload file name.
 * @property {string} name
 * @property {string} map
 * @property {string} phase
 * @property {number} alive
 * @property {number} kills
 * @property {string} wwcdProb  Display string from the slide, for example '68%'.
 * @property {string} status
 */

/**
 * @typedef {'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'} TelemetryStatus
 */

/**
 * @typedef {Object} TelemetryView
 * @property {TelemetryStatus} status
 * @property {PubgSquad | null} data  Not null only when status is 'SUCCESS'.
 * @property {string | null} error    Not null only when status is 'ERROR'.
 */

/**
 * @typedef {Object} FetchTelemetryOptions
 * @property {AbortSignal} [signal]
 * @property {typeof fetch} [fetchImpl]  Defaults to the global fetch. Injected in tests.
 * @property {() => number} [random]     Defaults to Math.random. Injected in tests.
 */

/**
 * @typedef {Object} PubgMatchTelemetryProps
 * @property {string} [initialSquadId]  Defaults to 'te'. An unknown id falls back to 'te'.
 */

export {};
```

### 4.3 Invariants
1. The component is one `<section aria-labelledby>` with `<h2>KRAFTON PUBG VN Live Telemetry</h2>`. The squad name is an `<h3>` inside the success `<article>`.
2. The view is always one of four shapes: `IDLE {data: null, error: null}`, `LOADING {null, null}`, `SUCCESS {data, null}`, `ERROR {null, message}`. Built only through `src/utils/telemetryView.js`. No `isLoading` / `isError` booleans.
3. State: `squadId`, `view` and (from E3-T12) `retryTick`. Nothing derived is stored.
4. Exactly one `useEffect`. It creates a new `AbortController`, sets `LOADING`, calls `fetchKraftonPubgTelemetry(squadId, { signal })` and returns `() => controller.abort()`. Dependencies are exactly `[squadId]` in E3-T09 and `[squadId, retryTick]` from E3-T12.
5. A rejection whose `name` is `'AbortError'` never changes the view.
6. The payload URL is built only from a whitelisted id: `/telemetry/${id}.json`. An unknown id rejects before any request.
7. Packet loss: after a successful HTTP response, `random() < 0.35` rejects with an `Error`. Exactly `0.35` passes. A non-OK HTTP status rejects. The payload must match the requested id.
8. IDLE, LOADING, SUCCESS and ERROR are drawn in a panel with the same minimum block size, `--telemetry-panel-min-height: 220px`, so switching states shifts nothing (CLS 0.00).
9. Error UI: `<section role="alert">` with "Blue-Zone Link Lost: {message}" and a `<button type="button">Reconnect Satellite</button>` that runs `setRetryTick((t) => t + 1)`, then moves focus to the selected squad button.
10. Squad buttons: `<button type="button" aria-pressed>`, keys are squad ids, label shows the full name. Clicking the selected squad starts nothing new.
11. The skeleton pulse stops under `prefers-reduced-motion: reduce`.
12. No `window.alert`, no `setInterval`, `fetch(` only in the fetch helper.

### 4.4 Data
| id | name | map | phase | alive | kills | wwcdProb | status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ces` | Cerberus Esports | Erangel | Phase 6 | 4 | 14 | `'68%'` | In Safe Zone |
| `te` | The Expendables | Miramar | Phase 7 | 4 | 18 | `'82%'` | Holding High Ground |
| `ge` | Genius Esports | Taego | Phase 5 | 3 | 9 | `'41%'` | Rotating Blue Zone |

`src/data/pubgVnSquads.js` exports them frozen as `PUBG_VN_SQUADS` (selector order). Each `public/telemetry/<id>.json` holds exactly the matching object. A test proves the two never drift.

### 4.5 Expected results of fetchKraftonPubgTelemetry
| Input | Expected |
| --- | --- |
| `'te'`, `random = () => 0.9`, fake fetch returns the `te` payload | Resolves to the `te` object; fake fetch was called once with `/telemetry/te.json` and the same `signal` |
| `'ces'`, `random = () => 0.1` | Rejects with an `Error` whose message mentions packet loss; `name` is not `'AbortError'` |
| `random = () => 0.35` | Resolves (boundary passes) |
| `'xyz'` | Rejects; fake fetch was **not** called |
| fake fetch returns status 503 | Rejects with an `Error` mentioning 503 |
| payload id differs from the requested id | Rejects |
| signal already aborted (fake fetch honours the signal) | Rejects with `name === 'AbortError'` |

### 4.6 Work breakdown structure
| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| E3-T01 | Write this WBS for Exercise 3 | `TASK_DECOMPOSITION.md` | Part 4 appended. Parts 1 to 3 unchanged. 22 rows. Commit lists one file. | `docs(spec): add ex3 task decomposition` |
| E3-T02 | Enable the exhaustive-deps lint rule | `.oxlintrc.json` | `"react/exhaustive-deps": "error"` added to `rules`. Nothing else changes. `npm run lint` passes on the current code. | `chore(lint): enable exhaustive-deps rule` |
| E3-T03 | Add the Exercise 3 rules | `project-rules.md` | New section 16 appended. Sections 1 to 15 unchanged. | `docs(rules): add ex3 async, abort and retry rules` |
| E3-T04 | Add the JSDoc contract | `src/contracts/pubg-match-telemetry.contract.js` | Exactly the five typedefs of section 4.2 and `export {};`. No function, no logic. Build and lint pass. | `docs(ex3): add PubgMatchTelemetry JSDoc contract` |
| E3-T05 | Add the squad data, test first | `src/data/pubgVnSquads.js`, `src/data/pubgVnSquads.test.js` | First test run fails because the module is missing. Named export `PUBG_VN_SQUADS` with the three rows of section 4.4, in that order, values unchanged. Array and entries frozen. Tests check count, unique ids, field types and frozen state. Build, lint and test pass. | `feat(ex3): add PUBG VN squad data with stable IDs` |
| E3-T06 | Add the static payloads, test first | `public/telemetry/ces.json`, `public/telemetry/te.json`, `public/telemetry/ge.json`, `src/data/telemetryPayloads.test.js` | First test run fails because the files are missing. Each JSON file holds exactly the matching `PUBG_VN_SQUADS` entry. The test reads the three files with `node:fs` and deep-equals them to the data. Build, lint and test pass. | `feat(ex3): add static squad telemetry payloads` |
| E3-T07 | Add the view state helpers, test first | `src/utils/telemetryView.js`, `src/utils/telemetryView.test.js` | First test run fails because the module is missing. Named exports `IDLE_VIEW`, `loadingView()`, `successView(data)`, `errorView(message)`. Every result is frozen and has exactly `status`, `data`, `error` with the shapes of invariant 2. Tests cover all four. Build, lint and test pass. | `feat(ex3): add telemetry view state helpers with unit tests` |
| E3-T08 | Add the abortable fetch helper, test first | `src/utils/fetchKraftonPubgTelemetry.js`, `src/utils/fetchKraftonPubgTelemetry.test.js` | First test run fails because the module is missing. Named exports `PACKET_LOSS_RATE` (0.35), `isKnownSquadId(id)` and `fetchKraftonPubgTelemetry(squadId, options)`. Every row of section 4.5 passes, using an injected fake fetch and random. No real network in tests. Build, lint and test pass. | `feat(ex3): add abortable telemetry fetch with packet loss` |
| E3-T09 | Implement the 4-state telemetry with AbortController | `src/components/PubgMatchTelemetry.jsx`, `src/components/PubgMatchTelemetry.module.css` | Named export, `initialSquadId = 'te'` with fallback. Section with h2, squad buttons (type button, aria-pressed, key id), state `squadId` and `view`. One `useEffect` with deps `[squadId]`: new AbortController, `loadingView()`, fetch with signal, `successView` or `errorView`, AbortError guard, cleanup abort. SUCCESS renders `<article aria-live="polite">` with h3 and a `dl` from `Object.entries` with Fragment keys. ERROR renders a paragraph with the message. CSS Module minimal. Build, lint, test pass. C1 to C7 as expected. | `feat(ex3): implement PUBG VN 4-state telemetry & AbortController` |
| E3-T10 | Render the telemetry inside `<main>` | `src/App.jsx` | `<PubgMatchTelemetry />` added after `<ScientistDirectory />` with default props. Nothing else changes. Build and lint pass. | `feat(ex3): render PubgMatchTelemetry inside main landmark` |
| E3-T11 | Describe Exercise 3 in the page metadata | `index.html` | Only the meta description changes and now names all three exercises. Title unchanged. Build passes. | `chore(page): describe exercise 3 in page metadata` |
| E3-T12 | Add the skeleton UI and the retry alert | `src/components/PubgMatchTelemetry.jsx`, `src/components/PubgMatchTelemetry.module.css` | IDLE renders the panel with "Radar idle.". LOADING renders `<section aria-busy="true">` "Syncing KRAFTON Radar...". ERROR renders `<section role="alert">` with "Blue-Zone Link Lost: {message}" and a `<button type="button">Reconnect Satellite</button>` that runs `setRetryTick((t) => t + 1)`. State `retryTick` added; deps exactly `[squadId, retryTick]`. Minimal CSS only. Build, lint, test pass. C1 to C7 as expected. | `feat(ex3): add skeleton UI & retry alert` |
| E3-T13 | Return focus after retry | `src/components/PubgMatchTelemetry.jsx` | The Reconnect handler increments `retryTick` and moves focus to the selected squad button through a ref. No `useEffect` added. Exactly one `useEffect` remains. Build, lint, test pass. | `feat(a11y): return focus to selected squad after retry` |
| E3-T14 | Add the telemetry panel tokens | `src/styles/tokens.css` | Only additions in `:root`: `--telemetry-panel-min-height: 220px`, skeleton colors that reuse existing color tokens, pulse duration. Existing tokens unchanged. Build passes. C4 prints nothing. | `style(ex3): add telemetry panel tokens` |
| E3-T15 | Add the blue-zone skeleton pulse | `src/components/PubgMatchTelemetry.module.css` | Skeleton uses the tokens, has the panel min height and a pulse animation that is disabled under `prefers-reduced-motion: reduce`. JSX untouched. C4 prints nothing. | `style(ex3): add blue-zone skeleton pulse` |
| E3-T16 | Add the responsive 375px layout | `src/components/PubgMatchTelemetry.module.css` | Mobile first. Section styled like the other cards. All four state panels share the min height. Squad buttons wrap, targets at least 24px (44px used). Tokens only, no nowrap. JSX untouched. User confirms no horizontal scroll at 375px and 320px. | `style(ex3): add responsive 375px telemetry layout` |
| E3-T17 | Fix Lighthouse findings (conditional) | Files named by the finding | Only if Lighthouse reports an Accessibility finding. One fix, no refactor. No commit if there is no finding. | `fix(a11y): <finding>` |
| E3-T18 | Document Exercise 3 in the README | `README.md` | New "Exercise 3" section after Exercise 2: features, source layout, constraints, C6/C7 commands, Known limits (D7 prop name, StrictMode cancel on load, aria-live note, randomness). Earlier sections unchanged. No scores or measured numbers. | `docs(readme): document ex3 usage and checks` |
| E3-T19 | Record AI failures (conditional) | `AI_FAILURE_AUDIT.md` | Only real Exercise 3 defects pasted by the user are appended after the existing entry, numbered from #02. Each has Prompt, AI Code, Bug, DevTools Proof, Engineering Fix with commit hash. No commit if none was logged. | `docs(audit): record ex3 ai failures` |
| E3-T20 | Sync the commits metric again | `src/components/DeveloperCard.jsx` | Only `metrics.commits` changes, to `git rev-list --count HEAD` plus 2 (this commit and the E3-T22 evidence commit), supplied by the author. Build, lint, test pass. | `fix(ex1): sync commits metric after ex3` |
| E3-T21 | Final audit | No file changes | build, lint, test, C1 to C7 pass; `git log` matches Parts 1 to 4 row by row. No commit. | (no commit) |
| E3-T22 | Archive Exercise 3 evidence | `docs/evidence/EX3_PubgMatchTelemetry/*.png`, `docs/prompt_logs/EX3_PubgMatchTelemetry.txt` | Screenshots and the prompt log copied from the author's folders, names unchanged. After the commit `git rev-list --count HEAD` equals the card value. | `docs(evidence): archive ex3 screenshots and prompt log` |

### 4.7 Verification gate
Before every commit: npm run build, npm run lint, npm test (when tests exist), C1 to C6 print nothing, C7 prints its three lines from E3-T09 on. Browser checks are done by the user with Network throttling Slow 3G.

## Part 5. Homework 1: Production Studio Drum Kit (+ app shell)

### 5.1 Overview
`DrumMachine` (src/homeworks/DrumMachine/) is a seven-pad drum kit played with the physical keys W, A, S, D, J, K, L (read through `e.code`, safe with the Vietnamese UniKey IME) or with the pointer. Sounds are synthesized with the Web Audio API. A hit log in an `aria-live` output and a visual decibel meter serve deaf and hard-of-hearing users. The task also adds an app shell: a hash-driven nav that shows either the exercises or one homework. Source: slide 26.

### 5.2 Contract
```js
/**
 * @typedef {'kick' | 'snare' | 'hihat-closed' | 'hihat-open' | 'clap' | 'tom-high' | 'tom-low'} DrumPadId
 */

/**
 * @typedef {Object} ToneRecipe
 * @property {'tone'} kind
 * @property {OscillatorType} wave
 * @property {number} startHz
 * @property {number} endHz
 * @property {number} durationMs
 * @property {number} gain      Peak gain, 0 to 1.
 */

/**
 * @typedef {Object} NoiseRecipe
 * @property {'noise'} kind
 * @property {BiquadFilterType} filter
 * @property {number} filterHz
 * @property {number} durationMs
 * @property {number} gain      Peak gain, 0 to 1.
 */

/**
 * @typedef {ToneRecipe | NoiseRecipe} DrumRecipe
 */

/**
 * @typedef {Object} DrumPad
 * @property {DrumPadId} id
 * @property {string} label     Visible name, for example 'Kick'.
 * @property {string} code      KeyboardEvent.code, for example 'KeyW'.
 * @property {string} keyLabel  Letter shown on the pad and in aria-keyshortcuts, for example 'W'.
 * @property {DrumRecipe} recipe
 */

/**
 * @typedef {Object} DrumHit
 * @property {string} id        crypto.randomUUID()
 * @property {DrumPadId} padId
 * @property {string} label
 * @property {string} keyLabel
 */

/**
 * @typedef {Object} DrumSynth
 * @property {(recipe: DrumRecipe) => void} play   Creates the AudioContext on first use.
 * @property {() => AnalyserNode | null} getAnalyser
 * @property {() => void} close                     Closes the context; a later play creates a new one.
 */

/**
 * @typedef {Object} KeyGuardEvent
 * @property {string} code
 * @property {boolean} repeat
 * @property {boolean} ctrlKey
 * @property {boolean} altKey
 * @property {boolean} metaKey
 * @property {{ tagName?: string, isContentEditable?: boolean } | null} target
 */

export {};
```

### 5.3 Invariants
1. DrumMachine is one `<section aria-labelledby>` with `<h2>HW1 Production Studio Drum Kit</h2>`, rendered only in the `hw1` view.
2. Seven pads come from `DRUM_PADS` only. Each is `<button type="button" aria-pressed aria-keyshortcuts>` showing its label and key letter; the React key is the pad id.
3. Shortcuts read `e.code` through `PAD_BY_CODE`. No `keyCode`, `which` or `charCode`; letters are never read from `e.key`.
4. `shouldHandleKey` rejects repeats, Ctrl/Alt/Meta combinations, targets that are input, textarea, select or contenteditable, and everything when shortcuts are off.
5. `useDrumKeyboard(padMap, onTriggerPad, isEnabled = true, onReleasePad)` adds keydown, keyup and blur listeners on window in one effect and removes all three in its cleanup. When disabled it adds none. `preventDefault` only for mapped keys.
6. The AudioContext is created lazily on the first play, resumed when suspended, closed when DrumMachine unmounts, and created only inside drumSynth.js.
7. Every sound ramps its gain to 0.0001 with `exponentialRampToValueAtTime` before its source stops.
8. Pad active state is a Set of pad ids: added on keydown or pointerdown, removed on keyup, pointerup, pointerleave, pointercancel and window blur.
9. Hit log: one `<output role="status" aria-live="polite">` (rule 4) with the last hit and the total; an `<ol>` with the last 8 hits, newest first, keyed by hit id. Updates are immutable.
10. Level meter: `<meter min="-60" max="0">` with a visible label and a dBFS text value. Its requestAnimationFrame loop lives only in LevelMeter and is cancelled in cleanup.
11. A labelled text input (Session name) and a labelled checkbox (Keyboard shortcuts, on by default). Typing in the input never plays a pad. Shortcuts can be turned off (WCAG 2.2 SC 2.1.4).
12. Shell: the view comes from the URL hash through `useSyncExternalStore`; unknown hashes show the exercises; the current nav link has `aria-current="page"`.

### 5.4 Drum pads
| Order | id | label | code | keyLabel | recipe |
| --- | --- | --- | --- | --- | --- |
| 1 | kick | Kick | KeyW | W | tone, sine, 150 → 45 Hz, 400 ms, gain 0.9 |
| 2 | snare | Snare | KeyA | A | noise, highpass 1500 Hz, 200 ms, gain 0.6 |
| 3 | hihat-closed | Closed Hi-Hat | KeyS | S | noise, highpass 7000 Hz, 60 ms, gain 0.35 |
| 4 | hihat-open | Open Hi-Hat | KeyD | D | noise, highpass 7000 Hz, 350 ms, gain 0.3 |
| 5 | clap | Clap | KeyJ | J | noise, bandpass 1200 Hz, 150 ms, gain 0.6 |
| 6 | tom-high | High Tom | KeyK | K | tone, sine, 220 → 160 Hz, 300 ms, gain 0.7 |
| 7 | tom-low | Low Tom | KeyL | L | tone, sine, 140 → 90 Hz, 350 ms, gain 0.7 |

### 5.5 Expected results of shouldHandleKey(event, isEnabled)
Base event: `{ code: 'KeyW', repeat: false, ctrlKey: false, altKey: false, metaKey: false, target: { tagName: 'BUTTON' } }`.
| Change from base | isEnabled | Expected |
| --- | --- | --- |
| none | true | true |
| none | false | false |
| repeat: true | true | false |
| ctrlKey: true | true | false |
| altKey: true | true | false |
| metaKey: true | true | false |
| target tagName 'INPUT' | true | false |
| target tagName 'TEXTAREA' | true | false |
| target tagName 'SELECT' | true | false |
| target { tagName: 'P', isContentEditable: true } | true | false |
| target null | true | true |

### 5.6 Expected results of toDecibels(samples)
`DB_FLOOR` is -60. RMS of the samples, 20·log10, rounded to an integer, clamped to [-60, 0].
| samples | Expected |
| --- | --- |
| [] | -60 |
| [0, 0, 0] | -60 |
| [1, -1] | 0 |
| [0.5, -0.5] | -6 |
| [0.001, -0.001] | -60 |
| [2, -2] | 0 |

### 5.7 Expected results of createDrumSynth({ createContext, random })
Tests use a fake AudioContext that records every call; `connect` returns its argument.
| Case | Expected |
| --- | --- |
| created, nothing played | createContext not called; getAnalyser() is null |
| play(kick recipe) | one context created; master gain → analyser → destination; one oscillator with type 'sine', frequency set to 150 then ramped to 45; start(t) and stop(t + 0.42) where t = currentTime |
| gain envelope of any play | setValueAtTime(peak, t), then exponentialRampToValueAtTime(0.0001, t + durationMs/1000) recorded before stop |
| play(snare recipe) | a buffer source with a buffer of round(sampleRate × 0.2) samples filled from `random`, a 'highpass' biquad at 1500 Hz, start and stop scheduled |
| second play | the same context is reused |
| context state 'suspended' | resume() is called |
| play({ kind: 'unknown' }) | throws TypeError |
| close() then play | the first context's close() called once; a new context is created |

### 5.8 Expected results of resolveView(hash)
| hash | Expected |
| --- | --- |
| '' | 'exercises' |
| '#' | 'exercises' |
| '#exercises' | 'exercises' |
| '#hw1' | 'hw1' |
| 'hw1' | 'hw1' |
| '#HW1' | 'exercises' |
| '#hw9' | 'exercises' |

### 5.9 Work breakdown structure
| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| H1-T01 | Write this WBS for Homework 1 | `TASK_DECOMPOSITION.md` | Part 5 appended. Parts 1 to 4 unchanged. 22 rows. Commit lists one file. | `docs(spec): add hw1 task decomposition` |
| H1-T02 | Add the Homework 1 and app shell rules | `project-rules.md` | New section 17 appended. Sections 1 to 16 unchanged. | `docs(rules): add hw1 keyboard, audio and shell rules` |
| H1-T03 | Add the JSDoc contract | `src/homeworks/DrumMachine/drum-machine.contract.js` | Exactly the code block of section 5.2. No function, no logic. Build and lint pass. | `docs(hw1): add DrumMachine JSDoc contract` |
| H1-T04 | Add the pad data, test first | `src/homeworks/DrumMachine/drumPads.js`, `src/homeworks/DrumMachine/drumPads.test.js` | First test run fails because the module is missing. Named exports `DRUM_PADS` (the seven pads of section 5.4 in order, array, pads and recipes frozen) and `PAD_BY_CODE` (a Map from code to pad built once at module level). Tests check count, unique ids and codes, the exact codes, recipe fields and frozen state. Build, lint, test pass. | `feat(hw1): add drum pad map keyed by e.code` |
| H1-T05 | Add the shortcut guard, test first | `src/homeworks/DrumMachine/shouldHandleKey.js`, `src/homeworks/DrumMachine/shouldHandleKey.test.js` | First test run fails because the module is missing. Named export `shouldHandleKey(event, isEnabled)`. Every row of section 5.5 passes. Pure, no DOM access. Build, lint, test pass. | `feat(hw1): add repeat, modifier and input guard for shortcuts` |
| H1-T06 | Add the decibel helper, test first | `src/homeworks/DrumMachine/levels.js`, `src/homeworks/DrumMachine/levels.test.js` | First test run fails because the module is missing. Named exports `DB_FLOOR` and `toDecibels(samples)`. Every row of section 5.6 passes. Build, lint, test pass. | `feat(hw1): add rms to decibel helper with unit tests` |
| H1-T07 | Add the drum synth, test first | `src/homeworks/DrumMachine/drumSynth.js`, `src/homeworks/DrumMachine/drumSynth.test.js` | First test run fails because the module is missing. Named export `createDrumSynth({ createContext = () => new AudioContext(), random = Math.random } = {})` returning a DrumSynth. Master gain 0.8 into an analyser into the destination. Every row of section 5.7 passes with a fake context. `new AudioContext` appears only as that default. Build, lint, test pass. | `feat(hw1): add web audio drum synth with click-free envelopes` |
| H1-T08 | Add the keyboard hook | `src/homeworks/DrumMachine/useDrumKeyboard.js` | `useDrumKeyboard(padMap, onTriggerPad, isEnabled = true, onReleasePad)` as invariant 5, using shouldHandleKey and `padMap.get(e.code)`. keyup releases the mapped pad; blur releases every pad in padMap. Deps honest. Build and lint pass (only the known warning). | `feat(hw1): add useDrumKeyboard hook with listener cleanup` |
| H1-T09 | Build the pads | `src/homeworks/DrumMachine/DrumMachine.jsx`, `src/homeworks/DrumMachine/DrumMachine.module.css` | Named export DrumMachine. Invariants 1, 2, 3, 6, 8. Synth from `useState(() => createDrumSynth())`, closed in an effect cleanup. Handlers in useCallback. Pointer: pointerdown plays and presses; pointerup, pointerleave, pointercancel release. onClick plays only when `event.detail === 0`. CSS minimal. Build, lint, test pass. | `feat(hw1): build accessible drum pads with keyboard and pointer input` |
| H1-T10 | Add the view resolver, test first | `src/shell/resolveView.js`, `src/shell/resolveView.test.js` | First test run fails because the module is missing. Named exports `VIEWS` (frozen: `{ id: 'exercises', label: 'Exercises 1–3' }`, `{ id: 'hw1', label: 'HW1 Drum Kit' }`) and `resolveView(hash)`. Every row of section 5.8 passes. Build, lint, test pass. | `feat(shell): add hash view resolver with unit tests` |
| H1-T11 | Add the hash navigation | `src/shell/useHashView.js`, `src/shell/SiteHeader.jsx`, `src/shell/SiteHeader.module.css`, `src/App.jsx` | `useHashView()` uses useSyncExternalStore with a hashchange subscription. SiteHeader renders `<header>` with the existing h1 text and `<nav aria-label="Lab sections">` listing VIEWS as links with aria-current="page" on the current one. App renders SiteHeader and `<main>` with DrumMachine for 'hw1' and the three exercises otherwise. Exercises unchanged. Build, lint, test pass. | `feat(shell): add hash navigation between exercises and homeworks` |
| H1-T12 | Add the hit log | `src/homeworks/DrumMachine/DrumMachine.jsx`, `src/homeworks/DrumMachine/DrumMachine.module.css` | Invariant 9. Build, lint, test pass. | `feat(hw1): add accessible hit log for deaf and hard-of-hearing users` |
| H1-T13 | Add the level meter | `src/homeworks/DrumMachine/LevelMeter.jsx`, `src/homeworks/DrumMachine/DrumMachine.jsx`, `src/homeworks/DrumMachine/DrumMachine.module.css` | Invariant 10, using toDecibels and `synth.getAnalyser()`. State updates only when the rounded value changes. Build, lint, test pass. | `feat(hw1): add visual decibel meter driven by an analyser` |
| H1-T14 | Add the session input and shortcut toggle | `src/homeworks/DrumMachine/DrumMachine.jsx`, `src/homeworks/DrumMachine/DrumMachine.module.css` | Invariant 11, labels through useId, the checkbox drives `isEnabled`. Build, lint, test pass. | `feat(hw1): add session name input and shortcut toggle` |
| H1-T15 | Add the drum kit tokens | `src/styles/tokens.css` | Only additions in `:root`, colors only as var() of existing tokens. Build passes. C4 prints nothing. | `style(hw1): add drum kit tokens` |
| H1-T16 | Add the responsive layout | `src/homeworks/DrumMachine/DrumMachine.module.css`, `src/shell/SiteHeader.module.css` | Mobile first, tokens only, no nowrap. Pads at least 44px. Pressed pads differ by more than color. JSX untouched. User confirms no horizontal scroll at 375px and 320px. | `style(hw1): add responsive 375px drum kit and header layout` |
| H1-T17 | Fix Lighthouse findings (conditional) | Files named by the finding | Only if Lighthouse on `#hw1` reports an Accessibility finding. No commit otherwise. | `fix(a11y): <finding>` |
| H1-T18 | Document the shell and Homework 1 | `README.md` | New sections "App shell" and "Homework 1" after Exercise 3. Earlier sections unchanged. Text checks C1', C8a to C8c. Known limits. No scores. | `docs(readme): document app shell and hw1` |
| H1-T19 | Record AI failures (conditional) | `AI_FAILURE_AUDIT.md` | Only real Homework 1 defects supplied by the author, appended after the last entry. No commit if none. | `docs(audit): record hw1 ai failures` |
| H1-T20 | Sync the commits metric | `src/components/DeveloperCard.jsx` | Only `metrics.commits` changes, to the number supplied by the author. Build, lint, test pass. | `fix(ex1): sync commits metric after hw1` |
| H1-T21 | Final audit | No file changes | Checks pass; git log matches Parts 1 to 5. No commit. | (no commit) |
| H1-T22 | Archive Homework 1 evidence | `docs/evidence/HW1_DrumMachine/*.png`, `docs/prompt_logs/HW1_DrumMachine.txt` | Copied from the author's folders, names unchanged. Commit count equals the card value. | `docs(evidence): archive hw1 screenshots and prompt log` |

### 5.10 Verification gate
Before every commit: npm run build, npm run lint (exactly the one known warning), npm test, C1' to C7 and C8a to C8c as described in the guide. Browser and audio checks are done by the user.

## Part 6. Homework 2: Polyphonic 88-Key Piano & FIFO Sequencer

### 6.1 Overview
`GrandPiano88` (src/homeworks/GrandPiano88/) generates an 88-key piano (A0, midi 21, to C8, midi 108) from the formula f = 440 × 2^((midi − 69) / 12). A Web Audio synth plays up to 8 voices and steals the oldest voice first (FIFO, ES6 Map). Each key is a `React.memo` component, so pressing one key re-renders only that key. A recorder stores `{ midi, freqHz, durationMs, deltaMs }` events and replays them at 0.5x, 1x or 2x; Stop Sequence and unmount cancel the replay with an AbortController. Source: slides 27 and 28.

### 6.2 Contract
```js
/**
 * @typedef {Object} PianoKeyData
 * @property {number} midi       21 to 108.
 * @property {string} noteName   Sharp names, for example 'A0', 'C#4'.
 * @property {boolean} isBlack
 * @property {number} freqHz     440 × 2^((midi − 69) / 12).
 */

/**
 * @typedef {Object} KeySlot
 * @property {PianoKeyData} white
 * @property {PianoKeyData | null} black   The black key that follows the white key, if any.
 */

/**
 * @typedef {Object} RecordedNote
 * @property {number} midi
 * @property {number} freqHz
 * @property {number} durationMs  Time the note was held.
 * @property {number} deltaMs     Time since the previous note started (0 for the first).
 */

/**
 * @typedef {Object} ScheduledNote
 * @property {number} midi
 * @property {number} freqHz
 * @property {number} startMs     From the start of the replay, already divided by the speed.
 * @property {number} durationMs  Already divided by the speed.
 */

/**
 * @typedef {0.5 | 1 | 2} ReplaySpeed
 */

/**
 * @typedef {'idle' | 'recording' | 'playing'} PianoMode
 */

/**
 * @typedef {Object} PianoKeyProps
 * @property {number} midi
 * @property {string} noteName
 * @property {boolean} isBlack
 * @property {boolean} isPressed
 * @property {(midi: number) => void} onNoteOn
 * @property {(midi: number) => void} onNoteOff
 */

export {};
```

### 6.3 Invariants
1. GrandPiano88 is one `<section aria-labelledby>` with `<h2>HW2 Polyphonic 88-Key Piano</h2>`, rendered only in the `hw2` view.
2. The 88 keys come only from `buildPianoKeys()`; no note name or frequency is typed by hand outside tests.
3. `PianoKey` is `memo(function PianoKey(...))` with exactly the props of PianoKeyProps. The parent passes stable `onNoteOn` / `onNoteOff` (useCallback) and a boolean `isPressed`, so one press re-renders one key.
4. Each key is `<button type="button" aria-pressed>` with its note name. Pointer: pointerdown on, pointerup / pointerleave / pointercancel off. Keyboard: Enter or Space keydown (not repeat) on, keyup off.
5. `PolyphonicSynth` keeps `voices` as a Map from midi to `{ osc, gain }` in insertion order. At `maxVoices` (8) the oldest key `voices.keys().next().value` is released before the new voice starts. A midi that already sounds is ignored.
6. Every voice starts at gain 0.0001, ramps to 0.2 in 10 ms, and on release ramps with `exponentialRampToValueAtTime(0.0001, t + 0.04)` before `osc.stop(t + 0.05)`.
7. The AudioContext is created lazily on the first noteOn, only as the default factory of PolyphonicSynth, and closed when GrandPiano88 unmounts.
8. One `mode` state: 'idle' | 'recording' | 'playing'. While playing, recording and live play from the computer keyboard are disabled.
9. Replay builds a pure schedule, waits with an abortable delay, and is cancelled by Stop Sequence and on unmount through one AbortController; afterwards all voices are stopped and no key stays pressed. AbortError is a normal outcome.
10. Status messages (voices in use, recording, playing, stopped) go in one `<output role="status" aria-live="polite">`.
11. At 375px the page has no horizontal scroll; the keyboard scrolls inside its own focusable, labelled container.

### 6.4 Expected results of buildPianoKeys() and midiToFrequency(midi)
| Check | Expected |
| --- | --- |
| length | 88 |
| white / black | 52 / 36 |
| first | { midi: 21, noteName: 'A0', isBlack: false, freqHz: 27.5 } |
| midi 22 | noteName 'A#0', isBlack true |
| midi 60 | noteName 'C4', freqHz 261.63 (±0.01) |
| midi 69 | noteName 'A4', freqHz 440 |
| last | { midi: 108, noteName: 'C8', isBlack: false }, freqHz 4186.01 (±0.01) |
| order | midi strictly increasing by 1 |
| frozen | array and every key frozen |

`groupIntoSlots(keys)`: 52 slots; 36 have a black key; slot 0 is { white A0, black A#0 }; slot 1 is { white B0, black null }; the last slot is { white C8, black null }.

### 6.5 Expected results of PolyphonicSynth (fake AudioContext)
| Case | Expected |
| --- | --- |
| constructed | no context created; voices.size 0 |
| noteOn(60, f) | one context; osc → gain → destination; frequency set to f; gain 0.0001 then ramp to 0.2 at t + 0.01; voices has 60 |
| noteOn(60, f) again | ignored, voices.size 1, no new oscillator |
| 9 different noteOn | voices.size 8; the first midi was released (its gain ramp to 0.0001 at t + 0.04 recorded before its stop at t + 0.05); the 9th midi is in voices |
| keys order after stealing | Map order = notes 2 to 9 |
| noteOff(unknown) | no throw, nothing changes |
| stopAll() | every voice released, voices.size 0 |
| close() then noteOn | first context closed once; a new context created |
| context 'suspended' on noteOn | resume() called |

### 6.6 Expected results of the recorder (now injected)
`createTakeRecorder(now)`; times in ms.
| Calls (time) | Expected `stop()` result |
| --- | --- |
| start(0) noteOn(60,f60) at 100, noteOff(60) at 400, noteOn(64,f64) at 600, noteOff(64) at 700, stop | [{ midi: 60, freqHz: f60, durationMs: 300, deltaMs: 0 }, { midi: 64, freqHz: f64, durationMs: 100, deltaMs: 500 }] |
| chord: noteOn 60 at 0, noteOn 64 at 0, noteOff 60 at 200, noteOff 64 at 250 | [{60, 200, 0}, {64, 250, 0}] (start order) |
| note still held at stop (noteOn 60 at 0, stop at 900) | [{60, durationMs 900, deltaMs 0}] |
| noteOff without noteOn | ignored |
| events before start or after stop | ignored |
| result | frozen array of frozen events |

### 6.7 Expected results of buildReplaySchedule(events, speed)
Events: [{60, f60, 300, 0}, {64, f64, 100, 500}, {67, f67, 200, 250}].
| speed | Expected (startMs, durationMs) |
| --- | --- |
| 1 | (0, 300), (500, 100), (750, 200) |
| 2 | (0, 150), (250, 50), (375, 100) |
| 0.5 | (0, 600), (1000, 200), (1500, 400) |
| 3 | throws RangeError |
| [] | [] |

`playSequence(schedule, { onNoteOn, onNoteOff, signal, delay })` with a fake delay: calls in time order; if the signal is aborted during a delay it rejects with an error named 'AbortError' and calls no further onNoteOn. `delay(ms, signal)` (real): resolves after ms; rejects AbortError immediately when already aborted or when aborted later, and clears its timer.

### 6.8 Expected results of computerKeyToMidi(code, octave)
| code | octave | Expected |
| --- | --- | --- |
| KeyA | 4 | 60 |
| KeyW | 4 | 61 |
| KeyJ | 4 | 71 |
| KeyK | 4 | 72 |
| KeyA | 0 | null (12 is below 21) |
| KeyH | 0 | 21 |
| KeyK | 7 | 108 |
| KeyW | 7 | 97 |
| KeyK | 8 | null (120 is above 108) |
| KeyQ | 4 | null |

### 6.9 Work breakdown structure
| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| H2-T01 | Write this WBS for Homework 2 | `TASK_DECOMPOSITION.md` | Part 6 appended. Parts 1 to 5 unchanged. 25 rows. | `docs(spec): add hw2 task decomposition` |
| H2-T02 | Add the Homework 2 rules | `project-rules.md` | New section 18 appended. Sections 1 to 17 unchanged. | `docs(rules): add hw2 polyphony, memo and sequencer rules` |
| H2-T03 | Add the JSDoc contract | `src/homeworks/GrandPiano88/grand-piano.contract.js` | Exactly the code block of section 6.2. Build and lint pass. | `docs(hw2): add GrandPiano88 JSDoc contract` |
| H2-T04 | Generate the keys, test first | `src/homeworks/GrandPiano88/pianoKeys.js`, `src/homeworks/GrandPiano88/pianoKeys.test.js` | First run fails. Exports `FIRST_MIDI` 21, `LAST_MIDI` 108, `midiToFrequency`, `midiToNoteName`, `buildPianoKeys` and frozen `PIANO_KEYS`. Section 6.4 rows pass. | `feat(hw2): generate 88 piano keys from midi 21 to 108` |
| H2-T05 | Group keys into slots, test first | `src/homeworks/GrandPiano88/pianoKeys.js`, `src/homeworks/GrandPiano88/pianoKeys.test.js` | Export `groupIntoSlots(keys)` and frozen `KEY_SLOTS`. Slot rows of section 6.4 pass. | `feat(hw2): group piano keys into 52 white-key slots` |
| H2-T06 | Add the synth voice pool, test first | `src/homeworks/GrandPiano88/PolyphonicSynth.js`, `src/homeworks/GrandPiano88/PolyphonicSynth.test.js` | First run fails. Class as slide 28 plus `{ createContext }` option, attack ramp, `noteOff` and stealing. Rows 1 to 6 and 9 of section 6.5 pass. | `feat(hw2): add 8-voice synth with FIFO voice stealing` |
| H2-T07 | Add release and cleanup, test first | `src/homeworks/GrandPiano88/PolyphonicSynth.js`, `src/homeworks/GrandPiano88/PolyphonicSynth.test.js` | `stopAll()`, `close()`, getter `activeCount`. Rows 7 and 8 pass; release order checked. | `feat(hw2): add click-free note-off envelope and stopAll` |
| H2-T08 | Add the computer key map, test first | `src/homeworks/GrandPiano88/computerKeyMap.js`, `src/homeworks/GrandPiano88/computerKeyMap.test.js` | Frozen `SEMITONE_BY_CODE` (13 codes of decision D4) and `computerKeyToMidi(code, octave)`. Section 6.8 rows pass. | `feat(hw2): add computer keyboard to midi map` |
| H2-T09 | Add the recorder, test first | `src/homeworks/GrandPiano88/recorder.js`, `src/homeworks/GrandPiano88/recorder.test.js` | `createTakeRecorder(now = () => performance.now())` with start, noteOn, noteOff, stop, isRecording. Section 6.6 rows pass. | `feat(hw2): add FIFO take recorder with injected clock` |
| H2-T10 | Add the replay, test first | `src/homeworks/GrandPiano88/replay.js`, `src/homeworks/GrandPiano88/replay.test.js` | `REPLAY_SPEEDS` [0.5, 1, 2], `buildReplaySchedule`, `delay`, `playSequence`. Section 6.7 rows pass; delay tested with node:test mock timers. | `feat(hw2): add speed-scaled replay with abortable delay` |
| H2-T11 | Add the PianoKey component | `src/homeworks/GrandPiano88/PianoKey.jsx`, `src/homeworks/GrandPiano88/GrandPiano88.module.css` | Invariants 3 and 4. Slide 27 markup plus pointerleave, pointercancel and Enter/Space handlers. CSS Module created with only `.key`, `.keyWhite`, `.keyBlack`. | `feat(hw2): add memoized PianoKey component` |
| H2-T12 | Render the piano | `src/homeworks/GrandPiano88/GrandPiano88.jsx`, `src/homeworks/GrandPiano88/GrandPiano88.module.css` | Invariants 1, 2, 5, 7. 52 slot `li` from KEY_SLOTS, synth from useState, closed on unmount, `pressedMidis` Set state. Minimal CSS. | `feat(hw2): render 88-key piano with pointer and keyboard input` |
| H2-T13 | Add the hw2 view | `src/shell/resolveView.js`, `src/shell/resolveView.test.js`, `src/App.jsx` | VIEWS gains `{ id: 'hw2', label: 'HW2 Piano 88' }`; test row '#hw2' → 'hw2'; App renders GrandPiano88 for 'hw2'. | `feat(shell): add hw2 view to navigation` |
| H2-T14 | Keep handlers stable | `src/homeworks/GrandPiano88/GrandPiano88.jsx` | `noteOn` / `noteOff` in useCallback with honest deps; no inline arrow passed to PianoKey; author confirms in the Profiler that one press renders one PianoKey. If T12 already satisfies this, the task changes only what the Profiler shows is needed; if nothing is needed it is skipped with no commit. | `perf(hw2): keep note handlers stable so one key re-renders` |
| H2-T15 | Add the sequencer controls | `src/homeworks/GrandPiano88/GrandPiano88.jsx`, `src/homeworks/GrandPiano88/GrandPiano88.module.css` | Invariants 8 and 9. Record / Stop recording, Play take, Stop Sequence buttons, speed radio group in a fieldset with legend. | `feat(hw2): add record, replay speed and stop sequence controls` |
| H2-T16 | Add the status output | `src/homeworks/GrandPiano88/GrandPiano88.jsx` | Invariant 10, text includes "Voices: n of 8". | `feat(hw2): announce voices and sequence status` |
| H2-T17 | Add the computer keyboard | `src/homeworks/GrandPiano88/GrandPiano88.jsx`, `src/homeworks/GrandPiano88/GrandPiano88.module.css` | One effect with keydown, keyup, blur on window, guard `shouldHandleKey` from DrumMachine, octave select (useId label), shortcuts checkbox; cleanup removes all three. | `feat(hw2): add computer keyboard octave select and toggle` |
| H2-T18 | Add the piano tokens | `src/styles/tokens.css` | Only additions, colors as var() of existing tokens. C4 empty. | `style(hw2): add piano tokens` |
| H2-T19 | Add the responsive layout | `src/homeworks/GrandPiano88/GrandPiano88.module.css` | Invariant 11. Black keys absolutely positioned in their slot. Pressed keys differ by more than color. JSX untouched. | `style(hw2): add responsive piano layout with inner scroll` |
| H2-T20 | Fix Lighthouse findings (conditional) | Files named by the finding | Only if Lighthouse on `#hw2` reports an Accessibility finding. | `fix(a11y): <finding>` |
| H2-T21 | Document Homework 2 | `README.md` | New section after Homework 1. No scores. | `docs(readme): document hw2` |
| H2-T22 | Record AI failures (conditional) | `AI_FAILURE_AUDIT.md` | Only real Homework 2 defects from the author. | `docs(audit): record hw2 ai failures` |
| H2-T23 | Sync the commits metric | `src/components/DeveloperCard.jsx` | Only `metrics.commits`, value from the author. | `fix(ex1): sync commits metric after hw2` |
| H2-T24 | Final audit | No file changes | Checks pass; log matches Parts 1 to 6. | (no commit) |
| H2-T25 | Archive Homework 2 evidence | `docs/evidence/HW2_GrandPiano88/*.png`, `docs/prompt_logs/HW2_GrandPiano88.txt` | Copied with names unchanged. | `docs(evidence): archive hw2 screenshots and prompt log` |

## Part 7. Homework 3: KRAFTON x PUBG Vietnam Championship & Airdrop Arena

### 7.1 Overview
`KraftonPubgVnArena` (src/homeworks/KraftonPubgVnArena/) shows PVS Finals ticket and G-Coin crate airdrops with an anti-drift countdown (`usePubgAirdropTimer`, resynced on `visibilitychange`), optimistic claims with an in-flight lock and rollback on 409 Looted Out against an in-memory mock server, a leaderboard of the Vietnamese squads te, ces, ge and agg sorted by WWCD, placement points or kill points, and a filtered kill feed. All numbers, prices and stock are sample data, labelled "Sample data, not official PVS results or prices." Source: slides 29 and 30.

### 7.2 Contract
```js
/**
 * @typedef {'WARMUP' | 'AIRDROP_LIVE' | 'LOOTED_OUT' | 'EXPIRED'} DropPhase
 */

/**
 * @typedef {Object} PubgCrateDrop
 * @property {string} id
 * @property {string} title           For example 'PVS Finals VIP Pass + 5,000 G-Coin'.
 * @property {number} priceVnd        Formatted with Intl.NumberFormat('vi-VN').
 * @property {number} remainingStock
 * @property {number} dropEpochMs
 */

/**
 * @typedef {'te' | 'ces' | 'ge' | 'agg'} PubgVnSquadId
 */

/**
 * @typedef {Object} PubgVnSquadStanding
 * @property {PubgVnSquadId} squadId
 * @property {string} squadName
 * @property {number} wwcdCount       Winner Winner Chicken Dinner count.
 * @property {number} placementPts
 * @property {number} killPts
 */

/**
 * @typedef {'wwcd' | 'placement' | 'kills' | 'total'} StandingSortKey
 */

/**
 * @typedef {Object} KillFeedEvent
 * @property {string} id
 * @property {PubgVnSquadId} killerSquadId
 * @property {PubgVnSquadId} victimSquadId
 * @property {string} weapon
 */

/**
 * @typedef {Object} ClaimResponse
 * @property {200 | 409} status
 * @property {number} remainingStock  Server stock after the request.
 * @property {string} [error]         'Looted Out' when status is 409.
 */

/**
 * @typedef {Object} ArenaState
 * @property {Readonly<Record<string, number>>} stock     Crate id to displayed stock.
 * @property {Readonly<Record<string, string>>} pending   Crate id to in-flight claimId.
 * @property {Readonly<Record<string, number>>} owned     Crate id to confirmed claims.
 * @property {string | null} lastError
 */

export {};
```

### 7.3 Invariants
1. KraftonPubgVnArena is one `<section aria-labelledby>` with `<h2>HW3 KRAFTON x PUBG Vietnam Airdrop Arena</h2>` and a visible notice "Sample data, not official PVS results or prices.", rendered only in the `hw3` view.
2. Remaining time is derived during render from `computeRemainingMs(targetEpochMs, nowMs, serverOffsetMs)` = `Math.max(0, targetEpochMs - (nowMs + serverOffsetMs))`. The clock state is `nowMs`; nothing counts down by subtraction.
3. `usePubgAirdropTimer(targetEpochMs, serverOffsetMs = 0, now = Date.now)` returns `{ remainingMs, isLive, nowMs }` (`nowMs` is the last clock tick, used to derive the phase without calling Date.now during render). Its one effect starts `setInterval` every 200 ms and a `visibilitychange` listener that resyncs when visible, and its cleanup clears both. It never sets state synchronously in the effect body. `setInterval` appears in no other file.
4. Phase comes only from `getDropPhase`. A crate can be claimed only in AIRDROP_LIVE with displayed stock above 0 and no pending claim.
5. Claims go through `arenaReducer`: started (stock − 1, pending set), confirmed (stock = server value, owned + 1), rejected (stock restored then set to server value, lastError set). State is never mutated. A second click while pending changes nothing.
6. The claim button keeps focus while pending: `aria-disabled="true"` and a guard in the handler, not the `disabled` attribute. Its text is "Claim" or "Claiming…".
7. The mock server is created once per arena with injected `delay`; every claim passes `{ signal }`; unmount aborts every pending claim; AbortError is a normal outcome.
8. Prices use `formatVnd`, one shared `Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`.
9. The leaderboard is a `<table>` with `<caption>`, `<th scope="col">` and `aria-sort` on the sorted column; rows come from `selectStandings` using `.toSorted()`; total is derived.
10. One `<form role="search">` holds the squad filter and sort selects, labelled with useId, with `preventDefault` on submit. The kill feed shows only events involving the selected squad. Counts go in `<output role="status" aria-live="polite">`.
11. Rejected claims are announced in an element with `role="alert"`.
12. Kill-feed rows use `content-visibility: auto` with `contain-intrinsic-size`. No inline style.

### 7.4 Sample data
Values as approved in the guide, section 0.2: four standings (te 3/58/47, ces 2/61/39, ge 2/44/52, agg 1/49/33), four crates (vip-pass, gcoin-600, gcoin-last, early-bird with prices 1990000, 149000, 149000, 990000; UI stock 5, 3, 1, 2; server stock 5, 3, 0, 2; drop offsets +45000, -60000, -60000, -1200000 ms), DROP_WINDOW_MS 600000, kill feed of 120 events with seed 2026.

### 7.5 Expected results
computeRemainingMs(target, now, offset):
| target | now | offset | Expected |
| --- | --- | --- | --- |
| 10000 | 4000 | 0 | 6000 |
| 10000 | 4000 | 1000 | 5000 |
| 10000 | 4000 | -1000 | 7000 |
| 10000 | 12000 | 0 | 0 |

formatCountdown(ms): 0 → '00:00'; 999 → '00:01'; 61000 → '01:01'; 3600000 → '1:00:00'; 3725000 → '1:02:05' (seconds rounded up).

getDropPhase({ nowMs, dropEpochMs: 1000, remainingStock, windowMs: 500 }):
| nowMs | stock | Expected |
| --- | --- | --- |
| 999 | 3 | WARMUP |
| 1000 | 3 | AIRDROP_LIVE |
| 1200 | 0 | LOOTED_OUT |
| 1500 | 3 | EXPIRED |
| 1500 | 0 | EXPIRED |

formatVnd: 1990000 → '1.990.000 ₫'; 149000 → '149.000 ₫'; 0 → '0 ₫' (after replacing   with a space).

arenaReducer from { stock: { a: 2 }, pending: {}, owned: {}, lastError: null }:
| Action | Expected |
| --- | --- |
| CLAIM_STARTED a, c1 | stock a 1, pending a c1 |
| then CLAIM_STARTED a, c2 | same object returned (lock) |
| then CLAIM_CONFIRMED a, c1, remainingStock 1 | stock a 1, pending {}, owned a 1 |
| CLAIM_STARTED when stock a is 0 | same object returned |
| CLAIM_STARTED a, c1 then CLAIM_REJECTED a, c1, remainingStock 0, error 'Looted Out' | stock a 0, pending {}, owned {}, lastError 'Looted Out' |
| CLAIM_REJECTED with a claimId that is not pending | same object returned |
| CLAIM_STARTED then CLAIM_ABORTED a, c1 | stock restored to 2, pending {} |
| DISMISS_ERROR | lastError null |
| unknown type | throws TypeError |
Every changed state is a new object; the input state is never mutated (checked with Object.freeze on the input).

mock server createMockArenaServer({ serverStock: { a: 1, b: 0 }, delay: instant }):
| Call | Expected |
| --- | --- |
| claimCrate('a', 'c1') | { status: 200, remainingStock: 0 } |
| claimCrate('a', 'c1') again | same answer, stock not decremented twice |
| claimCrate('a', 'c2') | { status: 409, error: 'Looted Out', remainingStock: 0 } |
| claimCrate('b', 'c3') | 409 |
| claimCrate('zzz', 'c4') | rejects TypeError (unknown crate) |
| aborted signal | rejects with name 'AbortError', stock unchanged |

selectStandings(rows, { squadId, sortBy }) with the sample rows:
| squadId | sortBy | Expected ids |
| --- | --- | --- |
| 'all' | 'wwcd' | te, ces, ge, agg |
| 'all' | 'placement' | ces, te, agg, ge |
| 'all' | 'kills' | ge, te, ces, agg |
| 'all' | 'total' | te, ces, ge, agg |
| 'agg' | 'wwcd' | agg |
| 'all' | 'unknown' | throws RangeError |
Ties break by total, then by squadId. Input array unchanged. Each row gains `totalPts`.

generateKillFeed(count, seed): 120 events for (120, 2026); ids 'kf-001' … 'kf-120'; killer never equals victim; weapons from the list; same seed gives deepEqual output; different seed gives different output. filterKillFeed(events, 'all') returns all; filterKillFeed(events, 'te') returns only events where te is killer or victim.

### 7.6 Work breakdown structure
| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| H3-T01 | Write this WBS for Homework 3 | `TASK_DECOMPOSITION.md` | Part 7 appended. Parts 1 to 6 unchanged. 27 rows. | `docs(spec): add hw3 task decomposition` |
| H3-T02 | Add the Homework 3 rules | `project-rules.md` | New section 19 appended. Sections 1 to 18 unchanged. | `docs(rules): add hw3 timer, optimistic claim and sample data rules` |
| H3-T03 | Add the JSDoc contract | `src/homeworks/KraftonPubgVnArena/pubg-vn-arena.contract.js` | Exactly the code block of section 7.2. | `docs(hw3): add PUBG VN arena JSDoc contract` |
| H3-T04 | Add the sample data, test first | `src/homeworks/KraftonPubgVnArena/arenaData.js`, `src/homeworks/KraftonPubgVnArena/arenaData.test.js` | Exports `SAMPLE_DATA_NOTICE`, `DROP_WINDOW_MS`, frozen `SQUAD_STANDINGS`, frozen `CRATE_SEEDS` and `buildSampleCrates(nowMs)` returning PubgCrateDrop objects. Values of section 7.4. | `feat(hw3): add labelled sample crates and squad standings` |
| H3-T05 | Add remaining time and countdown, test first | `src/homeworks/KraftonPubgVnArena/airdropClock.js`, `src/homeworks/KraftonPubgVnArena/airdropClock.test.js` | `computeRemainingMs`, `formatCountdown`; rows of 7.5 pass. | `feat(hw3): add anti-drift remaining time and countdown format` |
| H3-T06 | Add the phase, test first | `src/homeworks/KraftonPubgVnArena/airdropClock.js`, `src/homeworks/KraftonPubgVnArena/airdropClock.test.js` | `DROP_PHASES` and `getDropPhase`; rows of 7.5 pass. | `feat(hw3): derive airdrop phase from clock and stock` |
| H3-T07 | Add VND formatting, test first | `src/homeworks/KraftonPubgVnArena/formatVnd.js`, `src/homeworks/KraftonPubgVnArena/formatVnd.test.js` | Rows of 7.5 pass. | `feat(hw3): format prices in vietnamese dong` |
| H3-T08 | Add the claim reducer, test first | `src/homeworks/KraftonPubgVnArena/arenaReducer.js`, `src/homeworks/KraftonPubgVnArena/arenaReducer.test.js` | `createArenaState(crates)`, `arenaReducer` with CLAIM_STARTED, CLAIM_CONFIRMED, DISMISS_ERROR; lock rows pass. | `feat(hw3): add optimistic claim reducer with in-flight lock` |
| H3-T09 | Add rollback, test first | `src/homeworks/KraftonPubgVnArena/arenaReducer.js`, `src/homeworks/KraftonPubgVnArena/arenaReducer.test.js` | CLAIM_REJECTED and CLAIM_ABORTED; all reducer rows of 7.5 pass. | `feat(hw3): roll back optimistic claim on 409 looted out` |
| H3-T10 | Add the mock server, test first | `src/homeworks/KraftonPubgVnArena/mockArenaServer.js`, `src/homeworks/KraftonPubgVnArena/mockArenaServer.test.js` | `createMockArenaServer({ serverStock, latencyMs = 800, delay })`; rows of 7.5 pass. | `feat(hw3): add idempotent mock arena server with 409` |
| H3-T11 | Add standings selection, test first | `src/homeworks/KraftonPubgVnArena/standings.js`, `src/homeworks/KraftonPubgVnArena/standings.test.js` | `SORT_OPTIONS`, `selectStandings`; rows of 7.5 pass; no `.sort(`. | `feat(hw3): add standings filter and sort by wwcd, placement, kills` |
| H3-T12 | Add the kill feed, test first | `src/homeworks/KraftonPubgVnArena/killFeed.js`, `src/homeworks/KraftonPubgVnArena/killFeed.test.js` | `WEAPONS`, `generateKillFeed(count, seed)` with a small seeded PRNG, `filterKillFeed`, frozen `SAMPLE_KILL_FEED`; rows of 7.5 pass. | `feat(hw3): add seeded sample kill feed and squad filter` |
| H3-T13 | Add the timer hook | `src/homeworks/KraftonPubgVnArena/usePubgAirdropTimer.js` | Invariant 3. Lint passes with only the known warning. C10, C11. | `feat(hw3): add usePubgAirdropTimer with visibilitychange resync` |
| H3-T14 | Add the crate card | `src/homeworks/KraftonPubgVnArena/CrateCard.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.module.css` | `<article>` with h4 title, price, stock, phase text, countdown in `<time>` for WARMUP, Claim button per invariant 6 (handler is a prop). | `feat(hw3): build crate cards with live countdown and phase` |
| H3-T15 | Add the hw3 view | `src/shell/resolveView.js`, `src/shell/resolveView.test.js`, `src/App.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx` | VIEWS gains `{ id: 'hw3', label: 'HW3 PUBG VN Arena' }`; test row; App branch; KraftonPubgVnArena created as a stub with the h2 and the sample-data notice. | `feat(shell): add hw3 view to navigation` |
| H3-T16 | Compose the arena | `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.module.css` | Invariant 1; crates from `useState(() => buildSampleCrates(Date.now()))`; h3 "Airdrops" and a list of CrateCard; claim handler not wired yet (no-op). | `feat(hw3): compose arena with sample data notice` |
| H3-T17 | Wire optimistic claims | `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.module.css` | Invariants 4, 5, 6, 7, 11. | `feat(hw3): wire optimistic claim with rollback and abort on unmount` |
| H3-T18 | Add the leaderboard | `src/homeworks/KraftonPubgVnArena/Leaderboard.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.module.css` | Invariants 9 and 10 (filter form lives in KraftonPubgVnArena and is shared). | `feat(hw3): add accessible leaderboard with filter and sort` |
| H3-T19 | Add the kill feed list | `src/homeworks/KraftonPubgVnArena/KillFeed.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx`, `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.module.css` | Invariants 10 and 12. | `feat(hw3): add filtered kill feed with content-visibility rows` |
| H3-T20 | Add the arena tokens | `src/styles/tokens.css` | Only additions, colors as var() of existing tokens. | `style(hw3): add arena tokens` |
| H3-T21 | Add the responsive layout | `src/homeworks/KraftonPubgVnArena/KraftonPubgVnArena.module.css` | Mobile first; kill-feed rows switch to `--feed-row-height`; table scrolls inside its own labelled container if needed; page no horizontal scroll at 375px and 320px. | `style(hw3): add responsive 375px arena layout` |
| H3-T22 | Fix Lighthouse findings (conditional) | Files named by the finding | Only if Lighthouse on `#hw3` reports an Accessibility finding. | `fix(a11y): <finding>` |
| H3-T23 | Document Homework 3 | `README.md` | New section after Homework 2 including the sample-data sentence. No scores. | `docs(readme): document hw3 and sample data` |
| H3-T24 | Record AI failures | `AI_FAILURE_AUDIT.md` | Only real defects supplied by the author, appended. Skipped with no commit only if there are none. | `docs(audit): record hw3 ai failures` |
| H3-T25 | Sync the commits metric | `src/components/DeveloperCard.jsx` | Only `metrics.commits`, value from the author. | `fix(ex1): sync commits metric after hw3` |
| H3-T26 | Final audit | No file changes | Checks pass; log matches Parts 1 to 7. | (no commit) |
| H3-T27 | Archive Homework 3 evidence | `docs/evidence/HW3_KraftonPubgVnArena/*.png`, `docs/prompt_logs/HW3_KraftonPubgVnArena.txt` | Copied, names unchanged. | `docs(evidence): archive hw3 screenshots and prompt log` |

## Part 8. Bonus Exercise: "Hẹn Hò Nhưng Không Yêu" Situationship FSM

### 8.1 Overview
`SituationshipAnalyzer` (src/homeworks/BonusSituationship/) replaces the boolean soup `isDating && !isLoved && !hasTitle` with a finite state machine of four phases. Effort is asymmetric: Em's tries weigh 0.1, Ai đó's parts weigh 50. Scores and the red flag are derived during render from raw inputs and an immutable signal log. While the phase is DATING_NO_LOVE, a 5-second reply timer (abortable) moves the phase to GHOSTED_EXIT; sending a message restarts it, and unmount or Unbind cancels it. Source: slides 31 and 32.

### 8.2 Contract
```js
/**
 * @typedef {'FRIENDS' | 'DATING_NO_LOVE' | 'OFFICIAL_LOVE' | 'GHOSTED_EXIT'} RelationshipPhase
 */

/**
 * @typedef {'START_DATING' | 'CONFIRM_LOVE' | 'GHOST_TIMEOUT' | 'UNBIND' | 'RESET'} RelationshipEvent
 */

/**
 * @typedef {Object} EffortSignal
 * @property {string} id           crypto.randomUUID()
 * @property {'EM' | 'AI_DO'} actor
 * @property {'EM' | 'AI_DO'} type Same value as actor (slide 32 log entry shape).
 * @property {number} steps
 * @property {number} multiplier   0.1 for EM, 50 for AI_DO.
 * @property {number} impact       steps × multiplier.
 */

export {};
```

### 8.3 Invariants
1. The UI is `<article aria-label="Hẹn Hò Nhưng Không Yêu Analyzer" lang="vi">` inside a section with `<h2>Bonus Exercise: Situationship FSM</h2>`, rendered only in the `bonus` view.
2. Phase is one state value of RelationshipPhase, changed only through `transition(phase, event)`. No isDating, isLoved or hasTitle anywhere.
3. Raw state: phase, myTries, rivalTries, signals. myImpact = myTries × 0.1, rivalImpact = rivalTries × 50, isRedFlag = phase === 'DATING_NO_LOVE' && myImpact < rivalImpact, all derived during render. No effect synchronizes derived values.
4. One effect, deps [phase, myTries]: only in DATING_NO_LOVE it creates an AbortController, waits 5000 ms with the abortable delay, then applies GHOST_TIMEOUT; its cleanup aborts. AbortError is ignored.
5. Signals are appended with [...prev, signal]; the list shows the last 10, newest first, keyed by id.
6. Both number inputs have visible labels through useId, read valueAsNumber and never store NaN or negative values.
7. `<output role="status" aria-live="polite">` shows '[RED-FLAG] Red Flag: Hẹn hò nhưng không yêu — Giải phóng bộ nhớ!' or '[OK] Stable', and the phase.
8. A `<meter min="0" max="1">` shows Em's share of effort impact with a visible label and a text value.
9. Only the short phrases of slides 31 and 32 are used; no song lyrics are added.

### 8.4 Expected results
transition(phase, event):
| phase | event | Expected |
| --- | --- | --- |
| FRIENDS | START_DATING | DATING_NO_LOVE |
| DATING_NO_LOVE | CONFIRM_LOVE | OFFICIAL_LOVE |
| DATING_NO_LOVE | GHOST_TIMEOUT | GHOSTED_EXIT |
| FRIENDS | UNBIND | GHOSTED_EXIT |
| DATING_NO_LOVE | UNBIND | GHOSTED_EXIT |
| OFFICIAL_LOVE | UNBIND | GHOSTED_EXIT |
| GHOSTED_EXIT | RESET | FRIENDS |
| OFFICIAL_LOVE | GHOST_TIMEOUT | OFFICIAL_LOVE |
| GHOSTED_EXIT | START_DATING | GHOSTED_EXIT |
| FRIENDS | CONFIRM_LOVE | FRIENDS |
| 'NOPE' | START_DATING | throws TypeError |

computeImpacts(myTries, rivalTries): (100, 1) → { myImpact: 10, rivalImpact: 50, emShare: 1/6 }; (500, 1) → { 50, 50, 0.5 }; (0, 0) → { 0, 0, 0 }.
isRedFlag(phase, myImpact, rivalImpact): ('DATING_NO_LOVE', 10, 50) → true; ('DATING_NO_LOVE', 50, 50) → false; ('OFFICIAL_LOVE', 10, 50) → false; ('FRIENDS', 10, 50) → false.
createSignal('EM', 1, () => 'id-1') → { id: 'id-1', actor: 'EM', type: 'EM', steps: 1, multiplier: 0.1, impact: 0.1 } frozen; createSignal('AI_DO', 1, …) impact 50; createSignal('X', 1, …) throws TypeError.
appendSignal(log, s) returns a new frozen array, input unchanged. latestSignals(log, 10) returns at most 10, newest first.
sanitizeCount(valueAsNumber): NaN → 0; -3 → 0; 2.7 → 2; 42 → 42.

### 8.5 Work breakdown structure
| ID | Task | File | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| B-T01 | Write this WBS for the bonus | `TASK_DECOMPOSITION.md` | Part 8 appended. Parts 1 to 7 unchanged. 18 rows. | `docs(spec): add bonus situationship task decomposition` |
| B-T02 | Add the bonus rules | `project-rules.md` | New section 20 appended. Sections 1 to 19 unchanged except two renames in section 14: the evidence folder `HW4_BonusSituationship` becomes `BONUS_Situationship`, and "(counted as HW4)" is removed. | `docs(rules): add bonus fsm and ghosting rules` |
| B-T03 | Add the JSDoc contract | `src/homeworks/BonusSituationship/situationship.contract.js` | Exactly the code block of section 8.2. | `docs(bonus): add Situationship JSDoc contract` |
| B-T04 | Model the state machine, test first | `src/homeworks/BonusSituationship/situationshipModel.js`, `src/homeworks/BonusSituationship/situationshipModel.test.js` | First run fails. `PHASES`, `EFFORT_WEIGHTS`, `transition`, `computeImpacts`, `isRedFlag`; transition, impact and red-flag rows of 8.4 pass. | `feat(fsm): model HenHoKhongYeu state machine` |
| B-T05 | Add the signal helpers, test first | `src/homeworks/BonusSituationship/situationshipModel.js`, `src/homeworks/BonusSituationship/situationshipModel.test.js` | `createSignal`, `appendSignal`, `latestSignals`, `sanitizeCount`; rows of 8.4 pass. | `feat(bonus): add immutable effort signal log helpers` |
| B-T06 | Add the analyzer with inputs | `src/homeworks/BonusSituationship/SituationshipAnalyzer.jsx`, `src/homeworks/BonusSituationship/SituationshipAnalyzer.module.css` | Invariants 1 and 6; raw state phase, myTries, rivalTries. No effect yet. | `feat(bonus): add situationship analyzer with labelled effort inputs` |
| B-T07 | Add the bonus view | `src/shell/resolveView.js`, `src/shell/resolveView.test.js`, `src/App.jsx` | VIEWS gains `{ id: 'bonus', label: 'Bonus Exercise' }`; test row; App branch. | `feat(shell): add bonus view to navigation` |
| B-T08 | Add the derived red flag, meter and ghosting cleanup | `src/homeworks/BonusSituationship/SituationshipAnalyzer.jsx`, `src/homeworks/BonusSituationship/SituationshipAnalyzer.module.css` | Invariants 3, 4, 7, 8. | `feat(ui): add derived red-flag meter & ghosting cleanup` |
| B-T09 | Add signal buttons and the log | `src/homeworks/BonusSituationship/SituationshipAnalyzer.jsx`, `src/homeworks/BonusSituationship/SituationshipAnalyzer.module.css` | Invariant 5; "Gửi tin nhắn" and "Ai đó một phần" buttons. | `feat(bonus): add signal buttons and immutable log list` |
| B-T10 | Add transitions and unbind | `src/homeworks/BonusSituationship/SituationshipAnalyzer.jsx` | "Xác nhận yêu" (only when not red flag), "Unbind & Free Memory", "Bắt đầu lại", "Bắt đầu hẹn hò" buttons through transition; focus kept on a stable control. | `feat(bonus): add phase transitions and unbind control` |
| B-T11 | Add the tokens | `src/styles/tokens.css` | Only additions, colors as var() of existing tokens. | `style(bonus): add situationship tokens` |
| B-T12 | Add the responsive layout | `src/homeworks/BonusSituationship/SituationshipAnalyzer.module.css` | Mobile first; no horizontal scroll at 375px and 320px. | `style(bonus): add responsive 375px situationship layout` |
| B-T13 | Fix Lighthouse findings (conditional) | Files named by the finding | Only if Lighthouse on `#bonus` reports an Accessibility finding. | `fix(a11y): <finding>` |
| B-T14 | Document the bonus | `README.md` | New section after Homework 3. Two existing Repository layout lines are renamed (`HW4_BonusSituationship/` becomes `BONUS_Situationship/`, `(HW4, bonus)` becomes `(Bonus Exercise)`); nothing else old changes. | `docs(readme): document bonus situationship` |
| B-T15 | Record AI failures (conditional) | `AI_FAILURE_AUDIT.md` | Only real defects supplied by the author. | `docs(audit): record bonus ai failures` |
| B-T16 | Sync the commits metric | `src/components/DeveloperCard.jsx` | Only `metrics.commits`, value from the author. | `fix(ex1): sync commits metric after bonus` |
| B-T17 | Final audit | No file changes | Checks pass; log matches Parts 1 to 8. | (no commit) |
| B-T18 | Archive bonus evidence | `docs/evidence/BONUS_Situationship/*.png`, `docs/prompt_logs/BONUS_Situationship.txt` | Copied, names unchanged. | `docs(evidence): archive bonus screenshots and prompt log` |

## Part 9. Lab 5: Pure Reducer, Reels, Realtime and Agentic Web

### 9.1 Scope and continuity

This Part covers the eight in-class exercises and three in-class sprints in `Lab 5 Web.pdf` (pages 7-18). The three take-home homeworks on pages 19-21 are explicitly out of scope. Lab 5 is a sibling branch from `origin/main`; Lab 4 and Lab 3 branches remain unchanged. Reuse suitable Lab 3/Lab 4 code by porting and adapting files into this branch.

### 9.2 Architecture and contracts

- Client: React 19, Vite, JavaScript/JSX and JSDoc. Preserve the semantic markup, CSS Modules, CSS tokens, accessibility, and test conventions in Parts 1-8.
- State: pure `appReducer(state, action)`; `AppStateContext` exposes state and `AppDispatchContext` exposes dispatch only. Reducers never perform effects.
- Initial shared state: `theme`, `activeTab`, `activeRoom`, `evidenceList`, `filterTag`, `currentPage`, `pageSize`, and chat messages as required by the integrated UI. Do not store values that can be derived from these.
- Realtime: `useRealtimeRoom(roomId)` depends on `[roomId, dispatch]`; it must not depend on the changing messages array. Exactly one Pusher connection is active for the selected room and every listener/channel/client is cleaned up.
- Reels: video playback is controlled by an `IntersectionObserver` at threshold `0.75`; playback rejection is handled; offscreen video is paused; observer is disconnected on cleanup.
- Backend: Express 5, Mongoose 8, Firebase Modular client auth and Firebase Admin token verification. Runtime credentials are environment configuration only. A Reel endorsement uses a numeric field and atomic `$inc`; do not use read-modify-write.
- Change Streams: watch only the required database operations and broadcast the full stable document identity. The MongoDB deployment used for live streaming must support Change Streams (replica set or compatible managed deployment).
- WebMCP: prefer `document.modelContext`, feature-detect the legacy `navigator.modelContext` as a compatibility fallback, register tools with schemas, and use registration-scoped `AbortSignal` cleanup. Read-only tools are annotated; mutating tools require explicit human approval before any API/state mutation. Do not expose credentials through tools.
- Environment: document public client config with `VITE_*` names and server-only secrets separately in `.env.example`. `.env`, service-account files, and private keys are ignored and never committed.

### 9.3 Cross-cutting invariants

1. Pagination, filtering, totals and UI flags are derived during render; no secondary `useEffect` copies derived arrays into state.
2. React list keys use stable database/entity ids, never array indexes.
3. `IntersectionObserver`, Pusher handlers/connections, Change Streams and WebMCP registrations are torn down when their owning room/component is disposed.
4. Client asynchronous requests use `AbortController`; abort is a normal outcome. Express handlers validate input and copy allowed fields only.
5. Mutating WebMCP tools do not call a network endpoint or dispatch a write action until the user has approved the specific action and payload.
6. No committed API secrets. Keep the existing semantic HTML and `prefers-reduced-motion` rules; controls meet the PDF's 44x44px target requirement and chat text meets 4.5:1 contrast.
7. `AI_FAILURE_AUDIT.md` records only real defects produced by AI and verified during the work; never invent audit entries.

### 9.4 Work breakdown structure

One row is one task and one atomic commit. Add each row/spec before implementing the task it describes. Commit messages are exact.

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L5-T01 | Add Lab 5 decomposition and project rules | `TASK_DECOMPOSITION.md`, `project-rules.md` | Part 9 and rule section 21 are present before any Lab 5 source implementation. Prior Lab 3 Parts remain intact. | `docs(spec): add lab5 decomposition and rules` |
| L5-T06 | Align the reducer task with the green-commit workflow | `TASK_DECOMPOSITION.md`, `project-rules.md` | Reducer contract, tests and implementation are one task: write tests first, implement until green, then make one commit. No failing-test commit is left in the branch. | `docs(spec): align reducer test commit boundary` |
| L5-T07 | Record the approved Lab 5 dependency set | `TASK_DECOMPOSITION.md`, `project-rules.md` | Record the user's approval for the planned client packages (`pusher-js`, `firebase`) and server packages (`express`, `cors`, `mongoose`, `pusher`, `firebase-admin`) before the package task is committed. | `docs(spec): record approved lab5 dependencies` |
| L5-T08 | Detail Sprint 1 navigation, toggle and sample data | `TASK_DECOMPOSITION.md` | Sprint 1 lists its route, dispatch-only theme action, and clearly labelled demo-data files before implementation. | `docs(spec): detail sprint1 integration files` |
| L5-T02 | Add the approved client and server runtime packages | `.gitignore`, `package.json`, `package-lock.json`, `server/package.json`, `server/package-lock.json` | Use React 19/Vite from the base and the approved client packages (`pusher-js`, `firebase`) and server packages (`express`, `cors`, `mongoose`, `pusher`, `firebase-admin`). Ignore `.env` and service-account credentials. | `chore(deps): add lab5 client and server packages` |
| L5-E01 | Implement pure reducer and tests, test first | `src/context/appReducer.contract.js`, `src/context/appReducer.js`, `src/context/appReducer.test.js` | Tests are written before the reducer and pass before commit; cover every action, immutability, invalid input and unknown action. Reducer is pure and immutable. | `feat(state): add pure lab5 application reducer` |
| L5-E02 | Add split Context provider and hooks | `src/context/AppProvider.jsx`, `src/context/AppContext.js` | State and dispatch are in separate providers; dispatch-only consumers do not subscribe to state changes; hooks fail clearly outside the provider. | `feat(state): add split app state and dispatch contexts` |
| L5-E03 | Synchronize theme with the document | `src/context/AppProvider.jsx` | A focused effect mirrors `state.theme` to `document.documentElement.dataset.theme`; no theme side effect is in the reducer. | `feat(state): sync document theme from app state` |
| L5-E04 | Add derived evidence selectors | `src/components/evidenceSelectors.js`, `src/components/evidenceSelectors.test.js` | Filtering and page slicing are pure, handle empty/out-of-range pages, preserve input, and return stable entity records. | `feat(evidence): add pure filter and pagination selectors` |
| L5-E05 | Build EvidenceGrid and pagination controls | `src/components/EvidenceGrid.jsx`, `src/components/EvidenceGrid.module.css` | Derive `totalPages` and visible items in render; no secondary effect or stored slice; map with `clip._id`; accessible controls and responsive container layout. | `feat(evidence): add derived evidence grid and pagination` |
| L5-E06 | Add a dispatch-only theme toggle action | `src/context/appReducer.contract.js`, `src/context/appReducer.js`, `src/context/appReducer.test.js`, `src/components/ThemeToggle.jsx`, `src/components/ThemeToggle.module.css` | `TOGGLE_THEME` flips the theme in the pure reducer; the control reads only `AppDispatchContext`, uses a semantic button, and does not subscribe to state. | `feat(state): add dispatch-only theme toggle` |
| L5-S1a | Add labelled sample evidence records | `src/data/evidenceClips.js`, `src/data/evidenceClips.test.js` | Supply immutable synthetic records with stable ids for pagination; make no claims that they are verified match events. | `feat(data): add labelled sample evidence records` |
| L5-S1 | Integrate Sprint 1 dashboard | `src/App.jsx`, `src/shell/resolveView.js`, `src/shell/resolveView.test.js`, `src/shell/SiteHeader.jsx`, `src/components/EvidenceDashboard.jsx`, related CSS | Add a `#lab5` view while preserving Lab 3 views; compose provider, dispatch-only theme toggle and grid. Record the required second atomic commit and have the author verify Profiler render counts. | `feat(sprint1): integrate evidence dashboard shell` |
| L5-E11 | Define Reel model and schema | `server/src/reels/EvidenceReel.js`, `server/src/reels/evidenceReel.contract.js` | Required title/video URL/telemetry fields; `endorsements` is Number with default 0 and min 0; timestamps and required indexes are declared. | `feat(reels): add evidence reel schema` |
| L5-E12 | Add ReelCard playback lifecycle | `src/components/ReelCard.jsx`, `src/components/ReelCard.module.css` | Accessible play/mute/endorse controls; guarded `video.play().catch()`; pause offscreen video; stable item identity; no layout shift. | `feat(reels): add accessible reel card playback` |
| L5-E13 | Add vertical Reels feed and motion rules | `src/components/ReelsFeed.jsx`, `src/components/ReelsFeed.module.css` | `100dvh`, vertical mandatory scroll snap, `object-fit: cover`, CSS marquee, and reduced-motion fallback; observer threshold 0.75 and disconnect cleanup. | `feat(reels): add vertical scroll snap feed` |
| L5-E14 | Add atomic endorsement API | `server/src/reels/reelRoutes.js`, route/model tests | Express 5 PATCH endpoint uses `findByIdAndUpdate(id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true })`; correct 404 and error handling; no read-modify-write. | `feat(reels): add atomic endorsement endpoint` |
| L5-S2 | Integrate Sprint 2 Reels and counter | `src/App.jsx`, `src/components/EvidenceDashboard.jsx`, `src/components/ReelCard.jsx`, `src/components/ReelsFeed.jsx`, `src/api/reels.js`, theme tokens, `server/src/app.js`, `server/src/server.js` | Dashboard switches between evidence and reels; frontend calls the endpoint; rapid scroll pauses offscreen playback; concurrent requests do not lose increments; Express mounts routes and connects using runtime MongoDB config. | `feat(sprint2): connect reels to atomic endorsement api` |
| L5-E21 | Add message schema and token guard | `server/src/chat/Message.js`, `server/src/middleware/verifyFirebaseToken.js` | Message has normalized room/sender/role fields and timestamps; verify Firebase ID token from Bearer header; missing/invalid token returns 401 before any write. | `feat(chat): add message model and firebase token guard` |
| L5-E22 | Add room-scoped Change Stream publisher | `server/src/realtime/changeStream.js`, `server/src/realtime/pusher.js` | Watch required insert operations, publish stable `_id` and message fields to the matching room, handle stream errors and close listeners on shutdown. | `feat(realtime): broadcast room inserts from change streams` |
| L5-E23 | Add leak-free realtime client hook | `src/hooks/useRealtimeRoom.js`, `src/hooks/useRealtimeRoom.test.js` | Dependencies `[roomId, dispatch]`; bind one handler; dispatch message action; unbind, unsubscribe and disconnect on room change/unmount; never depend on `messages`. | `feat(realtime): add room-scoped pusher hook` |
| L5-E31 | Add read-only WebMCP evidence tool | `src/hooks/modelContextTools.js`, `src/hooks/modelContextTools.test.js`, `src/hooks/useEvidenceMcp.js`, `src/hooks/useEvidenceMcp.test.js` | Guard missing browser API; prefer document API with navigator fallback; register typed `searchEvidenceClips`; expose no mutation; clean up with registration AbortSignal. | `feat(webmcp): register read-only evidence search tool` |
| L5-E32 | Add human-approved support message tool | `src/api/chat.js`, `src/hooks/useWebMcpChatTools.js`, `src/hooks/useWebMcpChatTools.test.js` | Validate/sanitize room and message inputs; show explicit approval for the exact payload; cancel performs no token lookup or write; approved call uses authenticated API; cleanup removes the tool. | `feat(webmcp): gate support messages on user approval` |
| L5-S3 | Integrate Sprint 3 realtime agentic workspace | `src/components/ChatWorkspace.jsx`, `src/components/ChatWorkspace.module.css`, `src/firebase/client.js`, `src/api/chat.js`, `src/hooks/useFirebaseUser.js`, `src/components/EvidenceDashboard.jsx`, `src/App.jsx` | Integrate Firebase login, room selection, Change Stream/Pusher messages and WebMCP tools; `aria-live="polite"`; one active WebSocket across 10 messages; approval required for agent send. | `feat(sprint3): integrate realtime agentic chat workspace` |
| L5-T03 | Add agent directory and policy | `public/llms.txt`, `public/robots.txt` | Document only implemented API schemas, rate limits and security policy; robots directives match the approved policy. | `docs(agent): describe lab5 tools and policies` |
| L5-T04 | Document setup and verification limits | `README.md`, `.env.example` | Setup, client/server config names, MongoDB Change Stream requirement, commands, API contracts, browser flag/requirements, and unverified live-service checks are documented without secrets or fabricated scores. | `docs(readme): document lab5 setup and verification` |
| L5-T09 | Record verified Lab 5 configuration test defect | `AI_FAILURE_AUDIT.md` | Record the actual Node test failure caused by reading `import.meta.env` outside Vite and the tested fallback fix; do not add unverified incidents. | `docs(audit): record vite env fallback fix` |
| L5-T10 | Use same-origin API URLs with a local Vite proxy | `src/api/chat.js`, `src/api/reels.js`, `vite.config.js`, `.env.example`, `README.md` | Frontend source contains no hardcoded insecure API URL; local Vite routes `/api` to the configured server while deployed clients default to same-origin API paths. | `fix(config): proxy api requests in local development` |
| L5-T12 | Clarify chat room schema in agent docs | `README.md`, `public/llms.txt` | State the server slug validation separately from the three rooms currently offered by the UI/WebMCP. | `docs(agent): clarify chat room API schema` |
| L5-T13 | Add clearly labelled browser-only demo Reels | `src/data/demoReels.js`, `src/data/demoReels.test.js`, `src/components/ReelsFeed.jsx`, `src/components/ReelCard.jsx`, related CSS, `README.md` | Show two synthetic Reel records when the API is unavailable or empty so Exercise 1.1 playback can be captured; label demo content, disable database endorsement for demos, and retain real API data when present. | `feat(reels): add local demo reels for playback` |
| L5-T14 | Use the author's supplied clip for demo Reel playback | `public/videos/lab5-demo.mp4`, `src/data/demoReels.js`, `src/data/demoReels.test.js`, `README.md` | Keep the supplied clip locally in the project, use it for the two clearly labelled demo records, and avoid dependence on a remote sample-video host. Do not claim the clip contains verified match evidence. | `feat(reels): use supplied local demo clip` |
| L5-T15 | Map approved WebMCP messages to the chat API payload | `src/hooks/useWebMcpChatTools.js` | After the user approves the exact room and message, pass the tool's `message` value as the API's `text` field; approval cancellation makes no request; approved messages return success rather than a 400 validation error. | `fix(webmcp): map approved message to chat payload` |
| L5-T16 | Archive reviewed Lab 5 exercise screenshots | `docs/evidence/Ex_Lab5/*.png` (10 reviewed files) | Copy the ten reviewed Lab 5 screenshots with original names. Hold `ex2-01-one-websocket-20-messages.png` until the visible query token is removed from the capture. | `docs(evidence): archive lab5 exercise screenshots` |
| L5-T17 | Archive author-approved WebSocket evidence | `docs/evidence/Ex_Lab5/ex2-01-one-websocket-20-messages.png` | Archive the screenshot unchanged at the author's explicit request despite the visible query token. The author understands the token may be sensitive and will review it before remote publication. | `docs(evidence): archive lab5 websocket screenshot` |
| L5-T05 | Final source and security audit | No source changes unless a specific finding is recorded as a new row first | Build/lint/tests and text checks pass; no secrets in tracked files; author verifies WebSocket counts, browser playback, consent flow, and accessibility. Do not claim browser-only results the author has not supplied. | No commit |

### 9.5 Verification gate

For pure-logic tasks, write tests first in the worktree, implement the module, and commit the tests with the implementation only after they pass. For each task, run only the checks named in its acceptance criteria and the inherited repository checks when applicable. Before commits, verify the staged paths are limited to that WBS row. Manual browser checks (Profiler, WebSocket panel, WebMCP browser flag, keyboard/accessibility, and Lighthouse) belong to the author unless the user supplies their results. Live Pusher/Firebase/MongoDB checks remain unverified until local configuration is provided.

## Part 10. Lab 5 Homework 1: Telemetry Reels Platform

### 10.1 Scope and continuity

This Part covers Homework 1 in `Lab 5 Web.pdf` (page 19, code contract on slide 30, weight 20%). It supersedes the statement in 9.1 that the take-home homeworks are out of scope; Part 9 itself is not edited. HW1 extends the Exercise 1.1, Exercise 1.2 and Sprint 2 code (`ReelCard`, `ReelsFeed`, `EvidenceReel`, `reelRoutes`) and the Exercise 0 state. It adds no package. Code stays in the Lab 5 tree (project-rules 22.1). Rules: section 22.2 and 22.3.

### 10.2 Contracts

- State (`appReducer`): add `reels` (frozen copy, unique non-empty `_id`), `reelsSource` (`'api'` or `'demo'`), `reelPlayer` and `reelStage` (both default `'all'`). Actions: `SET_REELS { reels, source }`, `SET_REEL_PLAYER { reelPlayer }`, `SET_REEL_STAGE { reelStage }`. The reducer stays pure. The visible reel list is never stored.
- Selectors (`src/components/reelSelectors.js`): `filterReels(reels, { player, stage })` returns the input reference when both are `'all'`, never mutates, preserves order. `listReelFilterOptions(reels)` returns sorted unique player tags and stages.
- Badge (`src/components/telemetryBadge.js`): `getTelemetryBadge(fps)` returns `'NOMINAL'` for `fps >= 59.4`, `'MARGINAL'` for `55 <= fps < 59.4`, `'DESYNC'` below 55. A non-finite or negative value throws `TypeError`.
- Reel schema (`EvidenceReel`): keep `title`, `videoUrl`, `endorsements`. `telemetry` becomes a typed sub-document `{ fps: Number required, verticalRecoilDeg: Number required, syncOffsetMs: Number required default 0, summary: String optional }`. Add `playerTag` (enum `himass`, `tanvuu`) and `stage` (String, trimmed, lowercase slug). Add the compound index `{ createdAt: -1, endorsements: -1 }`. Existing documents are read unchanged; new required fields are enforced on create only.
- `AppealSignature`: `{ reelId: ObjectId required, voterHash: String required, matches /^[0-9a-f]{64}$/ }`, `timestamps: true`, `strict: 'throw'`, and `schema.index({ reelId: 1, voterHash: 1 }, { unique: true })`.
- `computeVoterHash(ip, uid)`: SHA-256 hex digest of `${ip}:${uid}`. Both arguments must be non-empty strings. The `:` separator keeps the input unambiguous and is the only difference from the slide's bare concatenation.
- Endorsement route: one handler mounted at `PATCH /api/v2/reels/:id/endorse` and `POST /api/v2/reels/:id/signatures`, both behind `verifyFirebaseToken`. Order: invalid id -> 400; `exists` false -> 404; insert signature; code 11000 -> 409 `{ error: 'Already endorsed' }` with no increment; `findByIdAndUpdate(id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true })`; null result or error -> delete the inserted signature, then 404 or `next(error)`; success -> 200 with the updated reel (same body for both paths).
- Client API: `endorseReel({ id, idToken, signal })` calls the PATCH path with the Bearer header and returns `{ reel, alreadyEndorsed }`. A 409 returns `{ reel: null, alreadyEndorsed: true }`. Other failures throw. `fetch` is injectable for tests.
- HUD: `RecoilTelemetryHud({ telemetry })` renders `fps`, `verticalRecoilDeg` and `syncOffsetMs` in a `<dl>` and the badge text from `getTelemetryBadge`. The slide's `zone` and `calcZoneDelta` are not implemented (open item O2 in the guide).

### 10.3 Invariants

1. Filtering and counts are derived in render. No effect syncs derived data. List keys are `_id`.
2. The fetch has an `AbortController`; `AbortError` shows no error.
3. Sample data only, labelled; Himass and TanVuu appear only as filter tags (22.2).
4. No `findById` followed by `save` anywhere in `server/src/reels/`. The counter changes only through `$inc`.
5. A duplicate endorsement never changes `endorsements` and never leaves an orphan signature.
6. Demo reels never call the API. A signed-out user sees an explanation instead of a request.
7. The marquee uses `translate3d` only, with a reduced-motion fallback. No `<div` in the touched components.

### 10.4 Sample data

Six synthetic demo reels replace the two existing ones (the supplied local clip is reused). All records keep the summary "Synthetic UI sample only. No verified match telemetry."

| `_id` | `playerTag` | `stage` | `fps` | `verticalRecoilDeg` | `syncOffsetMs` | Badge |
| --- | --- | --- | --- | --- | --- | --- |
| `demo-reel-01` | `himass` | `qualifier` | 60.0 | 14.2 | 0 | NOMINAL |
| `demo-reel-02` | `tanvuu` | `qualifier` | 59.6 | 13.8 | 12 | NOMINAL |
| `demo-reel-03` | `himass` | `group-stage` | 57.2 | 15.1 | 38 | MARGINAL |
| `demo-reel-04` | `tanvuu` | `group-stage` | 55.4 | 14.9 | 41 | MARGINAL |
| `demo-reel-05` | `himass` | `finals` | 52.8 | 16.3 | 96 | DESYNC |
| `demo-reel-06` | `tanvuu` | `finals` | 60.0 | 13.5 | 3 | NOMINAL |

### 10.5 Work breakdown structure

One row is one task and one atomic commit. The row exists before the task it describes. Commit messages are exact.

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L5H-T01 | Add the homework decomposition and rules (shared by HW1-HW3) | `TASK_DECOMPOSITION.md`, `project-rules.md` | Parts 10-12 and rule section 22 exist before any homework source change. Parts 1-9 and sections 1-21 are unchanged. | `docs(spec): add lab5 homework decomposition and rules` |
| L5H-T02 | Repair the support message test that still expects `message` | `src/hooks/useWebMcpChatTools.test.js` | Commit 580e0b1 (L5-T15) made the tool send `text` to the chat API but left the test expecting `message`, so `npm test` fails. Change only that expected field; no product code changes. The file is rewritten later by L5H2-T12. | `test(webmcp): expect text field in support message payload` |
| L5H1-T01 | Add the HW1 JSDoc contracts | `server/src/reels/appealSignature.contract.js`, `src/components/recoilTelemetry.contract.js` | Typedefs match 10.2. No logic. | `docs(hw1): add telemetry reel and appeal signature contracts` |
| L5H1-T02 | Remove `<div>` from the reel components | `src/components/ReelCard.jsx`, `src/components/ReelCard.module.css`, `src/components/EvidenceDashboard.jsx`, `src/components/EvidenceDashboard.module.css` | No `<div` in the four files; semantic replacements or Fragment; class selectors updated; behaviour unchanged; build, lint and tests pass. | `fix(reels): replace div wrappers with semantic elements` |
| L5H1-T03 | Add the telemetry badge classifier, test first | `src/components/telemetryBadge.js`, `src/components/telemetryBadge.test.js` | Boundaries 59.4, 55 and 54.99; 60 and 0; non-finite and negative values throw. | `feat(telemetry): add fps badge classification` |
| L5H1-T04 | Add pure reel filters, test first | `src/components/reelSelectors.js`, `src/components/reelSelectors.test.js` | Per 10.2: player only, stage only, both, `all`, empty input, input not mutated, same reference when unfiltered, options sorted and unique. | `feat(reels): add pure player and stage reel filters` |
| L5H1-T05 | Replace the demo reels with six labelled samples | `src/data/demoReels.js`, `src/data/demoReels.test.js` | Table in 10.4; frozen; unique ids; every summary carries the label; test updated from 2 to 6 records. | `feat(data): add labelled sample telemetry to demo reels` |
| L5H1-T06 | Add reels and filter state, test first | `src/context/appReducer.contract.js`, `src/context/appReducer.js`, `src/context/appReducer.test.js` | Actions in 10.2; duplicate or empty ids throw; unknown filter values are accepted as strings; unchanged input returns the same state; state stays immutable. | `feat(state): add reels and reel filter state` |
| L5H1-T07 | Move reel loading into a shared hook | `src/hooks/useReelsLoader.js`, `src/hooks/useReelsLoader.test.js` | A pure `loadReels` helper (injected fetch and demo list) returns `{ reels, source, notice }`; empty or failed API gives demo reels; `AbortError` is silent; the hook aborts on cleanup. | `feat(reels): move reel loading into a shared hook` |
| L5H1-T08 | Extend the reel schema | `server/src/reels/evidenceReel.contract.js`, `server/src/reels/EvidenceReel.js`, `server/src/reels/EvidenceReel.test.js` | Per 10.2: typed telemetry, `playerTag`, `stage`, compound index; endorsements still `Number`, default 0, min 0. | `feat(reels): add telemetry metrics and player tag to reel schema` |
| L5H1-T09 | Add the AppealSignature model | `server/src/reels/AppealSignature.js`, `server/src/reels/AppealSignature.test.js` | Unique compound index declared; hash pattern validated; strict throw. | `feat(reels): add appeal signature model with unique voter index` |
| L5H1-T10 | Add the voter fingerprint helper, test first | `server/src/reels/voterHash.js`, `server/src/reels/voterHash.test.js` | Known SHA-256 vector; same input gives same output; different ip or uid differs; empty input throws. | `feat(reels): add sha256 voter fingerprint helper` |
| L5H1-T11 | Make endorsement idempotent | `server/src/reels/reelRoutes.js`, `server/src/reels/reelRoutes.test.js` | Per 10.2 and invariants 4-5: 401 without a token, 400, 404, 409 without `$inc`, success with exactly one `$inc`, compensation on failure, both paths use one handler, and 20 concurrent requests from one voter yield one `$inc`. Old unauthenticated Ex 1.2 tests are rewritten. | `feat(reels): make endorsement idempotent with appeal signatures` |
| L5H1-T12 | Send the auth token and handle 409 in the client API | `src/api/reels.js`, `src/api/reels.test.js` | Bearer header; 409 gives `alreadyEndorsed`; other errors throw; abort signal passed through; no `fetch` outside `src/api/`. | `feat(reels): send auth token and handle 409 on endorsement` |
| L5H1-T13 | Add the recoil telemetry HUD | `src/components/RecoilTelemetryHud.jsx`, `src/components/RecoilTelemetryHud.module.css` | `<dl>` of three metrics plus badge text; no `<div`; minimal CSS only (22.2, rule 10c). | `feat(reels): add recoil telemetry hud overlay` |
| L5H1-T14 | Add the reel filter controls | `src/components/ReelFilterBar.jsx`, `src/components/ReelFilterBar.module.css` | Two labelled `<select>` elements with stable string values and `useId`; dispatch-only; a status output shows the result count. | `feat(reels): add player and stage reel filter controls` |
| L5H1-T15 | Integrate HUD, filters and signed endorsement | `src/components/EvidenceDashboard.jsx`, `src/components/ReelsFeed.jsx`, `src/components/ReelCard.jsx` | Dashboard calls the loader; the feed derives its list in render; the card shows the HUD; endorse needs sign-in, shows `aria-pressed` and the "already endorsed" status on 409; demo reels stay disabled. | `feat(reels): integrate hud, filters and signed endorsement` |
| L5H1-T16 | Style the HUD, ticker and filters | `src/components/ReelCard.module.css`, `src/components/ReelsFeed.module.css`, `src/components/RecoilTelemetryHud.module.css`, `src/components/ReelFilterBar.module.css`, `src/styles/tokens.css` | Tokens only; `translate3d` ticker; reduced-motion fallback; 44px targets; no horizontal scroll at 375px. | `style(reels): add hud overlay, gpu ticker and reduced-motion rules` |
| L5H1-T17 | Document HW1 | `README.md`, `public/llms.txt` | Signed endorsement and 409 documented; sample-data label; voter fingerprint limit; a `mongosh` snippet that inserts the labelled sample reels. | `docs(readme): document homework 1 telemetry reels and signed endorsement` |
| L5H1-T18 | Record real HW1 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened; skip the row if none. | `docs(audit): record homework 1 ai failures` |
| L5H1-T19 | Archive HW1 evidence and prompt log | `docs/evidence/L5HW1_TelemetryReels/*.png`, `docs/prompt_logs/L5HW1_TelemetryReels.txt` | Author-supplied files only; secret scan clean. | `docs(evidence): archive lab5 homework 1 screenshots and prompt log` |
| L5H1-T20 | HW1 verification gate | No source changes | Part 10.6 passes. | No commit |
| L5H1-T21 | Fix reel title contrast on the dark theme (found in the author's screenshot) | `src/components/ReelCard.module.css` | Card text uses a token that stays light in both themes instead of `--color-card-bg`, which turns navy on the dark theme; the scrim starts higher; no colour literal outside `tokens.css`. | `style(reels): fix reel title contrast on dark theme` |

### 10.6 Verification gate

Run `npm run build`, `npm run lint`, `npm test` and `npm run test:server`. Run the HW1 text checks from the guide. The author verifies in the browser: HUD badge states, filters (Profiler: ThemeToggle does not render on a filter change), the 409 path in the Network panel, reduced motion, 375px and Lighthouse. Live MongoDB, Firebase and Pusher checks stay unverified until the author supplies them.

## Part 11. Lab 5 Homework 2: Agentic WebMCP Evidence and Chat Copilot

### 11.1 Scope and continuity

This Part covers Homework 2 (page 20, code contract on slide 31, weight 20%). It extends Exercise 3.1 and 3.2 (`modelContextTools`, `useEvidenceMcp`, `useWebMcpChatTools`) and the HW1 reel state. It adds no package (22.1). Rules: 22.2 and 22.4.

### 11.2 Contracts

- Tools (name, annotations):
  - `queryEvidenceTelemetry`, input `{ reelId: string }`, `readOnlyHint: true`. Result `{ reelId, title, fps, fpsStability, verticalRecoilDeg, syncOffsetMs, sample: true }`, where `fpsStability` is the HW1 badge text. Unknown id throws "Reel not found".
  - `compareBanTimeline`, input `{ reelId: string }`, `readOnlyHint: true`. Result `{ reelId, banLoggedAt, proofStartedAt, deltaMs, withinToleranceMs, toleranceMs, sample: true }` from the sample ban log. No record throws "No sample ban-log record for this reel".
  - `draftCommunityAppeal`, input `{ reelId: string, verifiedData: string 1-1000 }`, `readOnlyHint: false`, `untrustedContentHint: true`. After approval it dispatches `SET_APPEAL_DRAFT` (and selects the `appeals` room), staging a draft in the chat composer. It makes no network request.
- Inputs: `reelId` is 1-64 characters from `[A-Za-z0-9_-]`. Every `inputSchema` sets `additionalProperties: false`. The validator supports the subset used here: `type` (object, string), `properties`, `required`, `minLength`, `maxLength`, `pattern`, `enum`, `additionalProperties`.
- `sanitizeToolText(value, maxLength)` trims, removes C0/C1 and bidirectional control characters, and enforces `maxLength`.
- `createRateLimiter({ limit, windowMs, now })` returns `tryAcquire()`. Rolling window. The read-only tools use `limit: 100`, `windowMs: 60000`.
- `createApprovalGate()` returns `{ request(details), getPending(), resolve(id, approved), subscribe(listener) }`. `request` resolves to a boolean. A new request while one is pending queues behind it. `requestApproval(client, details, gate)` calls `client.requestUserInteraction` when it is a function, passing a callback that awaits `gate.request(details)`; otherwise it awaits `gate.request(details)` directly. Any thrown error returns `false`.
- State: `appealDraft` (`null` or `{ id, reelId, text }`). Actions `SET_APPEAL_DRAFT { id, reelId, text }` and `CLEAR_APPEAL_DRAFT`. The caller supplies `id` (from `crypto.randomUUID()`), so the reducer stays pure.
- `ApprovalDialog` uses a native `<dialog>`, the title, the exact payload as text, an Approve and a Cancel button, `showModal()`, Escape as cancel, and focus restoration.
- `useAgentTools({ reels, dispatch, gate })` registers the three tools in an effect with an `AbortSignal` cleanup, using `resolveModelContext()` from Exercise 3.1.
- Sample ban log (`src/data/banTimeline.js`), labelled synthetic, keyed by `demo-reel-01` to `demo-reel-06`. `proofStartedAt - banLoggedAt` in milliseconds is `0`, `250`, `-400`, `1800`, `5200` and `-90`. `toleranceMs` is 1000.

### 11.3 Invariants

1. No tool mutates anything before validation and approval. Cancel gives no state change and no request.
2. No `window.confirm`, `alert` or `prompt` anywhere in `src/` after L5H2-T12.
3. A tool never returns chat text and never evaluates its input.
4. Registration is removed on unmount; a missing API is a no-op.
5. `llms.txt` and `robots.txt` match the implemented behaviour only.
6. The sample label is visible in tool results (`sample: true`) and in the docs.

### 11.4 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L5H2-T01 | Add the WebMCP toolkit contract | `src/hooks/agentTools.contract.js` | Typedefs for the three tools, results, gate and limiter match 11.2. No logic. | `docs(hw2): add webmcp toolkit contract` |
| L5H2-T02 | Add the labelled sample ban timeline | `src/data/banTimeline.js`, `src/data/banTimeline.test.js` | Frozen records for the six demo reels with the deltas in 11.2; label present. | `feat(data): add labelled sample ban timeline records` |
| L5H2-T03 | Add the telemetry query, test first | `src/hooks/queryTelemetry.js`, `src/hooks/queryTelemetry.test.js` | Result shape; badge value; unknown id; invalid input. | `feat(webmcp): add evidence telemetry query` |
| L5H2-T04 | Add the ban timeline comparison, test first | `src/hooks/compareBanTimeline.js`, `src/hooks/compareBanTimeline.test.js` | Delta sign; tolerance edge at exactly 1000; missing record. | `feat(webmcp): add sample ban timeline comparison` |
| L5H2-T05 | Add the rolling rate limiter, test first | `src/hooks/rateLimiter.js`, `src/hooks/rateLimiter.test.js` | Injected clock; the 101st call in a window is refused; a call is allowed after the window slides. | `feat(webmcp): add rolling window rate limiter` |
| L5H2-T06 | Add tool input validation and sanitising, test first | `src/hooks/validateToolInput.js`, `src/hooks/validateToolInput.test.js` | Every supported keyword; extra property rejected; control and bidi characters removed; over-length rejected; instruction-like text stays plain text. | `feat(webmcp): add tool input validation and sanitising` |
| L5H2-T07 | Add the approval gate, test first | `src/hooks/approvalGate.js`, `src/hooks/approvalGate.test.js` | Approve, cancel, queueing, subscribe and unsubscribe, stale id ignored. | `feat(webmcp): add human approval gate` |
| L5H2-T08 | Add the approval wrapper, test first | `src/hooks/requestApproval.js`, `src/hooks/requestApproval.test.js` | Uses `client.requestUserInteraction` when present; falls back to the gate; error and cancel return `false`; never returns `true` on failure. | `feat(webmcp): add requestUserInteraction approval wrapper` |
| L5H2-T09 | Add the appeal draft state | `src/context/appReducer.contract.js`, `src/context/appReducer.js`, `src/context/appReducer.test.js` | Actions in 11.2; empty text rejected; immutable. | `feat(state): add appeal draft state` |
| L5H2-T10 | Add the three tool definitions | `src/hooks/agentTools.js`, `src/hooks/agentTools.test.js` | Schemas and annotations; validation before approval; rate limit on the read tools; a test that fails if `draftCommunityAppeal` dispatches before approval; cancel makes no dispatch. | `feat(webmcp): add telemetry, ban timeline and appeal tools` |
| L5H2-T11 | Add the registration hook | `src/hooks/useAgentTools.js`, `src/hooks/useAgentTools.test.js` | Registers three tools with a fake model context; cleanup aborts; no API registers nothing. | `feat(webmcp): register the agent toolkit with cleanup` |
| L5H2-T12 | Use the approval wrapper for support messages | `src/hooks/useWebMcpChatTools.js`, `src/hooks/useWebMcpChatTools.test.js` | `confirmAction` and `globalThis.confirm` are removed; the exact room and message appear in the approval details; cancel makes no token lookup and no request. | `fix(webmcp): require approval dialog for support messages` |
| L5H2-T13 | Add the approval dialog and its context | `src/context/ApprovalContext.js`, `src/components/ApprovalDialog.jsx`, `src/components/ApprovalDialog.module.css` | Native `<dialog>`; Escape cancels; focus restored; no `<div`; minimal CSS. | `feat(webmcp): add approval dialog component` |
| L5H2-T14 | Integrate the toolkit and the draft | `src/components/EvidenceDashboard.jsx`, `src/components/ChatWorkspace.jsx` | The dashboard owns the gate, registers the tools, renders the dialog; the composer is keyed by `appealDraft.id` and starts from its text; sending clears the draft. | `feat(webmcp): integrate agent toolkit and appeal draft` |
| L5H2-T15 | Style the dialog | `src/components/ApprovalDialog.module.css`, `src/styles/tokens.css` | Tokens only; 44px buttons; visible focus; reduced motion; contrast 4.5:1 as reported by the author. | `style(webmcp): add approval dialog styling` |
| L5H2-T16 | Update the agent documents | `public/llms.txt`, `public/robots.txt` | Describes the five tools, consent, the 100 per minute read limit, the sample label and the crawler policy that the author approves in open item O1. | `docs(agent): document homework 2 tools and crawler policy` |
| L5H2-T17 | Document HW2 | `README.md` | Tool table, consent flow, browser requirements, the unverified live checks. | `docs(readme): document homework 2 webmcp toolkit` |
| L5H2-T18 | Record real HW2 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. | `docs(audit): record homework 2 ai failures` |
| L5H2-T19 | Archive HW2 evidence and prompt log | `docs/evidence/L5HW2_AgenticWebMcp/*.png`, `docs/prompt_logs/L5HW2_AgenticWebMcp.txt` | Author-supplied files only. | `docs(evidence): archive lab5 homework 2 screenshots and prompt log` |
| L5H2-T20 | HW2 verification gate | No source changes | Part 11.5 passes. | No commit |
| L5H2-T21 | Remove the lint warning introduced by L5H2-T06 | `src/hooks/validateToolInput.js` | The sanitiser matches control characters with `\p{Cc}` instead of literal control-character ranges; `npm run lint` shows no new warning; the sanitiser tests still pass unchanged. | `fix(webmcp): match control characters without a lint warning` |
| L5H2-T22 | Validate and rate limit the existing evidence search tool | `src/hooks/useEvidenceMcp.js`, `src/hooks/useEvidenceMcp.test.js` | `searchEvidenceClips` gets `additionalProperties: false`, a `maxLength` on `player`, input validation through `validateToolInput`, and the 100 calls per rolling minute limit, as 22.4 requires of every read tool; its result and behaviour are otherwise unchanged. | `fix(webmcp): validate and rate limit the evidence search tool` |
| L5H2-T23 | Repair control characters written into an audit entry | `AI_FAILURE_AUDIT.md` | The regex quoted in Failure #04 is written as plain text, so the file contains no control characters and git treats it as text; the other entries are unchanged. | `docs(audit): repair corrupted regex text in failure 04` |
| L5H2-T24 | Replace the last `<div>` in the chat header so the HW2 gate passes | `src/components/ChatWorkspace.jsx` | The header wrapper around the title and description is an `<hgroup>`; no `<div` remains under `src/`; no behaviour or style change. | `fix(chat): replace header div with hgroup` |

### 11.5 Verification gate

Run build, lint, `npm test`. The text checks must show no `confirm(`, `alert(`, `innerHTML` or `<div` in `src/`. The author verifies in a Chromium build with the WebMCP preview enabled: the three tools appear, a read call works, a write call opens the dialog with the exact payload, Cancel changes nothing, and the tools disappear after leaving the dashboard. These results stay unverified until the author supplies them.

## Part 12. Lab 5 Homework 3: Multi-Room Real-Time Chat and Production Deploy

### 12.1 Scope and continuity

This Part covers Homework 3 (page 21, code contract on slide 32, weight 20%). It extends Exercise 2.1, 2.2 and Sprint 3 (`useRealtimeRoom`, `changeStream`, `chatRoutes`, `verifyFirebaseToken`, `ChatWorkspace`). It adds no package. Rules: 22.2 and 22.5.

### 12.2 Contracts

- Rooms: `{ id: 'appeals', label: 'Community Appeal Hub' }` and `{ id: 'hen-ho', label: 'Hen Ho Nhung Khong Yeu' }`. The client constant is `src/data/chatRooms.js`; the server whitelist is `server/src/chat/rooms.js`. `isAllowedRoom(id)` is exact and case-sensitive after the route's existing trim and lowercase. The default `activeRoom` becomes `appeals`.
- `POST /api/v2/chat/messages` keeps its contract and now returns 400 for a room outside the whitelist.
- Change Stream: pipeline `$match: { operationType: 'insert', 'fullDocument.roomId': { $in: ROOM_IDS } }`. On a stream error it closes, waits `min(30000, 1000 * 2^attempt)` ms, then reopens with `resumeAfter` set to the last seen `change._id`; after 8 consecutive failures it calls `onError` and stops. The attempt counter resets after a successful change. Timers and the clock are injected. `stop()` cancels a pending retry and closes the stream.
- Drawer: `RoomDrawer({ rooms, activeRoom, onSelect })` renders a toggle `<button aria-expanded aria-controls>` and a `<nav>` list. Below 600px of container width the list is hidden until the toggle is open. At 600px or wider it is always visible. The open flag is local state.
- Bubbles: a message is "own" when `message.senderUid === user.uid`; this is derived in render. Bubble colours are `--color-bubble-bg`, `--color-bubble-text`, `--color-bubble-own-bg`, `--color-bubble-own-text` in both themes.
- Server deployment support: `GET /api/health` returns `{ status: 'ok' }` with no database access. `TRUST_PROXY` (a number of hops) enables `app.set('trust proxy', n)` when set.
- Deployment (author-run): static client build; Node API; MongoDB with Change Streams; Pusher; Firebase with the client domain authorised; secrets only in the hosts.

### 12.3 Invariants

1. Exactly one WebSocket during 20 messages in one room, one per selected room after a switch.
2. No write reaches MongoDB without a verified token.
3. Rooms exist in one client constant and one server whitelist, nothing else.
4. No secret, token or service-account content in Git, in `dist/` or in evidence screenshots.
5. A send in flight is aborted on unmount; abort is not an error.
6. Bubbles meet 4.5:1 in both themes (test), targets 44px, drawer state in `aria-expanded`.

### 12.4 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L5H3-T01 | Add the multi-room and deployment contract | `src/data/chatRooms.contract.js` | Typedefs for rooms, drawer props, retry options and health route match 12.2. No logic. | `docs(hw3): add multi-room chat and deployment contract` |
| L5H3-T02 | Add the server room whitelist, test first | `server/src/chat/rooms.js`, `server/src/chat/rooms.test.js` | Allows `appeals` and `hen-ho`; rejects `telemetry`, `general`, empty, mixed case and non-strings. | `feat(chat): add server room whitelist for appeals and hen-ho` |
| L5H3-T03 | Enforce the whitelist in the route | `server/src/chat/chatRoutes.js`, `server/src/chat/chatRoutes.test.js` | 400 for a room outside the whitelist; 401 before any create; existing sender-spoof test still passes with an allowed room. | `fix(chat): reject rooms outside the whitelist` |
| L5H3-T04 | Scope the Change Stream pipeline | `server/src/realtime/changeStream.js`, `server/src/realtime/changeStream.test.js` | The pipeline is exactly as in 12.2; the broadcast channel still `room-{roomId}`. | `feat(realtime): scope change stream to allowed rooms` |
| L5H3-T05 | Add Change Stream recovery, test first | `server/src/realtime/changeStream.js`, `server/src/realtime/changeStream.test.js` | Backoff sequence 1000, 2000, 4000 ms; cap 30000; reset after success; `resumeAfter` passed; stops after 8 failures; `stop()` cancels a pending retry. | `feat(realtime): resume change stream after errors with backoff` |
| L5H3-T06 | Limit the client to two rooms | `src/data/chatRooms.js`, `src/data/chatRooms.test.js`, `src/context/appReducer.js`, `src/context/appReducer.test.js`, `src/hooks/useWebMcpChatTools.js`, `src/hooks/useWebMcpChatTools.test.js` | Frozen constant; default room `appeals`; the tool enum is built from the constant; tests updated. | `feat(chat): limit client rooms to appeals and hen-ho` |
| L5H3-T07 | Check bubble contrast from tokens, test first | `src/styles/tokens.contrast.test.js`, `src/styles/tokens.css` | The test parses `tokens.css`, resolves the four bubble tokens in light and dark, and fails below 4.5:1; the tokens are added in the same commit. | `test(a11y): check chat bubble contrast from tokens` |
| L5H3-T08 | Add the room drawer | `src/components/RoomDrawer.jsx`, `src/components/RoomDrawer.module.css` | Toggle with `aria-expanded` and `aria-controls`; `<nav>` with `aria-current`; no `<div`; minimal CSS. | `feat(chat): add room drawer with aria-expanded` |
| L5H3-T09 | Integrate drawer, bubbles and abort | `src/components/ChatWorkspace.jsx` | Rooms from the constant; drawer replaces the select; own-message class derived in render; `AbortController` for send aborted on unmount; no `<div`; `aria-live="polite"` kept. | `feat(chat): integrate room drawer and message bubbles` |
| L5H3-T10 | Style the container-query layout | `src/components/ChatWorkspace.module.css`, `src/components/RoomDrawer.module.css`, `src/styles/tokens.css` | `container-type: inline-size`; the drawer switches at 600px; 44px targets; bubble tokens; reduced motion; no horizontal scroll at 320px. | `style(chat): add container query drawer and wcag touch targets` |
| L5H3-T11 | Add health check and proxy trust | `server/src/app.js`, `server/src/app.test.js` | `GET /api/health` returns 200 `{ status: 'ok' }`; `TRUST_PROXY` parsed as a non-negative integer, invalid values ignored. | `feat(server): add health check and proxy trust for deployment` |
| L5H3-T12 | Document deployment configuration | `.env.example`, `README.md` | New variables as placeholders; build-time and run-time variables listed separately; split-hosting steps without a platform name; Firebase authorised domains; secret-file credentials; the secret scan. | `docs(readme): document production deployment steps` |
| L5H3-T13 | Update rooms in the agent documents | `public/llms.txt`, `README.md` | Rooms listed as `appeals` and `hen-ho`; the old three-room text removed; no real person's name. | `docs(agent): update room list for multi-room chat` |
| L5H3-T14 | Complete the AI failure audit | `AI_FAILURE_AUDIT.md` | Lab 5 section holds all real defects across the lab and homeworks; each has Prompt, AI Code, Bug, Verification and Fix with the commit hash. | `docs(audit): complete lab5 ai failure audit` |
| L5H3-T15 | Archive HW3 evidence and prompt log | `docs/evidence/L5HW3_MultiRoomChat/*.png`, `docs/prompt_logs/L5HW3_MultiRoomChat.txt` | Author-supplied files only; the secret scan is clean; no token is visible in any screenshot. | `docs(evidence): archive lab5 homework 3 screenshots and prompt log` |
| L5H3-T16 | HW3 verification and deploy gate | No source changes | Part 12.5 passes. | No commit |

### 12.5 Verification gate

Run build, lint, `npm test` and `npm run test:server`, then the secret scan from the guide (`git ls-files` and `git grep` for key patterns; it must print nothing). The author runs the deployment and verifies: the deployed client and API URLs, Google sign-in on the deployed domain, one WebSocket across 20 messages (Network, WS panel), the drawer at 599px and 601px, Lighthouse Accessibility at or above 95, and a 401 for a request with no token. None of these is reported by the AI unless the author supplies the result.
