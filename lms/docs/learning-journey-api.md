# Learning journey APIs — current self-learning and retained v0.6 records

## Current child route — published self-learning, 2026-12-09

The published `/journey` route renders `SelfLearningApp`: an independent
picture/audio/choice sequence. It uses **`/api/learning-journey/self`**, whose
current request, response, audio gate, evidence and persistence contract is in
[self-learning-api.md](self-learning-api.md). It does not use a teacher-review
submission or wait for a teacher's approval to advance.

`/journey/manage` opens **التعلّم الذاتي** by default. Its live overview reads
`/api/learning-journey/self/manage`. The older review desk is retained under
**السجل السابق**. **المرجع التربوي** preserves the 343 teacher-delivered goals;
that number is not a count of completed self-learning lessons. Staff can inspect
the child presentation at `/journey/preview`; the full synchronized reference is
at `/bogga/curriculum`, behind the academy's administration access rules.

Self-learning state is stored under `self-learning:v1:state:<learner UUID>` and
staff practice under `self-learning:v1:preview:<staff UUID>`. These records do not
replace `learning-journey:v1:*`, native game records, rewards or observations.
Discovery is exposure; image choice, written-word choice, letter choice and
sentence reconstruction retain their separate cue/evidence types. Audio completion
reported by the player does not prove attention, and construction from a supplied
spoken sentence is not independent oral production.

`discover` initially presents no written word. `word-teach` is a separate exposure
step linking the known image, written form and recording. The current
`word-pick` has target-word audio, so its evidence is
`audio-to-written-word-choice`, not unaided decoding without audio.

The implemented resume path uses self-learning progress itself. Live content and
media are integrated, and native PQ/LC records remain intact, but **native progress
does not automatically exempt a learner from self-learning steps**. A future
evidence bridge must verify modality, learner, content version and media identity;
older game records do not consistently contain every required fingerprint.

The implementation was published at `d630fb23a43814927f39e1c1482f7c478facb53b`.
The subsequent fixes at `b31e12f00ba144442ee2239946deb635428d8240` reached
`READY` in deployment `dpl_3hRUAALGa5VcBSzepb2NLajKwvex` on `www.aarem.net`.
The main suite passed 53/53 tests across 8 files, together with the Next build and
synthetic HTTP checks. After adding cached-image readiness coverage, the focused
child UI/audio suite passed 14/14 tests (10 UI and 4 audio).

Live checks used staff preview records and sampled discovery, 2/3-image choice,
wrong/help/retry, written-word and letter tasks, reconstruction of «هذا كتاب»,
reload/resume, stop-on-exit and completion/next-module behavior. The browser
viewports were 390×844, 360×640, 640×360 and 1280×800. These were not physical-device
or child-learning trials, and did not audit all 1964 steps or media for all 265
ready words. The checks also exposed portrait help-artwork alignment, for
which CSS alignment was added afterward; the live verification recorded here is
for `b31e12f`, not a claim of post-deployment visual verification of that later
alignment adjustment. Release identifiers, evidence limits and the dynamic source
snapshot are recorded in `docs/arem-curriculum/STATUS.md`.

## Retained v0.6 API — reference and previous teacher-reviewed work

The endpoints below describe the retained teacher-reviewed system. Its pending
review states are not part of the default self-learning child route.

The academy journey reuses live source content and trusted source progress. Its own
records contain attempts, drafts, assistance, teacher observations and a resume
cursor. They never replace game progress or award/deduct points.

## Shared access and transport

- Student calls use `childFetch`; the server verifies the signed-in user with
  `auth.getUser`, app-metadata role/status and the selected child's ownership.
- Every response is `private, no-store`. `identity.id` is the server-resolved
  learner, not a client-supplied owner. A stale/foreign explicit child is rejected.
- Staff opening the learner page without a target get `identity.preview=true`.
  Their attempts can be rehearsed in a separate `preview:<staff UUID>` namespace,
  never a student's progress or the source games' records/points.
- Student mutations carry a UUID `requestId`; retries reuse it. Reusing that UUID
  with a different body returns 409. Optional `version` is the last state version.
- Source failure returns an explicit error/status; it is never an empty successful
  progress result. HTTP 401/403/404/409/413/503 are handled as errors by the UI.

## GET /api/learning-journey

```js
{
  identity: { id, name, role, preview },
  settings: { enabled, title, description, soundEnabled, motionEnabled, imageEnabled },
  catalog: { worlds: [], goals: [], activities: [], sources: [], summary: {} },
  state: {
    version, activeAttempt, attempts: [], observations: [], goalProgress: {},
    sourceProgress: {},
  },
  recommendations: [],
}
```

Worlds/goals originate in the curriculum defaults plus administrator overrides.
Activities include source entries supplied by the live catalog and `goal:<goalId>`
teacher-reviewed tasks. A source entry's `source`/`launch` describes its real
supported entry point; opening it does not claim completion or skill mastery.

An active attempt has:

```js
{
  id, activityId, goalId, kind, modality, contentVersion,
  status, // in-progress | awaiting-teacher | pending-review | completed | deferred
  step,   // learning | check
  draftText, submission, helpUsed, assistance: [],
  startedAt, updatedAt, sourceEvidence, observation,
}
```

`writing` here means a typed written response. No keyboard response is described
as handwriting. Oral/reading/action tasks require the teacher to witness the
performance; clicking a completion button supplies no correctness judgment.

## POST /api/learning-journey

Responses have the same envelope as GET, reflecting the saved state.

| action | Additional fields | Meaning |
|---|---|---|
| start | `activityId`, optional `goalId` | Create a server-owned attempt, or resume the same unfinished activity. A new attempt keeps history. |
| resume | optional `attemptId` | Restore a learner-owned attempt/cursor. |
| save-draft | `attemptId`, `step`, `draftText` | Save learning/check position and typed draft without submitting or grading. |
| help | `attemptId` | Persist assistance before showing a model/help. The mark survives resumption and retry. |
| submit | `attemptId`, optional `text`, `defer` | Typed writing becomes pending-review; oral/reading/action becomes awaiting-teacher. Deferral is not a zero. No learner-supplied grade is accepted. |
| refresh-source | `attemptId` | Re-read a trusted source record. Only its supported completion/evidence can change the source attempt, never the whole language goal. |
| observe | `studentId`, `attemptId`, `observed:{rating,note}` | Scoped staff observation; reviewer identity is taken from authentication. |

Accepted teacher ratings are `independent`, `supported`, `needs-practice`,
`unclear`. An independent selection is stored as supported when the attempt's
record shows help. The teacher's original choice is retained for audit. Unclear
is not failure. Each new/revised observation is appended, not silently overwritten.
There is no learner-controlled correct/score/mastery field.

## GET /api/learning-journey/reviews

Staff only. Without `studentId`, returns `{students:[]}` scoped to the reviewer.
Each summary includes `id`, `name`, `pendingCount`, `updatedAt`, and goal counts.
An admin/super_admin can see journey participants. A teacher/supervisor sees only
UUID grants issued by an administrator. With `studentId=UUID`, returns the normal
journey envelope for that authorized learner, for pending work and history.
Names or email addresses are never access-control evidence.

## GET /api/learning-journey/manage

Admin/super_admin only. Returns `{version,settings,config,catalog,students,grants,reviewers}`.
`reviewers` is an authenticated-role list of `{id,name,role}` for grant selection.
`config` contains `settings`, `worlds`, `goals`, `activities`; existing source IDs
are stable. Overrides can disable an item and independently disable its image or
audio while preserving the saved URLs. `config.activities` contains source cards;
`goal:*` tasks always derive from the single editable goal. No source game's
configuration is edited. Invalid prerequisite graphs are rejected on save.

## POST /api/learning-journey/upload

Admin/super_admin only. Multipart `file` plus `kind=image|audio`, up to 3MB,
validated MIME/signature. Returns `{url}` for a unique file in the media bucket's
`learning-journey/` prefix. Uploaded URLs remain saved when their individual
image/audio switches are disabled; uploading never enables media implicitly.

## PUT /api/learning-journey/manage

- `{action:'save-config',version,config}` saves administrator overrides with a
  compare-and-swap version. It never deletes game assets or source progress.
- `{action:'grant',studentId,teacherIds:[UUID],version?}` replaces the current
  journey-only reviewer list for that learner; an empty list revokes access.
  UUIDs and reviewer roles are verified. This changes no existing teacher rights.

## Persistence and concurrency

The retained v0.6 records are in dedicated `learning-journey:v1:*` keys in `game_settings`.
The existing table has RLS enabled and restrictive deny policies for direct anon
and authenticated access. Only the authenticated, scoped server handlers use the
service client. This implementation introduces no table, policy migration, or
general-purpose writable key endpoint.

State mutation uses the existing `updated_at` compare-and-swap convention and
an idempotency receipt in the same document. Attempts and teacher observations
retain their identities and content versions. A source read uses existing loaders
and read-only progress readers, never a start/reward-settlement operation.

Student projections exclude teacher-only target forms, target words, criteria,
teacher instructions and aims. `check` exposes only `mode`, `prompt`, `input` and
optional `displayText` (the reading stimulus). `input` describes the input method;
it is not an answer key. Authorized reviewers retain the saved task snapshot.

Source baselines store reference keys only, not another copy of raw game progress.
`sourceEvidence.status` is `recorded`, `previous-records-only`, `no-new-records` or
`teacher-needed`. A fresh supported source record can complete a source visit;
it never updates the corresponding language goal. `independentCount` applies
only where that source has trusted per-response help/error evidence.

## Verification boundaries

Test sibling/foreign-child rejection, forged student grades, teacher UUID scope,
duplicate request IDs, concurrent version conflicts, stale content, retained help,
pending writing/oral submissions, unclear observations, unchanged source rows,
and disabled content/media. Browser verification must include refresh/resume and
the return from a source. No production learner records are created for QA.
