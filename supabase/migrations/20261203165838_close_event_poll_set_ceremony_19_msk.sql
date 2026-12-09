-- Freeze the new poll result and ceremony time without modifying historical event-choice rows.
-- The old poll remains intact in public.flare_event_choices and stays visible as archived responses.

CREATE TABLE IF NOT EXISTS public.flare_ceremony_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  poll_closed boolean NOT NULL DEFAULT false,
  poll_closed_at timestamptz,
  selected_choice_id text CHECK (selected_choice_id IN ('dec-4', 'dec-5', 'dec-6')),
  ceremony_at timestamptz,
  poll_results jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((selected_choice_id IS NULL) = (ceremony_at IS NULL))
);

INSERT INTO public.flare_ceremony_settings(singleton)
VALUES (true)
ON CONFLICT (singleton) DO NOTHING;

REVOKE ALL ON public.flare_ceremony_settings FROM anon, authenticated;
ALTER TABLE public.flare_ceremony_settings ENABLE ROW LEVEL SECURITY;

UPDATE public.flare_ceremony_settings
SET poll_closed = true,
    poll_closed_at = COALESCE(poll_closed_at, now()),
    selected_choice_id = 'dec-5',
    ceremony_at = timestamptz '2026-12-05 19:00:00+03',
    poll_results = jsonb_build_object(
      'dec-4', 4,
      'dec-5', 5,
      'dec-6', 1,
      'postpone-next-week', 1
    ),
    updated_at = now()
WHERE singleton;

CREATE OR REPLACE FUNCTION public.flare_event_poll_closes_at()
RETURNS timestamptz
LANGUAGE sql
STABLE
AS $$
  WITH manual_close AS (
    SELECT poll_closed_at
    FROM public.flare_ceremony_settings
    WHERE singleton AND poll_closed AND poll_closed_at IS NOT NULL
  ), tallies AS (
    SELECT choice_id, COUNT(*)::integer AS vote_count
    FROM public.flare_event_choices
    GROUP BY choice_id
  ), leaders AS (
    SELECT choice_id
    FROM tallies
    WHERE vote_count = (SELECT MAX(vote_count) FROM tallies)
  )
  SELECT COALESCE(
    (SELECT poll_closed_at FROM manual_close),
    (SELECT MIN(CASE choice_id
      WHEN 'dec-4' THEN timestamptz '2026-12-04 19:00:00+03'
      WHEN 'dec-5' THEN timestamptz '2026-12-05 19:00:00+03'
      WHEN 'dec-6' THEN timestamptz '2026-12-06 19:00:00+03'
    END) - interval '2 days' FROM leaders)
  )
$$;

CREATE OR REPLACE FUNCTION public.flare_event_poll_closed()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.flare_ceremony_settings WHERE singleton AND poll_closed
  ) OR COALESCE(now() >= public.flare_event_poll_closes_at(), false)
$$;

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
  v_poll_results jsonb;
BEGIN
  SELECT selected_choice_id, ceremony_at, poll_results
  INTO v_selected_choice, v_target_at, v_poll_results
  FROM public.flare_ceremony_settings
  WHERE singleton;

  IF v_selected_choice IS NOT NULL THEN
    v_choice_ids := jsonb_build_array(v_selected_choice);
  ELSE
    WITH tallies AS (
      SELECT choice_id, COUNT(*)::integer AS vote_count
      FROM public.flare_event_choices
      GROUP BY choice_id
    ), leaders AS (
      SELECT choice_id
      FROM tallies
      WHERE vote_count = (SELECT MAX(vote_count) FROM tallies)
    )
    SELECT COALESCE(jsonb_agg(choice_id ORDER BY choice_id), '[]'::jsonb)
    INTO v_choice_ids
    FROM leaders;

    SELECT MIN(CASE picked.choice_id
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
    'poll_results', COALESCE(v_poll_results, '{}'::jsonb)
  );
END
$$;

REVOKE ALL ON FUNCTION public.flare_event_poll_closes_at() FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.flare_event_poll_closed() FROM public, anon, authenticated;
