-- Read-only, server-only current-content check for the independent journey.
-- No learner records, grants, game progress, writes, triggers or RLS changes.
-- Fingerprint actual selected values, including deletes/toggles, rather than
-- timestamps which are not maintained by authoritative triggers on every table.
CREATE OR REPLACE FUNCTION public.self_learning_content_snapshot(known_fingerprint text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
  WITH current_content AS MATERIALIZED (
    SELECT pg_catalog.jsonb_build_object(
      'config', COALESCE((
        SELECT pg_catalog.jsonb_build_object('settings', g.settings->'settings', 'activities', g.settings->'activities')
        FROM public.game_settings AS g WHERE g.game_id = 'learning-journey:v1:config'
      ), '{}'::jsonb),
      'game_settings', COALESCE((
        SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(g) ORDER BY g.game_id)
        FROM (
          SELECT game_id, settings, updated_at FROM public.game_settings
          WHERE game_id IN ('picture-quest-word-bank-v1', 'picture-quest', 'sentence-builder', 'huroof')
        ) AS g
      ), '[]'::jsonb),
      'letter_catcher_words', COALESCE((
        SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(w) ORDER BY w.id)
        FROM (
          SELECT id, word, missing_letter, options, emoji, image_url, audio_url, category, topic, grade_level, is_active
          FROM public.letter_catcher_words ORDER BY id LIMIT 20001
        ) AS w
      ), '[]'::jsonb),
      'lc_category_meta', COALESCE((
        SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c) ORDER BY c.name)
        FROM (SELECT name, emoji, image_url FROM public.lc_category_meta ORDER BY name LIMIT 20001) AS c
      ), '[]'::jsonb),
      'huroof_letters', COALESCE((
        SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(h) ORDER BY h.idx)
        FROM (
          SELECT idx, name, word, emoji, sentence, riddle, answer, image_url, letter_audio_url,
                 sentence_audio_url, riddle_audio_url, accept, spell_rules
          FROM public.huroof_letters ORDER BY idx LIMIT 20001
        ) AS h
      ), '[]'::jsonb),
      'stories', COALESCE((
        SELECT pg_catalog.jsonb_agg(pg_catalog.to_jsonb(s) ORDER BY s.id)
        FROM (
          SELECT id, title, slug, level, length, cover_image_url, page_audio, status, content, updated_at
          FROM public.stories WHERE slug = 'where-is-the-red-ball' AND status = 'published'
        ) AS s
      ), '[]'::jsonb)
    ) AS snapshot
  ), fingerprinted AS MATERIALIZED (
    SELECT snapshot, pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(snapshot::text, 'UTF8')), 'hex') AS fingerprint
    FROM current_content
  )
  SELECT pg_catalog.jsonb_build_object(
    'fingerprint', fingerprint,
    'snapshot', CASE WHEN known_fingerprint = fingerprint THEN NULL ELSE snapshot END
  ) FROM fingerprinted;
$function$;

-- PostgreSQL functions otherwise receive EXECUTE for PUBLIC by default.
REVOKE ALL ON FUNCTION public.self_learning_content_snapshot(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.self_learning_content_snapshot(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.self_learning_content_snapshot(text) TO service_role;
COMMENT ON FUNCTION public.self_learning_content_snapshot(text) IS
  'Current self-learning source fingerprint and conditional snapshot; server-only, read-only, no learner data.';
NOTIFY pgrst, 'reload schema';
