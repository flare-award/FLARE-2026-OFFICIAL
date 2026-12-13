// Browser regression for the gated 2026 winners archive.
// Uses external puppeteer-core@24.31.0 + @sparticuz/chromium@143.0.4 via NODE_PATH.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),p=require('puppeteer-core'),C=require('@sparticuz/chromium');

const siteOrigin='http://flare.test';
const supabaseHost='yzdwquxpibcxwhgbpknz.supabase.co';

async function preparePage(browser,winnerResponse,fixedTime){
 const page=await browser.newPage(),errors=[];
 await page.setViewport({width:1280,height:900});
 await page.evaluateOnNewDocument(timestamp=>{
  const NativeDate=Date;
  class FixedDate extends NativeDate{constructor(...args){super(...(args.length?args:[timestamp]))}static now(){return timestamp}}
  globalThis.Date=FixedDate;
 },fixedTime);
 page.on('pageerror',error=>errors.push(error.message));
 await page.setRequestInterception(true);
 page.on('request',request=>{
  const url=new URL(request.url());
  if(url.origin===siteOrigin){
   try{
    const file=path.join(process.cwd(),url.pathname==='/'?'index.html':decodeURIComponent(url.pathname)),ext=path.extname(file);
    return request.respond({status:200,contentType:({'.html':'text/html','.css':'text/css','.js':'application/javascript','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'})[ext]||'application/octet-stream',body:fs.readFileSync(file)});
   }catch{return request.respond({status:404,body:''})}
  }
  if(url.hostname===supabaseHost&&url.pathname==='/rest/v1/rpc/get_public_winners'){
   return request.respond({status:200,contentType:'application/json',body:JSON.stringify(winnerResponse)});
  }
  request.abort();
 });
 return {page,errors};
}

(async()=>{
 const dir=path.dirname(require.resolve('@sparticuz/chromium'));
 await require(path.join(dir,'lambdafs.cjs')).inflate(path.join(dir,'../../bin/al2023.tar.br'));
 require(path.join(dir,'helper.cjs')).setupLambdaEnvironment('/tmp/al2023/lib');
 const browser=await p.launch({executablePath:await C.executablePath(),args:C.args,headless:true});
 try{
  const beforeRelease=await preparePage(browser,{published:false,winners:[]},Date.parse('2026-10-23T12:00:00Z'));
  const beforeReleaseResponse=beforeRelease.page.waitForResponse(response=>response.url().includes('/rest/v1/rpc/get_public_winners'));
  await beforeRelease.page.goto(`${siteOrigin}/`,{waitUntil:'load'});
  await beforeReleaseResponse;
  await beforeRelease.page.waitForFunction(()=>document.querySelectorAll('#winner-track .winner-card').length===18);
  const hiddenState=await beforeRelease.page.evaluate(()=>({
   year:state.winnerYear,
   buttonHidden:document.querySelector('[data-winner-year="2026"]').hidden,
   count:document.querySelectorAll('#winner-track .winner-card').length
  }));
  assert.equal(hiddenState.year,2025);
  assert.equal(hiddenState.buttonHidden,true);
  assert.equal(hiddenState.count,18);
  assert.deepEqual(beforeRelease.errors,[]);

  const publishedWinners={
   published:true,
   winners:[
    {nomination_id:'flare-king',title:'FLARE KING',category:'основная',winners:[{id:'person-alpha',name:'Alpha & Beta',kind:'person',votes:9}]},
    {nomination_id:'game-of-year',title:'ИГРА ГОДА',category:'основная',winners:[{id:'game-beta',name:'Game: <Night>',kind:'game',votes:8}]},
    {nomination_id:'squad-of-year',title:'КОМПАШКА ГОДА',category:'доп.',winners:[{id:'group-one',name:'Group One',kind:'group',votes:5},{id:'group-two',name:'Group Two',kind:'group',votes:5}]},
    {nomination_id:'sos-of-year',title:'С.О.С. ГОДА',category:'доп.',winners:[]}
   ]
  };
  const afterRelease=await preparePage(browser,publishedWinners,Date.parse('2026-12-14T00:00:01+03:00'));
  const publishedResponse=afterRelease.page.waitForResponse(response=>response.url().includes('/rest/v1/rpc/get_public_winners'));
  await afterRelease.page.goto(`${siteOrigin}/`,{waitUntil:'load'});
  await publishedResponse;
  await afterRelease.page.waitForFunction(()=>{
   const button=document.querySelector('[data-winner-year="2026"]');
   return button&&!button.hidden&&state.winnerYear===2026&&document.querySelectorAll('#winner-track .winner-card').length===3;
  });
  const cards=await afterRelease.page.evaluate(()=>({
   year:state.winnerYear,
   pressed:document.querySelector('[data-winner-year="2026"]').getAttribute('aria-pressed'),
   winners:[...document.querySelectorAll('#winner-track .winner-card')].map(card=>[
    card.querySelector('.winner-title').textContent.trim(),
    card.querySelector('.winner-name').textContent.trim()
   ]),
   unsafeImages:document.querySelectorAll('#winner-track img').length
  }));
  assert.equal(cards.year,2026);
  assert.equal(cards.pressed,'true');
  assert.deepEqual(cards.winners,[
   ['FLARE KING','Alpha & Beta'],
   ['ИГРА ГОДА','Game: <Night>'],
   ['КОМПАШКА ГОДА','Group One · Group Two']
  ]);
  assert.equal(cards.unsafeImages,0);

  await afterRelease.page.click('[data-winner-year="2025"]');
  assert.equal(await afterRelease.page.evaluate(()=>state.winnerYear),2025);
  await afterRelease.page.click('[data-winner-year="2026"]');
  assert.equal(await afterRelease.page.evaluate(()=>state.winnerYear),2026);
  for(const width of [390,320]){
   await afterRelease.page.setViewport({width,height:844});
   const layout=await afterRelease.page.evaluate(()=>{
    const wrap=document.querySelector('.winners-section .wrap').getBoundingClientRect();
    const selector=document.querySelector('.winner-year-switch').getBoundingClientRect();
    return {documentWidth:document.documentElement.scrollWidth,selectorLeft:selector.left,selectorRight:selector.right,wrapLeft:wrap.left,wrapRight:wrap.right};
   });
   assert.equal(layout.documentWidth,width);
   assert(layout.selectorLeft>=layout.wrapLeft-1&&layout.selectorRight<=layout.wrapRight+1);
  }
  assert.deepEqual(afterRelease.errors,[]);
  console.log('PASS: 2026 stays hidden before publication, then loads sanitized tied winners from the public RPC and switches with the existing archive.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
