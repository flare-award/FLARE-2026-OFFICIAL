const fs=require('node:fs'),assert=require('node:assert/strict');
const expectedIds=[
 'flare-king','game-of-year','multigaming','best-cs','best-rematch','conflict-of-year',
 'meme-of-year','breakthrough','clip-of-year','vibe-of-year','scam-of-year','event-of-year',
 'squad-of-year','style-of-year','sos-of-year','aura-of-year','chatter-of-year','shame-of-year'
];
const sources=[
 ['schema',fs.readFileSync('supabase/schema.sql','utf8')],
 ['migration',fs.readFileSync('supabase/migrations/20261213094034_set_2026_archive_nomination_order.sql','utf8')]
];
for(const [label,source] of sources){
 const fn=source.match(/create or replace function public\.get_public_winners\(\)[\s\S]*?end\s+\$\$;/i)?.[0];
 assert.ok(fn,`${label}: public winner RPC exists`);
 const positions=[...fn.matchAll(/when\s+'([^']+)'\s+then\s+(\d+)/gi)].map(([,id,position])=>[id,Number(position)]);
 assert.deepEqual(positions.map(([id])=>id),expectedIds,`${label}: nominations are in the requested order`);
 assert.deepEqual(positions.map(([,position])=>position),expectedIds.map((_,index)=>index+1),`${label}: positions are contiguous from 1 to 18`);
}
console.log('PASS: all 18 2026 archive nominations follow the requested order in the schema and migration.');
