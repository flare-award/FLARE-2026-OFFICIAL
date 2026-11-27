const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync('admin-results.js','utf8').split('function mountAdminResults(')[0],ctx);
vm.runInContext(fs.readFileSync('admin-charts.js','utf8').split('function mountAdminCharts(')[0],ctx);
const catalog=[
 {id:'king',title:'FLARE KING',category:'основная',nominees:['Maronnix','Akirakume','Dony_zq','Qusti','Awal'].map(name=>({name}))},
 {id:'squad',title:'КОМПАШКА ГОДА',category:'доп.',nominees:[{name:'Akirakume, Dony_zq, Nodben'},{name:'Eozik, Flourin, Maronnix'},{name:'Akirakume, Nodben, Rezo1n'}]},
];
const rows=[
 {nomination_title:'FLARE KING',option_name:'Maronnix',nickname:'Awal'},
 {nomination_title:'FLARE KING',option_name:'Maronnix',nickname:'Nodben'},
 {nomination_title:'FLARE KING',option_name:'Maronnix',nickname:'Rezo1n'},
 {nomination_title:'FLARE KING',option_name:'Dony_zq',nickname:'Akirakume'},
 {nomination_title:'FLARE KING',option_name:'Akirakume',nickname:'Qusti'},
 {nomination_title:'FLARE KING',option_name:'Dony_zq',nickname:'Flourin'},
 {nomination_title:'FLARE KING',option_name:'Unlisted choice',nickname:'Eozik'},
 {nomination_title:'КОМПАШКА ГОДА',option_name:'Eozik, Flourin, Maronnix',nickname:'Awal'},
 {nomination_title:'КОМПАШКА ГОДА',option_name:'Eozik, Flourin, Maronnix',nickname:'Nodben'},
 {nomination_title:'КОМПАШКА ГОДА',option_name:'Akirakume, Dony_zq, Nodben',nickname:'Maronnix'},
 // Keep the same duplicate-ballot guard as the read-only results model.
 {nomination_title:'FLARE KING',option_name:'Qusti',nickname:'Awal'},
];
const model=ctx.adminResultModel({votes:rows},catalog),king=model.nominations[0],squad=model.nominations[1];
const kingRows=ctx.adminChartRankings(model,king),squadRows=ctx.adminChartRankings(model,squad);
assert.deepEqual(kingRows.map(row=>[row.name,row.count,row.rank]),[
 ['Dony_zq',2,1],['Maronnix',2,1],['Akirakume',1,3],['Qusti',1,3],['Unlisted choice',1,3],['Awal',0,null],
]);
assert.deepEqual(squadRows.map(row=>[row.name,row.count,row.rank]),[
 ['Eozik, Flourin, Maronnix',2,1],['Akirakume, Dony_zq, Nodben',1,2],['Akirakume, Nodben, Rezo1n',0,null],
]);
assert.equal(kingRows.reduce((sum,row)=>sum+row.count,0),7);
assert.equal(model.votes.filter(vote=>vote.nomination.id==='king').length,7);
assert.equal(ctx.adminChartCountLabel(1),'голос');assert.equal(ctx.adminChartCountLabel(2),'голоса');assert.equal(ctx.adminChartCountLabel(5),'голосов');assert.equal(ctx.adminChartCountLabel(11),'голосов');assert.equal(ctx.adminChartCountLabel(21),'голос');assert.equal(ctx.adminChartCountLabel(24),'голоса');assert.equal(ctx.adminChartCountLabel(101),'голос');
assert.equal(ctx.adminChartCountLabel(1,['вариант','варианта','вариантов']),'вариант');
const malicious='<img src=x onerror="window.injected=true">';
const markup=ctx.adminChartMarkup({id:'king',title:'FLARE KING',category:'основная'},[{name:malicious,count:1,rank:1}],1);
assert(!markup.includes('<img'));assert(markup.includes('&lt;img'));assert(markup.includes('Скачать PNG'));assert(markup.includes('соотношение 4:3'));
const kingTopFive=ctx.adminChartTopFive(kingRows);assert.equal(kingRows.length,6);assert.equal(kingTopFive.length,5);assert.deepEqual(kingTopFive.map(row=>row.name),['Dony_zq','Maronnix','Akirakume','Qusti','Unlisted choice']);
const accessible=ctx.adminChartAccessibleLabel({title:'FLARE KING'},kingTopFive,7);assert(accessible.includes('7 голосов'));assert(accessible.includes('Топ-5'));assert(!accessible.includes('6 вариантов'));
assert.equal(ctx.adminChartEscape('"&<>\''),'&quot;&amp;&lt;&gt;&#39;');
console.log('PASS descending full rankings, top-five cutoff, alphabetical ties, zero-vote candidates, unlisted options, duplicate-vote guard, Russian counts, accessible labels, 4:3 download markup and XSS escaping');
