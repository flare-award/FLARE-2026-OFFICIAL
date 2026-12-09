-- Include every registered participant, even if they have never played BOING! or have zero score.
CREATE OR REPLACE FUNCTION public.get_boing_leaders(p_token text, p_sort text DEFAULT 'score')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_account uuid := public.flare_session_account(p_token);
  v_leaders jsonb;
BEGIN
  PERFORM public.flare_assert_account_access(v_account);
  IF p_sort NOT IN ('score', 'coins') THEN
    RAISE EXCEPTION 'Неизвестная сортировка.';
  END IF;

  WITH players AS (
    SELECT
      a.nickname,
      coalesce(p.bob_name, 'BOB') AS bob_name,
      coalesce(public.flare_boing_streak_state(a.id), jsonb_build_object(
        'days', 0,
        'best', 0,
        'bonus', 0,
        'today_score', 0,
        'qualified_today', false,
        'goal', 1000,
        'timezone', 'Europe/Moscow',
        'day', public.flare_boing_day()
      )) AS streak,
      coalesce(p.best_score, 0) AS best_score,
      coalesce(p.coins, 0) AS coins,
      coalesce(p.total_clicks, 0) AS total_clicks
    FROM public.flare_accounts a
    LEFT JOIN public.flare_boing_profiles p ON p.account_id = a.id
    WHERE NOT a.is_test_account
      AND a.nickname <> 'FLARE_TESTER'
  ), ranked AS (
    SELECT *, row_number() OVER (
      ORDER BY
        CASE WHEN p_sort = 'coins' THEN coins ELSE best_score END DESC,
        CASE WHEN p_sort = 'coins' THEN best_score ELSE coins END DESC,
        nickname
    ) AS rank
    FROM players
  )
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'rank', rank,
      'nickname', nickname,
      'bob_name', bob_name,
      'streak', streak,
      'best_score', best_score,
      'coins', coins,
      'total_clicks', total_clicks
    ) ORDER BY rank
  ), '[]'::jsonb)
  INTO v_leaders
  FROM ranked;

  RETURN jsonb_build_object('sort', p_sort, 'leaders', v_leaders);
END
$$;
