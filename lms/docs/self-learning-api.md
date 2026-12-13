# Self learning journey API

This is the independent picture/audio/choice journey. Its records are separate
from the existing teacher-reviewed journey and from native games and points.

## GET /api/learning-journey/self

```js
{
  identity: { id, name, role, preview },
  settings: { enabled, soundEnabled, imageEnabled, motionEnabled, mascotEnabled },
  catalog: { modules: [], activities: [], sources: [], gaps: [] },
  state: {
    version, // exact persisted database updated_at; never a locally formatted version
    session: {
      id, moduleId, contentVersion, stepIndex, total, status,
      currentStep: {
        id, kind, prompt, imageUrl, promptAudioUrl, audioUrl,
        showText, displayText, focusLetter,
        choices: [{ id, imageUrl, label }],
        tokens: [{ id, text }], answerLength,
        audioReady, audioRequired, helpUsed, canNext
      },
      feedback: { kind, correct, assisted, choiceId, tokenIds, label, imageUrl, audioUrl },
      startedAt, updatedAt
    },
    preparedNext: null, // or one public session projection at stepIndex + 1; never saved progress
    progress: {
      // [moduleId]: {status,completedSteps,totalSteps,independentResponses,assistedResponses,updatedAt}
    }
  }
}
```

`session` is null before starting. `currentStep` is null after completion.
Supported kinds: `discover`, `listen-pick`, `word-teach`, `word-pick`, `letter-teach`,
`letter-pick`, `sentence-teach`, `sentence-build`, `baa-practice`, `baa-touch`, `baa-match`.

The optional `foundation-baa` module has its own version. Existing topic cursors
are unchanged. The `baa` presentation fields describe mode, phase, one-based
index within phase, count and replay media. The server cursor remains global
within the module. The phase pause button saves Next before returning home.
`baa-practice` saves listening exposure only. Handwriting and spoken attempts
remain local without upload or automatic assessment. The touch question keeps
the joined word in reading order and checks distinct opaque token IDs in any
order. Matching accepts a list of three opaque token IDs in the slot order
initial, medial, final. A retry after help or a mistake remains assisted.

Word teaching presents the written form with its image and approved word audio,
after meaning discovery and before written-word choices. Like other teaching
steps, it records exposure only. Module summaries retain `topicId`, `sourceTopicId`,
`mapImageUrl` and `mapImageEnabled` for the existing native world artwork.

Vocabulary steps and their replay use an isolated recording of the exact word.
Picture Quest's `answer_audio` belongs to native answer feedback and can contain
praise and a sentence. The journey keeps that feedback out of its word prompts.

Public choices/tokens use stable opaque IDs and a stable shuffled order for the
current session, except for the letters of a word in `baa-touch`. Correct IDs, target metadata, requirements, raw source records
are not returned. Only the next public screen can be prepared, under the rules
below; no later sequence or answer key is returned. Listening choices have pictures without word
labels or candidate pronunciation clips before answering. Correct feedback or
explicit help can reveal the answer's image, text and audio. Instruction audio
is distinct from the target/model audio.

## POST /api/learning-journey/self

Every action includes a UUID `requestId` and the last `version`. Retrying the same
request uses the same UUID/body. Reusing it for another action returns 409.

| action | fields | behavior |
|---|---|---|
| start | `moduleId` | Start or resume the available module; retain prior sessions. |
| resume | optional `sessionId` | Restore the owned session. |
| audio-ended | `sessionId,stepId` | Record the current target/model audio completion reported by the player. It does not grade a response. |
| answer | `sessionId,stepId,choiceId` OR `tokenIds`; optional `audioCompleted:true` | Server validates against current private content. |
| help | `sessionId,stepId`; optional `audioCompleted:true` | Save assistance before revealing the model/answer. |
| retry | `sessionId,stepId` | Clear feedback while retaining prior errors and help. |
| next | `sessionId,stepId`; optional `audioCompleted:true` on a teaching step | Advance only after the required exposure or a correct response. |

For interactive `listen-pick`, `word-pick`, `letter-pick`, `baa-touch`, `baa-match` and `sentence-build`,
the player enables a response after the current recording ends naturally. It
sends `audioCompleted:true` with the first answer/help if completion is not yet
saved, avoiding a standalone listening-save round trip. The server records the
same listening exposure and grades/reveals in one atomic state transition. The
flag must be literal true and is rejected on unrelated actions or
missing/disabled audio. Invalid choices, stale content/version or a failed write
persist neither completion nor an answer. Duplicate retries preserve both exactly
once. Pausing, failing, blocking or stopping audio never creates the local report.
If the child leaves a question before answering or asking for help, its unsent
listening completion is not persisted; the saved place is unchanged and the
recording is presented again on resume. Teaching/exposure steps also retain their
natural completion locally and send `audioCompleted:true` with Next. The server
records model exposure and advances atomically; a stale version/content, disabled
recording or failed write saves neither. An ordinary Next without that report
still requires previously saved completion. Standalone `audio-ended` remains
supported for existing clients. Leaving a teaching screen before Next does not
persist its locally held completion and its recording is presented again on resume.

## Prepared transition — 2026-12-10

`state.preparedNext` is at most one public session projection, at the immediately
following index in the same session, module and content version. It is returned
for a teaching screen or after a question's correct response has been saved. It
is null for unanswered/wrong/help questions, unavailable or changed content, the
last step and completed sessions. Preparing it does not change the saved cursor,
records, exposures, evidence or completion counts. All choices remain opaque and
use the same shuffle as the subsequent real step; private answers/source records
are omitted by the ordinary public projection.

After the current screen's natural-audio gate, Next can display that prepared
screen while the authenticated Next command is saved. The client preloads only
the prepared screen's image and recording assets. The new recording may start
during the save, but answer/help/Next stay locked until the real response arrives.
The acknowledged data and progress remain separate. Matching acknowledgement
does not restart the recording or discard a natural end already reported locally.
Failure rolls the display back, stops provisional audio and retains the existing
same-UUID/body retry. Exit/account changes/unmount discard the provisional view;
a late acknowledgement cannot dismiss an exit dialog or start audio behind it.

The next command still rechecks fresh content, identity, current step, requirements
and the exact saved version. A source change after preparation can therefore reject
the transition. As with a current screen already on display, prepared media may
briefly reflect its earlier snapshot until that check returns; rejected content
is not accepted as a saved step or response. No optimistic correctness or module
completion is displayed.

Mutations return the same envelope. Stale session/step/content or state versions
return 409; a foreign session is unavailable to the active learner. The existing
server identity helper verifies child ownership and app-metadata role/status.
Staff use a separate preview namespace and never write a child's records.

## GET /api/learning-journey/self/manage

Staff only. Returns `{students,catalog:{modules,activities,gaps,sources},settings}`.
Each student summary has `{id,name,completedModules,completedSteps,
independentResponses,assistedResponses,updatedAt}`. Administrators see self
participants; teachers/supervisors see only administrator-issued UUID grants.
Preview records are excluded. This endpoint neither requests teacher approval
nor converts the observations in the older journey into self-learning evidence.

## Evidence and storage

Discovery and teaching steps are exposure only. A first correct answer without
help or an earlier error is an independent response within that task's cues.
After error/help, a correct retry remains assisted practice. The evidence retains
task kind, cue type, content version and source references. Listening choice,
written-word choice, letter choice and sentence rebuilding remain distinct;
none is a claim of independent oral production or overall mastery.

The browser's audio-ended report cannot prove that a child heard or attended to
the recording. Server-owned grading proves only that the submitted choice/order
matched the current task. Prompt replay does not count as answer-revealing help;
playing a supplied sentence means the task is reconstruction of a heard model.

New state keys are `self-learning:v1:state:<learner UUID>` and
`self-learning:v1:preview:<staff UUID>`. CAS writes return database-persisted rows.
No teacher approval, self-score, point mutation, native game writes, migration,
or deletion of legacy teacher observations is part of this endpoint.
Account deletion also removes that account's self state and staff preview through
the existing cleanup path. A later practice session does not erase an earlier
completion for the same content version. Response counts count actual responses,
including repeated practice, and must not be presented as mastered skills.

The current integration reuses live native content, media, source controls and
links. It resumes the learner's own self-learning sessions. It does not currently
read native game progress to waive self-learning steps, and must not be described
as doing so. Native written matching or missing-letter results do not establish
the new listening task, and historical item records do not always contain the
exact image/audio versions needed for a comparable exemption. Points, visits,
or old teacher observations never create a self-learning completion.

## Content reads and latency — 2026-12-10

The server checks a read-only content snapshot fingerprint on every request.
The database function reads exactly PQ, LC, Sentence Builder, Huroof, published
Sami content and the journey's display/activity settings in one statement. Its
fingerprint covers actual values, additions, removals and switches, not optional
`updated_at` timestamps. An unchanged fingerprint permits reuse of a bounded
server content/catalog cache; changed content returns a fresh snapshot. There is
no time-based stale-content allowance and no learner state in this shared cache.
The function is `SECURITY INVOKER`, executable only by the existing server service
role; it cannot read/write a supplied learner key or modify native game data.

If that named function is not installed, the loader uses the existing fresh
source-read path. Other database errors fail closed instead of serving stale
cached content. Pure catalog construction uses a single-pass gap deduplication
and indexed step-version lookup while preserving content hashes. Fresh child
ownership/auth results are reused within the same request rather than read twice;
no identity is reused across requests. Per-phase timing logs contain durations,
action and cache status only, without learner identifiers or answers.

Only GET/POST at the exact `/api/learning-journey/self` path skip the duplicate
middleware session lookup. The route still verifies the current user with
`auth.getUser` and refreshes cookies through its SSR route client. All protected
pages, nested endpoints, other APIs and methods retain their middleware behavior.

## Realistic journey pictures — 2026-12-10

The journey projection replaces only the known built-in PQ SVG placeholders with
the current exact-word Letter Catcher image. Teacher-uploaded/current raster
images retain priority. Exact matching preserves qualifiers and vocalization
conflicts; no recording, word, answer, native image URL or learner row is edited.
House, rug and stairs have versioned journey-only WebP alternatives. A remaining
legacy placeholder without a suitable picture cannot make a word ready.

World cards using those legacy default SVGs also use their first ready noun's
realistic image. Custom world artwork and its independent switch are preserved.
The same projected picture is used by discovery, written-word/letter teaching,
choices and feedback. A simple two-word demonstrative with an old default image
uses its target noun's picture too. Ownership/action scenes and teacher-supplied
sentence images remain distinct. Existing image/audio switches still control
readiness and retain configured media when disabled. The rule applies equally
to later exact-word additions and current teacher image replacements.

Image changes update the ordinary content versions and invalidate prepared
screens/content snapshots. Old sessions/evidence are retained; they are not
relabelled as responses to the new picture or automatically migrated. A session
for changed content can require reopening its module under the existing contract.
The native games, their topic order, rewards and saved progress remain unchanged.

## Earlier interaction latency fix — 2026-12-09

The following records the earlier release. Its separate teaching acknowledgement
and lack of a content cache are superseded by the 2026-12-10 contract above.

The command envelope and server-owned grading are unchanged. The child shows a
neutral pending selection immediately; it never shows success before the saved
response. Interactive choices open on natural audio completion and bundle its
report with the answer/help; teaching steps retain their standalone listening
acknowledgement. A delayed Next response cannot dismiss an open exit dialog or
restart playback behind it.

Each request reads current PQ, LC, Sentence Builder, Huroof and published Sami
vocabulary directly. Unrelated legacy game sources are not read by this route.
Config JSON projects display settings and activity overrides, omitting the
343-goal teacher reference. Configuration, content and the initial learner row
load concurrently; CAS still verifies the persisted row version and conflict
retries reread it. There is no cross-request content cache, no change to the
legacy loader and no new write to a native game. The representative source
fixture uses 7 reads instead of 18 with equal generated step/content hashes.

The pending indicator clears on settlement, error, step/screen change or unmount.
The existing UUID/body retry contract remains responsible for ambiguous network
outcomes; pending UI does not create evidence or authorize another learner.

## Journey letter focus (2026-12-12)

The server pins one optional focusLetter per topic session. Current and prepared steps use the same private letterPlans path, including on resume. Paths have equal length. After completion, the next run of this topic and content version repeats an assisted target or advances cyclically after independent recall. Name audio measures letter-name-to-symbol choice only. Earlier content versions follow the usual restart rules.
