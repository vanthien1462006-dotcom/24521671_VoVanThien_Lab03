# AI_FAILURE_AUDIT.md

Lab 3 whole-lab audit. Entries are real defects found in this repository. Minimum required by slide 25: 3.

## Failure #01: E2-T19 commit-count formula ignores the E2-T21 commit

Logged 2026-11-01 21:53, task L-T01 (WBS row E2-T19).

**Prompt:** "E2-T19 'fix(ex1): sync commits metric with git history'" (no formula given).

**AI Code:** "Only `metrics.commits` changes, to `git rev-list --count HEAD` plus 1, supplied by the author." (commit 4f6ab2a, the version before the amend; it is not in the history of `main` but still opens with `git show` on the author's machine.)

**Bug:** E2-T21 adds one more commit after E2-T19, so "plus 1" leaves the card one below `git log`. The metrics must match the real history.

**DevTools Proof:** Not DevTools. Terminal screenshot of `git show 4f6ab2a` vs `git show 33da6fe`: `docs/evidence/EX2_ScientistDirectory/ex2-audit-01.png` (added in E2-T21). Detected by reading the diff of 4f6ab2a during review.

**Engineering Fix (Commit 33da6fe):** Formula changed to "plus 2 (this commit and the E2-T21 evidence commit)". The unpushed commit was amended.

## Failure #02: H1-T14 UniKey Telex turns the W key into an event without a code

Logged 2026-11-12 16:36, task H1-T14 (WBS row H1-T14).

**Prompt:** The Homework 1 guide (the step for `hw1-07-unikey-ecode.png`) said: "Turn UniKey on, Telex ... press W, A, D: Kick/Snare/Open Hi-Hat play; Console shows `code: KeyW`, `code: KeyA`, `code: KeyD`". The same assumption sits behind H1-T08: `e.code` is safe with UniKey for every pad key.

**AI Code:** `useDrumKeyboard` looks up `padMap.get(e.code)` (H1-T08, commit a0d8a27). The code follows the task and slide 26. The wrong part is the assumption that `e.code` is always filled.

**Bug:** With UniKey in Vietnamese Telex mode, the W key reaches the page as an event with an empty `code` and `key` "ư". `padMap.get('')` finds nothing, so the Kick pad does not play. A and D arrive as `KeyA` and `KeyD` and play normally (Total hits 2).

**DevTools Proof:** Console screenshot `docs/evidence/HW1_DrumMachine/hw1-07-unikey-ecode.png` (added in H1-T22): `code:  | key: ư`, `code: KeyA | key: a`, `code: KeyD | key: d`. Detected by running a `keydown` listener in the Console with UniKey Telex on and pressing W, A, D.

**Engineering Fix (Commit ea60b22):** `e.code` is kept, because the task requires it and project-rules section 17 forbids reading letters from `e.key`. The limit and the workaround (switch UniKey to English mode, or use the pointer) are documented under Known limits in the README.

## Failure #03: H2-T17 UniKey Telex rewrites the W and S keys, so those piano notes have no code

Logged 2026-11-12 20:21, task H2-T17 (WBS row H2-T17).

**Prompt:** The Homework 2 guide, decision D4(b) and H2-T17: "Computer-keyboard piano ... `KeyA` C, `KeyW` C#, `KeyS` D ...". The guide and H2-T08 assume `e.code` reaches the page for all 13 keys, also with UniKey on. This is the same assumption as Failure #02.

**AI Code:** `computerKeyToMidi(e.code, octave)` in `computerKeyMap.js` (H2-T08, commit 216fed7), called from the window `keydown` listener in `GrandPiano88.jsx` (H2-T17, commit 986cb6b). The code follows the task and project-rules section 17. The wrong part is the assumption that `e.code` is always filled.

**Bug:** With UniKey in Vietnamese Telex mode, W and the tone key S reach the page as synthetic events with an empty `code`; UniKey also sends two `Backspace` events and the composed character (ă and a vowel with a tone mark). `computerKeyToMidi('')` returns null, so no note sounds. W alone is silent and plays only after several presses, and a melody C then D (A then S) loses the D. E, D, F, T, G, Y, H, U, J and K arrived as `KeyE`, `KeyD`, and so on, in the same run. It has the same root cause as Failure #02, with a wider effect.

**DevTools Proof:** Console screenshot `docs/evidence/HW2_GrandPiano88/hw2-10b-unikey-ecode.png` (added in H2-T25): rows with an empty `code` for the keys UniKey rewrote and `code: KeyX` for the others. Detected by running a `keydown` listener in the Console with UniKey Telex on, pressing A W S E D F T G Y H U J K in order, then pressing W alone on the piano page and listening.

**Engineering Fix (Commit 810c886):** `e.code` is kept, because the task requires it and project-rules section 17 forbids reading letters from `e.key`. The limit and the workaround (switch UniKey to English mode, or use the pointer or Enter and Space on a focused key) are documented under Known limits in the README (H2-T21). No code change.

## Lab 6

Prompts are quoted as typed, in Vietnamese, from the author's session transcript, with an English translation. Verification is command or test output; no screenshot belongs to these entries. The section holds every real defect found in the Lab 6 exercises, homeworks and bonus homeworks: Failures #04 to #20.

## Failure #04: the text and secret checks in the spec could not run

Date: written and found 2026-12-11. Work items: L6-T01 (written), L6-T06 (found), L6-T12 (fixed).

**Prompt:** "Các phần như PJ rule hay các bước làm Decomposition phải tuân thủ chặt chẽ như các lab trước đó nhé" and "từ đó áp dụng thêm những cái cần thiết cho lab 6 này nhé". (Follow the project rules and the decomposition steps strictly, as in the earlier labs, then add what Lab 6 needs.)

**AI Code:** the commands of section 9.8 as first committed (commit 2e12788):

```sh
git grep -nE '<div' --untracked -- 'apps/web/src/*.tsx'
```

**Bug:** every form put `--untracked` after the pattern. Git reads it there as a revision, stops with exit code 128 and prints no match, so none of the checks had inspected any file. The C2 form also pipes into `grep`, which leaves an empty result that is easy to read as clean.

**Root cause:** the model wrote the commands into the spec from its knowledge of the flags and committed them without running one. It did not treat a check as code that must be seen to fail on a planted defect.

**Verification:** the original command, run again on 2026-12-14, prints `fatal: unable to resolve revision: --untracked` and exits 128.

**Engineering Fix (Commit fd6b25f):** the flag moved before the pattern, and the commands were tried against a planted `<div`. Commit d8be4cc later replaced them with `scripts/check-text.ts`, covered by `scripts/check-text.test.ts` ("flags a div in an apps/web tsx file with its line number", "scans tracked and untracked files but not ignored ones").

## Failure #05: upload signatures lived one hour instead of at most 300 seconds

Date: written 2026-12-11, fixed 2026-12-14. Work items: L6-T01 (rule), L6S2-T02 (code), L6S2-T12 (fixed).

**Prompt:** "Tiếp tục luôn nhé" (Keep going), with WBS row L6S2-T02 and rule 21.6 as the context. Rule 21.6, written by the model in commit 2e12788, said: "Cloudinary accepts a signature for one hour after `timestamp`; the server cannot make it shorter."

**AI Code:** `apps/api/src/lib/cloudinarySign.ts` (commit dcdceb6), and a test that expected the same value:

```ts
/** Cloudinary accepts a signature for one hour after its timestamp. The server cannot shorten that. */
export const SIGNATURE_WINDOW_SECONDS = 3600
// ...
expiresAt: timestamp + SIGNATURE_WINDOW_SECONDS,
```

**Bug:** the Lab 6 slides ask for `expiresIn` of at most 300 seconds (slide 11). A signature from `POST /api/v2/media/sign` stayed usable for one hour.

**Root cause:** the model had noted the 300-second requirement while researching the slides, then treated "Cloudinary has no TTL parameter" as "the lifetime cannot be shortened". It did not consider that the hour is counted from a `timestamp` the server chooses, and it stated the claim as fact without testing it. The test was written from the same rule, so it passed and protected the wrong behaviour.

**Verification:** the rewritten tests failed before the change (`expected 1765440000 to be 1765436700`). A check against a real Cloudinary account on 2026-12-14 accepted a signature issued 240 seconds earlier and refused one issued 420 seconds earlier with "Stale request". One issued 301 seconds earlier was still accepted, because the local clock ran about 6 seconds ahead.

**Engineering Fix (Commit f7ab84b):** the server signs `timestamp = now - 3300` (decision D21). Covered by `apps/api/src/lib/cloudinarySign.test.ts` ("leaves the signature 300 seconds to live").

## Failure #06: local end-to-end tests connected to the real Pusher service

Date: written 2026-12-11, found and fixed 2026-12-14. Work items: L6-T08 (config), L6E02-T04 (hook), L6S3-T04 (found and fixed).

**Prompt:** "Bạn commit luôn nhé và bắt đầu làm lần lượt chính xác các bài Ex nhé, sau khi làm xong mỗi bài EX thì báo tôi, cần gì thì cứ hỏi tôi nhé. Không cần làm các bài HW trong phiên này nhé" (Commit as you go and do the exercises one by one, report after each, ask when needed; no homework in this session.)

**AI Code:** the build environment in `tests/e2e/playwright.config.ts` (commit cf6adb2):

```ts
env: {
  // Non-secret placeholders so the bundle builds without a real project.
  VITE_FIREBASE_API_KEY: 'e2e-placeholder',
  VITE_FIREBASE_AUTH_DOMAIN: 'e2e.invalid',
  VITE_FIREBASE_PROJECT_ID: 'e2e-placeholder',
  VITE_FIREBASE_APP_ID: 'e2e-placeholder',
},
```

**Bug:** Vite also reads the root `.env`. Once the feed used Pusher (commit 675db59), a local `npm run test:e2e` built the real Pusher key into the bundle and opened a WebSocket to Pusher, although rule 21.8 says tests never use the real network. The tests still passed, and CI has no `.env`, so nothing showed it.

**Root cause:** the model listed only the variables the build needed and assumed the others would be empty. A variable that the config does not set is still read from `.env`. The config was not revisited when realtime was added.

**Verification:** the new spec failed on the unchanged config: expected no outside connection, received `wss://ws-ap1.pusher.com/app/<key>?protocol=7&client=js&...`.

**Engineering Fix (Commit 37fc262):** the config sets `VITE_API_BASE_URL`, `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER` and `VITE_SENTRY_DSN` to empty strings. Covered by `tests/e2e/feed.a11y.spec.ts` ("no div acts as a button, and nothing leaves the machine").

## Failure #07: a newly registered account could not post

Date: written 2026-12-11, found and fixed 2026-12-14. Work items: L6E01-T03 (code), L6E01-T09 (fixed).

**Prompt:** "Bạn commit luôn nhé và bắt đầu làm lần lượt chính xác các bài Ex nhé, sau khi làm xong mỗi bài EX thì báo tôi, cần gì thì cứ hỏi tôi nhé. Không cần làm các bài HW trong phiên này nhé" (Commit as you go and do the exercises one by one, report after each, ask when needed; no homework in this session.)

**AI Code:** `apps/web/src/lib/firebase.ts` (commit ed15e64):

```ts
export async function registerWithEmail(input: RegistrationInput): Promise<void> {
  const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), input.email, input.password)
  await updateProfile(credential.user, { displayName: input.username })
}
```

**Bug:** the author registered a new account, uploaded an image and pressed "Post evidence": `POST /api/v2/posts` answered 400. After signing out and in again, the same action succeeded. The API takes the username from the token's `name` claim and answers 400 when the claim is missing.

**Root cause:** the model assumed that setting `displayName` also changes the ID token in use. The token had been issued when the account was created, before the username existed, and the client kept using it. The model later noted that the API depends on the `name` claim and relied on the same assumption. The row carried no test and said live behaviour was unverified, and every automated test replaced Firebase with a fake that had no token cache.

**Verification:** the author's live run above. `apps/web/src/lib/firebase.test.ts`, with a fake that caches the token, failed before the change (`expected { uid: 'uid-1' } to deeply equal { uid: 'uid-1', name: 'new_viewer' }`).

**Engineering Fix (Commit 7004691):** `registerWithEmail` calls `getIdToken(true)` after `updateProfile`. Covered by `apps/web/src/lib/firebase.test.ts` ("leaves an ID token that carries the username, which the API needs to accept a post").

## Failure #08: the Homework 1 plan let the first load erase realtime and pending posts

Date: written 2026-12-11, found and fixed 2026-12-24. Work items: L6-T01 (plan), L6H1-T14 (fixed in the plan), L6H1-T02 (code).

**Prompt:** "Giờ bắt đầu làm theo kế hoạch từ HW đến bonus như trong Decomposition dc chưa" (Start following the plan in the decomposition, from the homeworks to the bonus.)

**AI Code:** `TASK_DECOMPOSITION.md` section 10.2 (commit 2e12788):

```text
- `feedReducer(state, action)` is pure and immutable. `LOADED` replaces the list. ...
```

**Bug:** with that rule, a post that Pusher delivers, or a pending post added by the form, while the first `GET /api/v2/posts` is still running would disappear when the load finished. The existing test `apps/web/src/hooks/useSocialFeed.test.tsx` ("keeps a realtime post that arrives before the load finishes"), which row L6H1-T03 must keep passing, contradicts it.

**Root cause:** the model wrote the reducer rules for the new optimistic actions without checking them against the behaviour the feed hook already had and tested. The plan was not read against the code until the row was started.

**Verification:** found while starting L6H1-T02, by reading the plan against the existing hook test. No code was written to the wrong rule. The user chose to merge instead (decision D36).

**Engineering Fix (Commits 146e8a2 and 5b9c21e):** the plan now says `LOADED` merges: posts already shown that the loaded list lacks stay in front, with no duplicate `_id`. Covered by `apps/web/src/lib/feedReducer.test.ts` and by the unchanged hook test above.

## Failure #09: a commit was made although the lint step failed

Date: 2026-12-24. Work items: L6H2-T02 (commit e33363c), L6H2-T18 (fixed).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** the command the model ran to gate and commit the row:

```sh
sh gate.sh 2>&1 | grep -E "Tests |passed|failed|GATE|error" | tail -4 && git add <files> && git commit -m "feat(mcp): add dev agent tool schemas"
```

**Bug:** `npm run lint` failed (`'_find' is assigned a value but never used` in `packages/mcp-dev-agent/src/schemas.test.ts`), the gate printed "VERIFY FAILED", and the commit was still made. AGENTS.md requires every step to pass before a commit.

**Root cause:** the exit status of a pipeline is the status of its last command, `tail`, which succeeded. The `&&` therefore never saw the gate fail. The model read only the filtered output and did not check for "GATE OK" before committing.

**Verification:** the output of that command showed the ESLint error above the commit line; `npx eslint .` reported the same error on commit e33363c.

**Engineering Fix (Commits c51b266 and 6d4dad0):** a spec row and a fix commit that builds the input without the unused binding (no amend, as the rules forbid it). Every later commit goes through a script that commits only when the gate output contains "GATE OK".

## Failure #10: the patch tool refused every change requested over stdio

Date: 2026-12-24. Work items: L6H2-T08 (code), L6H2-T19 (fixed).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** `packages/mcp-dev-agent/src/server.ts` (commit 8dfaf96):

```ts
// Fail closed: without elicitation there is no human to approve, so nothing is written.
if (server.server.getClientCapabilities()?.elicitation === undefined) {
  throw new ToolFailure('This client cannot ask a human to approve the change, so nothing was written.')
}
```

**Bug:** the dev agent reaches the tools through the `@ai-sdk/mcp` client over stdio. That client negotiates protocol 2026-07-28 and declares `elicitation` in each request's `_meta` envelope; on that connection `getClientCapabilities()` returned `undefined`. Every patch was refused with "cannot ask a human", so the agent could never apply an approved fix. It failed closed, so nothing unsafe was written.

**Root cause:** the model checked the capability where a 2025 connection keeps it and tested only with the SDK's own client over HTTP, where the check happened to pass. It did not test the transport and client that the agent actually uses.

**Verification:** a probe with the real stdio entry and the `@ai-sdk/mcp` client printed the envelope `{"io.modelcontextprotocol/clientCapabilities":{"elicitation":{}}}` next to `getClientCapabilities() === undefined`. The new `src/stdioElicitation.test.ts` failed on the unchanged code (2 failed) and passes after the fix.

**Engineering Fix (Commits 9e23a3f and 17b82b0):** the tool reads `CLIENT_CAPABILITIES_META_KEY` from the request envelope first and falls back to the `initialize` capabilities. Covered by `packages/mcp-dev-agent/src/stdioElicitation.test.ts` ("asks the human with the diff and writes on accept", "writes nothing on decline").

## Failure #11: the Homework 3 plan asked an end-to-end test to hide a badge that no data could change

Date: written 2026-12-11, found and fixed 2026-12-24. Work items: L6-T01 (plan), L6H3-T13 (fixed in the plan).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** `TASK_DECOMPOSITION.md`, acceptance of row L6H3-T13 (commit 2e12788):

```text
Mocked matches API. Streak 0, 1, 3 and a draw-broken streak give the expected counter text; the second-from-bottom badge appears and disappears with the data; ...
```

**Bug:** the same plan gives the matches API as the only data source and has no standings endpoint, and row L6H3-T04 puts the standings in the frozen sample season. With the matches API mocked, the badge can never disappear, so the acceptance could not be met as written.

**Root cause:** the model wrote the test criteria from the feature description without checking which data source drives each part of the view.

**Verification:** found while writing `tests/e2e/streak.spec.ts`, by tracing the badge to `SAMPLE_STANDINGS` in `apps/web/src/components/StreakPage.tsx`. No code was written to the impossible criterion. The user chose to keep standings sample-only (decision D38).

**Engineering Fix (Commits d435c67 and a414866):** the acceptance now checks that the badge is shown on the sample standings; showing and hiding it is covered by `apps/web/src/components/StandingsDelta.test.tsx` ("shows a text badge when the team is second from bottom", "shows no badge at the bottom or higher up, and words the move").

## Failure #12: the feed page dropped the clientRequestId before the create call

Date: 2026-12-24. Work items: L6B1-T07 (code), L6B1-T12 (fixed), L6B1-T13 (covered).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** `apps/web/src/components/FeedPage.tsx` (commit 81c1d66):

```ts
createPost: ({ caption, mediaUrl, token, signal }) => createPost({ caption, mediaUrl, token, signal, baseUrl: apiBaseUrl }),
```

**Bug:** `submitEvidencePost` passed the `clientRequestId` to its `createPost` dependency, but the page's adapter destructured only four fields and never forwarded it. In the real app no request carried the id, so the API could not recognise a retry, and a retried or double-sent intent could create two posts. The unit tests passed because they inject their own `createPost` and never use the page's adapter.

**Root cause:** the model widened the dependency's type and updated the tests of the function, but not the one adapter in the page that builds the real dependency. The page had no test of the wiring, and TypeScript accepts a callback that ignores a field.

**Verification:** found by reading `FeedPage.tsx` while wiring the offline queue. `tests/e2e/bonus1.spec.ts` now reads the create request bodies and checks that the id is a UUID and that Retry sends the same id ("a create timeout shows Retry, and Retry sends the same clientRequestId").

**Engineering Fix (Commits 3901f0b and 0e58201):** the adapter forwards `clientRequestId` to `createPost`; the end-to-end spec checks the request bodies.

## Failure #13: queued posts stayed "Pending sync" after a reload

Date: 2026-12-24. Work items: L6B1-T12 (code), L6B1-T19 (fixed).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** `apps/web/src/hooks/useOfflineQueue.ts` (commit 3901f0b), the mount effect:

```ts
if (target.navigator.onLine && records.some((item) => item.failed !== true)) {
  void flush()
}
```

**Bug:** after a reload the effect runs before Firebase has restored the signed-in user. The flush asks for an ID token, gets none, and stops; nothing starts it again until the next `online` event, which does not come because the browser is already online. The queued post never reached the server.

**Root cause:** the model treated "page load" as "ready to send" and tested the hook with a token function that always resolves, so the hook test could not show the timing of the real sign-in.

**Verification:** `tests/e2e/bonus1.spec.ts` ("an offline submit is queued, survives a reload and is sent exactly once when online") failed: the card still showed "Pending sync" and no confirmed post appeared. The new hook test "waits for canFlush (the restored sign-in) before the mount flush, then flushes once" failed on the unchanged code.

**Engineering Fix (Commits 6b29265 and 22173ed):** the hook takes `canFlush` (the page passes `signedIn`). It flushes only while `canFlush` is true, and flushes again when it turns true.

## Failure #14: the submit guard stayed locked after a synchronous throw

Date: 2026-12-24. Work item: L6B1-T08 (found by its own test before the commit).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** the first version of `apps/web/src/lib/submitGuard.ts`:

```ts
const started = (async () => {
  try {
    return await work()
  } finally {
    running.delete(clientRequestId)
  }
})()
running.set(clientRequestId, started)
```

**Bug:** when `work` throws before its first `await`, the `finally` block runs while the async function is still being called, before `running.set`. The id is then stored for a promise that has already settled and is never removed, so every later submit of that draft is ignored.

**Root cause:** the model assumed `finally` always runs after the next line. For a synchronous throw inside an async function it runs first.

**Verification:** the test written first, "releases when the work throws synchronously" in `apps/web/src/lib/submitGuard.test.ts`, failed (`expected true to be false`).

**Engineering Fix (Commit 89840b2):** the guard records whether the work has settled and stores the promise only if it has not. The faulty version was never committed.

## Failure #15: a spec row was committed without the gate

Date: 2026-12-24. Work item: L6B1-T19 (commit 6b29265).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** the command the model ran:

```sh
git add -- TASK_DECOMPOSITION.md && git commit -q -m "docs(spec): flush the offline queue after sign-in"
```

**Bug:** the commit was made with `git commit` directly, not through the script that commits only after "GATE OK" (the fix of Failure #09). AGENTS.md requires every step of the pipeline to pass before a commit. At that moment the untracked `tests/e2e/bonus1.spec.ts` was failing.

**Root cause:** the change touched only Markdown, and the model skipped the gate for it instead of running it as for every other commit.

**Verification:** the model saw the missing gate output right after the commit. It moved the untracked spec out of the tree and ran the gate on the committed tree: 75 test files and 687 tests passed, 20 end-to-end tests passed, "GATE OK".

**Engineering Fix (no code change):** the commit was left as it is (no amend). Every later commit, documentation included, goes through the gate script again.

## Failure #16: the audit writer was written without a failing test first

Date: 2026-12-24. Work item: L6B2-T05 (commit 06ba235).

**Prompt:** "sau khi xong từng HW hoặc Bonus thì cứ tiếp tục làm tiếp cho xong các HW hoặc bonus tiếp theo nhé" (After each homework or bonus, carry on with the next one.)

**AI Code:** `apps/api/src/lib/moderationAudit.ts` and `apps/api/src/lib/moderationAudit.test.ts` were written in one step and run together for the first time, already passing.

**Bug:** AGENTS.md says to write the test first for pure logic. The tests of the audit writer were never seen failing, so nothing showed that they could catch the defect they exist for: a value placed inside the SQL text instead of passed as a parameter.

**Root cause:** the model wrote the writer and its test as one unit to save a step, and did not run the test against a missing or wrong implementation first.

**Verification:** after the fact, the model replaced the tagged template with a mutant that puts `targetId` inside the SQL text between quotes, and ran `npx vitest run --project api apps/api/src/lib/moderationAudit.test.ts`: 2 tests failed and 3 passed ("inserts one row with every value as a parameter, never inside the SQL text" and "passes a missing reason as null"). The file was then restored from a copy; `git status` showed no change.

**Engineering Fix (no code change):** the tests catch the defect, so the commit stays as it is. Later pure-logic rows write and run the test before the implementation.

## Failure #17: the preview audit output schema required a name that the audit leaves out

Date: 2026-12-24. Work item: L6B3-T06 (caught before commit 9c203a9).

**Prompt:** "cứ chọn theo bạn recomend nhé" (Go with what you recommend.) The model was working through Bonus 3 on its own under that instruction and the earlier "carry on with the next one".

**AI Code:** the first version of `AuditPreviewRouteOutput` in `packages/mcp-pr-reviewer/src/server.ts`:

```ts
violations: z.array(z.object({ rule: z.string(), role: z.string(), name: z.string(), message: z.string() })),
```

**Bug:** the dev agent's `RouteViolation` schema has `name: z.string().optional()`, because an unnamed button, link or image (the main violation the audit reports) has no accessible name. The new output schema declared `name` as required, so it described a result shape the tool does not produce.

**Root cause:** the model rewrote the schema by hand instead of copying the field rules from `packages/mcp-dev-agent/src/schemas.ts`. The server tests passed anyway, so they did not reveal the mismatch.

**Verification:** the model compared the two schemas (`grep -n "RouteViolation = " -A6 packages/mcp-dev-agent/src/schemas.ts`) before committing and saw `name: z.string().optional()`.

**Engineering Fix:** `name: z.string().optional()` in `AuditPreviewRouteOutput`, committed in 9c203a9. All 31 package tests and the gate passed afterwards.

## Failure #18: the first web CSP broke on Zod's eval probe

Date: 2026-12-24. Work item: L6B4-T04 (caught before commit 6590ac6).

**Prompt:** "Tiếp tục làm chính xác các phần còn lại nhé, xong bonus này thì cứ tiếp tục qua cái tiếp theo không cần chờ tôi yêu cầu, các gì cần quyết định thì cứ theo recommend mà chọn nhé" (Carry on and finish the remaining parts exactly; after this bonus go on to the next one without waiting; take the recommended option for any decision.)

**AI Code:** the first version of `buildCspPolicy` in `apps/web/src/lib/cspPolicy.ts` set `script-src 'self'` and nothing else was changed in the web app.

**Bug:** Zod 4 calls `Function('')` once to find out whether it may compile fast parsers. Under a policy without `'unsafe-eval'` that call raises a `securitypolicyviolation` event (`script-src eval`) on every page load. Zod falls back to its slow path, so the page still worked, but the policy reported a violation in production.

**Root cause:** the model wrote the policy from the list of network hosts and did not check what the bundled libraries do at run time.

**Verification:** the new smoke check in `tests/e2e/smoke.spec.ts` failed with `+ "script-src eval"`. `grep` on the built bundle found `try{return Function(``),!0}catch{return!1}` from Zod's `allowsEval`.

**Engineering Fix:** `apps/web/src/lib/zodConfig.ts` calls `z.config({ jitless: true })` and is the first import of `main.tsx`. `zodConfig.test.ts` failed before the module existed (`expected undefined to be true`) and passes now. The smoke test passed and the change was committed in 6590ac6.

## Failure #19: the reduced-motion reset created transitions nobody asked for

Date: 2026-12-24. Work item: L6B4-T09 (fixed in commit a19cdc7; the reset came from commit 113c80c on 2026-12-11).

**Prompt:** the same instruction as Failure #18.

**AI Code:** `apps/web/src/styles/reset.css`, written in an earlier AI session:

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition-duration: 0.01ms !important; }
}
```

**Bug:** `transition-property` defaults to `all`, so giving every element a non-zero duration turns every style change into a transition, for example the focus outline of each input. In headless Chromium those 0.01 ms outline transitions stayed `running`, so the Bonus 4 check "no running animation under reduced motion" failed in the sign-in dialog. The rule meant to remove motion added transitions instead.

**Root cause:** the snippet copied a common "near zero" pattern meant for animations, which need `animationend`, and applied it to transitions, which need no such event.

**Verification:** `document.getAnimations()` after a Tab walk in the dialog listed `CSSTransition` objects on `input[name=email]` for `outline-color` and `outline-offset`, still `running` after one second. The two auth-dialog tests of `tests/e2e/bonus4.spec.ts` failed, and passed after the fix.

**Engineering Fix:** `transition-duration: 0s !important` (decision D44, docs commit 218e07a), committed with the spec in a19cdc7. The gate passed: 926 unit tests and 33 end-to-end tests.

## Failure #20: the keyboard check counted a disabled textarea as a Tab stop

Date: 2026-12-24. Work item: L6B4-T09 (caught before commit a19cdc7).

**Prompt:** the same instruction as Failure #18.

**AI Code:** the first `tabbableCount` helper in `tests/e2e/bonus4.spec.ts`:

```ts
const disabled = element instanceof HTMLButtonElement || element instanceof HTMLInputElement ? element.disabled : false
```

**Bug:** a disabled `<textarea>` (the caption field while signed out) was counted as a control Tab must reach, so the feed test failed with "Expected: >= 18, Received: 17" although the page was correct.

**Root cause:** the model listed two element types by hand instead of asking the browser with `:disabled`.

**Verification:** the helper was changed to name the missing elements, and the failure then showed `textarea ... disabled=""`.

**Engineering Fix:** the filter uses `element.matches(':disabled')`. All 10 Bonus 4 end-to-end tests passed, and the spec was committed in a19cdc7.
