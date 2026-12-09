// Browser regression: nomination voting is read-only after close; ceremony-date poll remains independent.
// Uses external puppeteer-core@24.31.0 + @sparticuz/chromium@143.0.4 via NODE_PATH.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),p=require('puppeteer-core'),C=require('@sparticuz/chromium');
const app=fs.readFileSync('app.js','utf8'),data=fs.readFileSync('data.js','utf8'),index=fs.readFileSync('index.html','utf8'),schema=fs.readFileSync('supabase/schema.sql','utf8'),migration=fs.readFileSync('supabase/migrations/20261109_close_nomination_ballot_keep_event_poll.sql','utf8'),ceremonyMigration=fs.readFileSync('supabase/migrations/20261203165838_close_event_poll_set_ceremony_19_msk.sql','utf8'),scheduleMigration=fs.readFileSync('supabase/migrations/20261207175825_set_ceremony_dec_11_20_msk_hide_poll_snapshot.sql','utf8');
assert.match(index,/id="countdown-days-label">дней<\/small>/);
assert.match(index,/id="countdown-hours-label">часов<\/small>/);
assert.match(index,/app\.js\?v=142/);
assert.match(index,/data\.js\?v=52/);
assert.match(data,/пятницу, 11 декабря 2026 года, в 20:00 по московскому времени/);
assert.match(index,/ОПРОС<\/div><h2>Когда тебе удобнее<br>посетить <em>премию\?<\/em><\/h2><p>Помоги выбрать день для главного вечера сообщества\.<\/p>/);
assert.match(index,/id="countdown-status">Получаем дату премии…/);
assert.match(app,/formatCeremonyLabel\(publicEventPollWinner\?\.target\)/);
assert.match(app,/formatCeremonyCountdownLabel\(poll\.target\)/);
assert.match(app,/status\.textContent=officialDate\|\|'Дата премии уточняется'/);
assert.doesNotMatch(app,/Итоги нового опроса/);
assert.doesNotMatch(app,/pollResults/);
assert.doesNotMatch(data,/Результаты предыдущего опроса сохранены/);
const publicPollFunction=schema.match(/create or replace function public\.get_event_poll_winner\(\)[\s\S]*?end \$\$;/i)?.[0];
assert.ok(publicPollFunction,'Public ceremony schedule RPC exists');
assert.doesNotMatch(publicPollFunction,/poll_results/i);
assert.match(scheduleMigration,/2026-12-11 20:00:00\+03/);
assert.match(scheduleMigration,/update public\.flare_ceremony_settings/i);
assert.doesNotMatch(scheduleMigration,/delete\s+from public\.flare_event_choices/i);
assert.doesNotMatch(scheduleMigration,/selected_choice_id\s*=/i);
assert.doesNotMatch(scheduleMigration,/poll_results\s*=/i);
assert.match(app,/unitLabels\.days\.textContent=countForm\(dayCount,'день','дня','дней'\)/);
assert.match(app,/unitLabels\.hours\.textContent=countForm\(hourCount,'час','часа','часов'\)/);
assert.match(app,/unitLabels\.minutes\.textContent=countForm\(minuteCount,'минута','минуты','минут'\)/);
assert.match(app,/const closing=new Date\('2026-10-23T00:00:00Z'\)/);
assert.match(schema,/select now\(\) >= timestamptz '2026-10-23 00:00:00\+00'/);
assert.match(schema,/if flare_closed\(\) then raise exception 'Голосование завершено\. Голоса больше нельзя изменить\.'/);
assert.match(schema,/if flare_event_poll_closed\(\) then raise exception 'Опрос даты премии закрыт\.'/);
assert.match(migration,/interval '2 days'/);
assert.match(schema,/2026-12-05 19:00:00\+03/);
assert.match(ceremonyMigration,/poll_closed = true/);
assert.match(ceremonyMigration,/2026-12-05 19:00:00\+03/);
assert.match(ceremonyMigration,/postpone-next-week/);
assert.match(app,/2026-12-05T19:00:00\+03:00/);
assert.match(app,/result\?\.target_at\?Date\.parse\(result\.target_at\)/);
assert.match(app,/data-event-choice="\$\{id\}" \$\{pollClosed\?'disabled':''\}/);
assert.match(app,/if\(!state\.session\|\|!state\.eventChoice\|\|isEventPollClosed\(\)/);

(async()=>{
 const dir=path.dirname(require.resolve('@sparticuz/chromium'));
 await require(path.join(dir,'lambdafs.cjs')).inflate(path.join(dir,'../../bin/al2023.tar.br'));
 require(path.join(dir,'helper.cjs')).setupLambdaEnvironment('/tmp/al2023/lib');
 const browser=await p.launch({executablePath:await C.executablePath(),args:C.args,headless:true});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);
  page.on('request',r=>{
   const u=new URL(r.url());
   if(u.origin==='http://flare.test'){
    try{
     const f=path.join(process.cwd(),u.pathname==='/'?'index.html':u.pathname),ext=path.extname(f);
     return r.respond({status:200,contentType:({'.html':'text/html','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'})[ext]||'application/octet-stream',body:fs.readFileSync(f)});
    }catch{return r.respond({status:404,body:''})}
   }
   r.abort();
  });
  await page.goto('http://flare.test/',{waitUntil:'load'});
  const result=await page.evaluate(async()=>{
   const calls=[];
   rpc=async(name,args={})=>{
    calls.push({name,args});
    if(name==='get_event_poll_winner')return {closed:false,choice_ids:['dec-5'],closes_at:'2099-12-02T19:00:00+03:00',target_at:'2026-12-11T20:00:00+03:00',poll_results:{'dec-4':4,'dec-5':5,'dec-6':1}};
    if(name==='save_event_choice')return {ok:true,event_poll_closed:false,event_results:{total:11,counts:{'dec-4':6,'dec-5':4,'dec-6':1}}};
    if(name==='get_my_ballot')return {votes:{},event_choice:'dec-4',event_results:{total:11,counts:{'dec-4':7,'dec-5':3,'dec-6':1}}};
    return {};
   };
   state.session={nickname:'Maronnix',token:'mock-token',is_test_account:false};
   const nomination=nominations.find(n=>n.id==='flare-king'),choice=nomination.nominees.find(n=>n.name==='Akirakume');
   state.votes={[nomination.id]:choice.id};
   publicEventPollWinnerResolved=false;publicEventPollWinner=null;publicEventPollWinnerRequest=null;
   await loadPublicEventPollWinner({force:true});
   const countdownTarget=publicEventPollWinner.target.toISOString(),countdownDateLabel=formatCeremonyCountdownLabel(publicEventPollWinner.target);
   const closed=isClosed();
   renderNominations({fromHistory:true});
   const tile=document.querySelector('[data-open-nomination="flare-king"]');
   showNomination('flare-king',{fromHistory:true});
   const selected=document.querySelector(`[data-nominee="${choice.id}"]`);
   const ballotView={
    ballotClosed:closed,
    categoryTileEnabled:tile&&!tile.disabled,
    savedChoiceHighlighted:selected?.classList.contains('saved'),
    savedChoiceDisabled:selected?.disabled,
    voteActionDisabled:document.querySelector('#cast-vote')?.disabled,
    readOnlyMessage:document.querySelector('.vote-message')?.textContent.includes('только для просмотра')
   };
   state.eventSaved='dec-4';state.eventChoice='dec-4';state.eventResults={total:11,counts:{'dec-4':7,'dec-5':3,'dec-6':1}};
   renderEventOptions();
   const pollEnabledBefore=[...document.querySelectorAll('[data-event-choice]')].every(button=>!button.disabled);
   state.eventChoice='dec-5';state.eventChoiceRevision++;
   await saveEvent();
   await loadPublicEventPollWinner({force:true});
   const pollSaved=state.eventSaved==='dec-5'&&calls.some(call=>call.name==='save_event_choice'&&call.args.p_choice_id==='dec-5');
   publicEventPollWinner={...publicEventPollWinner,closed:true,choiceIds:['dec-5'],target:new Date('2026-12-11T20:00:00+03:00'),pollResults:{'dec-4':4,'dec-5':5,'dec-6':1,'postpone-next-week':1}};renderEventOptions();
   const pollDisabledAfter=[...document.querySelectorAll('[data-event-choice]')].every(button=>button.disabled),pollEyebrow=document.querySelector('.poll-copy .eyebrow').textContent,pollHeading=document.querySelector('.poll-copy h2').innerText,pollSummary=document.querySelector('.poll-copy p').textContent,pollStatus=document.querySelector('#event-poll-status').textContent;
   const countdownDeclensions=[0,1,2,4,5,11,21,22,25].map(n=>[n,countForm(n,'день','дня','дней'),countForm(n,'час','часа','часов'),countForm(n,'минута','минуты','минут')]);
   return {ballotView,pollEnabledBefore,pollSaved,pollDisabledAfter,countdownTarget,countdownDateLabel,pollEyebrow,pollHeading,pollSummary,pollStatus,countdownDeclensions};
  });
  assert.deepEqual(result.ballotView,{ballotClosed:true,categoryTileEnabled:true,savedChoiceHighlighted:true,savedChoiceDisabled:true,voteActionDisabled:true,readOnlyMessage:true});
  assert.equal(result.pollEnabledBefore,true);
  assert.equal(result.pollSaved,true);
  assert.equal(result.pollDisabledAfter,true);
  assert.equal(result.countdownTarget,'2026-12-11T17:00:00.000Z');
  assert.equal(result.countdownDateLabel,'11 декабря 2026 года - 20:00 МСК');
  assert.equal(result.pollEyebrow,'ОПРОС');
  assert.equal(result.pollHeading,'Когда тебе удобнее\nпосетить премию?');
  assert.equal(result.pollSummary,'Помоги выбрать день для главного вечера сообщества.');
  assert.equal(result.pollStatus,'Дата церемонии: пятница, 11 декабря 2026 года · 20:00 МСК.');
  assert.deepEqual(result.countdownDeclensions,[[0,'дней','часов','минут'],[1,'день','час','минута'],[2,'дня','часа','минуты'],[4,'дня','часа','минуты'],[5,'дней','часов','минут'],[11,'дней','часов','минут'],[21,'день','час','минута'],[22,'дня','часа','минуты'],[25,'дней','часов','минут']]);
  assert.deepEqual(errors,[]);
  console.log('PASS: read-only closed ballot, restored pre-results poll copy, fixed 11 December 2026 20:00 MSK ceremony countdown, and preserved vote data.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
