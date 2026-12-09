const fs=require('node:fs'),assert=require('node:assert/strict');
const schema=fs.readFileSync('supabase/schema.sql','utf8');
const previousMigration=fs.readFileSync('supabase/migrations/20261206112958_delay_2026_winner_reveal_until_dec_7.sql','utf8');
const migration=fs.readFileSync('supabase/migrations/20261207172535_delay_2026_winner_reveal_until_dec_14.sql','utf8');

const winnersFunction=schema.match(/create or replace function public\.get_public_winners\(\)[\s\S]*?end \$\$;/i)?.[0];
const badgeFunction=schema.match(/create or replace function public\.flare_sync_profile_achievement_badges\(p_account uuid\)[\s\S]*?end \$\$;/i)?.[0];
assert.ok(winnersFunction,'Public winner RPC exists');
assert.ok(badgeFunction,'Winner-badge sync RPC exists');
assert.match(winnersFunction,/2026-12-14 00:00:00\+03/);
assert.match(badgeFunction,/2026-12-14 00:00:00\+03/);
assert.match(previousMigration,/2026-12-07 00:00:00\+03/);
assert.match(migration,/2026-12-14 00:00:00\+03/g);
assert.match(migration,/delete from public\.flare_account_badges[\s\S]*badge\.id like 'winner-%'/i);
assert.doesNotMatch(migration,/delete from public\.flare_badges/i);
console.log('PASS winners and 2026 winner badges stay hidden until 14 December; early badge assignments are removed without deleting badge definitions.');
