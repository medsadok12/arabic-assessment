-- Nature topic content rollout, approved by Mohamed on 2026-12-08.
-- Apply before deploying readers that select is_active. This does not change
-- existing RLS/policies/grants, delete word/media rows, or touch any points.
ALTER TABLE public.letter_catcher_words
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.letter_catcher_words.is_active IS
  'Retain withdrawn vocabulary and media for historical rounds; false excludes the word from new live play and previews.';
