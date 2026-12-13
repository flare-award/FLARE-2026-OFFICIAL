// Browser regression: the finished-ceremony block, safe YouTube embedding, and organizer video setting.
// Uses external puppeteer-core@24.31.0 + @sparticuz/chromium@143.0.4 via NODE_PATH.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),p=require('puppeteer-core'),C=require('@sparticuz/chromium');

(async()=>{
 const dir=path.dirname(require.resolve('@sparticuz/chromium'));
 await require(path.join(dir,'lambdafs.cjs')).inflate(path.join(dir,'../../bin/al2023.tar.br'));
 require(path.join(dir,'helper.cjs')).setupLambdaEnvironment('/tmp/al2023/lib');
 const browser=await p.launch({executablePath:await C.executablePath(),args:C.args,headless:true});
 try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request',request=>{
   const url=new URL(request.url());
   if(url.origin==='http://flare.test'){
    try{
     const file=path.join(process.cwd(),url.pathname==='/'?'index.html':url.pathname),ext=path.extname(file);
     return request.respond({status:200,contentType:({'.html':'text/html','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'})[ext]||'application/octet-stream',body:fs.readFileSync(file)});
    }catch{return request.respond({status:404,body:''})}
   }
   request.abort();
  });
  await page.goto('http://flare.test/',{waitUntil:'load'});
  await page.waitForSelector('#ceremony-video-status');

  const emptyState=await page.evaluate(()=>({
   text:document.querySelector('#ceremony-video-status strong').textContent.trim(),
   playerHidden:document.querySelector('#ceremony-video-player').hidden,
   countdown:document.querySelector('.countdown-values')
  }));
  assert.equal(emptyState.text,'Видео выйдет скоро');
  assert.equal(emptyState.playerHidden,true);
  assert.equal(emptyState.countdown,null);

  await page.evaluate(async()=>{
   if(publicEventPollWinnerRequest)await publicEventPollWinnerRequest.catch(()=>{});
   window.rpcCalls=[];window.videoFixtureId=null;window.failCeremonySave=false;
   rpc=async(name,args={})=>{
    rpcCalls.push({name,args});
    if(name==='get_event_poll_winner')return {closed:true,choice_ids:['dec-5'],closes_at:null,target_at:'2026-12-11T20:00:00+03:00',ceremony_video_id:videoFixtureId};
    if(name==='admin_summary')return {votes:[],event_preferences:[],accounts_closed:false,statistics:{registered_nicknames:[],voted_nicknames:[],not_voted_nicknames:[],partially_voted_nicknames:[],registered_count:0,voted_count:0,total_votes:0,total_nominations:nominations.length},test_ballot:{exists:false,submitted:false,votes:[],event_choice:null}};
    if(name==='get_video_options')return [];
    if(name==='admin_get_member_socials')return [];
    if(name==='admin_update_ceremony_video'){
     if(failCeremonySave)throw Error('Тестовая ошибка сохранения');
     return {ceremony_video_id:args.p_video_id};
    }
    throw Error('Unexpected RPC '+name);
   };
   publicEventPollWinnerResolved=false;publicEventPollWinner=null;publicEventPollWinnerRequest=null;
   await initCeremonyVideo();
  });
  assert.equal(await page.$eval('#ceremony-video-status strong',element=>element.textContent.trim()),'Видео выйдет скоро');
  const ids=await page.evaluate(()=>[
   youtubeVideoIdFromUrl('https://www.youtube.com/watch?v=abcDEF123_-&t=42'),
   youtubeVideoIdFromUrl('https://youtu.be/abcDEF123_-?si=share'),
   youtubeVideoIdFromUrl('https://www.youtube.com/shorts/abcDEF123_-'),
   youtubeVideoIdFromUrl('https://www.youtube-nocookie.com/embed/abcDEF123_-'),
   youtubeVideoIdFromUrl('https://youtube.com.evil.test/watch?v=abcDEF123_-'),
   youtubeVideoIdFromUrl('javascript:alert(1)'),
   youtubeVideoIdFromUrl('https://youtube.com/watch?v=short')
  ]);
  assert.deepEqual(ids,['abcDEF123_-','abcDEF123_-','abcDEF123_-','abcDEF123_-',null,null,null]);

  await page.evaluate(async()=>{videoFixtureId='abcDEF123_-';publicEventPollWinnerResolved=false;publicEventPollWinner=null;publicEventPollWinnerRequest=null;await initCeremonyVideo()});
  const embedded=await page.evaluate(()=>({
   state:document.querySelector('#ceremony-video').dataset.state,
   placeholderHidden:document.querySelector('#ceremony-video-status').hidden,
   playerHidden:document.querySelector('#ceremony-video-player').hidden,
   src:document.querySelector('#ceremony-video-player iframe')?.src,
   title:document.querySelector('#ceremony-video-player iframe')?.title
  }));
  assert.deepEqual(embedded,{state:'video',placeholderHidden:true,playerHidden:false,src:'https://www.youtube-nocookie.com/embed/abcDEF123_-',title:'Видео церемонии FLARE 2026'});
  assert.equal(await page.$eval('#ceremony-video-player iframe',frame=>frame.hasAttribute('allowfullscreen')),true);
  await page.evaluate(async()=>{videoFixtureId=null;publicEventPollWinnerResolved=false;publicEventPollWinner=null;publicEventPollWinnerRequest=null;await initCeremonyVideo()});
  assert.equal(await page.$eval('#ceremony-video-status strong',element=>element.textContent.trim()),'Видео выйдет скоро');
  assert.equal(await page.$('#ceremony-video-player iframe'),null);

  await page.evaluate(async()=>{state.session={nickname:'Maronnix',token:'mock-admin-token',is_test_account:false};await showAdmin()});
  await page.waitForSelector('#admin-panel-design');
  await page.click('#admin-tab-design');
  await page.click('#design-tab-videos');
  assert.equal(await page.$eval('#admin-ceremony-video-url',input=>input.value),'');
  assert.equal(await page.$eval('#admin-ceremony-video-save',button=>button.disabled),true);
  await page.$eval('#admin-ceremony-video-url',input=>{input.value='https://example.test/not-youtube';input.dispatchEvent(new Event('input',{bubbles:true}))});
  assert.equal(await page.$eval('#admin-ceremony-video-save',button=>button.disabled),false);
  await page.click('#admin-ceremony-video-save');
  assert.match(await page.$eval('#admin-ceremony-video-feedback',element=>element.textContent),/корректную ссылку на видео YouTube/);
  assert.equal(await page.evaluate(()=>rpcCalls.filter(call=>call.name==='admin_update_ceremony_video').length),0);

  await page.$eval('#admin-ceremony-video-url',input=>{input.value='https://www.youtube.com/watch?v=abcDEF123_-&t=15';input.dispatchEvent(new Event('input',{bubbles:true}))});
  await page.click('#admin-ceremony-video-save');
  await page.waitForFunction(()=>document.querySelector('#admin-ceremony-video-feedback').textContent.includes('Видео доступно на главной'));
  const saved=await page.evaluate(()=>({
   call:rpcCalls.filter(call=>call.name==='admin_update_ceremony_video').at(-1),
   url:document.querySelector('#admin-ceremony-video-url').value,
   src:document.querySelector('#ceremony-video-player iframe')?.src
  }));
  assert.equal(saved.call.args.p_video_id,'abcDEF123_-');
  assert.equal(saved.url,'https://youtu.be/abcDEF123_-');
  assert.equal(saved.src,'https://www.youtube-nocookie.com/embed/abcDEF123_-');

  await page.$eval('#admin-ceremony-video-url',input=>{input.value='';input.dispatchEvent(new Event('input',{bubbles:true}))});
  await page.click('#admin-ceremony-video-save');
  await page.waitForFunction(()=>document.querySelector('#admin-ceremony-video-feedback').textContent.includes('Ссылка удалена'));
  const cleared=await page.evaluate(()=>({
   call:rpcCalls.filter(call=>call.name==='admin_update_ceremony_video').at(-1),
   url:document.querySelector('#admin-ceremony-video-url').value,
   state:document.querySelector('#ceremony-video').dataset.state,
   placeholder:document.querySelector('#ceremony-video-status strong').textContent.trim(),
   iframe:document.querySelector('#ceremony-video-player iframe')
  }));
  assert.equal(cleared.call.args.p_video_id,null);
  assert.equal(cleared.url,'');
  assert.equal(cleared.state,'soon');
  assert.equal(cleared.placeholder,'Видео выйдет скоро');
  assert.equal(cleared.iframe,null);

  await page.$eval('#admin-ceremony-video-url',input=>{input.value='https://youtu.be/abcDEF123_-';input.dispatchEvent(new Event('input',{bubbles:true}))});
  await page.evaluate(()=>failCeremonySave=true);
  await page.click('#admin-ceremony-video-save');
  await page.waitForFunction(()=>document.querySelector('#admin-ceremony-video-feedback').textContent.includes('Тестовая ошибка сохранения'));
  assert.equal(await page.$eval('#admin-ceremony-video-url',input=>input.value),'https://youtu.be/abcDEF123_-');
  assert.equal(await page.$eval('#ceremony-video',element=>element.dataset.state),'soon');
  assert.deepEqual(errors,[]);
  console.log('PASS ceremony placeholder/player, YouTube-only URL parsing, admin save/clear, and failed-save preservation');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
