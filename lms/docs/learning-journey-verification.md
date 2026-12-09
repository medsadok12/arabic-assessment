# Learning journey verification — 2026-12-09

## Environment and scope

The initial local checks below ran against the real Next.js application, authentication SDK,
middleware, server-rendered pages, and `/api/learning-journey` route handlers in
the working checkout. Supabase Auth and PostgREST were replaced by a local,
in-memory/persisted **synthetic test service**. No production login, secret,
student record, storage object, or database was used or changed.

The harness lives outside the repository. It implements password authentication,
user lookup, fake signed sessions, synthetic content reads, `game_settings`
insert/update/version filtering, and the few other data operations used by the
native Letter Catcher test. It is not a replacement for checking deployed
Supabase policies, real network failures, or concurrent database transactions.

Synthetic identities:

| Role | Synthetic UUID |
|---|---|
| Administrator | `11111111-1111-4111-8111-111111111111` |
| Student | `22222222-2222-4222-8222-222222222222` |
| Teacher | `33333333-3333-4333-8333-333333333333` |

The Letter Catcher fixture has five active animal words with IDs
`44444444-4444-4444-8444-000000000001` through
`44444444-4444-4444-8444-000000000005`. Its images are existing local public
assets; its audio URLs are absent. No speech was generated during verification.
Other catalog sources use their existing local defaults or empty synthetic
tables. Therefore the catalog counts here describe this fixture, not production.

## Authentication and server-rendered pages

The real `@supabase/ssr` client signed in each synthetic role and emitted its
normal auth cookie. Middleware redirected the authenticated student from
`/auth/login` to `/dashboard` with HTTP 307.

| Request | Identity | Result |
|---|---|---|
| `/auth/login` | Anonymous | HTTP 200, login HTML |
| `/auth/login?for=teacher` | Anonymous | HTTP 200, staff login HTML |
| `/journey` | Student | HTTP 200, page HTML |
| `/journey` | Administrator | HTTP 200, page HTML |
| `/journey/manage` | Administrator | HTTP 200, page HTML |
| `/library/games/letter-catcher?category=animals` | Student | HTTP 200, original game page HTML |
| `/library/games/picture-quest/topics?topic=animals` | Student | HTTP 200, original topic hub HTML |

The native Picture Quest page may initialize its own source progress during its
normal server render. That write occurred only in the synthetic store. The
journey catalog loader itself remained read-only.

These are HTTP/server-render checks. They do **not** establish successful browser
hydration, button interactions, responsive layout, media playback, or the visual
behavior of a deep link after client effects run.

## Real journey API flow

At the time of this flow, the fixture catalog returned **247 goals**, **20
worlds**, and **26 source activities**. Source loading reported no errors.
The tested writing task was `goal:T06-O05.write`; its synthetic response described
an imagined possession. These counts were captured before the final curriculum
content pass and are not a claim about the final published catalog.

| Step | Observed result |
|---|---|
| Student GET journey | HTTP 200; server-resolved student identity and content |
| Start writing activity | HTTP 200; server-owned attempt ID |
| Save typed draft and `check` cursor | HTTP 200; draft and step persisted |
| Fresh GET | Same attempt, text, and cursor returned |
| Resume attempt | HTTP 200; existing attempt retained |
| Request help | HTTP 200; assistance marked on the attempt |
| Submit writing | HTTP 200; `pending-review`, with typed response retained |
| Administrator GET review queue | Synthetic student present with pending work |
| Administrator observe as `independent` after help | HTTP 200; effective rating `supported`, original requested rating `independent` retained |
| Student GET after observation | Goal status `observed-supported` |
| Teacher opens student before a grant | HTTP 403 |
| Administrator grants that teacher access | HTTP 200 |
| Same teacher opens the granted student | HTTP 200 with that student's identity |
| Student attempts an `observe` action | HTTP 403 |
| Administrator saves the full default config | HTTP 200; all 247 goals validated and persisted |

## Native source result and journey return

The fixture was exercised through **the existing** Letter Catcher content and
verified-game APIs, rather than by inserting a claimed result into journey
state:

1. Start the Letter Catcher source activity in the journey. This captures the
   source baseline on the server.
2. Refresh before playing. The journey returned `no-new-records`; it did not
   grant source completion.
3. GET `/api/games/letter-catcher`. The native route returned `source: database`
   and all five synthetic words.
4. POST a native `letter_catcher` start to `/api/games/verified` with the full
   five-word topic, then submit each answer to that same verified endpoint.
   All five answers returned a correct solved result. Native game reward/result
   operations ran only against the synthetic store.
5. Refresh the journey source evidence. The journey found **five new
   `letter-choice` records**, with `independentCount: 5`, and marked the source
   visit completed.
6. Compare the complete `goalProgress` object before and after the source game.
   It was unchanged. The game evidence did not become an oral, listening,
   independent word-reading, or whole-language-goal judgment.

This verifies the baseline-to-native-receipt-to-journey path for one supported
source. It does not claim that every source adapter has been exercised in a
browser or against live learner records.

## Browser and build boundaries

The cloud browser could not reach the local test server: its network is separate
from the command environment's loopback network. Browser visual QA was therefore
**not completed** in this local run. No tunnel, production session, alternate
browser automation, or production learner record was used to work around that
boundary.

The Next development server was stopped after the HTTP checks. The production
build was repeated after the final changes to teacher-only instructions,
student/staff projections, mascot controls, disabled/stale activity guards,
`/journey` middleware protection, and the 3 MB management request limit. Content
was frozen for this last run. The results below supersede the earlier successful
build and were obtained with fake environment values only.

The final `next build` completed compilation, lint/type validation, page data
collection, all **105/105** static pages, optimization, and build traces. Its
exact process result was **exit code `0`, signal `null`**.

The built application was then started with `next start` against the same
synthetic service. The earlier synthetic config override was removed before this
run so the production check exercised the final default curriculum.

| Production-mode check | Observed result |
|---|---|
| Administrator GET `/api/learning-journey/manage` | HTTP 200 |
| Final default curriculum | **343 goals / 20 worlds** |
| Synthetic source catalog | 26 activities, no source loading errors |
| Full config PUT, including action and version | **1,319,776 UTF-8 bytes**, below the 3,000,000-byte request limit |
| Save that complete default config | HTTP 200 |
| Administrator GET `/journey/manage` | HTTP 200, 28,597 bytes of page HTML |

The final build contained `/journey`, `/journey/manage`, and all four journey API
routes. The build reported non-blocking warnings from the existing
`mpg123-decoder` / `@eshaz/web-worker` import chain and edge-runtime
static-generation constraints. None caused a build failure.
Both the production server and the synthetic service were stopped after the
checks. Browser hydration and visual behavior remain untested by this run.

## Focused regression checks on the final source

The root verification ran 69 passing tests in 11 files across journey state,
access, source catalog/loader/entry, cleanup, curriculum display, Picture Quest
entry navigation, and learner UI/identity safeguards. A separate final run of
the curriculum content suite passed all 16 tests. Total: **85 focused passing
tests**. The full repository suite was not claimed by this run.

## Initial production browser inspection

Vercel deployment `dpl_9yhr6r5J4dqmzmzowKz1A1qy7zDm` reached `READY`
for commit `db2dc2cc84c802b92b2a69453a1873fc7c79e811`, with both
`www.aarem.net` and `aarem.net` aliases. The existing authenticated administrator
session opened the live journey, its three tracks, and 59 currently available
source activities. The content editor rendered all 343 enabled goals. The live
reference rendered 38 tables and working journey navigation links.

Only the administrator's isolated preview state was used for the live attempt.
Starting the greeting task succeeded, but the next mutation reported a false
409 version conflict. Refreshing state let the next action through; a subsequent
action conflicted again. Inspection traced this to returning the application's
ISO timestamp instead of the row returned by PostgreSQL, whose timestamp may be
serialized differently or set by a trigger. The corrective change returns
`game_id,settings,updated_at` from the same atomic write. It preserves the exact
database version, CAS filtering, request receipts, and real-conflict rejection.
Both new regression cases failed before the correction and passed afterward:
consecutive start → ready → help → submit → observe mutations without an
intervening GET, with PostgreSQL timestamp serialization and with trigger
rewriting. They also check request replay and rejection of a truly stale version.
The focused server suite passed **15/15** tests; these two new cases bring the
previously verified focused total to **87**.

This production inspection is separate from the synthetic checks above. It does
not claim a real learner session, field learning outcomes, a test of every source
adapter, or visual verification at every viewport size.

The student projection excludes teacher-only teaching, assessment, and help
instructions from current catalog items and saved attempt snapshots. A disabled
activity cannot relaunch its iframe from an old attempt. Source activity visits
and teacher-observed language goals retain separate evidence.

`git diff --check` and `sync-arem-curriculum.mjs --check` passed. The implementation
uses existing Supabase tables and storage; no schema migration is required.
