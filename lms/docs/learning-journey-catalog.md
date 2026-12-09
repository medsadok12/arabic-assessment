# Journey source catalog contract

`loadJourneyCatalog(admin, learnerId, options)` from `lib/learning-journey-sources.js`
returns `{ activities, sources, summary, loadedAt }`. Its learner argument is
accepted for the server adapter interface and deliberately unused. The loader
reads content only. It never starts a game, reads a learner, writes progress,
settles a reward, or changes teacher settings. `loadLearningJourneySources(admin,
options)` provides the server-only normalized content bundle when the evidence
reader also needs current content. Do not serialize that raw bundle to clients.

`buildLearningJourneyCatalog(bundle)` is a pure projection. Activities have:

- `id`, `kind: 'source'`, `title`, `description`, `enabled`, `href`.
- `source: { app, itemId, itemIds, href, contentVersion, ... }`. Content versions
  are SHA-256 hashes of current source data. Sources with an epoch retain it.
- `launch.kind`: `topic`, `content`, `next`, or `entry`. A course entry is not a
  claim that a particular board, letter, unit or word has been selected.
- `evidence: { kind, limits, grantsOnLaunch: false, automaticMastery: false }`.
  The journey evidence reader must separately inspect trusted source records.
- `imageUrl`, `audioUrl`, `imageEnabled`, `audioEnabled`, media coverage counts,
  and the unaltered `sourceLevel` when the source has one. These numeric labels
  must not be silently equated with language L0–L5 or reading R0–R5.
- Empty `goalIds` and `worldId: null` await an explicit curriculum mapping.

## Source identities and entry

| app | activity IDs | Entry | Evidence boundary |
| --- | --- | --- | --- |
| `picture-quest` | `picture-quest:topic:<topicId>` | `/library/games/picture-quest/topics?topic=<id>` opens the unlocked native world entrance | `written-match`; no oral-production claim |
| `letter-catcher` | `letter-catcher:topic:<canonical-key>` | `?category=<canonical-name-or-key>` starts the entire unlocked topic | `letter-choice`; no complete-word reading claim |
| `sentence-builder` | `sentence-builder:course:main` | Native next introduction/question; only the source server selects it | `constrained-sentence`; current English prompt is not an Arabic listening probe |
| `huroof` | `huroof:course:main` | Native challenge/explore mode | `spelling-response` or `exploration` |
| `scrabble` | `scrabble:course:main` | Native board selector | `crossword-construction` |
| `stories` | `stories:story:<id>` | Published story slug in its existing reader | `story-completion`, not comprehension |
| `scenes` | `scenes:scene:<id>` | Existing scene route | `teacher-reviewed-expression`, modality retained |
| `discover-objects` | `discover-objects:course:main` | Native scene sequence | `multistep-completion`, not independent skill mastery |
| `vowel-balloon` | `vowel-balloon:course:main` | Native game entry | `vowel-choice` |
| `word-scramble` | `word-scramble:course:main` | Native game entry | `letter-arrangement` |
| `word-smash` | `word-smash:course:main` | Native game entry | `syllable-choice` |
| `word-image-match` | `word-image-match:course:main` | Native game entry | `written-match` |
| `word-wheel` | `word-wheel:course:main` | Native wheel selector | `constrained-word-construction` |

For Letter Catcher, `source.itemId` is its stable key and `source.category` the
canonical Arabic category. `source.itemIds` contains the current full-topic word
IDs. For Picture Quest it contains stages 1–3 only: stage 4 remains reserved and
is not exposed as a practice target. Native world/stage locks remain authoritative.
Directed entry does not accept word subsets or stage overrides. Each entry query
is consumed once, preserving other query parameters, the hash and router state.

Private teacher-assigned scenes are omitted by this general content catalog;
their membership-aware route remains authoritative. Published general scenes are
filtered for scheduling and the grade band when the caller supplies `options.grade`.

## Inventory observed on 2026-12-09

These are audit observations, not hardcoded curriculum counts or readiness claims.
The code rereads current content and teacher changes.

- Picture Quest: 20 worlds, each with 30 regular words and 3 reserved words;
  660 active curriculum rows with images. Only 4 rows had recorded noun audio
  and none had prompt audio in the inspected bank.
- Letter Catcher: 500 active words across 21 canonical categories, all with
  images; 256 had stored audio URLs. Other rows can still be valid visual-letter
  tasks, but must not be advertised as recorded oral lessons.
- Sentence Builder: 13 enabled linked questions, 4 units, 3 introductions;
  6 historical disabled questions retained by the source.
- Huroof: 28 letters, 24 saved images, 28 letter recordings and 28 sentence
  recordings; no saved riddle recordings. With no settings row, the existing
  default is the spelling/riddle challenge, not an open beginner letter drill.
- Scrabble: 36 enabled boards over 12 themes and 3 source levels.
- Stories: 8 published stories; the current page-audio arrays have 4, 6, 6, 6,
  12, 8, 6 and 7 positions. Those counts alone do not prove complete audio QA.
- General expression scenes: one active scene, with image, recorded prompt,
  and write/speak/photo modes.
- Other source tables: 1 vowel item, 83 word-scramble items, 29 syllable items,
  4 word-image pairs, 26 active wheel configurations and 54 word-card rows.

Technical media availability means a stored enabled URL, not a new listening
review. No source age, school grade or game level is treated as an L/R placement.

## Trusted result adapters

PQ topics: read `picture-quest-word-bank-v1:progress:<child>:<epoch>` directly;
`readBankCatalog` is not a read-only helper because it normalizes saved progress.
Independent events require the exact current word, correct choice, no assistance
or timeout, and a trusted source event. Compare new event IDs with the launch
baseline. Do not use the classic Picture Quest summary for its topic version.

Letter Catcher: verified rounds are child-scoped, `preview=false`, with current
word/missing-letter matches. A solved first unhinted response requires
`done && right && wrong===0 && hints===0 && status==='solved'`. An old topic score
or launch is insufficient. Keep already credited observations idempotent.

Sentence Builder: read `sentence-builder:progress:<child>:<epoch>`. Keep
`questionId`, content stamp, `independent`, review flags and event ID. The shared
`sentence-learning.js` already separates vocabulary meaning, letter choice and
sentence construction; reuse that meaning instead of calling every result
listening/speaking mastery.
