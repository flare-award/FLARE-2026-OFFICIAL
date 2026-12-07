-- Keep 2026 winners and their profile badges hidden until 14 December 2026, Moscow time.
-- Remove winner badge assignments that were exposed early; profile sync will grant them again after release.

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
  IF now() < timestamptz '2026-12-14 00:00:00+03' THEN
    RETURN jsonb_build_object('published', false, 'winners', '[]'::jsonb);
  END IF;

  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'nomination_id', n.id,
      'title', n.title,
      'category', n.category,
      'winners', coalesce(w.winners, '[]'::jsonb)
    )
    ORDER BY CASE n.category WHEN 'основная' THEN 0 ELSE 1 END, n.title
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

CREATE OR REPLACE FUNCTION public.flare_sync_profile_achievement_badges(p_account uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_upvotes integer;
  v_before integer;
  v_after integer;
BEGIN
  IF p_account IS NULL OR NOT EXISTS (SELECT 1 FROM public.flare_accounts WHERE id = p_account) THEN
    RETURN false;
  END IF;

  PERFORM public.flare_ensure_boing_profile(p_account);
  SELECT count(*)::integer INTO v_before FROM public.flare_account_badges WHERE account_id = p_account;
  SELECT count(*)::integer INTO v_upvotes
  FROM public.flare_profile_reputations r
  JOIN public.flare_accounts viewer ON viewer.id = r.viewer_id AND NOT viewer.is_test_account
  WHERE r.target_id = p_account AND r.value = 1;
  IF v_upvotes >= 5 THEN
    PERFORM public.flare_equip_profile_badge(p_account, 'community-favorite');
  END IF;

  IF now() >= timestamptz '2026-12-14 00:00:00+03' THEN
    PERFORM public.flare_equip_profile_badge(p_account, 'winner-' || o.nomination_id)
    FROM public.flare_options o
    WHERE o.kind = 'person'
      AND o.person_nickname = (SELECT nickname FROM public.flare_accounts WHERE id = p_account)
      AND EXISTS (SELECT 1 FROM public.flare_badges b WHERE b.id = 'winner-' || o.nomination_id)
      AND (
        SELECT count(*) FROM public.flare_votes v
        WHERE v.nomination_id = o.nomination_id AND v.option_id = o.id
      ) = (
        SELECT max(tally.vote_count)
        FROM (
          SELECT count(*)::integer AS vote_count
          FROM public.flare_votes
          WHERE nomination_id = o.nomination_id
          GROUP BY option_id
        ) tally
      );
  END IF;

  SELECT count(*)::integer INTO v_after FROM public.flare_account_badges WHERE account_id = p_account;
  RETURN v_after > v_before;
END
$$;

DELETE FROM public.flare_account_badges AS assigned
USING public.flare_badges AS badge
WHERE badge.id = assigned.badge_id
  AND badge.id LIKE 'winner-%';
