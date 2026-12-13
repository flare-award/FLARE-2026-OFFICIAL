-- Store only validated YouTube video IDs for the ceremony recording.
ALTER TABLE public.flare_ceremony_settings
  ADD COLUMN IF NOT EXISTS ceremony_video_id text
  CHECK (ceremony_video_id IS NULL OR ceremony_video_id ~ '^[A-Za-z0-9_-]{11}$');

CREATE OR REPLACE FUNCTION public.get_event_poll_winner()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_choice_ids jsonb;
  v_selected_choice text;
  v_closed boolean;
  v_closes_at timestamptz;
  v_target_at timestamptz;
  v_video_id text;
BEGIN
  SELECT selected_choice_id, ceremony_at, ceremony_video_id
  INTO v_selected_choice, v_target_at, v_video_id
  FROM public.flare_ceremony_settings
  WHERE singleton;

  IF v_selected_choice IS NOT NULL THEN
    v_choice_ids := jsonb_build_array(v_selected_choice);
  ELSE
    WITH tallies AS (
      SELECT choice_id, count(*)::integer AS vote_count
      FROM public.flare_event_choices
      GROUP BY choice_id
    ), leaders AS (
      SELECT choice_id
      FROM tallies
      WHERE vote_count = (SELECT max(vote_count) FROM tallies)
    )
    SELECT coalesce(jsonb_agg(choice_id ORDER BY choice_id), '[]'::jsonb)
    INTO v_choice_ids
    FROM leaders;

    SELECT min(CASE picked.choice_id
      WHEN 'dec-4' THEN timestamptz '2026-12-04 19:00:00+03'
      WHEN 'dec-5' THEN timestamptz '2026-12-05 19:00:00+03'
      WHEN 'dec-6' THEN timestamptz '2026-12-06 19:00:00+03'
    END)
    INTO v_target_at
    FROM jsonb_array_elements_text(v_choice_ids) AS picked(choice_id);
  END IF;

  v_closed := public.flare_event_poll_closed();
  v_closes_at := public.flare_event_poll_closes_at();

  RETURN jsonb_build_object(
    'closed', v_closed,
    'choice_ids', v_choice_ids,
    'closes_at', v_closes_at,
    'target_at', v_target_at,
    'ceremony_video_id', v_video_id
  );
END
$$;

CREATE OR REPLACE FUNCTION public.admin_update_ceremony_video(p_token text, p_video_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_account uuid := public.flare_session_account(p_token);
  v_video_id text := nullif(trim(coalesce(p_video_id, '')), '');
  v_saved_video_id text;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.flare_accounts
    WHERE id = v_account AND nickname = 'Maronnix'
  ) THEN
    RAISE EXCEPTION 'Нет доступа к панели организатора.';
  END IF;

  IF v_video_id IS NOT NULL AND v_video_id !~ '^[A-Za-z0-9_-]{11}$' THEN
    RAISE EXCEPTION 'Укажи корректную ссылку на видео YouTube.';
  END IF;

  UPDATE public.flare_ceremony_settings
  SET ceremony_video_id = v_video_id, updated_at = now()
  WHERE singleton
  RETURNING ceremony_video_id INTO v_saved_video_id;

  RETURN jsonb_build_object('ceremony_video_id', v_saved_video_id);
END
$$;

REVOKE ALL ON FUNCTION public.admin_update_ceremony_video(text, text) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_ceremony_video(text, text) TO anon;
NOTIFY pgrst, 'reload schema';
