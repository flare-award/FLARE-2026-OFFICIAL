const fs=require('node:fs'),assert=require('node:assert/strict');
const schema=fs.readFileSync('supabase/schema.sql','utf8');
const migration=fs.readFileSync('supabase/migrations/20261206114549_show_all_members_in_boing_leaderboard.sql','utf8');
const definitions=[...schema.matchAll(/create or replace function public\.get_boing_leaders\([\s\S]*?\nend \$\$;/gi)].map(match=>match[0]);
const latest=definitions.at(-1);
assert.ok(latest,'Final get_boing_leaders RPC exists in the schema');
for(const sql of [latest,migration]){
  assert.match(sql,/from public\.flare_accounts a\s+left join public\.flare_boing_profiles p/i);
  assert.match(sql,/coalesce\(p\.best_score,\s*0\)/i);
  assert.match(sql,/coalesce\(p\.coins,\s*0\)/i);
  assert.match(sql,/coalesce\(p\.total_clicks,\s*0\)/i);
  assert.match(sql,/coalesce\(public\.flare_boing_streak_state\(a\.id\),\s*jsonb_build_object/i);
  assert.match(sql,/not a\.is_test_account/i);
  assert.doesNotMatch(sql,/p\.total_clicks\s*>\s*0/i);
  assert.doesNotMatch(sql,/limit\s+50/i);
}
console.log('PASS BOING! leaderboard includes every non-test account, defaults missing profiles/scores to zero, and has no top-50 cutoff.');
