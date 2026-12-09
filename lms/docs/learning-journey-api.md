# Learning journey API — 2026-12-09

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

All new records are in dedicated `learning-journey:v1:*` keys in `game_settings`.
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
