-- Publish the official ceremony date without exposing the newer poll snapshot.
-- Keep selected_choice_id, the new snapshot, and original flare_event_choices intact.
UPDATE public.flare_ceremony_settings
SET ceremony_at = timestamptz '2026-12-11 20:00:00+03',
    updated_at = now()
WHERE singleton;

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
BEGIN
  SELECT selected_choice_id, ceremony_at
  INTO v_selected_choice, v_target_at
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
    'target_at', v_target_at
  );
END
$$;
