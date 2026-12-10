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

## Lab 5 Failure #01: API module assumes Vite environment exists in Node tests

Logged 2026-11-30, tasks L5-E32 and L5-S3.

**Prompt:** Add a test for the consent-gated WebMCP chat action and run it with Node's built-in test runner.

**AI Code:** `src/api/chat.js` initialized `API_BASE_URL` by directly reading `import.meta.env.VITE_API_BASE_URL`. The same pattern was initially used in `src/api/reels.js`.

**Bug:** Node does not define Vite's `import.meta.env`; importing the chat module for `useWebMcpChatTools.test.js` threw `TypeError: Cannot read properties of undefined (reading 'VITE_API_BASE_URL')` before the test could run.

**Verification:** Reproduced with `node --test src/hooks/useWebMcpChatTools.test.js`; after the fix, the focused test passes and the full frontend test suite passes.

**Engineering Fix (commit `06c34b3`, API fallback completed in `62e622f`):** Read `const VITE_ENV = import.meta.env || {}` first, then use `VITE_ENV.VITE_API_BASE_URL` with the local API URL as fallback. Applied the same guard to the Reels API, Firebase config, and Pusher hook.

## Lab 5 Failure #02: the Reel card text colour turns dark navy on the dark theme

Logged 2026-12-06, task L5H1-T21 (found while checking Homework 1 evidence).

**Prompt:** The Reel card task (commit `d3d90e6`, `feat(reels): add accessible reel card playback`): a full-height card with the video behind a text overlay.

**AI Code:** `ReelCard.module.css` set `.card { color: var(--color-card-bg) }`, meant as light text over a dark video. The overlay title (`<h2>`) sets no colour of its own, so it inherits this value.

**Bug:** `--color-card-bg` is `#ffffff` on the light theme but `#1e293b` (navy) on the dark theme (`src/styles/tokens.css`). On the dark theme the title "Sample Reel 01" was dark navy over bright video frames and hard to read. No unit test covers CSS, so the 352 passing tests did not show it.

**Verification:** The author's screenshot `Screenshot/HW1/l5hw1-03-reels-hud-desktop.png` showed the navy title on a sand-coloured frame; the token values above explain it. It was not measured with a contrast tool. A later screenshot of the same screen shows a white, readable title.

**Engineering Fix (commit `43a4d8d`, row added in `54ab960`):** The card text now uses `--color-reel-control-text` (`#ffffff` in both themes), and the scrim gradient starts at 20% instead of 35% so it is darker under the title.

## Lab 5 Failure #03: a payload field was renamed in code but not in its test

Logged 2026-12-06, task L5H-T02 (found when Homework 1 started).

**Prompt:** The support-message approval task (commit `06c34b3`, `feat(webmcp): gate support messages on user approval`), then the follow-up `580e0b1`, `fix(webmcp): map approved message to chat payload`.

**AI Code:** `580e0b1` changed `useWebMcpChatTools.js` to send the approved message to the chat API as `text`, which is the field the server reads. It did not update `useWebMcpChatTools.test.js`, which still expected `message`.

**Bug:** The suite was already red before any Homework 1 change: 351 tests passed and 1 failed, the assertion on the sent payload in `useWebMcpChatTools.test.js` (line 36, expected `message`, actual `text`). A red suite also hides new failures, because nobody can tell whether a failure is new.

**Verification:** `npm test` at the start of Homework 1, run before any edit, showed the one failure. After the fix it showed 352 of 352 passing.

**Engineering Fix (commit `778537f`, row added in `57adb26`):** The test now expects `text`. The code was already correct, so only that one expected field changed.

## Lab 5 Failure #04: a new lint warning was committed with the input sanitiser

Logged 2026-12-06, task L5H2-T06.

**Prompt:** Add pure tool input validation and sanitising for the WebMCP toolkit (task L5H2-T06).

**AI Code:** `src/hooks/validateToolInput.js` (commit `6cd1120`) matched control characters with `/[\u0000-\u001f\u007f-\u009f]/g`.

**Bug:** `oxlint` reports `eslint(no-control-regex)` for that line, so `npm run lint` went from one known warning to two. The pre-commit check read the test and build results and did not compare the lint warning count, so the commit went in with the new warning. Project rules say not to commit when a check fails.

**Verification:** `npm run lint` after the commit listed `src/hooks/validateToolInput.js:4:30: warning eslint(no-control-regex)` next to the old `PubgMatchTelemetry.jsx` warning. After the fix it lists only the old one.

**Engineering Fix (commit `bd54b81`, row added in `b8cbae8`):** The regex is now `/\p{Cc}/gu`, the same set of characters, and the 21 sanitiser tests pass unchanged. From then on the lint warning count (baseline 1) was compared before every commit; the same warning appeared again in `agentTools.test.js` and was fixed before it was committed.

## Lab 5 Failure #05: the existing search tool lacked the rate limit and strict schema the rules require

Logged 2026-12-06, task L5H2-T22.

**Prompt:** Homework 2 rules in `project-rules.md` section 22.4: every tool has `additionalProperties: false`, and each read-only tool accepts at most 100 calls per rolling 60 seconds. The existing `searchEvidenceClips` tool was to stay.

**AI Code:** The new toolkit (`agentTools.js` and the commits up to `06fcf57`) gave the three new tools strict schemas and a rate limiter. `searchEvidenceClips` in `useEvidenceMcp.js` kept its old schema (no `additionalProperties: false`, no length cap) and had no limiter.

**Bug:** One read-only tool broke the rule that the same document states for all of them. It was found while writing `public/llms.txt`, whose sentence "each read-only tool accepts at most 100 calls per minute" would have been false. Nothing in the tests covered the old tool's schema or limit.

**Verification:** Reading `useEvidenceMcp.js` before writing the document. The four new tests (schema, validation, 100 calls then a refusal, and recovery after the window slides) first failed because the factory did not exist, then passed.

**Engineering Fix (commit `f3eed0f`, row added in `ebbf60b`):** `createEvidenceSearchTool` adds `additionalProperties: false`, `maxLength: 100` on `player`, validation through `validateToolInput`, and the 100 calls per minute limiter. Its result for valid input is unchanged.

## Lab 5 Failure #06: the chat server accepted any room name

Logged 2026-12-06, task L5H3-T03.

**Prompt:** Not recorded. The code comes from the Lab 5 baseline chat API written before Homework 3, and its original prompt was not saved.

**AI Code:** `server/src/chat/chatRoutes.js` validated `roomId` only with `/^[a-z0-9-]{1,40}$/`, so any well-formed name created a room on first use.

**Bug:** A signed-in user could write messages into `telemetry`, `general`, `admin` or any invented slug. The UI offered fixed rooms, but the server did not enforce them, so the client list was the only guard. Homework 3 requires exactly two rooms.

**Verification:** In L5H3-T03 I first added a test that posts to `telemetry`, `general`, `hen_ho`, `appeals-2`, `admin`, `a` and `__proto__` and expects 400 with no database write. Before the fix that one test failed (1 of 6 failing in `chatRoutes.test.js`); the other new tests passed because the 401 check already existed.

**Engineering Fix (commit `d525f1c`):** The route now calls `isAllowedRoom` from `server/src/chat/rooms.js` (exact match against `appeals` and `hen-ho`, after trimming and lowercasing) and answers 400 before touching the database. All 6 tests in that file pass.

## Lab 5 Failure #07: the Change Stream never reconnected after an error

Logged 2026-12-06, task L5H3-T05.

**Prompt:** Not recorded. The code comes from the Lab 5 baseline realtime module written before Homework 3, and its original prompt was not saved.

**AI Code:** `server/src/realtime/changeStream.js` opened one stream, reported errors through `onError` and did nothing else.

**Bug:** After a network blip or a failover the stream stayed dead while the server kept running, so new messages were saved but never published to Pusher until someone restarted the process. The stream also watched every insert, not only whitelisted rooms.

**Verification:** In L5H3-T05 I wrote 16 tests first (backoff of 1000, 2000 and 4000 ms, the 30000 ms cap, `resumeAfter` from the last change, reset after a success, stop after 8 failures, `stop()` cancelling a retry, late events from a replaced stream). Before the change 14 of the 19 tests in `changeStream.test.js` failed. A real MongoDB failover was not tested.

**Engineering Fix (commits `5cb60ec` for the room filter and `2211f75` for recovery):** The pipeline matches inserts whose `fullDocument.roomId` is in the whitelist. On error the stream is closed, the retry waits `min(30000, 1000 * 2^attempt)` ms and reopens with `resumeAfter`. After 8 consecutive failures it reports once more and stops. My first version also failed the test for a late error from a replaced stream, so a no-op error listener now stays attached to a replaced or stopped stream (Node throws when an `error` event has no listener); a later test covers it.

## Lab 5 Failure #08: a message send could not be cancelled

Logged 2026-12-06, task L5H3-T09.

**Prompt:** Not recorded. The code comes from the Lab 5 baseline chat workspace written before Homework 3, and its original prompt was not saved.

**AI Code:** `ChatComposer` in `src/components/ChatWorkspace.jsx` called `sendChatMessage({ roomId, text, idToken })` without a signal, although `sendChatMessage` already accepts one.

**Bug:** If the person left the room or the page while a request was in flight, the request kept running and the component could set state after it was gone. Aborting it would also have shown the "could not be sent" message unless an abort was told apart from a real failure.

**Verification:** Found by reading the code against the Homework 3 invariant (an in-flight send is aborted on unmount and an abort is not an error). There is no automated test for it, because the repository has no component test runner; the component was only rendered once on the server to check its markup. The abort behaviour was not exercised in a browser.

**Engineering Fix (commit `745b235`):** The composer keeps an `AbortController`, aborts it in an effect cleanup, passes its signal to `sendChatMessage`, and treats an aborted request as silent: no status message and no state update.

## Lab 5 Failure #09: the documented proxy hop count did not stop a repeat endorsement on the deployed API

Logged 2026-12-10, found while taking the Homework 1 evidence on the deployed instance (task L5H3-T11 added `TRUST_PROXY`; the README deployment step is the text that was wrong).

**Prompt:** Not recorded. The README step and the `TRUST_PROXY` setting were written during Homework 3, and their prompt was not saved.

**AI Code:** README step 6 said to set `TRUST_PROXY` "to the number of proxies in front of the API (usually `1` on a managed host)". The server reads that number in `server/src/app.js` and `computeVoterHash` in `server/src/reels/voterHash.js` hashes `${request.ip}:${uid}`.

**Bug:** On Render the same signed-in Google account could endorse one reel several times. With `TRUST_PROXY=1` and with `2` the PATCH `/api/v2/reels/:id/endorse` request returned 200 on every attempt and the counter reached 2 and then 3. The `appealsignatures` collection held two different `voterHash` values for the same account, so the server saw a different address on each request. The unique `{ reelId, voterHash }` index existed and was correct (checked in Atlas); it could not reject two different hashes. The "usually 1" advice was a guess that was true on a single proxy, but the request reaches the API through Cloudflare and Render.

**Verification:** Found by the author in a browser on the deployed site, not by a test. The automated tests use a fake IP and fake models, so they cannot see a real proxy chain. To rule out other causes I used one Wi-Fi network, checked the public IPv4 address before and after (unchanged), confirmed there is no IPv6 route, and read the two hashes in Atlas. With `TRUST_PROXY=3` the first request returned 200 and the second returned 409 with the counter staying at 1 (`Screenshot/HW1/l5hw1-06-network-409.png`). I did not read the raw `X-Forwarded-For` header, so the three hops (Cloudflare, Render, and one more) are inferred from the result, not observed.

**Engineering Fix (configuration and documentation, no code change):** `TRUST_PROXY` is set to `3` on the Render service. README step 6 no longer says "usually 1"; it says to find the number by endorsing one reel twice and expecting 409 on the second request, to use the smallest number that works, and records that `1` and `2` failed on this deployment. A number larger than the real hop count would let a client choose its own address through `X-Forwarded-For`, so the value must not be raised "to be safe". The remaining limit is unchanged: the same account on a different network address is still a new voter.
