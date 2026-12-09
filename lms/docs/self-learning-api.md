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
    progress: {
      // [moduleId]: {status,completedSteps,totalSteps,independentResponses,assistedResponses,updatedAt}
    }
  }
}
```

`session` is null before starting. `currentStep` is null after completion.
Supported kinds: `discover`, `listen-pick`, `word-teach`, `word-pick`, `letter-teach`,
`letter-pick`, `sentence-teach`, `sentence-build`.

Word teaching presents the written form with its image and approved word audio,
after meaning discovery and before written-word choices. Like other teaching
steps, it records exposure only. Module summaries retain `topicId`, `sourceTopicId`,
`mapImageUrl` and `mapImageEnabled` for the existing native world artwork.

Public choices/tokens use stable opaque IDs and a stable shuffled order for the
current session. Correct IDs, target metadata, requirements, raw source records
and later steps are not returned. Listening choices have pictures without word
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
| next | `sessionId,stepId` | Advance only after the required exposure or a correct response. |

For interactive `listen-pick`, `word-pick`, `letter-pick` and `sentence-build`,
the player enables a response after the current recording ends naturally. It
sends `audioCompleted:true` with the first answer/help if completion is not yet
saved, avoiding a standalone listening-save round trip. The server records the
same listening exposure and grades/reveals in one atomic state transition. The
flag must be literal true and is rejected on other actions, teaching steps, or
missing/disabled audio. Invalid choices, stale content/version or a failed write
persist neither completion nor an answer. Duplicate retries preserve both exactly
once. Pausing, failing, blocking or stopping audio never creates the local report.
If the child leaves a question before answering or asking for help, its unsent
listening completion is not persisted; the saved place is unchanged and the
recording is presented again on resume. Teaching/exposure steps still send their
standalone `audio-ended` report and wait for acknowledgement before Next.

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

## Interaction latency — 2026-12-09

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
