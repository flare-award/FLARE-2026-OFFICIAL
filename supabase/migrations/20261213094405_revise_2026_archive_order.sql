-- Reorder the already-public 2026 winner archive to the updated requested sequence.
CREATE OR REPLACE FUNCTION public.get_public_winners()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_winners jsonb;
BEGIN
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'nomination_id', n.id,
      'title', n.title,
      'category', n.category,
      'winners', coalesce(w.winners, '[]'::jsonb)
    )
    ORDER BY CASE n.id
      WHEN 'flare-king' THEN 1
      WHEN 'game-of-year' THEN 2
      WHEN 'best-cs' THEN 3
      WHEN 'best-rematch' THEN 4
      WHEN 'multigaming' THEN 5
      WHEN 'meme-of-year' THEN 6
      WHEN 'conflict-of-year' THEN 7
      WHEN 'breakthrough' THEN 8
      WHEN 'clip-of-year' THEN 9
      WHEN 'vibe-of-year' THEN 10
      WHEN 'scam-of-year' THEN 11
      WHEN 'event-of-year' THEN 12
      WHEN 'squad-of-year' THEN 13
      WHEN 'sos-of-year' THEN 14
      WHEN 'style-of-year' THEN 15
      WHEN 'aura-of-year' THEN 16
      WHEN 'chatter-of-year' THEN 17
      WHEN 'shame-of-year' THEN 18
      ELSE 99
    END, n.title
  ), '[]'::jsonb)
  INTO v_winners
  FROM public.flare_nominations n
  LEFT JOIN LATERAL (
    SELECT jsonb_agg(
      jsonb_build_object('id', ranked.id, 'name', ranked.name, 'kind', ranked.kind, 'votes', ranked.vote_count)
      ORDER BY ranked.name
    ) AS winners
    FROM (
      SELECT o.id, o.name, o.kind, count(v.account_id)::integer AS vote_count
      FROM public.flare_options o
      LEFT JOIN public.flare_votes v ON v.nomination_id = o.nomination_id AND v.option_id = o.id
      WHERE o.nomination_id = n.id
      GROUP BY o.id, o.name, o.kind
    ) ranked
    WHERE ranked.vote_count = (
      SELECT max(tally.vote_count)
      FROM (
        SELECT count(*)::integer AS vote_count
        FROM public.flare_votes
        WHERE nomination_id = n.id
        GROUP BY option_id
      ) tally
    )
  ) w ON true;

  RETURN jsonb_build_object('published', true, 'winners', v_winners);
END
$$;
