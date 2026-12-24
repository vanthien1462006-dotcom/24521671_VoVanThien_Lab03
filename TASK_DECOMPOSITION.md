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

## Part 9. Lab 6: Typed Full-Stack, Signed Media and Agents for Web Developers

### 9.1 Scope and continuity

This Part covers the eight in-class exercises (0.1, 0.2, 1.1, 1.2, 2.1, 2.2, 3.1, 3.2), the three in-class sprints, the live defense and the AI failure audit in `Lab 6 Web.pdf` (slides 7-18, 22-29, 33). Parts 10-12 cover the three take-home homeworks (slides 19-21, contracts 30-32). Part 13 covers the four Bonus homeworks (slides 36-39), added by row L6-T19. Slides 40-46 (the S3T Pulse capstone, matrices, references) are out of scope unless a `docs(spec)` row adds them. Slides 1-6, 22, 34, 35 and 45 are context only.

Lab 6 is a sibling branch from `main` (Lab 3 baseline), in its own worktree. Lab 3 app sources are removed in L6-T03 and stay reachable on `main`. The Lab 4 and Lab 5 worktrees are read-only; code is ported by reading it and writing a TypeScript version, never by editing those branches. Files worth porting from Lab 5: `server/src/middleware/verifyFirebaseToken.js`, `server/src/realtime/changeStream.js` and `pusher.js`, `src/firebase/client.js`, `.env.example` structure.

Rules: `project-rules.md` sections 1-21 (and 22 for the homeworks). Where this Part and the PDF disagree, 9.4 records the decision. Never copy a slide snippet without applying 21.10 and 9.4.

### 9.2 Requirement map (PDF to rows)

| Slide | PDF item | Rows |
| --- | --- | --- |
| 7 | Exercise 0.1: createRoot, TS strict, Zod, auth hygiene | L6-T06, L6E01-T01..T09 |
| 8 | Exercise 0.2: FormData, stable keys, delta sync, teardown | L6E02-T01..T08 |
| 9, 23 | Sprint 1: social evidence feed, `usePusherDelta` | L6S1-T01..T10 |
| 10 | Exercise 1.1: replace GridFS with signed direct upload (architecture) | L6E11-T01 |
| 11 | Exercise 1.2: Express 5, Mongoose (9.x, see D20), Multer 2.x security | L6E12-T01..T09 |
| 12, 24, 25 | Sprint 2: signed direct media upload pipeline | L6S2-T01..T12 |
| 13 | Exercise 2.1: custom MCP server v2 | L6E21-T01..T08 |
| 14 | Exercise 2.2: ToolLoopAgent, Playwright MCP, DevTools MCP | L6E22-T01..T07 |
| 15, 27 | Exercise 3.1: AGENTS.md and CI gates | L6E31-T01..T03 |
| 16 | Exercise 3.2: 2026 hiring skills (knowledge, no code) | L6E32-T01..T03 |
| 17, 26 | Sprint 3: audit MCP server, AGENTS.md, Playwright snapshot | L6S3-T01..T07 |
| 18, 28, 29 | Live defense, challenge bank, `AI_FAILURE_AUDIT.md` (15%) | L6D-T01..T03 |
| 19, 30 | Homework 1 | Part 10 |
| 20, 31 | Homework 2 | Part 11 |
| 21, 32 | Homework 3 | Part 12 |
| 33 | Rubric: four 25-point blocks, minus 20 for committed secrets, Heroku URLs, GridFS imports or unguarded mutating agent tools | 9.10 |

### 9.3 Verified facts and approved-dependency candidates

Verified on 2026-12-11 from the npm registry, the GitHub Advisory Database, the AI SDK reference (`ai-sdk.dev`), the MCP TypeScript SDK v2 documentation (`ts.sdk.modelcontextprotocol.io/v2`) and the Playwright 1.66 type definitions. Re-verify before relying on a version later.

**Approval record (L6-T02, 2026-12-11).** The user approved every row of the table below except the conditional `@google/genai` row, which is not approved. The user chose ESLint (D14 confirmed) and two MCP packages (D8 confirmed). Packages outside this table still need a new approval row (21.3).

| Area | Package and version range | Verified note |
| --- | --- | --- |
| Language | `typescript ~6.0.3` | Latest is 7.0.2, but `typescript-eslint` 8.75.0 declares `typescript >=4.8.4 <6.1.0`. |
| Lint | `eslint ^10.16.0`, `typescript-eslint ^8.75.0`, `eslint-plugin-react-hooks ^7.1.1` | Slide 15 names ESLint. Lab 5 used oxlint; Lab 6 follows the slide (D14). |
| Unit tests | `vitest ^5.1.2`, `jsdom ^31.2.0`, `@testing-library/react ^16.3.3` (and its peer `@testing-library/dom`), `@types/node ^24` | Vitest 5 supports Vite 8. |
| E2E | `@playwright/test ^1.66.0`, `playwright ^1.66.0` (HW2 and agent tools) | `page.accessibility` is not present in the 1.66 types; `page.ariaSnapshot()` is (D3). |
| Web | `react ^19.3.1`, `react-dom ^19.3.1`, `vite ^8.4.2`, `@vitejs/plugin-react ^6.3.1`, `@types/react ^19.3.0`, `@types/react-dom ^19.3.0`, `firebase ^13.4.0`, `pusher-js ^8.6.0`, `zod ^4.6.7`, `@sentry/react ^11.26.0` | Lab 5 already uses React 19.3, Vite 8, Firebase 13 and pusher-js 8.6. |
| API | `express ^5.3.0`, `cors ^2.8.6`, `mongoose ^9.13.4`, `firebase-admin ^14.6.0`, `pusher ^5.3.4`, `multer ^2.5.0`, `cloudinary ^2.11.0`, `zod`, `@types/express`, `@types/cors`, `@types/multer` | Mongoose latest is 9.13.4; the PDF says 8 (D12). Multer: see below. |
| MCP | `@modelcontextprotocol/server ^2.5.0`, `@modelcontextprotocol/node ^2.1.2`, `@modelcontextprotocol/express ^2.0.2`, `@modelcontextprotocol/client ^2.5.0` (tests only), `zod` | Package names and entry points are from the v2 documentation (D7). |
| Agent | `ai ^7.1.4`, `@ai-sdk/google ^4.0.138`, `@ai-sdk/mcp ^2.0.114` | `ai` 7 needs Node 22 or newer. `@ai-sdk/mcp` API shape is re-verified in L6E22-T04. |
| HW2 only | `diff ^10.0.1` (for the unified diff builder) | Re-checked on 2026-12-24 (L6-T18): 10.0.1 is the latest and ships its own types (`exports` with `types`), so no `@types/diff`. |
| Run through `npx`, pinned, not installed | `@playwright/mcp@0.0.87`, `chrome-devtools-mcp@1.16.0` | `chrome-devtools-mcp` needs Node `^20.19 \|\| ^22.12 \|\| >=23`. |
| Not approved (O5, D6) | `@google/genai ^3.9.0` with peer `@modelcontextprotocol/sdk ^1.25.2` | The user declined it on 2026-12-11. Never install it for Exercise 2.2; row L6E22-T06 is skipped. On 2026-12-24 the registry showed 3.12.0 with the peer marked optional, and the user approved `@google/genai ^3.12.0` for Bonus 3 only, without the v1 peer (D29, 13.3). |

Multer advisories (GitHub Advisory Database): `GHSA-qvfw-j98x-7q72` is "file size limit bypass via async fileFilter race condition", severity low, CVE-2026-77063, fixed in 2.3.0. Later high-severity denial-of-service advisories were fixed in 2.3.0, 2.4.0 and 2.5.0 (for example `GHSA-q7qp-rjg7-q26m`, "pending asynchronous fileFilter after request teardown", fixed in 2.5.0). The PDF's "multer >= 2.3.0" is therefore a minimum; the project pins `^2.5.0` (D4).

Facts checked on 2026-12-24 (row L6-T18) against the installed packages:

- `@sentry/react` 11.26.0: `browserTracingIntegration()` auto-registers `webVitalsIntegration` when none is present, and that integration reports LCP, INP and CLS (`BrowserTracingOptions.webVitals`; `enableInp` is deprecated). `reactErrorHandler(callback?)` is exported for the `createRoot` options `onUncaughtError`, `onCaughtError` and `onRecoverableError`. `setMeasurement` is exported by `@sentry/browser`.
- A workspace package imported by name resolves through its `node_modules/@uits3t/*` symlink to the real path under `packages/`, so Node's type stripping accepts it: `import('@uits3t/mcp-audit-server')` printed `SERVER_INFO` under Node 24.14.1. Until row L6H2-T17, the package entry `src/index.ts` exports only `SERVER_INFO`.

AI SDK 7 reference facts: `ToolLoopAgent`, `isStepCount(n)`, `isLoopFinished()` and `hasToolCall(...)` are exported from `ai`; the default `stopWhen` is `isStepCount(20)`; `toolApproval` is an agent option whose per-tool values include `'user-approval'`, `'approved'`, `'denied'` and `'not-applicable'`; with `'user-approval'`, `agent.generate` returns `tool-approval-request` parts, and the caller appends the response messages plus a `tool` message holding `{ type: 'tool-approval-response', approvalId, approved }` parts, then calls `generate` again. `stepCountIs` belongs to older major versions.

MCP SDK v2 documentation facts: `registerTool(name, { description, inputSchema, outputSchema, annotations }, handler)` with `inputSchema` a Zod object; the SDK validates arguments before the handler and validates `structuredContent` against `outputSchema` before sending; a failed validation or a thrown error becomes a result with `isError: true`, and `outputSchema` validation is skipped for `isError` results; stdio is `serveStdio(factory)` from `@modelcontextprotocol/server/stdio` and stdout carries only JSON-RPC; HTTP is `createMcpHandler(factory)` wrapped by `toNodeHandler` from `@modelcontextprotocol/node`; `createMcpExpressApp` from `@modelcontextprotocol/express` binds `127.0.0.1` by default and answers 403 to a non-local `Host` or `Origin`; a request without `Origin` passes; a handler can ask the user mid-call with `ctx.mcpReq.elicitInput`.

### 9.4 Decisions and slide discrepancies

| ID | PDF says | Reality or conflict | Decision |
| --- | --- | --- | --- |
| D1 | `stopWhen: isStepCount(n)`, `toolApproval: { x: 'user-approval' }` | Correct for `ai` 7. | Pin `ai ^7`. Use both exactly as written. |
| D2 | Slide 27 uses model `anthropic/claude-3-5-sonnet-20241022` | Stale id; the author has a Gemini key. | Use `@ai-sdk/google`; the model id comes from `QA_AGENT_MODEL`. No id in code. |
| D3 | Slide 31: `page.accessibility.snapshot()` | Removed from Playwright; absent in 1.66 types. | Use `page.ariaSnapshot()` and parse the YAML text. Print one real snapshot before writing the parser. |
| D4 | Exercise 1.2: Multer `>= 2.3.0`, `fileFilter` magic bytes (slide 28 A) | `fileFilter` runs before the body arrives, so it cannot read bytes. Async `fileFilter` is the vulnerability. Later advisories need 2.5.0. | `multer ^2.5.0`, synchronous MIME `fileFilter`, magic bytes checked on `req.file.buffer` in the handler. Multer is used only for the avatar route. |
| D5 | Slide 25 and 12: R2 or S3 presigned PUT; slide 30: Cloudinary | The user chose Cloudinary. | Cloudinary signed `POST` upload with `FormData` through `XMLHttpRequest`. No S3 SDK, no `@aws-sdk/*`. Slide 24's PUT flow and `fetch` are adapted (`fetch` has no upload progress). |
| D6 | Exercise 2.2: "Leverage `@google/genai`" | Its MCP helper needs the v1 `@modelcontextprotocol/sdk` as a peer; the PDF also bans v1 for servers. | Main agent is `ai` 7 plus `@ai-sdk/google`. The user declined `@google/genai` (O5), so row L6E22-T06 is skipped and the v1 package is never installed. |
| D7 | Slide 26: `new StdioServerTransport()` and `server.connect` | v2 docs show `serveStdio(factory)`. | Use `serveStdio`. If the installed 2.5.0 types differ, the installed types win and the difference is logged. |
| D8 | Slide 34 lists one `mcp-audit-server`; slide 31 uses `mcp-dev-agent/`; Sprint 3 and HW2 name different tools | Two tool sets. | Two packages: `packages/mcp-audit-server` (Sprint 3, Exercises 2.1 and 2.2) and `packages/mcp-dev-agent` (HW2). Confirmed by the user (O3). |
| D9 | Exercise 2.2: `isStepCount(20)`; Sprint 3, HW2, rubric: `isStepCount(15)` | 20 is the SDK default. | Use 15 everywhere. |
| D10 | Sprint 1: hook `usePusherDelta`; slide 23: file `useSocialFeed.ts` | Two names for one idea. | `usePusherDelta` (channel subscription and merge) and `useSocialFeed` (initial load plus delta). Both exist. |
| D11 | HW3: "consecutive losing streak" | Draw handling is not stated. | A draw ends the streak. Documented in the README and tested. |
| D12 | Sprint 3: "return structured JSON-RPC errors with `isError: true`" when a planted defect is detected | Ambiguous: findings versus failures. | A scan that finds defects returns `isError: true`, a text summary and `structuredContent` with the findings. A scan that cannot run (bad path, unreadable file) returns `isError: true` and a text message. A clean scan returns `isError` absent and `structuredContent.violationCount: 0`. |
| D13 | Slide 3 and 34 mention Tailwind | Rubric does not require it; the repository uses CSS Modules and tokens. | CSS Modules and `tokens.css`. No Tailwind. |
| D14 | Slide 15 says ESLint; Lab 5 used oxlint | | ESLint flat config (L6-T05). Confirmed by the user (O2). |
| D15 | Slides 30-32 call the contracts "Homework 4, 5, 6" | They are the contracts of HW1, HW2 and HW3. | Part 10, 11 and 12 reference them as such. |
| D16 | Slide 24 uses `alert`, `<div>`, `React.FC`, PUT upload; slide 26 uses `catch (err: any)` | Violates sections 2, 3 and 21.4. | Rewritten per 21.10. |
| D17 | Slide 33 and 44: Lighthouse 95, live URL, Sentry | Author-run. | Reported only when supplied. |
| D18 | Slide 32 `tracePropagationTargets` uses an invented domain | Dead URL risk. | Use the real API origin from configuration. |
| D19 | Slide 30 `ttl: 3600` in the Cloudinary response | Not a Cloudinary parameter. | Return `expiresAt = timestamp + 3600` (Cloudinary's fixed one-hour window). |
| D20 | The PDF and rubric say Mongoose 8 | `npm audit --omit=dev` (2026-12-11) reports a critical advisory in the `mongodb` driver 6.20.0 that Mongoose 8.24.13 pins (`GHSA-qmhq-mh7j-xr7c`, SRV validation, patched only from driver 7.8.0; also `GHSA-77w5-j825-v4qm` and `GHSA-c5cf-gf4q-92vj`). No 6.x release fixes the critical one. Mongoose 9.13.4 depends on driver `~7.9`. | Use `mongoose ^9.13.4`. Approved by the user on 2026-12-11. The code uses only `Schema`, `model`, `connect` and `disconnect`. The rubric text "Mongoose 8" is read as "a current Mongoose with async/await and no deprecated flags". |
| D21 | Slide 11: bind `ContentType` and expire upload URLs within 300 s; slide 30: `ttl: 3600` | Cloudinary has no TTL parameter and accepts a signature for one hour after `timestamp`. A Cloudinary community forum reply (not official documentation) suggests backdating `timestamp` to shorten that. The signature covers only `folder` and `timestamp`, so it binds neither the MIME type nor the size. | Expiry: sign `timestamp = now - 3300` (L6S2-T12), following slide 11; confirmed only by a live upload. Chosen by the user. Type and size stay the residual risk of 21.6. |
| D22 | Slide 32: `trackCoreWebVitals(metric)` calls `Sentry.setMeasurement` | Nothing would call it: `@sentry/react` 11.26.0 measures LCP, INP and CLS by itself through the auto-registered `webVitalsIntegration` (9.3), and the `web-vitals` package is not approved. Slide 32 also has no error capture for React render errors. | Chosen by the user on 2026-12-24: drop `trackCoreWebVitals` and rely on the built-in web vitals; `main.tsx` passes `reactErrorHandler()` to `createRoot` when Sentry is initialised. The README states the deviation from slide 32. |
| D36 | (Plan) 10.2: "`LOADED` replaces the list" | Replacing drops a realtime or pending post that arrives while the first load runs, and breaks the existing `useSocialFeed` test for that case, which L6H1-T03 must keep. | Chosen by the user on 2026-12-24: `LOADED` merges; state posts missing from the loaded list stay in front, no duplicate `_id`. |
| D37 | (Plan) 10.2: `submitEvidencePost({ file, ... })` signs, uploads and creates on submit, with progress on the pending card | The Sprint 2 `ImageUpload` uploads as soon as a file is chosen, and row L6H1-T06 listed neither it nor the card and stream that must show the pending state. | Chosen by the user on 2026-12-24: upload on submit. `ImageUpload` only picks and checks the file (5 MB, MIME); the pending card shows `aria-busy` and the `<progress>`. Row L6H1-T06 lists the extra files. |
| D38 | (Plan) L6H3-T13: "the second-from-bottom badge appears and disappears with the data" | Standings have no API; they always come from the labelled sample season, so a mocked matches API cannot change the badge. | Chosen by the user on 2026-12-24: the e2e spec checks that the badge is shown on the sample standings; showing and hiding it is covered by `StandingsDelta.test.tsx`. No standings API is added. |

### 9.5 Architecture and contracts

**Repository layout** (21.2). Root scripts: `typecheck`, `lint`, `test`, `test:e2e`, `build`, `check:text`, `verify`.

**Environment names** (`.env.example` holds placeholders only; values live in the ignored `.env` or in host settings):

- Public, build time (`apps/web`, read only by `lib/env.ts`): `VITE_API_BASE_URL`, `VITE_DEV_API_TARGET`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_PUSHER_KEY` (optional; empty disables realtime), `VITE_PUSHER_CLUSTER`, `VITE_SENTRY_DSN` (optional).
- Server only (`apps/api`): `PORT`, `CLIENT_ORIGIN`, `TRUST_PROXY`, `MONGODB_URI`, `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `GOOGLE_APPLICATION_CREDENTIALS`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_FOLDER` (default `evidence-feed`).
- Agents: `GOOGLE_GENERATIVE_AI_API_KEY` (name re-verified in L6E22-T05), `QA_AGENT_MODEL`, `AUDIT_ALLOWED_ORIGINS` (HW2, optional).

**HTTP contracts** (`apps/api`). Error body is always `{ "error": "<generic text>" }`.

| Method and path | Auth | Request | Success | Failures |
| --- | --- | --- | --- | --- |
| `GET /api/health` | none | none | 200 `{ "status": "ok" }` | none |
| `GET /api/v2/posts` | none | none | 200 array, at most 20 posts, newest first | 500 |
| `POST /api/v2/posts` | Bearer | `{ caption: 1-500 chars trimmed, mediaUrl: https Cloudinary URL of this cloud }` | 201 post document | 400, 401 |
| `POST /api/v2/media/sign` | Bearer | `{ mimeType: 'image/jpeg' \| 'image/png' \| 'image/webp', size: integer 1..5242880 }` | 200 `{ uploadUrl, apiKey, cloudName, timestamp, folder, signature, expiresAt }` | 400, 401 |
| `POST /api/v2/users/me/avatar` | Bearer | multipart field `avatar`, at most 5 MB | 200 `{ avatarUrl }` | 400 (size, MIME, magic bytes, extra parts), 401 |
| `GET /api/v2/matches` (HW3) | none | none | 200 array, newest matchday first | 500 |
| `POST /api/v2/matches` (HW3) | Bearer | `MatchResult` without `_id` | 201 match document | 400, 401 |

**Post document** (Mongoose 9 and Zod): `_id`, `authorUid`, `username`, `caption`, `mediaUrl`, `createdAt`, `updatedAt`. The client schema (`PostSchema`, slide 23) requires `_id`, `authorUid`, `username`, `caption`, `mediaUrl` (URL) and `createdAt` (ISO datetime); `updatedAt` is accepted and ignored. A client-only optimistic post adds `pending: true` and an id that starts with `pending-`; it never reaches the server.

**Realtime.** Pusher channel `posts`, event `inserted`, payload is the full post document with `_id` as a string. HW3 adds channel `matchday`, event `result-recorded`. The publisher is a Change Stream on inserts.

**MCP tools of `packages/mcp-audit-server`.** Both are `readOnlyHint: true`.

- `check_env_leaks`: input `{ dir: string }` (resolved under the server root). Output `{ clean: boolean, filesScanned: number, findings: Array<{ file: string, line: number, rule: string, maskedValue: string }> }`.
- `audit_wcag_buttons`: input `{ dir: string }`. Output `{ violationCount: number, violations: Array<{ file: string, line: number, rule: 'clickable-non-button' \| 'button-without-name' \| 'button-without-type', message: string }> }`.
- Convention D12 applies to both.

**Agent contract** (`packages/mcp-audit-server/agent/`): `createQaAgent({ model, tools })` returns a `ToolLoopAgent` with `stopWhen: isStepCount(15)` and `toolApproval: { applyPatch: 'user-approval' }`. `runQaAgent({ agent, prompt, askUser })` loops: call `generate`, collect `tool-approval-request` parts, ask the human through `askUser(details)`, append the responses, and stop when no request is pending. `askUser` failure counts as a denial. `applyPatch` edits one file with exact `{ path, find, replace }` and a single match.

### 9.6 Invariants

1. No code path reaches MongoDB, Cloudinary signing or a file write without a verified Firebase token (API) or an explicit human approval (agent).
2. No secret in Git, in a bundle, in a log, in a tool result or in a screenshot. Planted test secrets exist only in temporary directories at run time.
3. Every list key is a stable `_id` or id. The feed never contains two posts with the same `_id`.
4. Every subscription, listener, request and process started by a hook or an entry point is closed or aborted by its cleanup. `AbortError` is a normal outcome.
5. Every trust boundary is parsed by Zod (21.4).
6. Agent loops are bounded by `isStepCount(15)`; no mutating tool runs unapproved.
7. stdout of an MCP stdio process carries only JSON-RPC. HTTP MCP binds `127.0.0.1` and rejects foreign origins with 403.
8. Sample data is labelled (21.10). No real accusation, ban date or measured claim.
9. Nothing in a committed file contradicts a verified fact in 9.3.

### 9.7 Work breakdown structure

One row is one task, one prompt and one atomic commit (rows marked "No commit" are gates). The row is committed before the task it describes. Commit messages are exact. Pure-logic rows are test-first and committed with their tests (21.8). "The standard checks" means `npm run typecheck`, `npm run lint`, `npm test` and the text checks of 9.8 that exist at that point.

#### 9.7.1 Foundation

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6-T01 | Add the Lab 6 decomposition and rules | `TASK_DECOMPOSITION.md`, `project-rules.md` | Parts 9-12 and sections 21-22 exist before any source change. Parts 1-8 and sections 1-20 are unchanged. Commit lists exactly these two files. | `docs(spec): add lab6 decomposition and rules` |
| L6-T02 | Record the approved dependency set | `TASK_DECOMPOSITION.md` | The author's answers to open items O1, O2, O3 and O5 are written into 9.3 and 9.4. No install yet. | `docs(spec): record approved lab6 dependencies` |
| L6-T03 | Remove the Lab 3 application sources | `git rm` of `src/`, `public/`, `index.html`, `vite.config.js`, `.oxlintrc.json` | Only deletions. `docs/`, the root documents and `package*.json` are untouched. Lab 3 remains on `main`. | `chore(scaffold): remove lab3 app sources` |
| L6-T04 | Create the workspace root and shared tooling | `package.json`, `package-lock.json`, `.gitignore`, `.env.example`, `tsconfig.base.json` | `workspaces: ["apps/*", "packages/*"]`, `engines.node >=22`, root scripts from 21.8 that run with `--workspaces --if-present`. TypeScript options from 21.4 plus `erasableSyntaxOnly`. `.env.example` has every name in 9.5 as a placeholder. `.gitignore` covers `.env*` (not `.env.example`), `*service-account*.json`, `dist`, `coverage`, `playwright-report`, `test-results`. `npm ci` works. | `chore(deps): create workspace root and shared tooling` |
| L6-T05 | Add the ESLint flat config | `eslint.config.js` | typescript-eslint recommended plus `no-explicit-any`, `react-hooks` (`rules-of-hooks` and `exhaustive-deps` as errors), `no-console` as an error. No disable comment anywhere. `npm run lint` passes. | `chore(lint): add eslint flat config with strict rules` |
| L6-T06 | Scaffold the web app | `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/vite.config.ts`, `apps/web/index.html`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx`, `apps/web/src/vite-env.d.ts` | `main.tsx` uses `createRoot` inside `StrictMode` and throws when `#root` is missing. `App` is a named export returning one `<main>` with one `<h1>`. `index.html` has `lang="en"`, title, description, viewport and the only `div` (`#root`). Vite proxies `/api` to `VITE_DEV_API_TARGET` or `http://localhost:3001`. Typecheck, lint and build pass. | `chore(web): scaffold react 19 app with vite and strict typescript` |
| L6-T07 | Scaffold the API, test first | `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/src/app.ts`, `apps/api/src/server.ts`, `apps/api/src/app.test.ts` | The test starts `createApp()` on port 0 and expects `GET /api/health` to return 200 `{ status: 'ok' }`. `server.ts` reads `PORT`. Start script runs `node --env-file-if-exists=../../.env src/server.ts`. Typecheck and lint pass. | `chore(api): scaffold express 5 api with health route` |
| L6-T08 | Add the Vitest projects and the Playwright config | `vitest.config.ts`, `tests/e2e/playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `package.json` | `npm test` runs web (jsdom) and api (node) projects. `npm run test:e2e` builds, serves with `vite preview`, and the smoke spec checks the title, exactly one `<h1>` and no console error. `webServer` env uses non-secret placeholder `VITE_*` values. | `chore(test): add vitest projects and playwright config` |
| L6-T10 | Use separate dev scripts for web and api | `project-rules.md`, `TASK_DECOMPOSITION.md` | Rule 21.8 names `dev:web` and `dev:api` instead of one `dev` script, because npm cannot run two long-lived workspace scripts in parallel on Windows without an extra package. No code change. Committed before L6-T04. | `docs(spec): use separate dev scripts for web and api` |
| L6-T11 | Stage lockfiles with their package manifests | `project-rules.md`, `TASK_DECOMPOSITION.md` | Rule 21.3 states that `package-lock.json` is committed with the `package.json` that changes it and that each workspace installs its approved packages in its scaffold row. No code change. Committed before L6-T06. | `docs(spec): stage lockfile with its package manifest` |
| L6-T13 | Record the Mongoose 9 decision | `project-rules.md`, `TASK_DECOMPOSITION.md` | D20 and the Mongoose mentions in 9.3, 9.5, 9.7.6 and rules 21.2, 21.3, 21.5 say Mongoose 9. Found by the Exercise 1.2 gate. No code change. Committed before L6-T14. | `docs(spec): move lab6 to mongoose 9 for patched driver` |
| L6-T14 | Upgrade Mongoose to 9 | `apps/api/package.json`, `package-lock.json` | `mongoose ^9.13.4`. After install: `npm audit --omit=dev` has no mongodb advisory, `typecheck`, `lint`, `test` and `build` pass, and the model still loads under `node src/...ts`. | `chore(deps): upgrade mongoose to 9 for patched mongodb driver` |
| L6-T12 | Fix the `git grep` flag order in the text checks | `TASK_DECOMPOSITION.md` | In 9.8 every `git grep` form puts `--untracked` before the pattern. The seven commands were run against a planted `<div` (hit) and against the tree (clean). Found after L6-T06: the original order made git read `--untracked` as a revision and fail, so the checks had silently not run. | `docs(spec): fix untracked flag order in text checks` |
| L6-T15 | Scope the insecure URL check C2 | `TASK_DECOMPOSITION.md` | In 9.8 check C2 flags only a literal host after `http://`, allows `www.w3.org/` (the SVG XML namespace in `sampleFeed.ts`, never fetched), and excludes `*.test.ts` and `*.test.tsx` (tests pass `http://` URLs on purpose to prove they are rejected, and an in-process client never dials its fake host). A template such as `http://${host}` has no literal host and is not flagged. Found while writing L6E31-T02: the original command reported six legitimate lines. No code change. Committed before L6E31-T02. | `docs(spec): scope insecure url check to literal hosts outside tests` |
| L6-T16 | Name the Vitest config in the text check row | `TASK_DECOMPOSITION.md` | Row L6E31-T02 lists `vitest.config.ts`, because `npm test` runs only the projects named there, so the script tests would never run. Found while writing L6E31-T02. No code change. Committed before L6E31-T02. | `docs(spec): add vitest config to the text check row` |
| L6-T17 | Add rows for the gaps found in review | `TASK_DECOMPOSITION.md`, `project-rules.md` | Rows L6E12-T09, L6S1-T10, L6S2-T12 and L6E32-T02, decision D21 and the expiry rule in 21.6 exist before their work. No committed row changes. No code change. | `docs(spec): add rows for lab6 review gaps` |
| L6-T18 | Close the HW2 import gap and the HW3 Sentry gap | `TASK_DECOMPOSITION.md` | Row L6H2-T17 exists before L6H2-T01 and L6H2-T01 names the workspace dependency; 12.2 and row L6H3-T12 use the web vitals Sentry measures by itself, drop `trackCoreWebVitals` and add `reactErrorHandler` to `createRoot`; decision D22 and the 9.3 facts record why; the `diff` row in 9.3 carries its re-checked version. Found while checking the homework plan against the installed packages on 2026-12-24. No committed row changes. No code change. | `docs(spec): close homework 2 import and homework 3 sentry gaps` |
| L6-T19 | Add the Lab 6 Bonus homework plan | `TASK_DECOMPOSITION.md`, `project-rules.md` | Part 13 (Bonus 1-4, decisions D23-D35, packages and environment names in 13.3), check C9 in 9.8, the answers to O5 and O6, open item O9, the 9.1 scope line and section 23 of the rules exist before any Bonus work. Every decision records the user's answer of 2026-12-24 or is marked proposed. No committed row changes. No code change. | `docs(spec): add lab6 bonus homework plan` |
| L6-T09 | Replace the Lab 3 README | `README.md` | English README: Lab 6 purpose, layout, commands and ports, environment names, sample-data label, known limits. No score, URL or result that was not produced in the session. | `docs(readme): replace lab3 readme with lab6 overview` |

#### 9.7.2 Exercise 0.1: React 19 createRoot, TypeScript strict and auth hygiene

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E01-T01 | Add the auth schemas, test first | `apps/web/src/types/auth.ts`, `apps/web/src/types/auth.test.ts` | `CredentialSchema` (`email`, `password` 8-128 chars) and `RegistrationSchema` (adds `username`, 3-24 chars of `[a-z0-9_]`), both `.strict()`. Types come from `z.infer`. Tests cover valid, empty, short, malformed email, extra key. | `feat(auth): add zod credential and registration schemas` |
| L6E01-T02 | Parse the public environment, test first | `apps/web/src/lib/env.ts`, `apps/web/src/lib/env.test.ts` | `parseEnv(record)` returns a typed config; a missing required `VITE_FIREBASE_*` name throws an error that lists names, never values; `VITE_PUSHER_KEY` and `VITE_SENTRY_DSN` are optional. `readEnv()` is the only place that touches `import.meta.env`. | `feat(config): parse public env with zod` |
| L6E01-T03 | Add the Firebase modular client | `apps/web/src/lib/firebase.ts` | `getFirebaseAuth()` initialises lazily from `readEnv()`. Imports only from `firebase/app` and `firebase/auth`. No `firebase/compat`. Typecheck passes. Live behaviour is unverified. | `feat(auth): add firebase modular client` |
| L6E01-T04 | Add the single-subscription auth hook, test first | `apps/web/src/hooks/useAuthUser.ts`, `apps/web/src/hooks/useAuthUser.test.tsx` | The hook takes an injectable `subscribe` function. The effect has no dependency on form fields. Tests: 10 re-renders with changed unrelated props give one subscription; unmount calls the unsubscribe once; user updates flow to the returned value. | `feat(auth): add single-subscription auth state hook` |
| L6E01-T05 | Add the accessible auth dialog | `apps/web/src/components/AuthDialog.tsx`, `apps/web/src/components/AuthDialog.module.css`, `apps/web/src/components/AuthDialog.test.tsx` | Native `<dialog>` opened with `showModal()`. One `<form onSubmit>` with `preventDefault`. Every input has a visible `<label htmlFor={id}>` with `useId()`. Zod errors in `role="alert"`. Escape closes. Tests: invalid input shows errors and never calls `onSubmit`; valid input calls it once. No `<div`, no `<center>`. Minimal CSS only. | `feat(auth): add accessible auth dialog` |
| L6E01-T06 | Integrate auth into the shell | `apps/web/src/App.tsx`, `apps/web/src/components/SiteHeader.tsx` | Header shows Sign in or the user name and Sign out as `<button type="button">`. One `<main>`, one `<h1>`. Sign-in handlers call Firebase only through `lib/firebase.ts`. | `feat(auth): integrate auth dialog into app shell` |
| L6E01-T07 | Add tokens, reset and layout styles | `apps/web/src/styles/tokens.css`, `apps/web/src/styles/reset.css`, `apps/web/src/styles/layout.css`, `apps/web/src/main.tsx`, `apps/web/src/components/AuthDialog.module.css` | Tokens only, no colour literal elsewhere. Mobile first, no horizontal scroll at 375px and 320px, focus rings, 44px targets, reduced motion. `main.tsx` gains import lines only. | `style(auth): add design tokens, reset and dialog styling` |
| L6E01-T08 | Exercise 0.1 verification gate | No file changes | Standard checks pass. Text checks show no `ReactDOM.render`, `<center>`, `firebase/compat`, `alert(` or hard-coded key. The author verifies in the browser: typing in the dialog does not create network traffic or new Firebase subscriptions; the Profiler is quiet. | No commit |
| L6E01-T09 | Refresh the ID token after registration, test first | `apps/web/src/lib/firebase.ts`, `apps/web/src/lib/firebase.test.ts` | `registerWithEmail` forces a token refresh after it sets the display name, so the next `getIdToken()` carries the `name` claim the API requires. The test fakes `firebase/auth` with a cached token and fails before the change. Found by the author's live run: the first post of a new account got 400 until they signed in again. | `fix(auth): refresh the id token after setting the username` |

#### 9.7.3 Exercise 0.2: native FormData, stable keys and delta feed sync

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E02-T01 | Add the post schema, test first | `apps/web/src/types/post.ts`, `apps/web/src/types/post.test.ts` | `PostSchema` as in 9.5 (slide 23 shape) and `type Post = z.infer<...>`. Tests: valid post, non-URL `mediaUrl`, bad datetime, missing `_id`. | `feat(feed): add post schema and type` |
| L6E02-T02 | Add the delta merge helper, test first | `apps/web/src/lib/mergePostDelta.ts`, `apps/web/src/lib/mergePostDelta.test.ts` | New `_id` is prepended; a known `_id` returns the same array reference; input never mutated; empty list works. | `feat(feed): add post delta merge helper` |
| L6E02-T03 | Add the FormData builder, test first | `apps/web/src/lib/buildFormData.ts`, `apps/web/src/lib/buildFormData.test.ts` | Builds a native `FormData` from a record of strings and Blobs; skips `undefined`; rejects an empty record; exposes no header or boundary option. | `feat(upload): add native formdata builder` |
| L6E02-T04 | Add the Pusher delta hook, test first | `apps/web/src/hooks/usePusherDelta.ts`, `apps/web/src/hooks/usePusherDelta.test.tsx` | Injected Pusher factory. One client per mount. Binds `inserted` on `posts`; payload parsed by `PostSchema.safeParse`; invalid payload ignored; duplicate `_id` ignored. Cleanup calls `unbind_all`, `unsubscribe('posts')`, `disconnect` once. A missing key makes the hook a no-op. | `feat(realtime): add pusher delta hook with full teardown` |
| L6E02-T05 | Publish post inserts from a Change Stream, test first | `apps/api/src/realtime/pusher.ts`, `apps/api/src/realtime/postsChangeStream.ts`, `apps/api/src/realtime/postsChangeStream.test.ts` | Watches `insert` only; publishes the full document on `posts` / `inserted` with `_id` as a string; closes on `stop()`; a stream error calls an injected `onError` and closes. Collection and Pusher are injected. | `feat(realtime): publish post inserts from change stream` |
| L6E02-T06 | Add the typed fetch helper, test first | `apps/web/src/lib/api.ts`, `apps/web/src/lib/api.test.ts` | `fetchPosts({ signal, fetchImpl })` returns `Post[]`; throws on `ok === false` and on a payload that fails Zod; passes the signal; fake responses carry `ok` and `status`. | `feat(api-client): add typed fetch helper with response checks` |
| L6E02-T07 | Add the social feed hook | `apps/web/src/hooks/useSocialFeed.ts`, `apps/web/src/hooks/useSocialFeed.test.tsx` | Loads once with an `AbortController`, then applies deltas from `usePusherDelta` with `mergePostDelta`. Abort on unmount is silent. Returns `{ posts, status }` with status `loading`, `ready` or `error`. | `feat(feed): add social feed hook combining load and delta` |
| L6E02-T08 | Exercise 0.2 verification gate | No file changes | Standard checks pass. No `form-data`, no manual `Content-Type` on multipart, no `key={index}`. The author verifies in DevTools: after a new post only one new card appears, and unmount closes the WebSocket. | No commit |

#### 9.7.4 Sprint 1: social evidence feed

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6S1-T01 | Add labelled sample feed data, test first | `apps/web/src/data/sampleFeed.ts`, `apps/web/src/data/sampleFeed.test.ts` | Frozen arrays of posts and stories with stable ids; the label "Sample data, not verified match evidence." is exported; every post passes `PostSchema`. Himass and TanVuu appear only as tags and labels (21.10). | `feat(data): add labelled sample feed data` |
| L6S1-T02 | Add the stories strip | `apps/web/src/components/StoriesStrip.tsx`, `apps/web/src/components/StoriesStrip.module.css` | `StoryProps` interface. `<ul>` of stories keyed by id. No `<div`. | `feat(feed): add stories strip component` |
| L6S1-T03 | Add the evidence upload form shell | `apps/web/src/components/EvidenceUploadForm.tsx`, `apps/web/src/components/EvidenceUploadForm.module.css` | Labelled caption `<textarea>` and file `<input>` with `useId()`; `<form onSubmit>` with `preventDefault`; typed props; no upload yet. | `feat(feed): add evidence upload form shell` |
| L6S1-T04 | Add the accessible evidence post card, test first | `apps/web/src/components/EvidencePostCard.tsx`, `apps/web/src/components/EvidencePostCard.module.css`, `apps/web/src/components/EvidencePostCard.test.tsx` | `PostProps` interface. Like, Verify, Share are `<button type="button">` with `aria-pressed` that toggles and an `aria-label` naming the post. `<article>` with heading, `<time>`, image with `alt`, `width`, `height`, `loading="lazy"`. No `<div`. | `feat(feed): add accessible evidence post card` |
| L6S1-T05 | Add the post stream | `apps/web/src/components/PostStream.tsx`, `apps/web/src/components/PostStream.module.css` | `<section aria-labelledby>` with a list keyed by `post._id`; an empty state in an `<output>`. | `feat(feed): add post stream list` |
| L6S1-T06 | Integrate the feed view | `apps/web/src/App.tsx`, `apps/web/src/shell/resolveView.ts`, `apps/web/src/shell/resolveView.test.ts`, `apps/web/src/components/FeedPage.tsx` | `#feed` view built from header, stories, form and stream; falls back to sample data when the API is unreachable and says so; unknown hash shows the feed. `resolveView` is tested. | `feat(sprint1): integrate social evidence feed shell` |
| L6S1-T07 | Style the feed | `apps/web/src/components/*.module.css`, `apps/web/src/styles/tokens.css` | Tokens only; no horizontal scroll at 375px and 320px; 44px targets; reduced motion; contrast at least 4.5:1 as reported by the author. | `style(feed): add feed layout and responsive styles` |
| L6S1-T09 | Stub the posts API in the smoke spec | `tests/e2e/smoke.spec.ts` | The feed calls `GET /api/v2/posts`. With no API running, `vite preview` proxies it to a closed port and the browser logs a 502 as a console error, which fails the smoke check even though the page falls back to sample data correctly. The spec answers that one route with `[]` through `page.route`, so it tests the page and not whether a server is running. Found by the Sprint 1 style probe. | `test(e2e): stub posts api in smoke spec` |
| L6S1-T10 | Add the moderator verification badge, test first | `apps/web/src/components/EvidencePostCard.tsx`, `apps/web/src/components/EvidencePostCard.module.css`, `apps/web/src/components/EvidencePostCard.test.tsx`, `apps/web/src/components/PostStream.tsx`, `apps/web/src/components/FeedPage.tsx`, `apps/web/src/data/sampleFeed.ts`, `apps/web/src/data/sampleFeed.test.ts` | Slide 9. `PostProps` gains an optional `moderatorVerified`; when true the card shows the text "Moderator verified (sample)", separate from the Verify toggle and not by colour alone. `sampleFeed.ts` exports the ids of the verified sample posts and `FeedPage` passes them only while sample data is shown, so a real post never has the badge. `PostSchema` and the API do not change, because no moderator role exists. Tokens only, no `<div`. | `feat(feed): add moderator verification badge` |
| L6S1-T08 | Sprint 1 verification gate | No file changes | Standard checks pass. The author verifies: zero console warnings, no missing-key warning, toggle buttons announced with their state. | No commit |

#### 9.7.5 Exercise 1.1: direct upload architecture

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E11-T01 | Document the direct upload architecture | `README.md` | Section covers: why GridFS is gone (deprecated package, driver incompatibility, 255KB chunks, no CDN caching); the three steps (sign, direct upload, persist the CDN URL); what the signature binds; the one-hour Cloudinary window; the residual risk from 21.6. Matches the code contracts in 9.5. | `docs(readme): document direct media upload architecture` |

#### 9.7.6 Exercise 1.2: Express 5, Mongoose 9 and Multer 2.5

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E12-T01 | Parse the API environment, test first | `apps/api/src/lib/env.ts`, `apps/api/src/lib/env.test.ts` | `parseApiEnv(record)` returns typed config; missing required names throw an error that lists names only; `TRUST_PROXY` non-integer is ignored; the only reader of `process.env`. | `feat(config): parse api env with zod` |
| L6E12-T02 | Add the Mongoose connection helper | `apps/api/src/lib/db.ts` | `connectDb(uri)` uses `mongoose.connect(uri)` with no deprecated flag and returns a `close` function. | `feat(db): add mongoose 8 connection helper` |
| L6E12-T03 | Add the Post model, test first | `apps/api/src/models/Post.ts`, `apps/api/src/models/Post.test.ts` | Schema exactly as in 21.5. Test uses `validateSync` for missing fields and inspects `schema.indexes()` for `{ createdAt: -1 }`. | `feat(posts): add post model with created-at index` |
| L6E12-T04 | Add the Firebase token guard, test first | `apps/api/src/middleware/verifyFirebaseToken.ts`, `apps/api/src/middleware/verifyFirebaseToken.test.ts` | Factory with an injected verifier. Missing header, wrong scheme, empty token and a rejecting verifier all give 401 and never call `next`. Success sets `req.user = { uid, name }`. Tokens are never logged. | `feat(auth): add firebase bearer token guard` |
| L6E12-T05 | Add the error pipeline | `apps/api/src/middleware/errorHandler.ts`, `apps/api/src/middleware/errorHandler.test.ts`, `apps/api/src/app.ts` | Rejected async handlers reach one error middleware. `ZodError` and `MulterError` give 400; anything else gives 500 `{ error: 'Internal error' }` with no stack. CORS allows only `CLIENT_ORIGIN`. `express.json` has a small limit. | `feat(api): add async error pipeline and cors origin guard` |
| L6E12-T06 | Add the image signature checker, test first | `apps/api/src/lib/imageSignature.ts`, `apps/api/src/lib/imageSignature.test.ts` | `detectImageType(buffer)` returns the MIME type for JPEG, PNG and WebP signatures and `null` otherwise, including short buffers and an `MZ` header. | `feat(media): add image magic byte detection` |
| L6E12-T07 | Add the avatar route with Multer, test first | `apps/api/src/routes/avatar.ts`, `apps/api/src/routes/avatar.test.ts`, `apps/api/src/app.ts` | As in 21.5. Tests with a real multipart request: 401 first; 400 for oversize, wrong MIME, spoofed bytes, extra file; the injected uploader is never called on a 400; 200 returns `{ avatarUrl }`. The `fileFilter` is a plain function. | `feat(media): add avatar upload route with multer 2.5 guards` |
| L6E12-T09 | Add the Cloudinary avatar uploader and mount the route, test first | `apps/api/src/lib/cloudinaryAvatar.ts`, `apps/api/src/lib/cloudinaryAvatar.test.ts`, `apps/api/src/server.ts` | A factory returns the `UploadAvatar` of `routes/avatar.ts`: it uploads the checked buffer to `<CLOUDINARY_UPLOAD_FOLDER>/avatars` with `public_id` = uid and `overwrite: true`, and resolves to an `https:` `res.cloudinary.com` URL of this cloud; a failed or foreign response rejects. The SDK upload call is injected, so tests use no network, and the API secret is not in the result. `server.ts` mounts `createAvatarRouter`. No new package, environment name or web UI. The L6E12-T08 checks pass again. A live upload is unverified until the author runs it. | `feat(media): mount avatar upload with cloudinary uploader` |
| L6E12-T08 | Exercise 1.2 verification gate | No file changes | Standard checks pass. `npm audit --omit=dev` prints no Multer advisory. No `useNewUrlParser`, `useUnifiedTopology`, `gridfs`. | No commit |

#### 9.7.7 Sprint 2: signed direct media upload

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6S2-T01 | Add the media schemas, test first | `apps/api/src/lib/mediaSchemas.ts`, `apps/api/src/lib/mediaSchemas.test.ts` | `SignRequestSchema`, `SignResponseSchema`, and `createPostSchema(cloudName)` as in 9.5. Tests: size 0, 5242881, float, bad MIME; `http:` URL, wrong host, wrong cloud segment, caption 0 and 501 characters, extra keys. | `feat(media): add upload request and response schemas` |
| L6S2-T02 | Add the Cloudinary signing helper, test first | `apps/api/src/lib/cloudinarySign.ts`, `apps/api/src/lib/cloudinarySign.test.ts` | `signUpload` signs `folder` and `timestamp` with the API secret. The test recomputes the expected hash with `node:crypto` from the sorted parameter string (independent of the SDK), checks `expiresAt = timestamp + 3600`, and checks the secret is absent from the output. Any other signed parameter used (such as `allowed_formats`) is first verified against the Cloudinary upload reference. | `feat(media): add cloudinary upload signing helper` |
| L6S2-T03 | Add the signing route, test first | `apps/api/src/routes/media.ts`, `apps/api/src/routes/media.test.ts`, `apps/api/src/app.ts` | `POST /api/v2/media/sign` per 9.5: 401 before validation, 400 for each invalid input, 200 shape; the response body never contains the API secret. | `feat(media): add authenticated cloudinary signing route` |
| L6S2-T04 | Add the post routes, test first | `apps/api/src/routes/posts.ts`, `apps/api/src/routes/posts.test.ts`, `apps/api/src/app.ts` | `POST` 401, 400, 201; `authorUid` and `username` come from the token even when the body sends them; `GET` returns at most 20 newest first. No `req.body` spread. | `feat(posts): add create and list post routes` |
| L6S2-T05 | Start the server with realtime and shutdown | `apps/api/src/server.ts`, `apps/api/src/app.ts` | Connects MongoDB, starts the posts Change Stream publisher, mounts routes, closes stream, HTTP server and database on `SIGINT` and `SIGTERM`. Typecheck passes. Live behaviour unverified. | `feat(server): start api with change stream and graceful shutdown` |
| L6S2-T06 | Add the XHR direct upload helper, test first | `apps/web/src/lib/cloudinaryUpload.ts`, `apps/web/src/lib/cloudinaryUpload.test.ts` | Fake `XMLHttpRequest`. Sends the file and every signed field in a `FormData`; reports progress as 0 to 1; abort rejects with `AbortError`; a non-2xx status rejects; the `Content-Type` header is never set; returns the `secure_url` it validates as a string. | `feat(upload): add xhr direct upload helper with progress` |
| L6S2-T07 | Add the media API client, test first | `apps/web/src/lib/mediaApi.ts`, `apps/web/src/lib/mediaApi.test.ts` | `requestSignature` and `createPost` send the Bearer token, check `ok`, parse the response with Zod, accept an `AbortSignal`. | `feat(upload): add signature and post api client` |
| L6S2-T08 | Add the image upload component, test first | `apps/web/src/components/ImageUpload.tsx`, `apps/web/src/components/ImageUpload.module.css`, `apps/web/src/components/ImageUpload.test.tsx` | Labelled file input (`useId`), `accept` list, client check of 5MB and MIME before any request, a `<progress>` with an accessible label, abort on unmount, errors in `role="alert"`. | `feat(upload): add image upload with progress bar` |
| L6S2-T09 | Integrate the signed upload into the feed | `apps/web/src/components/EvidenceUploadForm.tsx`, `apps/web/src/components/FeedPage.tsx` | Sign, upload, create post in order; each step failing shows an alert and stops; the created post is merged by `_id`; signed-out users see an explanation, not a request. | `feat(sprint2): integrate signed direct upload into evidence form` |
| L6S2-T10 | Style the upload UI | `apps/web/src/components/ImageUpload.module.css`, `apps/web/src/components/EvidenceUploadForm.module.css`, `apps/web/src/styles/tokens.css` | Tokens only; `<progress>` styled; 44px targets; reduced motion. | `style(upload): style progress bar and upload form` |
| L6S2-T12 | Expire upload signatures after 300 seconds, test first | `apps/api/src/lib/cloudinarySign.ts`, `apps/api/src/lib/cloudinarySign.test.ts` | Decision D21. `signUpload(config, now)` signs `timestamp = now - 3300` and returns `expiresAt = now + 300`; the test recomputes the hash with `node:crypto` and fails before the change. The source comment no longer says the window cannot be shortened. Known limit: a server clock more than 5 minutes slow makes every signature stale. The author verifies that a real upload succeeds and that a signature older than 300 seconds is refused. | `fix(media): expire upload signatures after 300 seconds` |
| L6S2-T11 | Sprint 2 verification gate | No file changes | Standard checks pass. Search of `apps/web/dist` for `api_secret` and `CLOUDINARY_API_SECRET` finds nothing. The author verifies: 401 without a token, 400 for a 6MB file and a bad MIME, a real upload, a post visible in MongoDB. | No commit |

#### 9.7.8 Exercise 2.1: custom MCP server v2

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E21-T01 | Scaffold the audit server package | `packages/mcp-audit-server/package.json`, `packages/mcp-audit-server/tsconfig.json`, `packages/mcp-audit-server/src/index.ts` | ESM package, `bin` entry, dependencies from 9.3 only, no `@modelcontextprotocol/sdk`. Typecheck passes. | `chore(mcp): scaffold audit server package` |
| L6E21-T02 | Add the secret leak scanner, test first | `packages/mcp-audit-server/src/lib/scanEnvLeaks.ts`, `packages/mcp-audit-server/src/lib/scanEnvLeaks.test.ts` | Pure `scanText(path, text)` finds key-like assignments, AWS-style keys, PEM private key headers, `cloudinary://` URLs and `herokuapp.com`; `findUnignoredEnvFiles(files, gitignoreText)` reports `.env*` not covered by ignore rules (not `.env.example`). Findings are masked. Test inputs are assembled at run time so no secret literal sits in the test source. | `feat(mcp): add secret leak scanner` |
| L6E21-T03 | Add the audit server with `check_env_leaks` | `packages/mcp-audit-server/src/lib/resolveInsideRoot.ts`, `packages/mcp-audit-server/src/lib/resolveInsideRoot.test.ts`, `packages/mcp-audit-server/src/server.ts`, `packages/mcp-audit-server/src/server.test.ts` | Path guard test first (inside, `..`, absolute outside). `createAuditServer({ rootDir })` registers `check_env_leaks` with `inputSchema`, `outputSchema`, `readOnlyHint: true`. In-memory client test: the tool list shows the schema; a planted leak (temporary directory) returns `isError: true` with `structuredContent` (D12); a clean directory returns clean structured output; an outside path returns `isError` text. | `feat(mcp): add audit server with env leak tool` |
| L6E21-T04 | Add the stdio entry | `packages/mcp-audit-server/src/stdio.ts`, `packages/mcp-audit-server/src/stdio.test.ts` | Uses `serveStdio`. The test spawns the real process, sends `initialize`, and checks every stdout line is valid JSON-RPC and that the readiness banner is on stderr. No `console.log`. | `feat(mcp): add stdio entry with stderr-only logging` |
| L6E21-T05 | Add the loopback HTTP entry | `packages/mcp-audit-server/src/http.ts`, `packages/mcp-audit-server/src/http.test.ts` | `createMcpExpressApp` plus `toNodeHandler(createMcpHandler(...))` on `127.0.0.1`. Tests on an ephemeral port: `Origin: https://evil.example` gives 403; a foreign `Host` gives 403; no `Origin` reaches the protocol handler. | `feat(mcp): add loopback http entry with origin guard` |
| L6E21-T06 | Prove the recoverable error frames | `packages/mcp-audit-server/src/server.test.ts` | Missing directory and unreadable file return `{ isError: true, content: [{ type: 'text', text }] }`; the next call on the same connection still succeeds. Contains no stack trace. | `test(mcp): cover recoverable tool error frames` |
| L6E21-T07 | Add package run instructions | `packages/mcp-audit-server/README.md` | How to start stdio and HTTP, the tool schemas as in 9.5, the transport guards. No unverified claim. | `docs(mcp): document audit server usage` |
| L6E21-T08 | Exercise 2.1 verification gate | No file changes | Standard checks pass. `console.log` and `process.stdout.write` absent from the package. The author connects the Inspector or a host and lists the tool. | No commit |

#### 9.7.9 Exercise 2.2: ToolLoopAgent, Playwright MCP and DevTools MCP

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E22-T01 | Add the bounded QA agent factory, test first | `packages/mcp-audit-server/agent/qaAgent.ts`, `packages/mcp-audit-server/agent/qaAgent.test.ts` | `createQaAgent` as in 9.5. With a mock language model that always calls a read-only tool, the loop ends after 15 steps. With a model that calls `applyPatch`, the tool does not execute before approval. The mock helper name is checked in the installed `ai` package. | `feat(agent): add bounded qa agent factory` |
| L6E22-T02 | Add the safe patch applier, test first | `packages/mcp-audit-server/agent/applyEdits.ts`, `packages/mcp-audit-server/agent/applyEdits.test.ts` | `applyEditsToText(text, { find, replace })` needs exactly one match; the path guard refuses paths outside the root, `.env*` and `node_modules`; the tool wrapper `applyPatchTool` has a Zod `inputSchema`. | `feat(agent): add safe single-match patch tool` |
| L6E22-T03 | Add the human approval runner, test first | `packages/mcp-audit-server/agent/runQaAgent.ts`, `packages/mcp-audit-server/agent/runQaAgent.test.ts` | Implements the loop in 9.5. Tests: approve runs the tool once; deny leaves files untouched; `askUser` throwing counts as a denial; the number of approval rounds is bounded. | `feat(agent): add human approval loop runner` |
| L6E22-T04 | Add the MCP client wiring, test first | `packages/mcp-audit-server/agent/mcpClients.ts`, `packages/mcp-audit-server/agent/mcpClients.test.ts` | Allowlisted server specs: Playwright MCP (`npx @playwright/mcp@0.0.87`), Chrome DevTools MCP (`npx chrome-devtools-mcp@1.16.0`), and the local audit server. The `@ai-sdk/mcp` API names are verified from the installed package first. Fake client factory test: only allowlisted servers start; all clients close when the run ends or fails. | `feat(agent): add allowlisted mcp client wiring` |
| L6E22-T05 | Add the CLI entry | `packages/mcp-audit-server/agent/cli.ts` | Reads `QA_AGENT_MODEL` and the Gemini key from the environment, refuses to start when missing, builds the model with `@ai-sdk/google`, uses the terminal for approvals. Typecheck passes. Live behaviour unverified. | `feat(agent): add qa agent cli` |
| L6E22-T06 | Conditional: add the Gemini remote MCP demo | `packages/mcp-audit-server/agent/geminiMcpDemo.ts` | Only after the user approves `@google/genai` and its v1 peer in a `docs(spec)` row (O5). Connects to the loopback HTTP server. If not approved, this row is skipped and no commit is made. | `feat(agent): add gemini remote mcp demo` |
| L6E22-T07 | Exercise 2.2 verification gate | No file changes | Standard checks pass. The author runs a live session and supplies: the `browser_snapshot` output for the feed, the LCP and INP values from DevTools MCP, one proposed patch that was approved and one that was denied. | No commit |

#### 9.7.10 Exercise 3.1: AGENTS.md and CI gates

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E31-T01 | Add the repository rulebook | `AGENTS.md` | Stack, the pipeline commands (typecheck, lint, test, test:e2e), forbidden patterns (slide 27 list plus `server.tool`, `maxSteps`, `: any`, `<div`), PR rules, and a note that nested `AGENTS.md` files in a package win over the root one. Every command named exists in the root `package.json`. | `docs(agents): add repository agent rulebook` |
| L6E31-T02 | Add the text and secret checks, test first | `scripts/check-text.ts`, `scripts/check-text.test.ts`, `package.json`, `vitest.config.ts` | Implements checks C1-C8 of 9.8 over `git ls-files` plus untracked files; exits 1 and prints file, line and rule with masked values; also verifies every `npm run` command written in `AGENTS.md` exists. `npm run check:text` passes on the repository. `vitest.config.ts` gains a `scripts` project, so `npm test` runs these tests. | `feat(scripts): add text and secret check script` |
| L6E31-T03 | Add the CI workflow | `.github/workflows/ci.yml` | Steps and order as in 22.4. `permissions: contents: read`, Node 22, npm cache. The action versions are the current majors, verified before writing. No secret, no `pull_request_target`. Unverified until the author pushes and CI runs. | `chore(ci): add github actions quality pipeline` |

#### 9.7.11 Sprint 3: audit and QA agent

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6S3-T01 | Add the WCAG button scanner, test first | `packages/mcp-audit-server/src/lib/scanWcagButtons.ts`, `packages/mcp-audit-server/src/lib/scanWcagButtons.test.ts` | Uses the TypeScript compiler API to read JSX. Flags `div`, `span`, `li`, `a` without `href` with `onClick` and no button role (`clickable-non-button`), `<button>` with no text and no `aria-label` or `aria-labelledby` (`button-without-name`), and `<button>` without `type` (`button-without-type`). Reports file, line, rule. Never runs the code. | `feat(mcp): add wcag button scanner` |
| L6S3-T07 | Declare the scanner's `typescript` dependency | `packages/mcp-audit-server/package.json`, `package-lock.json` | `scanWcagButtons.ts` imports `typescript`, so the package lists it under `dependencies` with the root range `~6.0.3`. The resolved version does not change and `npm audit --omit=dev` reports no vulnerability. | `chore(mcp): declare typescript in the audit server` |
| L6S3-T02 | Add the `audit_wcag_buttons` tool | `packages/mcp-audit-server/src/server.ts`, `packages/mcp-audit-server/src/server.test.ts`, `packages/mcp-audit-server/agent/mcpClients.test.ts`, `packages/mcp-audit-server/README.md` | Registered with schemas as in 9.5. In-memory client tests: planted unlabelled button (temporary directory) gives `isError: true` with `violationCount >= 1` in `structuredContent`; a clean directory gives 0 and no `isError`; an outside path gives `isError` text. The real-server client test lists both tools and the package README describes the new one. | `feat(mcp): add audit_wcag_buttons tool` |
| L6S3-T03 | Prove defect detection end to end | `packages/mcp-audit-server/src/e2e.test.ts` | One temporary project with a planted fake secret and an unlabelled button; both tools report them through a real stdio connection. The planted values exist only in the temporary directory. | `test(mcp): detect planted secret and unlabelled button over stdio` |
| L6S3-T04 | Add the feed accessibility snapshot spec | `tests/e2e/feed.a11y.spec.ts`, `tests/e2e/playwright.config.ts` | API routes are mocked with `page.route`. The spec checks the `main` landmark through `toMatchAriaSnapshot`, that every Like, Verify and Share button has an accessible name and `aria-pressed`, and that no `div` has `role="button"`. Realtime stays off (no Pusher key). | `test(e2e): add feed accessibility snapshot spec` |
| L6S3-T05 | Add the local verify script | `package.json` | `npm run verify` runs typecheck, lint, check:text and test in order and stops at the first failure. | `chore(scripts): add local verify script` |
| L6S3-T06 | Sprint 3 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass. The author runs a Playwright MCP snapshot audit against the live feed and supplies the output. | No commit |

#### 9.7.12 Exercise 3.2: 2026 hiring skills

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6E32-T01 | Map hiring skills to repository evidence | `README.md` | A table of the six differentiators on slide 16, each linked to the files that show it. Figures are quoted only as "from the Lab 6 slides" and are not extended. No market claim is added. | `docs(readme): map 2026 hiring skills to repository evidence` |
| L6E32-T02 | Bring the README up to date | `README.md` | Written after the Sprint 3 rows. Status, layout, commands (including `check:text` and `verify`), API routes, the signature window of D21 and known limits match the tree; nothing unbuilt is described as built; no result that was not run. | `docs(readme): update lab6 status, routes and commands` |
| L6E32-T03 | Refresh the skills table after the Lab 6 audit entries | `README.md` | The AI verification row links `AI_FAILURE_AUDIT.md` and no longer says it has no Lab 6 entry. Found after the L6D-T01 entries were committed. No other row of the table changes. | `docs(readme): link the lab6 ai failure audit` |

#### 9.7.13 Defense, audit and archive

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6D-T01 | Record real AI defects (repeat per batch, conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened, in the format of 21.11. Skip the row when nothing happened. | `docs(audit): record <topic> ai failure` |
| L6D-T02 | Archive in-class evidence and prompt log | `docs/evidence/Ex_Lab6/*.png`, `docs/prompt_logs/Ex_Lab6.txt` | Author-supplied files only; secret scan clean; no token visible in a screenshot. | `docs(evidence): archive lab6 exercise screenshots and prompt log` |
| L6D-T03 | In-class final audit | No file changes | Build, `npm run verify`, `npm run test:e2e`, the secret scan and `git status` are clean. `git log --oneline` matches this table. The author rehearses the four challenges on slide 28 (A: Multer, B: delta dedup, C: MCP contract, D: 90-second review) and the three defense phases. | No commit |
| L6D-T04 | Update the README after the author's live checks | `README.md` | The evidence line names the Lab 6 material. Known limits and the skills table state what the author checked by hand, as the `Ex_Lab6` screenshots show, and what is still not done. No result that no screenshot shows. | `docs(readme): record the lab6 live checks` |

### 9.8 Verification gate and text checks

Run before every commit, from the repository root. If an item fails, do not commit; report it.

1. `npm run typecheck`
2. `npm run lint`
3. `npm test` (once test files exist)
4. The text checks below. Until L6E31-T02 exists, run them with `git grep`; after that `npm run check:text` runs C1-C8, and C9 from row L6B3-T03 onward. Each must print nothing.
5. `git show --stat HEAD` after the commit. It lists only the files the row names.

`git grep` forms (they work in PowerShell and Git Bash; `--untracked` must come before the pattern and includes new files):

```sh
# C1 no div in components
git grep --untracked -nE '<div' -- 'apps/web/src/*.tsx'
# C2 no insecure URL (a literal host only; localhost, 127.0.0.1 and the W3C XML namespace host are allowed; test files are excluded because they feed insecure URLs on purpose)
git grep --untracked -nE 'http://[A-Za-z0-9]' -- 'apps/*/src/*' 'packages/*/src/*' 'tests/*' '.github/*' ':!*.test.ts' ':!*.test.tsx' | grep -vE 'http://(localhost|127\.0\.0\.1|www\.w3\.org/)'
# C3 legacy and forbidden APIs
git grep --untracked -nE "ReactDOM\.render|gridfs|multer-gridfs|from 'form-data'|herokuapp\.com|server\.tool\(|SSEServerTransport|maxSteps|accessibility\.snapshot|isLoopFinished|window\.(alert|confirm|prompt)|\balert\(|dangerouslySetInnerHTML|innerHTML|React\.FC|import \* as React|@modelcontextprotocol/sdk|firebase/compat|useNewUrlParser|useUnifiedTopology" -- 'apps/*/src/*' 'packages/*/src/*' 'packages/*/agent/*'
# C4 no any and no ts-ignore
git grep --untracked -nE ': any\b|as any\b|<any>|@ts-ignore' -- '*.ts' '*.tsx'
# C5 no hard-coded colour outside tokens.css
git grep --untracked -nE '#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(' -- 'apps/web/src/*.css' ':!apps/web/src/styles/tokens.css'
# C6 no console.log or stdout writes in committed source (tests may print)
git grep --untracked -nE 'console\.log|process\.stdout\.write' -- 'apps/*/src/*.ts' 'apps/*/src/*.tsx' 'packages/*/src/*.ts' ':!*.test.ts' ':!*.test.tsx'
# C7 secrets: key shapes, private keys, tracked env files
git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$'
git ls-files | grep -iE 'service-account.*\.json$|\.pem$'
git grep -nE 'AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----|cloudinary://[^ ]+:[^ ]+@|AIza[0-9A-Za-z_-]{35}|sk_live_[0-9a-zA-Z]{16,}'
# C8 index keys
git grep --untracked -nE 'key=\{(i|idx|index)\}' -- 'apps/web/src/*.tsx'
# C9 the MCP v1 SDK never enters the lockfile (Bonus 3, D29; implemented in L6B3-T03)
git grep -nF '"node_modules/@modelcontextprotocol/sdk"' -- package-lock.json
# C10 every `npm run` command written in AGENTS.md exists in package.json (D40)
```

`scripts/check-text.ts` (L6E31-T02) is the single implementation of these rules and replaces the commands above. If a command changes, this block is updated in a `docs(spec)` row first.

**Author's browser and service checks.** The AI never reports a result for these:

- Serve through Vite (5173) or `vite preview` (4173); never `file://`.
- DevTools: the Network panel shows one WebSocket for the feed and no request while typing in the auth dialog; the Console has no warning; the Elements panel shows that the only `div` is `#root`; the Accessibility tree names every button.
- React DevTools Profiler: one new post re-renders one new card.
- Firebase sign-in and registration with email and password (the provider must be enabled in the Firebase console), MongoDB Change Streams on a replica set, Pusher delivery, a real Cloudinary upload, Gemini calls, Playwright MCP and Chrome DevTools MCP sessions, Sentry, deployment, Lighthouse and GitHub Actions results.

### 9.9 Open items for the user

| ID | Question | Default if the user does not answer |
| --- | --- | --- |
| O1 | Approve the package list in 9.3 (all rows except the conditional one)? | Answered 2026-12-11: approved (L6-T02). |
| O2 | ESLint (slide 15) or oxlint (Lab 5)? Pin `typescript ~6.0.3`? | Answered 2026-12-11: ESLint with typescript-eslint, TypeScript `~6.0.3`. |
| O3 | Two MCP packages (`mcp-audit-server` for Sprint 3, `mcp-dev-agent` for HW2) or one package with five tools? | Answered 2026-12-11: two packages (D8). |
| O4 | Email and password sign-in needs the provider enabled in the Firebase console. Is it enabled, or should Google sign-in be used as in Lab 5? | Email and password per Exercise 0.1 (credential and registration payloads). |
| O5 | Add `@google/genai` and the v1 `@modelcontextprotocol/sdk` peer for the Exercise 2.2 Gemini demo? | Answered 2026-12-11: no (row L6E22-T06 skipped). |
| O6 | Include the four Bonus homeworks and the capstone (slides 36-44)? | Answered 2026-12-24: the four Bonus homeworks are in scope (Part 13); the capstone is out. |
| O9 | Bonus 3 preview environment: `vite preview` inside the runner (D31), or a real container or preview host? | Closed on 2026-12-24: `vite preview` in the runner (D31), the recommended option. |
| O7 | Gemini model id for `QA_AGENT_MODEL`, and the exact env var name your Google key uses. | Read from the environment; no default id. |
| O8 | Deployment hosts for the web app and the API, and the Sentry DSN. | Author-run, unverified until supplied. |

### 9.10 Rubric self-check (slide 33)

| Block (25 points each) | Where it is satisfied |
| --- | --- |
| Media social architecture and type safety | L6-T06, L6E01-*, L6E02-*, L6S1-*, 21.4, 21.7 |
| Signed media upload and backend security | L6E12-*, L6S2-*, 21.5, 21.6 |
| Custom AI agent for web developers | L6E21-*, L6E22-*, L6S3-*, Part 11, 21.9 |
| Career readiness, CI/CD and audit (the audit is 15% of the lab grade) | L6E31-*, Part 12, L6D-*, 21.11 |
| Minus 20 points for a committed secret, a Heroku URL, a GridFS import or an unguarded mutating agent tool | Text checks C3 and C7, 21.9, 21.10 |

## Part 10. Lab 6 Homework 1: #JusticeForHimassTanVuu Media Social Platform

### 10.1 Scope and continuity

This Part covers Homework 1 in `Lab 6 Web.pdf` (slide 19, code contract on slide 30, 20% weight). It extends the Sprint 1 feed and the Sprint 2 signed upload. It adds no package. Rules: sections 21 and 22.1, 22.2. Slide 30 shows `cloudinarySign.ts` at `POST /sign-cloudinary` and `EvidencePostCard.tsx`; here they are `POST /api/v2/media/sign` (9.5) and `apps/web/src/components/EvidencePostCard.tsx`.

### 10.2 Contracts

- Feed actions (`apps/web/src/types/feedActions.ts`, types only): `LOADED { posts }`, `DELTA { post }`, `OPTIMISTIC_ADD { pending }`, `CONFIRM { pendingId, post }`, `ROLLBACK { pendingId }`. `FeedState` is `{ posts: ReadonlyArray<FeedPost> }` where `FeedPost` is `Post` or `Post & { pending: true }`.
- `feedReducer(state, action)` is pure and immutable. `LOADED` merges (decision D36): posts already in the state that the loaded list lacks (realtime or pending) stay in front, then the loaded posts, with no duplicate `_id`. `DELTA` prepends unless the `_id` exists. `OPTIMISTIC_ADD` prepends the pending post. `CONFIRM` removes the pending post and inserts `post` when its `_id` is absent. `ROLLBACK` removes the pending post. An unknown action is a compile error (exhaustive `never` check).
- `submitEvidencePost({ file, caption, token, dispatch, deps, signal })` orchestrates: dispatch `OPTIMISTIC_ADD` with `pending-<uuid>`; request a signature; upload with progress callbacks; create the post; dispatch `CONFIRM`. Any failure or abort after the optimistic add dispatches `ROLLBACK` and rethrows (abort is not an error for the UI). `deps` injects the three network functions.
- `StoriesCarousel({ stories })`: `<section aria-roledescription="carousel" aria-labelledby>`; the list has an `id`; previous and next buttons carry `aria-controls` and scroll the list by one story; Left and Right arrow keys on the list do the same; CSS `scroll-snap-type: x mandatory`.

### 10.3 Invariants

1. `_id` keys; no duplicate `_id` in the list after any sequence of `DELTA` and `CONFIRM`, in either arrival order.
2. A failed or aborted upload leaves no pending post in the list. Amended by D39 once Bonus 1 lands: an abort or a Discard leaves no pending card; a failure leaves exactly one card in the `failed` state with Retry and Discard, never a card that stays `sending`.
3. No unauthenticated call creates data; the submit control explains why it is unavailable instead of failing silently.
4. No `<div` in any component, no `any`, no GridFS, no `*.herokuapp.com`, no committed secret.
5. The progress value is the real `XMLHttpRequest` upload progress, not a timer.

### 10.4 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6H1-T01 | Add the feed action contract | `apps/web/src/types/feedActions.ts` | Types exactly as in 10.2. No logic. | `docs(hw1): add feed action contract` |
| L6H1-T14 | Record the HW1 load merge and submit-time upload | `TASK_DECOMPOSITION.md` | Decisions D36 and D37 exist, 10.2 says `LOADED` merges, and rows L6H1-T02 and L6H1-T06 list the files those decisions touch. Found while starting L6H1-T02 on 2026-12-24: "`LOADED` replaces the list" contradicts the earlier test that keeps a realtime post arriving during the load, and the 10.2 `submitEvidencePost({ file, ... })` flow contradicts the current upload-on-select `ImageUpload`, which T06 did not list. Committed before L6H1-T02. No code change. | `docs(spec): record hw1 load merge and submit-time upload` |
| L6H1-T02 | Add the optimistic feed reducer, test first | `apps/web/src/lib/feedReducer.ts`, `apps/web/src/lib/feedReducer.test.ts`, `apps/web/src/types/feedActions.ts` (the `LOADED` comment only, D36) | Tests: every action; `DELTA` before `CONFIRM` and `CONFIRM` before `DELTA` both give one copy; `ROLLBACK`; immutability; same state reference when nothing changes. | `feat(feed): add optimistic feed reducer` |
| L6H1-T03 | Drive the feed hook with the reducer | `apps/web/src/hooks/useSocialFeed.ts`, `apps/web/src/hooks/usePusherDelta.ts`, `apps/web/src/hooks/useSocialFeed.test.tsx`, `apps/web/src/hooks/usePusherDelta.test.tsx` | `useSocialFeed` uses `useReducer(feedReducer)` and exposes `dispatch`; `usePusherDelta` takes an `onInsert(post)` callback instead of owning the list. All earlier tests still pass. | `feat(feed): drive social feed hook with the feed reducer` |
| L6H1-T04 | Add the accessible stories carousel, test first | `apps/web/src/components/StoriesCarousel.tsx`, `apps/web/src/components/StoriesCarousel.module.css`, `apps/web/src/components/StoriesCarousel.test.tsx` | As in 10.2; keyboard arrows and buttons scroll one story (fake `scrollBy`); no `<div`. | `feat(feed): add accessible stories carousel` |
| L6H1-T05 | Add optimistic post submission, test first | `apps/web/src/lib/submitEvidencePost.ts`, `apps/web/src/lib/submitEvidencePost.test.ts` | Tests with fake deps: success dispatches `OPTIMISTIC_ADD` then `CONFIRM`; a signing failure, an upload failure and an API 401 each dispatch `ROLLBACK`; abort dispatches `ROLLBACK` and does not throw to the UI; progress callbacks forwarded. | `feat(upload): add optimistic evidence post submission` |
| L6H1-T06 | Integrate the carousel and optimistic posting | `apps/web/src/components/FeedPage.tsx`, `apps/web/src/components/EvidenceUploadForm.tsx`, `apps/web/src/components/EvidenceUploadForm.test.tsx`, `apps/web/src/components/ImageUpload.tsx`, `apps/web/src/components/ImageUpload.test.tsx`, `apps/web/src/components/PostStream.tsx`, `apps/web/src/components/EvidencePostCard.tsx`, `apps/web/src/components/EvidencePostCard.test.tsx` (D37) | Carousel replaces the plain strip in the page; the form calls `submitEvidencePost`; the pending card shows `aria-busy="true"` and the `<progress>`; the submit control uses `aria-disabled` and a handler guard during an upload. | `feat(hw1): integrate carousel and optimistic evidence posting` |
| L6H1-T07 | Add backend acceptance tests for HW1 | `apps/api/src/hw1.acceptance.test.ts` | With fake dependencies: every mutating route (`media/sign`, `posts`, `users/me/avatar`) returns 401 with no token and does no work; oversize and bad-MIME sign requests return 400; the signing response contains no secret; the posts index and timestamps exist. | `test(api): add homework 1 acceptance tests` |
| L6H1-T08 | Add the HW1 end-to-end flows | `tests/e2e/hw1.spec.ts` | Network mocked with `page.route`. Checks: the feed renders sample posts; Like toggles `aria-pressed`; the carousel buttons move focus-safe; an upload shows the pending card, the progress element, then a confirmed card; a failed upload removes the pending card and shows an alert. | `test(e2e): add homework 1 flows` |
| L6H1-T09 | Style the HW1 additions | `apps/web/src/components/StoriesCarousel.module.css`, `apps/web/src/components/EvidencePostCard.module.css`, `apps/web/src/components/ImageUpload.module.css`, `apps/web/src/styles/tokens.css` | Tokens only; snap scrolling; 44px targets; reduced motion; no horizontal scroll at 375px and 320px. | `style(hw1): style carousel, pending card and progress` |
| L6H1-T10 | Document HW1 | `README.md` | Feature list, architecture, the sign and upload and persist sequence, reducer rules, sample-data label, known limits (direct upload bytes are not inspected by the API), the unverified live checks. | `docs(readme): document homework 1 media social platform` |
| L6H1-T11 | Record real HW1 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. Skip the row if none. | `docs(audit): record homework 1 ai failures` |
| L6H1-T12 | Archive HW1 evidence and prompt log | `docs/evidence/L6HW1_MediaSocial/*.png`, `docs/prompt_logs/L6HW1_MediaSocial.txt` | Author-supplied files only; secret scan clean; no token in any screenshot. | `docs(evidence): archive lab6 homework 1 screenshots and prompt log` |
| L6H1-T13 | HW1 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass. Text checks clean. The author verifies the live upload, one WebSocket, the Profiler, Lighthouse accessibility and 375px. | No commit |

### 10.5 Verification gate

Run `npm run verify` and `npm run test:e2e`, then the secret scan (C7). The author verifies in the browser: carousel keyboard use, the 401 on a request without a token (Network panel), a 6MB file refused before any request, real progress during a real upload, no console warning, one WebSocket. These stay unverified until the author supplies them.

## Part 11. Lab 6 Homework 2: Custom Web-Dev MCP Server and QA Agent

### 11.1 Scope and continuity

This Part covers Homework 2 (slide 20, code contract on slide 31, 20% weight). It builds `packages/mcp-dev-agent` (decision D8) and reuses the Exercise 2.2 agent and the Exercise 2.1 scanner. It adds the packages `playwright` and `diff` (9.3). Rules: sections 21.9 and 22.1, 22.3. The slide 31 snippet uses `page.accessibility.snapshot()`, which no longer exists (D3), and `ToolLoopAgent` is built as in Exercise 2.2.

### 11.2 Contracts

- `scan_env_secrets` (`readOnlyHint: true`). Input `{ dir: string, includeEnvFiles?: boolean }`. Output `{ findingCount: number, findings: Array<{ file, line, rule, maskedValue }>, unignoredEnvFiles: string[] }`. Detection: regular expressions as in L6E21-T02 plus an AST layer (TypeScript compiler API) that flags string literals assigned to identifiers or properties whose name matches `key`, `secret`, `token` or `password` (case-insensitive) when the value is at least 16 characters and not a placeholder (`your-`, `example`, `changeme`, `<...>`).
- `audit_wcag_route` (`readOnlyHint: true`). Input `{ url: string, timeoutMs?: integer 1000-30000, default 10000 }`. Output `{ url, violationCount, violations: Array<{ rule, role, name?, message }> }`. Rules: `button-without-name`, `link-without-name`, `image-without-name`, `heading-level-skip`, `multiple-h1`. URL policy: `http://127.0.0.1:<port>/...`, `http://localhost:<port>/...`, or an `https:` origin listed in `AUDIT_ALLOWED_ORIGINS`; anything else is `isError`.
- `propose_a11y_patch` (`readOnlyHint: false`, `destructiveHint: false`). Input `{ path: string, find: string, replace: string, reason: string 1-200 }`. Output `{ applied: boolean, path: string, diff: string }`. Behaviour in 22.3: build the unified diff, ask the human through elicitation, write only on accept, refuse paths outside the root, `.env*` and `node_modules`, and fail closed when the client cannot elicit.
- The D12 result convention applies to the two read-only tools.
- Agent: `createDevAgent({ model, tools })` returns a `ToolLoopAgent` with `stopWhen: isStepCount(15)` and `toolApproval: { propose_a11y_patch: 'user-approval' }`, run by the same approval loop as `runQaAgent`.

### 11.3 Invariants

1. No file changes without a human decision, enforced at the agent and at the server.
2. The browser is always closed, also on error and timeout.
3. stdout carries only JSON-RPC; HTTP binds `127.0.0.1` and rejects foreign origins with 403.
4. No full secret appears in any result, log or test snapshot. No planted secret is committed.
5. The tool schemas in `tools/list` equal the contracts in 11.2.

### 11.4 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6H2-T17 | Export the shared scanner and approval runner, test first | `packages/mcp-audit-server/src/index.ts`, `packages/mcp-audit-server/src/index.test.ts` | Committed before L6H2-T01 (row L6-T18). The package entry also exports `scanText`, `maskSecret`, `findUnignoredEnvFiles`, `LeakFinding`, `resolveInsideRoot`, `PathOutsideRootError`, `runQaAgent` and its option and outcome types, each re-exported from its existing module with no behaviour change. The test imports `@uits3t/mcp-audit-server` by package name and checks each runtime export is a function or class. `node --input-type=module -e "import('@uits3t/mcp-audit-server')"` lists the new names. `package.json` keeps the single `"."` export. All earlier tests still pass. | `feat(mcp): export shared scanner and approval runner` |
| L6H2-T01 | Scaffold the dev agent package | `packages/mcp-dev-agent/package.json`, `packages/mcp-dev-agent/tsconfig.json`, `packages/mcp-dev-agent/src/index.ts` | ESM, dependencies from 9.3 only, plus the workspace dependency `"@uits3t/mcp-audit-server": "0.1.0"`. Shared code is imported only from that package name (row L6H2-T17), never by a relative path into another package. Typecheck passes. | `chore(mcp): scaffold dev agent package` |
| L6H2-T02 | Add the tool schemas, test first | `packages/mcp-dev-agent/src/schemas.ts`, `packages/mcp-dev-agent/src/schemas.test.ts` | Zod input and output schemas exactly as in 11.2; tests for valid input, bounds (`timeoutMs`, `reason`), extra keys. | `feat(mcp): add dev agent tool schemas` |
| L6H2-T03 | Add the AST secret scanner, test first | `packages/mcp-dev-agent/src/lib/scanEnvSecrets.ts`, `packages/mcp-dev-agent/src/lib/scanEnvSecrets.test.ts` | Reuses `scanText` from `@uits3t/mcp-audit-server`; adds the AST rule; ignores placeholders; masks values; planted values built at run time. | `feat(mcp): add ast and regex secret scanner` |
| L6H2-T04 | Add the ARIA snapshot parser, test first | `packages/mcp-dev-agent/src/lib/parseAriaSnapshot.ts`, `packages/mcp-dev-agent/src/lib/parseAriaSnapshot.test.ts` | Parses the YAML text of `ariaSnapshot()` into nodes with role, name and heading level; produces the five rules in 11.2. The sample strings in the tests come from one real snapshot printed with the installed Playwright. | `feat(mcp): add aria snapshot violation parser` |
| L6H2-T05 | Add the audit URL policy, test first | `packages/mcp-dev-agent/src/lib/auditUrlPolicy.ts`, `packages/mcp-dev-agent/src/lib/auditUrlPolicy.test.ts` | Allows loopback `http`, rejects other `http`, rejects `file:`, `javascript:`, credentials in the URL, and unlisted `https` origins; the allowlist comes from an injected string. | `feat(mcp): add audit url allowlist policy` |
| L6H2-T06 | Add the unified diff builder, test first | `packages/mcp-dev-agent/src/lib/buildUnifiedDiff.ts`, `packages/mcp-dev-agent/src/lib/buildUnifiedDiff.test.ts` | Builds a diff for a single exact match; zero or several matches throw; line endings preserved. | `feat(mcp): add unified diff builder` |
| L6H2-T07 | Add the dev agent server with the two read-only tools | `packages/mcp-dev-agent/src/server.ts`, `packages/mcp-dev-agent/src/server.test.ts` | `scan_env_secrets` and `audit_wcag_route` registered with schemas and `readOnlyHint: true`. `audit_wcag_route` takes an injected `launchBrowser` and closes it in `finally`; fake-browser tests cover violation, clean, disallowed URL, navigation timeout. | `feat(mcp): add scan_env_secrets and audit_wcag_route tools` |
| L6H2-T08 | Add the mutating patch tool with elicitation | `packages/mcp-dev-agent/src/server.ts`, `packages/mcp-dev-agent/src/server.test.ts` | `propose_a11y_patch` per 22.3. The elicitation API shape is verified from the installed `@modelcontextprotocol/server` types first. In-memory client tests: decline writes nothing; a client without elicitation gets `isError` and no write; accept writes once; path escapes and `.env` are refused. | `feat(mcp): add propose_a11y_patch with elicitation guard` |
| L6H2-T09 | Add the stdio and loopback HTTP entries | `packages/mcp-dev-agent/src/stdio.ts`, `packages/mcp-dev-agent/src/http.ts`, `packages/mcp-dev-agent/src/transports.test.ts` | Same guarantees and tests as L6E21-T04 and T05 (stdout JSON-RPC only; 403 for a foreign origin and host). | `feat(mcp): add stdio and loopback http entries for dev agent` |
| L6H2-T10 | Add the bounded dev agent | `packages/mcp-dev-agent/agent/devAgent.ts`, `packages/mcp-dev-agent/agent/devAgent.test.ts`, `packages/mcp-dev-agent/agent/cli.ts` | `createDevAgent` per 11.2; with a mock model the loop stops at 15 steps and `propose_a11y_patch` does not run before approval; the CLI refuses to start without the model id and key. | `feat(agent): add bounded dev agent with approval gate` |
| L6H2-T11 | Add the real-browser route audit | `tests/e2e/audit-route.spec.ts` | Starts a tiny local HTTP fixture page with an unlabelled button and a skipped heading level, calls the real tool through an in-memory client, expects violations, then expects zero on a clean page. | `test(e2e): audit a local route with real playwright` |
| L6H2-T12 | Update the repository rulebook | `AGENTS.md` | Lists the five tools, their permissions, the approval rule and the forbidden patterns; `check-text` still passes. | `docs(agents): document dev agent tools and permissions` |
| L6H2-T13 | Document HW2 | `packages/mcp-dev-agent/README.md`, `README.md` | Tool table with permissions, the consent flow, transport guards, how to run, the unverified live checks. | `docs(readme): document homework 2 dev agent` |
| L6H2-T14 | Record real HW2 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. | `docs(audit): record homework 2 ai failures` |
| L6H2-T15 | Archive HW2 evidence and prompt log | `docs/evidence/L6HW2_DevMcpAgent/*.png`, `docs/prompt_logs/L6HW2_DevMcpAgent.txt` | Author-supplied files only; secret scan clean. | `docs(evidence): archive lab6 homework 2 screenshots and prompt log` |
| L6H2-T18 | Fix the lint error committed with the schema tests | `packages/mcp-dev-agent/src/schemas.test.ts` | Commit e33363c (L6H2-T02) was made although `npm run lint` failed (`'_find' is assigned a value but never used`): the gate output was piped through `tail`, which hid its exit status. The test builds the input without `find` without an unused binding; the same assertions stay; `npm run verify` passes. Found on 2026-12-24 right after the commit. | `fix(mcp): remove unused binding in schema tests` |
| L6H2-T19 | Read the client's elicitation capability from the request envelope | `packages/mcp-dev-agent/src/server.ts`, `packages/mcp-dev-agent/src/stdioElicitation.test.ts`, `packages/mcp-dev-agent/package.json` (`@ai-sdk/mcp`, approved in 9.3), `package-lock.json` | Found on 2026-12-24 while starting L6H2-T10: over stdio, the `@ai-sdk/mcp` client negotiates protocol 2026-07-28 and declares `elicitation` in each request's `_meta` envelope (`CLIENT_CAPABILITIES_META_KEY`), where `server.server.getClientCapabilities()` returns `undefined`, so `propose_a11y_patch` (L6H2-T08) refused every patch. The tool reads the envelope first and falls back to the `initialize` capabilities. The new test starts the real stdio entry with the `@ai-sdk/mcp` client: accept writes once and the message holds the diff; decline writes nothing. It fails before the change. | `fix(mcp): read elicitation capability from request envelope` |
| L6H2-T16 | HW2 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass; `console.log` absent from MCP packages. The author supplies a live agent session with one approved and one denied patch. | No commit |

### 11.5 Verification gate

Run `npm run verify`, `npm run test:e2e` and the secret scan. The author verifies in a live session: the five tools appear in a host, a read call works, a patch request shows the exact diff and does nothing when denied, the HTTP entry answers 403 to a foreign `Origin`, and the loop stops at the step limit. These stay unverified until supplied.

## Part 12. Lab 6 Homework 3: Man Dan FC Streak Tracker, CI/CD and Observability

### 12.1 Scope and continuity

This Part covers Homework 3 (slide 21, code contract on slide 32, 20% weight). It adds a streak dashboard view, a matches API, Sentry, and the portfolio documents. The CI file already exists (L6E31-T03). It adds no package beyond 9.3. Rules: sections 21 and 22.1, 22.4. All Man Dan FC data is synthetic and labelled (21.10). Slide 32 uses an invented API domain in `tracePropagationTargets`; here it is the configured API origin (D18).

### 12.2 Contracts

- `MatchResult` (Zod, web and api each define it): `{ _id: string, matchday: integer >= 1, opponent: string 1-60, result: 'W' | 'D' | 'L', goalsFor: integer >= 0, goalsAgainst: integer >= 0, playedAt: ISO datetime }`, refined so that `W` means `goalsFor > goalsAgainst`, `D` means equal and `L` means fewer. `StandingRow` is `{ team: string, played: integer, points: integer, position: integer >= 1 }`. `StandingsSnapshot` is `{ matchday: integer, rows: StandingRow[] }` with unique positions.
- `computeLosingStreak(matches)`: sorts a copy by `matchday` descending and counts consecutive `L` from the first element; `W` or `D` stops the count; an empty array gives 0. Input is never mutated.
- `getBottomStatus(snapshot, team)`: `{ position, fromBottom, isSecondFromBottom }` where `fromBottom = rows.length - position + 1`. Unknown team throws.
- `positionDelta(previous, current, team)`: `previousPosition - currentPosition` (positive means the team moved up); a team missing from either snapshot throws.
- API: `Match` model fields as `MatchResult` without `_id`, `timestamps: true`, index `{ matchday: -1 }`, unique `matchday`. `GET /api/v2/matches`, `POST /api/v2/matches` as in 9.5. The Change Stream publishes inserts on channel `matchday`, event `result-recorded`.
- Observability: `shouldInitSentry(env)` is true only for a valid `https:` DSN. `initObservability({ env, sentry, apiOrigin })` calls `sentry.init` with `dsn`, `integrations: [sentry.browserTracingIntegration()]`, `tracesSampleRate` from `VITE_SENTRY_TRACES_SAMPLE_RATE` (default `0.1`) and `tracePropagationTargets: [apiOrigin]`, and returns whether it initialised. LCP, INP and CLS come from the `webVitalsIntegration` that `browserTracingIntegration()` registers by itself (9.3); there is no `trackCoreWebVitals` (decision D22). Errors: when `initObservability` returned true, `main.tsx` passes `{ onUncaughtError, onCaughtError, onRecoverableError }`, each `reactErrorHandler()`, as the second argument of `createRoot`; otherwise it passes no options. Sentry API names and behaviour are re-checked against the installed `@sentry/react` types before the code is written.

### 12.3 Invariants

1. Streak edge cases are tested: empty list, one loss, a draw that ends the streak, a win that ends it, a streak equal to the whole season, unsorted input.
2. The counter is announced politely (`aria-live="polite"`) and never by colour alone; "second from bottom" is a text badge.
3. Without a DSN nothing is sent and nothing throws.
4. No token, DSN auth token or secret in Git. The DSN is public configuration.
5. The CI file passes the secret scan and uses no secret.

### 12.4 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6H3-T01 | Add the streak contracts, test first | `apps/web/src/types/streak.ts`, `apps/web/src/types/streak.test.ts` | Zod schemas and inferred types as in 12.2; tests include the result and score refinement and duplicate positions. | `feat(streak): add match and standings schemas` |
| L6H3-T02 | Add the losing streak counter, test first | `apps/web/src/lib/losingStreak.ts`, `apps/web/src/lib/losingStreak.test.ts` | Semantics and edge cases in 12.2 and 12.3. | `feat(streak): add losing streak counter` |
| L6H3-T03 | Add the standings helpers, test first | `apps/web/src/lib/standings.ts`, `apps/web/src/lib/standings.test.ts` | `getBottomStatus` and `positionDelta` as in 12.2; ties on points keep the given positions; unknown team throws. | `feat(streak): add bottom status and position delta` |
| L6H3-T04 | Add the labelled sample season, test first | `apps/web/src/data/sampleSeason.ts`, `apps/web/src/data/sampleSeason.test.ts` | Frozen synthetic matches, two standings snapshots and fan reactions with generic opponent names; the label "Sample data, not real match results." is exported; every record passes its schema. | `feat(data): add labelled sample season for streak tracker` |
| L6H3-T05 | Add the Match model and routes, test first | `apps/api/src/models/Match.ts`, `apps/api/src/routes/matches.ts`, `apps/api/src/routes/matches.test.ts`, `apps/api/src/app.ts` | Per 12.2: 401, 400, 201 on `POST`; `GET` newest matchday first; duplicate matchday gives 400 or 409 as tested; no `req.body` spread. | `feat(matches): add match model and routes` |
| L6H3-T06 | Generalise the Change Stream publisher | `apps/api/src/realtime/collectionChangeStream.ts`, `apps/api/src/realtime/collectionChangeStream.test.ts`, `apps/api/src/realtime/postsChangeStream.ts`, `apps/api/src/server.ts` | One publisher takes collection, channel and event; posts keep their behaviour; matches publish `matchday` / `result-recorded`; earlier tests pass. | `feat(realtime): generalise change stream publisher for matches` |
| L6H3-T07 | Generalise the Pusher delta hook | `apps/web/src/hooks/usePusherDelta.ts`, `apps/web/src/hooks/usePusherDelta.test.tsx` | The hook takes channel, event and a Zod schema; teardown unchanged; the posts feed still passes its tests. | `feat(realtime): generalise pusher delta hook over channel and schema` |
| L6H3-T08 | Add the matchday data hook | `apps/web/src/hooks/useMatchday.ts`, `apps/web/src/hooks/useMatchday.test.tsx` | Loads matches with an `AbortController` through the typed fetch helper, merges `result-recorded` deltas without duplicates, falls back to the sample season with a visible notice. | `feat(streak): add matchday data hook` |
| L6H3-T09 | Add the streak components | `apps/web/src/components/StreakCounter.tsx`, `apps/web/src/components/StandingsDelta.tsx`, `apps/web/src/components/StreakCounter.test.tsx`, `apps/web/src/components/StandingsDelta.test.tsx` | `<output aria-live="polite">` for the counter; a `<table>` with `<caption>` and a text badge for second from bottom; fan reactions reuse `StoriesStrip`; no `<div`. | `feat(streak): add streak counter and standings components` |
| L6H3-T10 | Integrate the streak view | `apps/web/src/App.tsx`, `apps/web/src/shell/resolveView.ts`, `apps/web/src/shell/resolveView.test.ts`, `apps/web/src/components/StreakPage.tsx` | `#streak` view; header link; labelled sample notice; `resolveView` tests updated. | `feat(hw3): integrate man dan fc streak dashboard` |
| L6H3-T11 | Style the streak dashboard | `apps/web/src/components/StreakCounter.module.css`, `apps/web/src/components/StandingsDelta.module.css`, `apps/web/src/styles/tokens.css` | Tokens only; 44px targets; reduced motion; no horizontal scroll at 375px and 320px; contrast reported by the author. | `style(hw3): style streak counter and standings` |
| L6H3-T12 | Add Sentry and Core Web Vitals reporting, test first | `apps/web/src/lib/observability.ts`, `apps/web/src/lib/observability.test.ts`, `apps/web/src/lib/env.ts`, `apps/web/src/lib/env.test.ts`, `apps/web/src/main.tsx`, `.env.example` | Per 12.2 with a fake Sentry object: no DSN means no `init` and a `false` result; a valid DSN calls `init` once with the integration and the API origin target and returns `true`; `webVitals` is not set to ignore any of LCP, INP or CLS; a test of the root options helper shows the three `reactErrorHandler` hooks only when Sentry is initialised. No `trackCoreWebVitals` (D22). `VITE_SENTRY_TRACES_SAMPLE_RATE` added as an optional name. The author verifies a web vital and a render error in the Sentry dashboard. | `feat(observability): add sentry tracing and web vitals reporting` |
| L6H3-T13 | Add the streak edge end-to-end spec | `tests/e2e/streak.spec.ts` | Mocked matches API. Streak 0, 1, 3 and a draw-broken streak give the expected counter text; the second-from-bottom badge is shown on the sample standings (decision D38; appear and disappear are unit-tested in `StandingsDelta.test.tsx`); an ARIA snapshot of the main landmark is stable. | `test(e2e): add streak edge case flows` |
| L6H3-T14 | Write the portfolio README | `README.md`, `.env.example` | Architecture diagram in text, setup, environment names with placeholders, deployment steps without a platform name, the verification checklist, known limits. The live URL, Lighthouse score and CI badge are added only after the author supplies them. | `docs(readme): add portfolio architecture and deployment guide` |
| L6H3-T15 | Complete the AI failure audit | `AI_FAILURE_AUDIT.md` | The Lab 6 section holds every real defect from the lab and the homeworks in the format of 21.11. If fewer than three real defects exist, stop and report what testing is missing. | `docs(audit): complete lab6 ai failure audit` |
| L6H3-T16 | Archive HW3 evidence and prompt log | `docs/evidence/L6HW3_ManDanStreak/*.png`, `docs/prompt_logs/L6HW3_ManDanStreak.txt` | Author-supplied files only; secret scan clean; no token or DSN auth value visible. | `docs(evidence): archive lab6 homework 3 screenshots and prompt log` |
| L6H3-T17 | HW3 verification and deploy gate | No file changes | `npm run verify`, `npm run test:e2e` and the secret scan pass. The author supplies: the live URL, Lighthouse Accessibility of at least 95, a Sentry event with a web vital, and the first green CI run. | No commit |

### 12.5 Verification gate

Run `npm run verify`, `npm run test:e2e` and the secret scan (C7). The author deploys and verifies: the deployed URLs, sign-in on the deployed domain, one WebSocket, Lighthouse Accessibility at or above 95, Sentry receiving an error and a web vital, the CI run on a pull request, and a 401 for a request with no token. None of these is reported by the AI unless the author supplies the result.

## Part 13. Lab 6 Bonus Homeworks 1-4

### 13.1 Scope, order and continuity

This Part covers the four Bonus homeworks in `Lab 6 Web.pdf` (slides 36-39), added by row L6-T19 after the user's answers of 2026-12-24 (O6). The S3T Pulse capstone (slides 40-45) stays out of scope. The PDF gives the bonus work no rubric; the Lab 6 rubric (9.10) and the 20-point penalty still apply to everything here.

Order: the Bonus rows start after the HW3 gate (L6H3-T17), in the order Bonus 1, 2, 3, 4. Bonus 1 changes the HW1 feed and the HW3 match route. Bonus 2 builds on the Bonus 1 `clientRequestId`. Bonus 3 reuses the HW2 route audit. Bonus 4 hardens what the others built. Rules: `project-rules.md` sections 21, 22 and 23. Work-item IDs are `L6B1-Tnn` to `L6B4-Tnn`.

### 13.2 Decisions (answers of 2026-12-24)

| ID | PDF says | Reality or conflict | Decision |
| --- | --- | --- | --- |
| D23 | Slides 36-46 are extra material | O6 defaulted to out of scope | The user put the four Bonus homeworks in scope. The capstone stays out. |
| D24 | Slide 36: React 19 `useOptimistic` with `clientRequestId` | HW1 (Part 10) builds the optimistic layer in `feedReducer` | Chosen by the user: HW1 is built as planned; Bonus 1 moves the optimistic layer to `useOptimistic`, and `feedReducer` keeps confirmed posts only. Every HW1 invariant (10.3) is still tested afterwards. |
| D25 | Slide 36: double submits corrupt "streak tallies and petition signatures" | Lab 6 has no petition counter | Chosen by the user: idempotency covers `POST /api/v2/posts` and `POST /api/v2/matches`. No petition feature. |
| D26 | Slide 36: IndexedDB offline queue | `fake-indexeddb` was not approved | The queue uses the native `indexedDB` API (no `idb`). Unit tests use an injected in-memory store; the real IndexedDB adapter is tested only in Playwright on a real browser. |
| D27 | Slide 37: PostgreSQL with Prisma ORM; Redis optional | Prisma 8.0.1 was released on 2026-12-22 with a new architecture; `@prisma/client` latest is 7.10.1 | Chosen by the user: Prisma 7.10.1 with `@prisma/adapter-pg` and `pg`; PostgreSQL and Redis run in Docker for the author's live checks; Redis is used when `REDIS_URL` is set, otherwise an in-memory limiter. |
| D28 | Slide 37: moderation audit log | The app has no moderation action | Chosen by the user: the only moderation action is verify and unverify of a post. Roles are granted by a CLI script (no role UI), and the grant is logged too. |
| D29 | Slide 38: Gemini through the `@google/genai` Interactions API over Streamable HTTP | The Interactions API's remote `mcp_server` tool takes a public `url` (likely called from Google's side; the docs do not say), while the repository's MCP servers bind `127.0.0.1` | Chosen by the user: a client-side bridge. The reviewer lists the tools of the local MCP server over Streamable HTTP, declares them to Gemini as snake_case functions, and calls the server itself. `@google/genai ^3.12.0` is approved for `packages/mcp-pr-reviewer` only; its peer `@modelcontextprotocol/sdk` is optional and is never installed (check C9). |
| D30 | Slide 38: Actions preview, PR review table, fork isolation | Rule 22.4 forbids secrets in `ci.yml` | Chosen by the user: a separate `.github/workflows/pr-review.yml`. Job `review` holds the Gemini secret and only `contents: read`; job `comment` holds `pull-requests: write` and no Gemini secret. PRs from forks are skipped. `ci.yml` is unchanged. |
| D31 | Slide 38: "preview container deployments" | No container host is chosen | Taken on 2026-12-24 as the recommended option (O9; the user asked for the recommended option on plan conflicts): the preview is `vite preview` of the built web app inside the runner on `127.0.0.1:4173`, with no API (the feed shows labelled sample data). |
| D32 | Slide 39: batch AI token streaming for INP | The app streams no AI text | Chosen by the user: an "AI evidence summary" panel streams tokens from a labelled sample generator. No model call. |
| D33 | Slide 39: CSP, HSTS preload, `nosniff`, CORS allowlists | `helmet` was not approved | A small `securityHeaders` middleware sets the headers. The web app's CSP is a `<meta http-equiv>` tag added only to the production build (the Vite dev server needs inline scripts). HSTS preload list submission is the domain owner's step and is not claimed. |
| D34 | Slide 39: magic-byte sniffing of upload buffers | Direct uploads never reach the API (21.6) | `POST /api/v2/posts` reads at most the first 16 bytes of the Cloudinary URL, checks them with `detectImageType`, and refuses a mismatch with 400. Whether Cloudinary serves the original bytes is confirmed only by the author's live upload. |
| D35 | Slide 39: 4.5:1 contrast across the dark theme | `tokens.css` has no dark theme | Add a `prefers-color-scheme: dark` token set; a unit test checks every declared text pair at 4.5:1 and UI pair at 3:1 in both themes. |
| D39 | Slide 36: a failed ghost card offers Retry and Discard (L6B1-T09) | HW1 invariant 2 (10.3) and `tests/e2e/hw1.spec.ts` require a failed upload to leave no pending card, and D24 keeps every HW1 invariant tested. | Chosen by the user on 2026-12-24: Bonus 1 wins. From L6B1-T09 a failure keeps the card as `failed` with a `role="alert"` naming the step plus Retry and Discard; an abort or Discard leaves no card. The form keeps its content and shows no second alert. Invariant 2 is amended and `hw1.spec.ts` is updated in L6B1-T09. |
| D40 | 9.8 C9: the MCP v1 SDK never enters the lockfile (L6B3-T03) | `scripts/check-text.ts` already reports "every `npm run` command in AGENTS.md exists" under the label C9 | Recommended and taken on 2026-12-24 (the user asked for the recommended option on plan conflicts): the lockfile check is C9 as planned; the AGENTS.md command check is relabelled C10 in L6B3-T03. Both run in `npm run check:text`. |
| D41 | L6B3-T08: the comment length cap "taken from GitHub's docs" | GitHub's documentation states no maximum comment length (searched on 2026-12-24). The REST API's 422 message says "maximum is 65536 characters"; community measurements report a 262,144-byte UTF-8 limit. | Recommended and taken on 2026-12-24: cap the whole posted body, sign-off included, at 65,536 characters. A UTF-8 character is at most 4 bytes, so the body also stays within 262,144 bytes. Sources are cited in `reviewTable.ts`. |
| D42 | L6B4-T03: what `POST /api/v2/posts` answers when the first bytes cannot be read | 13.7.1 gives 400 only for bytes that are not JPEG, PNG or WebP. A timeout, a network error, a non-2xx answer or a redirect from Cloudinary leaves the type unknown. | Recommended and taken on 2026-12-24: refuse the post with 502 `{ error: 'Media could not be checked' }`, so invariant 2 holds and a Cloudinary outage is not reported as the client's fault. `readHeadBytes` sends `Range: bytes=0-15`, uses `redirect: 'error'` (a redirect could lead off `res.cloudinary.com`), and still stops reading at 16 bytes when the server ignores the range. The URL rule is the one exported from `mediaSchemas.ts`, so the posts schema and the sniff cannot drift. |
| D43 | L6B4-T04: the Firebase and Pusher hosts of the web CSP "taken from their official documentation" | Neither vendor publishes a CSP host list (searched on 2026-12-24). The Firebase Auth REST reference (https://firebase.google.com/docs/reference/rest/auth) gives the sign-in and sign-up endpoints on `identitytoolkit.googleapis.com` and the token refresh on `securetoken.googleapis.com`. The Pusher clusters page (https://pusher.com/docs/channels/miscellaneous/clusters/) says that with `cluster` set "the host becomes `ws-cluster.pusher.com` (and `sockjs-cluster.pusher.com` respectively)". Pusher names no host for its dynamically loaded HTTP-fallback script. | Recommended and taken on 2026-12-24: `connect-src` lists `https://identitytoolkit.googleapis.com` and `https://securetoken.googleapis.com` (the app signs in with email and password only, so no `frame-src` for `authDomain`), and, only when `VITE_PUSHER_CLUSTER` is set, `wss://ws-<cluster>.pusher.com` and `https://sockjs-<cluster>.pusher.com`. `script-src` stays `'self'`: no Pusher script host is added, so a fallback script load is blocked and realtime uses the WebSocket. `img-src` adds `data:` (the favicon), `blob:` (the upload preview) and `https://res.cloudinary.com`; `connect-src` adds `https://api.cloudinary.com` (the signed upload URL), the `VITE_API_BASE_URL` origin and the `VITE_SENTRY_DSN` origin when set. `frame-ancestors` is not used, because browsers ignore it in a `<meta>` tag; the API sends it as a header (L6B4-T01). The author confirms realtime and sign-in under the CSP live. |
| D44 | L6B4-T09: the reduced-motion reset in `apps/web/src/styles/reset.css` | Under `prefers-reduced-motion: reduce` the reset sets `transition-duration: 0.01ms` on every element. `transition-property` defaults to `all`, so each focus change starts a 0.01 ms outline transition that nothing asked for; in headless Chromium those transitions stayed `running` (seen on 2026-12-24 in the auth dialog), and the L6B4-T09 check "no running animation" failed. | Recommended and taken on 2026-12-24: set `transition-duration: 0s`, which starts no transition at all; `animation-duration: 0.01ms` with one iteration stays, so `animationend` still fires. The fix lands with L6B4-T09, whose spec failed before it (file-list deviation: `reset.css`). |

### 13.3 Approved packages and environment names (Bonus only)

Approved by the user on 2026-12-24, versions read from the npm registry that day. Re-check before installing (21.3).

| Bonus | Package and range | Note |
| --- | --- | --- |
| 2 | `prisma ~7.10.1` (dev), `@prisma/client ~7.10.1`, `@prisma/adapter-pg ~7.10.1`, `pg ^8.23.1`, `@types/pg ^8.23.1` (dev) | Node `^20.19 \|\| ^22.12 \|\| >=24.0`. `@prisma/adapter-pg` 7.10.1 depends on `pg ^8.16.3`. Not Prisma 8 (D27). |
| 2 | `redis ^6.4.0` | Ships its own types. Used only when `REDIS_URL` is set. |
| 3 | `@google/genai ^3.12.0` | `packages/mcp-pr-reviewer` only. Peer `@modelcontextprotocol/sdk ^1.25.2` is marked optional and is never installed (D29, C9). |
| Not approved | `helmet`, `fake-indexeddb`, `idb`, `web-vitals` | Declined or not requested on 2026-12-24. |

New environment names (placeholders in `.env.example`): `DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `REDIS_URL` (optional), `SIGN_RATE_LIMIT_PER_MINUTE` (optional, default 10), `CLIENT_ORIGINS` (Bonus 4, replaces `CLIENT_ORIGIN`), `PR_REVIEW_MODEL`. The Gemini key keeps the name `GOOGLE_GENERATIVE_AI_API_KEY` and is passed to `@google/genai` explicitly; in GitHub it is a repository secret with the same name.

### 13.4 Bonus 1: optimistic UI, idempotency and offline queue (slide 36)

#### 13.4.1 Contracts

- `clientRequestId`: a `crypto.randomUUID()` made once per user intent (one submit), reused by every retry and by the offline flush. Zod: `z.uuid()`.
- API: `Post` and `Match` gain an optional `clientRequestId` with a unique index limited to documents that have one (`partialFilterExpression: { clientRequestId: { $type: 'string' } }`). `POST /api/v2/posts` and `POST /api/v2/matches` accept an optional `clientRequestId`. First request: 201 and the new document. Same `clientRequestId` from the same `authorUid`: 200 and the stored document, no second insert, also when the duplicate loses a concurrent insert race (duplicate-key error `11000` is caught and the stored document returned). Same `clientRequestId` from another user: 409. The Pusher payload carries `clientRequestId`.
- Web: `useOptimisticFeed(confirmed)` wraps `useOptimistic`; a pending entry is `{ clientRequestId, caption, previewUrl, status: 'sending' | 'failed' | 'queued' }`. A pending entry disappears as soon as `confirmed` holds a post with the same `clientRequestId`, whether that post came from the HTTP response or from Pusher first. `feedReducer` keeps `LOADED`, `DELTA` and `CONFIRMED` only (D24).
- Ghost rollback: each network step has a timeout (sign 10 s, upload 60 s, create 10 s). A timeout or failure marks the pending card `failed` with a `role="alert"` message and two buttons, Retry (same `clientRequestId`) and Discard.
- Double submit: `createSubmitGuard()` lets one submission per `clientRequestId` run at a time; the submit control uses `aria-disabled` plus the guard.
- Offline queue: `QueueStore` interface `{ put, list, remove }` with records `{ clientRequestId, caption, file: Blob, createdAt, attempts }`. `idbQueueStore` (database `l6-offline`, store `posts`, key `clientRequestId`) is the browser implementation; `memoryQueueStore` is for tests. A submit while `navigator.onLine` is false, or one that fails with a network `TypeError`, is queued and its card shows the text badge "Pending sync". `flushQueue` runs on the window `online` event and on page load, oldest first, gets a fresh ID token per item, stops at the first network failure, removes an item on success, and marks it failed on a 4xx answer.

#### 13.4.2 Invariants

1. One user intent produces at most one post or match in MongoDB, whatever the number of clicks, retries, reloads or flushes.
2. The feed never shows a pending card and its confirmed post at the same time, in either arrival order.
3. No pending card stays `sending` forever: every step ends in confirmed, failed or queued.
4. A queued item survives a reload; the `online` listener is removed on unmount.
5. No `<div`, no `any`, no new package.

#### 13.4.3 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6B1-T01 | Add the idempotency and queue contract | `apps/web/src/types/offlineQueue.ts` | Types for `QueueStore`, the queue record and the pending entry exactly as in 13.4.1. No logic. | `docs(bonus1): add idempotency and offline queue contract` |
| L6B1-T02 | Add `clientRequestId` to the Post and Match models, test first | `apps/api/src/models/Post.ts`, `apps/api/src/models/Post.test.ts`, `apps/api/src/models/Match.ts`, `apps/api/src/models/Match.test.ts` | Optional string field; `schema.indexes()` shows the unique partial index; existing documents without the field stay valid. | `feat(api): add client request id with partial unique index` |
| L6B1-T03 | Make post creation idempotent, test first | `apps/api/src/routes/posts.ts`, `apps/api/src/routes/posts.test.ts`, `apps/api/src/lib/mediaSchemas.ts`, `apps/api/src/lib/mediaSchemas.test.ts` | As in 13.4.1 with a fake model: 201 then 200 with the same document; a simulated `11000` race gives 200; another user's id gives 409; a non-UUID gives 400; requests without the field behave as before. | `feat(posts): make post creation idempotent by client request id` |
| L6B1-T04 | Make match recording idempotent, test first | `apps/api/src/routes/matches.ts`, `apps/api/src/routes/matches.test.ts` | Same cases as L6B1-T03; the duplicate-matchday rule of HW3 still holds for a different `clientRequestId`. | `feat(matches): make match recording idempotent by client request id` |
| L6B1-T05 | Accept `clientRequestId` in the client post schema, test first | `apps/web/src/types/post.ts`, `apps/web/src/types/post.test.ts` | Optional UUID; earlier cases still pass; a Pusher payload with it parses. | `feat(feed): accept client request id in post schema` |
| L6B1-T06 | Add the `useOptimistic` feed layer, test first | `apps/web/src/hooks/useOptimisticFeed.ts`, `apps/web/src/hooks/useOptimisticFeed.test.tsx` | Inside a transition the pending entry appears; it disappears when `confirmed` gains the same `clientRequestId` (HTTP first and Pusher first both tested); a failed transition leaves the entry `failed`, not gone. The React 19 `useOptimistic` signature is checked in the installed `@types/react` first. | `feat(feed): add useOptimistic pending post layer` |
| L6B1-T07 | Move HW1 optimistic posting to `useOptimistic` | `apps/web/src/types/feedActions.ts`, `apps/web/src/lib/feedReducer.ts`, `apps/web/src/lib/feedReducer.test.ts`, `apps/web/src/lib/submitEvidencePost.ts`, `apps/web/src/lib/submitEvidencePost.test.ts`, `apps/web/src/components/FeedPage.tsx`, `apps/web/src/components/EvidenceUploadForm.tsx` | Decision D24. `OPTIMISTIC_ADD` and `ROLLBACK` are gone; `CONFIRMED` inserts only when neither the `_id` nor the `clientRequestId` exists. The HW1 invariants in 10.3 still have passing tests, and `tests/e2e/hw1.spec.ts` still passes. | `feat(feed): move optimistic posting to useOptimistic` |
| L6B1-T08 | Add the double-submit guard, test first | `apps/web/src/lib/submitGuard.ts`, `apps/web/src/lib/submitGuard.test.ts`, `apps/web/src/components/EvidenceUploadForm.tsx` | Two calls with one `clientRequestId` run the work once; a second id runs in parallel; the guard releases after success, failure and abort. | `feat(upload): add double submit guard` |
| L6B1-T09 | Add timeouts, retry and discard for pending posts, test first | `apps/web/src/lib/submitEvidencePost.ts`, `apps/web/src/lib/submitEvidencePost.test.ts`, `apps/web/src/components/PendingPostCard.tsx`, `apps/web/src/components/PendingPostCard.module.css`, `apps/web/src/components/PendingPostCard.test.tsx`, `apps/web/src/components/PostStream.tsx`, `apps/web/src/components/FeedPage.tsx`, `apps/web/src/components/EvidenceUploadForm.tsx`, `apps/web/src/components/EvidenceUploadForm.test.tsx`, `tests/e2e/hw1.spec.ts` | Fake timers: each step's timeout marks the entry failed; Retry reuses the `clientRequestId`; Discard removes the entry; the alert names the failed step. No `<div`. Decision D39: HW1 invariant 2 as amended, and `hw1.spec.ts` checks the failed card instead of no card. | `feat(upload): add timeout rollback with retry and discard` |
| L6B1-T10 | Add the offline queue logic, test first | `apps/web/src/lib/offlineQueue.ts`, `apps/web/src/lib/offlineQueue.test.ts` | `memoryQueueStore` and `flushQueue` as in 13.4.1: FIFO, fresh token per item, stop on network failure, remove on success, mark failed on 4xx, no item processed twice in one flush. | `feat(offline): add offline post queue and flush` |
| L6B1-T11 | Add the IndexedDB queue store | `apps/web/src/lib/idbQueueStore.ts` | Native `indexedDB` only; stores the `Blob`; every request wrapped in a promise that rejects on `onerror`; the connection closes on `versionchange`. Typecheck passes. Tested by L6B1-T13. | `feat(offline): add indexeddb queue store` |
| L6B1-T12 | Wire the queue into the feed, test first | `apps/web/src/hooks/useOfflineQueue.ts`, `apps/web/src/hooks/useOfflineQueue.test.tsx`, `apps/web/src/components/FeedPage.tsx`, `apps/web/src/components/PendingPostCard.tsx` | Injected store and fake `window`: offline submit queues and shows "Pending sync"; the `online` event flushes once; unmount removes the listener; a flush on mount picks up items left by a previous page. | `feat(offline): queue posts offline and flush when online` |
| L6B1-T13 | Add the Bonus 1 end-to-end flows | `tests/e2e/bonus1.spec.ts` | Network mocked with `page.route`; `context.setOffline`. Offline submit shows "Pending sync"; reload keeps it; going online sends exactly one create request and shows one confirmed card; a double click sends one sign request; a create timeout shows Retry, and Retry sends the same `clientRequestId`. | `test(e2e): add bonus 1 offline and idempotency flows` |
| L6B1-T14 | Style the Bonus 1 states | `apps/web/src/components/PendingPostCard.module.css`, `apps/web/src/styles/tokens.css` | Tokens only; status not by colour alone; 44px targets; reduced motion. | `style(bonus1): style pending, failed and queued cards` |
| L6B1-T15 | Document Bonus 1 | `README.md` | The idempotency rule, the race handling, the queue lifecycle, known limits (a queue is per browser profile; private windows may drop IndexedDB). | `docs(readme): document bonus 1 idempotency and offline queue` |
| L6B1-T16 | Record real Bonus 1 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. | `docs(audit): record bonus 1 ai failures` |
| L6B1-T17 | Archive Bonus 1 evidence and prompt log | `docs/evidence/L6B1_OfflineQueue/*.png`, `docs/prompt_logs/L6B1_OfflineQueue.txt` | Author-supplied files only; secret scan clean. | `docs(evidence): archive lab6 bonus 1 screenshots and prompt log` |
| L6B1-T19 | Flush the offline queue once the user is signed in | `apps/web/src/hooks/useOfflineQueue.ts`, `apps/web/src/hooks/useOfflineQueue.test.tsx`, `apps/web/src/components/FeedPage.tsx` | Found on 2026-12-24 while writing L6B1-T13: after a reload the mount flush of L6B1-T12 runs before Firebase restores the signed-in user, so `getToken` fails, the flush stops, and nothing starts it again until the next `online` event; the queued post stays "Pending sync". The hook takes `canFlush` (the page passes `signedIn`): it flushes on mount and on `online` only while `canFlush` is true, and flushes when `canFlush` turns true. The new unit test fails before the change. | `fix(offline): flush the queue once the user is signed in` |
| L6B1-T18 | Bonus 1 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass. The author verifies live: airplane mode then online gives one post in MongoDB; a fast double click gives one post; a Pusher event before the HTTP answer gives one card. | No commit |

### 13.5 Bonus 2: PostgreSQL and MongoDB polyglot bridge (slide 37)

#### 13.5.1 Contracts

- Docker (`compose.yaml`): services `postgres` and `redis`, image tags pinned to versions checked on Docker Hub in row L6B2-T01, ports published on `127.0.0.1` only, credentials read from `.env` through variable substitution, named volumes. No password literal in the file.
- PostgreSQL (Prisma 7, `apps/api/prisma/schema.prisma`): `users (id uuid pk, firebase_uid text unique, display_name text, created_at)`, `roles (id smallint pk, name text unique)` seeded with `member` and `moderator`, `user_roles (user_id fk, role_id fk, granted_at, primary key (user_id, role_id))` with an index on `role_id`, `moderation_audit_log (id bigint identity pk, actor_user_id fk, target_id text, action text, reason text null, action_timestamp timestamptz default now())` with the composite index `(target_id, action_timestamp)` and a check that `action` is one of `post_verify`, `post_unverify`, `post_verify_reverted`, `role_grant`. A migration trigger raises an error on `UPDATE` and `DELETE` of `moderation_audit_log` (append-only).
- Audit inserts use `prisma.$executeRaw` as a tagged template, so values are parameters, never string concatenation.
- RBAC: `ensureUser(firebaseUid, displayName)` upserts on each moderator request; `hasRole(firebaseUid, 'moderator')`. `requireRole('moderator')` runs after `verifyFirebaseToken`: no token 401, no role 403.
- Moderation: `POST /api/v2/posts/:id/verify` and `DELETE /api/v2/posts/:id/verify`, moderator only. Order: append the audit row, then set `moderatorVerified` on the Mongo post. If the Mongo update fails, append `post_verify_reverted` and answer 500. Unknown post: 404 with no audit row. `GET /api/v2/users/me` (Bearer) returns `{ roles: string[] }`.
- Realtime: the posts Change Stream also publishes `update` events with `fullDocument: 'updateLookup'` on channel `posts`, event `updated`; the web reducer gains `UPDATED` (replace by `_id`).
- Rate limit: sliding-window counter (current and previous fixed windows, weighted), Redis commands `INCR` and `EXPIRE` in one `MULTI`, in-memory fallback with the same interface. Applied to `POST /api/v2/media/sign` per `uid`. Over the limit: 429 with `Retry-After`. Default 10 per minute from `SIGN_RATE_LIMIT_PER_MINUTE`.
- Role grant CLI: `node src/cli/grantRole.ts <firebaseUid> moderator` writes `user_roles` and a `role_grant` audit row in one transaction.

#### 13.5.2 Invariants

1. No request reaches PostgreSQL, Redis or a moderation write without a verified token; moderation also needs the role.
2. Every change to `moderatorVerified` has an audit row written before it; the audit table rejects updates and deletes.
3. No SQL string is built by concatenation.
4. Tests never touch a real PostgreSQL or Redis (21.8); repositories and clients are injected.
5. Without `REDIS_URL` the API uses the in-memory limiter. Without `DATABASE_URL` the moderation and `users/me` routes answer 503 and every other route works as before.

#### 13.5.3 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6B2-T01 | Add the Docker services for PostgreSQL and Redis | `compose.yaml`, `.env.example` | As in 13.5.1; image tags verified on Docker Hub in this row and written exactly; `docker compose config` passes on the author's machine (reported by the author). | `chore(db): add postgres and redis docker services` |
| L6B2-T02 | Install Prisma 7, pg and redis in the API | `apps/api/package.json`, `package-lock.json`, `.gitignore` | Packages of 13.3 only. Before writing the schema: the Prisma 7 setup steps (config file, generator, output path) are read from the official Prisma 7 documentation, and a generated client is run once under `node` type stripping. If it needs non-erasable syntax or a build step, stop and ask the user. `npm audit --omit=dev` is reported. The generated client folder is gitignored and `postinstall` runs `prisma generate`. | `chore(deps): add prisma 7, pg and redis to the api` |
| L6B2-T03 | Add the relational schema and the append-only migration | `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/*`, `apps/api/prisma.config.ts` (if Prisma 7 needs it) | Tables, keys, indexes, the check and the trigger of 13.5.1; seed of the two roles in the migration. The author runs the migration against Docker and reports `\d moderation_audit_log`. | `feat(db): add rbac and moderation audit schema` |
| L6B2-T04 | Add the RBAC repository, test first | `apps/api/src/lib/rbac.ts`, `apps/api/src/lib/rbac.test.ts` | Service logic tested with a fake repository; the Prisma implementation typechecks. | `feat(rbac): add user and role repository` |
| L6B2-T05 | Add the audit log writer, test first | `apps/api/src/lib/moderationAudit.ts`, `apps/api/src/lib/moderationAudit.test.ts` | A fake `$executeRaw` records the template strings and the values; the test proves no value appears in the strings. | `feat(audit-log): add parameterized moderation audit writer` |
| L6B2-T06 | Add the role guard, test first | `apps/api/src/middleware/requireRole.ts`, `apps/api/src/middleware/requireRole.test.ts` | 401 without a verified user, 403 without the role, `next` once with it. | `feat(rbac): add role guard middleware` |
| L6B2-T07 | Add post verification, test first | `apps/api/src/models/Post.ts`, `apps/api/src/models/Post.test.ts`, `apps/api/src/routes/moderation.ts`, `apps/api/src/routes/moderation.test.ts`, `apps/api/src/app.ts` | `moderatorVerified` boolean default false; the verify routes and `GET /api/v2/users/me` of 13.5.1; the order, compensation, 401, 403, 404, the 503 of invariant 5 and the audit rows are tested with fakes. | `feat(moderation): add audited post verification` |
| L6B2-T08 | Publish post updates, test first | `apps/api/src/realtime/collectionChangeStream.ts`, `apps/api/src/realtime/collectionChangeStream.test.ts`, `apps/web/src/hooks/usePusherDelta.ts`, `apps/web/src/hooks/usePusherDelta.test.tsx`, `apps/web/src/lib/feedReducer.ts`, `apps/web/src/lib/feedReducer.test.ts` | `updated` events with the looked-up document; `UPDATED` replaces by `_id`; inserts unchanged. | `feat(realtime): publish verified post updates` |
| L6B2-T09 | Show real moderator verification in the feed, test first | `apps/web/src/lib/mediaApi.ts`, `apps/web/src/lib/mediaApi.test.ts`, `apps/web/src/components/EvidencePostCard.tsx`, `apps/web/src/components/EvidencePostCard.test.tsx`, `apps/web/src/components/FeedPage.tsx`, `apps/web/src/types/post.ts` | `moderatorVerified` from the post drives the badge "Moderator verified" (sample posts keep the "(sample)" text); moderators get a "Verify as moderator" button that calls the route; others never see it. | `feat(moderation): show moderator verification in the feed` |
| L6B2-T10 | Add the role grant CLI, test first | `apps/api/src/cli/grantRole.ts`, `apps/api/src/cli/grantRole.test.ts` | One transaction (fake client); unknown role refused; prints to stderr only what it did, never the database URL. | `feat(rbac): add role grant command` |
| L6B2-T11 | Add the sign rate limiter, test first | `apps/api/src/lib/rateLimit.ts`, `apps/api/src/lib/rateLimit.test.ts`, `apps/api/src/middleware/rateLimitSign.ts`, `apps/api/src/middleware/rateLimitSign.test.ts`, `apps/api/src/app.ts` | Fake clock and fake Redis client: the weighted count, one `MULTI` per request, `EXPIRE` set, 429 with `Retry-After`, keyed by `uid`; the in-memory store passes the same tests. | `feat(security): add sliding window limit on media signing` |
| L6B2-T12 | Wire PostgreSQL and Redis into the server | `apps/api/src/lib/env.ts`, `apps/api/src/lib/env.test.ts`, `apps/api/src/server.ts` | New env names parsed; Prisma with the pg adapter and the optional Redis client start and close on shutdown; invariant 5. Typecheck passes; live behaviour unverified. | `feat(server): connect postgres and redis` |
| L6B2-T13 | Update the rulebook and document Bonus 2 | `AGENTS.md`, `README.md` | Stack lists Prisma 7, PostgreSQL and Redis; the README explains which data lives where and why, the Docker steps, the CLI, the limits. `check:text` passes. | `docs(readme): document bonus 2 polyglot data layer` |
| L6B2-T14 | Record real Bonus 2 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. | `docs(audit): record bonus 2 ai failures` |
| L6B2-T15 | Archive Bonus 2 evidence and prompt log | `docs/evidence/L6B2_PolyglotDb/*.png`, `docs/prompt_logs/L6B2_PolyglotDb.txt` | Author-supplied files only; secret scan clean; no connection string visible. | `docs(evidence): archive lab6 bonus 2 screenshots and prompt log` |
| L6B2-T16 | Bonus 2 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass. The author verifies live: migration on Docker, a granted moderator verifies a post, the audit rows, an `UPDATE` on the audit table fails, the 11th sign request in a minute gets 429 with Redis and without it. | No commit |

### 13.6 Bonus 3: Streamable HTTP MCP pull request reviewer (slide 38)

#### 13.6.1 Contracts

- Package `packages/mcp-pr-reviewer` (workspace dependency on `@uits3t/mcp-dev-agent` for the route audit).
- Stateless endpoint: `POST /mcp` only (`GET` and `DELETE` answer 405), bound to `127.0.0.1`, built with `createMcpExpressApp` and `createMcpHandler`. A foreign `Origin` or `Host` gets 403. The `MCP-Protocol-Version` header must name a version the installed SDK supports (2.5.0 lists `2026-07-28` and `2025-11-25`), otherwise 400. When `Mcp-Method` is present it must equal the JSON-RPC `method`, otherwise 400. What the SDK already enforces is read from its installed types before code is written; only the missing checks are added.
- Tools, all `readOnlyHint: true`: `get_pr_changes { baseSha, headSha }` (40-hex SHAs, runs `git diff --name-status` and `--numstat` through `execFile` with an argument array, no shell); `audit_preview_route { url }` (the HW2 audit and URL policy); `get_web_vitals { url }` (LCP, CLS and INP from a `chrome-devtools-mcp@1.16.0` performance trace; the tool names are read from that server's `tools/list` first; INP is `null` with a reason when the trace has no interaction).
- Gemini bridge: `toGeminiFunctions(tools)` maps the MCP tool list to Interactions API function declarations (shape read from the installed `@google/genai` 3.12.0 types); names must match `^[a-z][a-z0-9_]*$`. `runReview({ genai, mcp, model, maxRounds: 15 })` calls `interactions.create`, executes each function call through the MCP client, returns the results, and stops at 15 rounds or when no call is left. Only tools with `readOnlyHint: true` are offered or executed.
- Output: `formatReviewTable(findings, summary)` builds a Markdown table (file or route, check, result, detail) with escaped `|`, backticks and newlines, a length cap read from GitHub's documented comment limit, and the fixed line "Automated review. A human maintainer must approve before merge." The model text is data; it can never add an approval.
- Workflow `pr-review.yml` on `pull_request` (`opened`, `synchronize`, `reopened`), never `pull_request_target`. Job `review`: runs only when the head repository is this repository; `permissions: contents: read`; checkout with full history, Node 22, `npm ci`, build the web app, start `vite preview` and the MCP server on `127.0.0.1`, install Chromium, run the reviewer with the secret `GOOGLE_GENERATIVE_AI_API_KEY`, upload `review.md` as an artifact. Job `comment`: `needs: review`, `permissions: pull-requests: write` only, no Gemini secret, downloads the artifact and posts it with `gh pr comment --body-file`. Action major versions are checked before writing. Branch protection (one human approval, no bot bypass) is the author's repository setting and is documented, not claimed.

#### 13.6.2 Invariants

1. The model never sees `GITHUB_TOKEN` and no job holds both the Gemini secret and a write permission.
2. The reviewer cannot write files, push, merge or approve; it only produces text that a fixed step posts.
3. stdout of the MCP process carries only JSON-RPC; HTTP binds `127.0.0.1`; foreign origins get 403.
4. `@modelcontextprotocol/sdk` never appears in `package-lock.json` (C9).
5. The loop is bounded at 15 rounds.

#### 13.6.3 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6B3-T01 | Export the route audit from the dev agent, test first | `packages/mcp-dev-agent/src/index.ts`, `packages/mcp-dev-agent/src/index.test.ts` | The entry exports the route audit function and the URL policy; imported by package name in the test; no behaviour change. | `feat(mcp): export route audit from dev agent` |
| L6B3-T02 | Scaffold the PR reviewer package | `packages/mcp-pr-reviewer/package.json`, `packages/mcp-pr-reviewer/tsconfig.json`, `packages/mcp-pr-reviewer/src/index.ts`, `package-lock.json` | Dependencies from 9.3 and 13.3 only; `@google/genai ^3.12.0` installed without its optional peer; `npm ls @modelcontextprotocol/sdk` prints nothing. Typecheck passes. | `chore(mcp): scaffold pr reviewer package` |
| L6B3-T03 | Add the lockfile check C9, test first | `scripts/check-text.ts`, `scripts/check-text.test.ts` | C9 of 9.8: `package-lock.json` has no `node_modules/@modelcontextprotocol/sdk` entry; a planted lockfile fragment fails, the repository passes. | `feat(scripts): fail when the mcp v1 sdk enters the lockfile` |
| L6B3-T04 | Add the stateless HTTP endpoint, test first | `packages/mcp-pr-reviewer/src/http.ts`, `packages/mcp-pr-reviewer/src/http.test.ts` | Ephemeral port: 405 for `GET` and `DELETE`; 403 for a foreign `Origin` and `Host`; 400 for an unknown protocol version and a mismatched `Mcp-Method`; a valid `initialize` and `tools/list` succeed with no session header needed. | `feat(mcp): add stateless pr reviewer http endpoint` |
| L6B3-T05 | Add the PR changes tool, test first | `packages/mcp-pr-reviewer/src/lib/prChanges.ts`, `packages/mcp-pr-reviewer/src/lib/prChanges.test.ts`, `packages/mcp-pr-reviewer/src/server.ts`, `packages/mcp-pr-reviewer/src/server.test.ts` | Injected `execFile`: argument arrays only; a bad SHA is `isError`; output schema matches; D12 convention. | `feat(mcp): add get_pr_changes tool` |
| L6B3-T06 | Add the preview audit and web vitals tools, test first | `packages/mcp-pr-reviewer/src/lib/webVitals.ts`, `packages/mcp-pr-reviewer/src/lib/webVitals.test.ts`, `packages/mcp-pr-reviewer/src/server.ts`, `packages/mcp-pr-reviewer/src/server.test.ts` | `audit_preview_route` reuses L6B3-T01; `get_web_vitals` uses an injected DevTools MCP client whose tool names were printed from the real `chrome-devtools-mcp@1.16.0` once; a missing INP is `null` with a reason; the client always closes. | `feat(mcp): add preview audit and web vitals tools` |
| L6B3-T07 | Add the Gemini function bridge, test first | `packages/mcp-pr-reviewer/src/lib/geminiBridge.ts`, `packages/mcp-pr-reviewer/src/lib/geminiBridge.test.ts` | Fake `interactions.create` and fake MCP client: declarations from `tools/list`; a non-snake_case or non-read-only tool is refused; calls executed and returned; stops at 15 rounds and when no call is left. | `feat(agent): add gemini interactions bridge for mcp tools` |
| L6B3-T08 | Add the review table formatter, test first | `packages/mcp-pr-reviewer/src/lib/reviewTable.ts`, `packages/mcp-pr-reviewer/src/lib/reviewTable.test.ts` | Escaping, the length cap (value taken from GitHub's docs in this row), the fixed sign-off line, a model summary that says "approved" stays plain text. | `feat(agent): add markdown review table formatter` |
| L6B3-T09 | Add the reviewer CLI | `packages/mcp-pr-reviewer/src/cli.ts` | Reads `PR_REVIEW_MODEL`, the Gemini key, the MCP URL and the two SHAs; refuses to start when one is missing; writes `review.md`; logs to stderr. Typecheck passes; live behaviour unverified. | `feat(agent): add pr reviewer cli` |
| L6B3-T10 | Add the PR review workflow | `.github/workflows/pr-review.yml` | As in 13.6.1 and invariants 1 and 2; passes the secret scan; no `pull_request_target`. Unverified until the author adds the secret, pushes a branch and opens a PR. | `chore(ci): add read-only pr review workflow` |
| L6B3-T11 | Document Bonus 3 and update the rulebook | `packages/mcp-pr-reviewer/README.md`, `README.md`, `AGENTS.md` | Architecture in four steps, the guardrails, the branch protection steps for the author, the deviation D29 and D31. | `docs(readme): document bonus 3 pr reviewer` |
| L6B3-T12 | Record real Bonus 3 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. | `docs(audit): record bonus 3 ai failures` |
| L6B3-T13 | Archive Bonus 3 evidence and prompt log | `docs/evidence/L6B3_PrReviewer/*.png`, `docs/prompt_logs/L6B3_PrReviewer.txt` | Author-supplied files only; secret scan clean. | `docs(evidence): archive lab6 bonus 3 screenshots and prompt log` |
| L6B3-T14 | Bonus 3 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass. The author supplies: a PR from this repository with the posted table, a fork PR (or a note that none was made) showing the jobs skipped, and the branch protection screen. | No commit |

### 13.7 Bonus 4: security, magic bytes and INP hardening (slide 39)

#### 13.7.1 Contracts

- `securityHeaders()` on every API response, errors included: `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`.
- CORS: `CLIENT_ORIGINS` is a comma-separated list parsed by Zod (each `https:` or loopback `http:`, no path, no trailing slash, no `*`); a listed origin gets the header, others get none.
- Direct upload check (D34): `readHeadBytes(url, { fetch, limit: 16, timeoutMs: 3000 })` accepts only the Cloudinary URL rule of 21.6, reads the body stream until 16 bytes, then aborts; `POST /api/v2/posts` answers 400 when `detectImageType` returns `null` or a type outside the three allowed.
- Web CSP (D33): a build-only Vite plugin adds a `<meta http-equiv="Content-Security-Policy">` whose `connect-src`, `img-src` and `script-src` list only `'self'` and the origins derived from the public env (API, Firebase, Pusher, Cloudinary, Sentry). The exact Firebase and Pusher hosts are taken from their official documentation in the row.
- INP: `useRafBatchedText()` returns `{ text, append, reset }`; `append` buffers tokens and schedules at most one `requestAnimationFrame` per frame, which commits the buffer inside `startTransition`; unmount cancels the frame. `AiSummaryPanel` streams from `createSampleTokenStream({ timer })`, labelled "Sample AI text, not real model output", has Start and Stop buttons, sets `aria-busy` while streaming and announces only the final text.
- Accessibility: dark tokens under `prefers-color-scheme: dark`; `contrastRatio(a, b)` per WCAG 2.2 relative luminance; every interactive control at least 44 by 44 CSS pixels; a visible `:focus-visible` outline of at least 2 px; no keyboard trap (Tab and Shift+Tab leave every widget; the dialog closes on Escape and returns focus to its opener).

#### 13.7.2 Invariants

1. Every API response carries the security headers; no wildcard CORS.
2. A file whose first bytes are not JPEG, PNG or WebP never becomes a post.
3. A burst of tokens causes at most one React commit per animation frame.
4. Text contrast 4.5:1 and UI contrast 3:1 in both themes, checked by a test.
5. No new package (D33).

#### 13.7.3 Work breakdown structure

| ID | Task | Files | Acceptance criteria | Commit message |
| --- | --- | --- | --- | --- |
| L6B4-T01 | Add the security headers middleware, test first | `apps/api/src/middleware/securityHeaders.ts`, `apps/api/src/middleware/securityHeaders.test.ts`, `apps/api/src/app.ts` | Headers of 13.7.1 on 200, 400, 401, 404 and 500 responses. | `feat(security): add strict http security headers` |
| L6B4-T02 | Replace the single CORS origin with an allowlist, test first | `apps/api/src/lib/env.ts`, `apps/api/src/lib/env.test.ts`, `apps/api/src/app.ts`, `apps/api/src/app.test.ts`, `.env.example` | Parsing rules of 13.7.1; allowed, disallowed and missing `Origin`; `CLIENT_ORIGIN` removed everywhere it was read. | `feat(security): add cors origin allowlist` |
| L6B4-T03 | Sniff the first bytes of direct uploads, test first | `apps/api/src/lib/readHeadBytes.ts`, `apps/api/src/lib/readHeadBytes.test.ts`, `apps/api/src/routes/posts.ts`, `apps/api/src/routes/posts.test.ts` | Fake fetch: at most 16 bytes read and the request aborted; timeout; a foreign URL never fetched; `MZ` bytes give 400; JPEG, PNG and WebP pass. | `feat(media): sniff magic bytes of direct uploads before posting` |
| L6B4-T04 | Add the production CSP meta tag, test first | `apps/web/vite.config.ts`, `apps/web/src/lib/cspPolicy.ts`, `apps/web/src/lib/cspPolicy.test.ts`, `tests/e2e/smoke.spec.ts` | The policy string built from env is tested; the plugin runs only for `build`; the smoke spec fails on any `securitypolicyviolation` event. | `feat(security): add content security policy to the web build` |
| L6B4-T05 | Add the frame-batched text hook, test first | `apps/web/src/hooks/useRafBatchedText.ts`, `apps/web/src/hooks/useRafBatchedText.test.tsx` | Fake `requestAnimationFrame`: 100 appends in one frame give one commit; cancel on unmount; `reset` clears. | `feat(ai): batch streamed tokens per animation frame` |
| L6B4-T06 | Add the sample AI summary panel, test first | `apps/web/src/lib/sampleTokenStream.ts`, `apps/web/src/lib/sampleTokenStream.test.ts`, `apps/web/src/components/AiSummaryPanel.tsx`, `apps/web/src/components/AiSummaryPanel.module.css`, `apps/web/src/components/AiSummaryPanel.test.tsx`, `apps/web/src/components/FeedPage.tsx` | Labelled sample text; Start and Stop; `aria-busy`; final announcement only; Stop ends the stream and the timer. No `<div`. | `feat(ai): add sample streamed ai summary panel` |
| L6B4-T07 | Add the contrast checker, test first | `apps/web/src/lib/contrast.ts`, `apps/web/src/lib/contrast.test.ts`, `apps/web/src/styles/tokens.contrast.test.ts` | Known WCAG pairs give the published ratios; the tokens test reads `tokens.css` and checks the declared pairs at 4.5:1 and 3:1. | `test(a11y): check design token contrast ratios` |
| L6B4-T08 | Add the dark theme tokens | `apps/web/src/styles/tokens.css`, `apps/web/src/styles/tokens.contrast.test.ts` | `prefers-color-scheme: dark` set; the contrast test covers both themes and passes. | `style(a11y): add dark theme tokens with checked contrast` |
| L6B4-T09 | Add the hardening end-to-end spec | `tests/e2e/bonus4.spec.ts` | Feed, streak and auth dialog, light and dark (`emulateMedia`): every visible control is at least 44 by 44; Tab and Shift+Tab cycle without a trap; Escape returns focus to the opener; the focus outline is at least 2 px; under reduced motion no running animation. | `test(e2e): add bonus 4 accessibility hardening flows` |
| L6B4-T10 | Document Bonus 4 | `README.md` | Headers, the direct-upload sniff and its limit, the CSP scope, INP batching, the checked contrast; HSTS preload submission not claimed. | `docs(readme): document bonus 4 hardening` |
| L6B4-T11 | Record real Bonus 4 AI defects (conditional) | `AI_FAILURE_AUDIT.md` | Only defects that happened. | `docs(audit): record bonus 4 ai failures` |
| L6B4-T12 | Archive Bonus 4 evidence and prompt log | `docs/evidence/L6B4_Hardening/*.png`, `docs/prompt_logs/L6B4_Hardening.txt` | Author-supplied files only; secret scan clean. | `docs(evidence): archive lab6 bonus 4 screenshots and prompt log` |
| L6B4-T13 | Bonus 4 verification gate | No file changes | `npm run verify` and `npm run test:e2e` pass. The author verifies live: response headers in the Network panel, a real JPEG, PNG and WebP upload still posts (the sniff gives no false refusal), INP during the sample stream from DevTools, Lighthouse Accessibility in both themes. A refused non-image is covered by the unit tests only, because Cloudinary may reject such a file before the API sees it. | No commit |
