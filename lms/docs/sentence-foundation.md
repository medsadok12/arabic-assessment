# Connected sentence curriculum — 2026-12-09

Mohamed approved building sentences from vocabulary already encountered in Picture
Quest and Letter Catcher. Do not reproduce isolated-word teaching in this game.
The Academy is one learning sequence, with distinct evidence for meaning, letter
recognition and sentence construction.

## First course

| Unit | Existing nouns | New learning |
| --- | --- | --- |
| `hadha` | book, pen, notebook | `هذا` + a familiar masculine noun: 3 sentences |
| `hadhihi` | bag, eraser | `هذه` + a familiar feminine noun: 2 sentences |
| `demonstratives-review` | the same 5 nouns | mixed choice of `هذا` / `هذه`: 5 sentences |
| `my-object` | book, pen, notebook | speaker's possessive suffix `ـي`: 3 sentences |

There are 13 practice questions and three short introductions. The ownership
introduction contrasts `هذا كتاب` and `هذا كتابي` with the object alone, then the
speaker pointing to himself and holding it. It uses the approved existing Arabic
book recording. Bag/eraser possession and its spelling change are deferred.
English prompts and whole-sentence Arabic success recordings remain the shared
question format. All optional features keep independent teacher controls.

## Source links and evidence

`learning.vocabulary` on each question holds explicit Picture Quest and Letter
Catcher IDs and expected source labels. The initial qualified equivalents are
deliberate: `قلم` / `قلم جاف` and `حقيبة` / `حقيبة مدرسية`. Never guess equivalence
by dropping words, stemming, approximate matches or grammatical gender changes.

The server reads the active child's current Picture Quest epoch and verified
Letter Catcher rounds. Picture evidence must be an independently correct,
unassisted current-label event or completed word record. A mastery counter or
stage completion by itself is insufficient. Letter evidence must be a solved,
first-attempt, unhinted response for the referenced word and current missing
letter. Preview sessions, sibling attempts, reveals, timeouts and changed source
labels never grant readiness. These are separate skill signals, not a claim of
complete reading proficiency.

Only a question's linked vocabulary is required. Ready questions can start
without completing all words in a topic. A missing word directs the learner to
the existing games; it does not add internal stages or locks to Letter Catcher.
The ledger is a child-scoped projection of trusted existing records, so no new
public table, general points endpoint or learner-authored mastery is introduced.

## Sentence progression

Teacher-managed units form an ordered dependency graph. A first introduction
earns no points and is acknowledged separately from a practice answer. Its audio
sequence uses one player, with Continue unlocked only by natural completion;
stop/error offers replay. Explicitly disabled introduction audio supports reading.

Correct answers with hints or prior errors are retained as completed attempts,
but do not become independent sentence evidence. Finish fresh examples in the
same unit, then revisit the affected example with no second reward and free help.
Dependent units open after independent completion of their prerequisite examples.
General replay never duplicates points or downgrades existing independent work.
Disabling any teaching switch preserves links, media and records.

The six previous exercises remain stored and disabled, with unchanged IDs and
media. Their historical completed records and rewards remain intact. There is no
epoch reset and no rewrite of Picture Quest or Letter Catcher content, points,
topic ordering or student results.

## Editing and additions

The existing editor manages units, prerequisites, introduction examples and each
example's image/audio switches, plus source links and target nouns for every
question. New questions retain the existing disabled-first behavior. An active
question needs valid links, a unit, an English prompt and its enabled recordings.
Publication rechecks live source IDs and labels. Teacher media replacements stay
authoritative. Add new words in the vocabulary games first; add new constructions
with their introduction and dependencies in Sentence Builder.

## Media and release

`public/sentence-builder/foundation-20261209/audio-manifest.json` records 14 new
ElevenLabs v4 files: seven English Alice prompts and seven Arabic Hamid recordings,
with exact generation text, duration and SHA-256. Three transparent ownership
illustrations show the speaker with exactly one object. Basic noun pictures reuse
their live Picture Quest sources. No runtime TTS or HeyGen fallback is added.

`scripts/prepare-sentence-foundation.mjs` creates a reviewable configuration from a
saved current row and live source pictures. Deploy the supporting code and media
first; then publish only if the live settings still match the reviewed original
hash/version. Preserve epoch, current economic settings, teacher media and old
items. Verify all 13 questions, new additions, the source bridge, ownership
introduction and teacher controls before declaring the course complete.

## Verification

The focused suite covers source evidence, sibling isolation, unauthorized catalog
access, introductions, all 13 questions, hints/retries, exactly-once rewards,
retained historical records, independent toggles and future linked additions.
The production Next build succeeds. The full suite retains the same 14 existing
failures in historical story mappings/style blocks, outside this change.

Actual browser playback traversed all 13 questions in an isolated student fixture
at 390×844, including the three introductions, English prompts, Arabic success
speech and completion. There were no feedback errors; the remaining word bank
disappeared after success. The one-row bank and speech gate were checked through
ownership and the final item. Introduction layouts also fit 320×568, 844×390,
820×1180 and 1280×800 without page overflow; controls stayed in view and at least
48px high. The 320px source bridge and the teacher's explicit source selectors
were inspected as well. No production learner records were written for QA.
