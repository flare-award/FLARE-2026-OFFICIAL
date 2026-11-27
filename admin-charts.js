/* Read-only, image-exportable ranking charts for the current FLARE ballot. */
function adminChartRankings(model,nomination){
 const counts=new Map();
 for(const candidate of Array.isArray(nomination?.nominees)?nomination.nominees:[]){
  if(candidate&&typeof candidate.name==='string'&&candidate.name.trim()&&!counts.has(candidate.name))counts.set(candidate.name,0);
 }
 for(const vote of Array.isArray(model?.votes)?model.votes:[]){
  if(!vote||vote.nomination?.id!==nomination?.id||typeof vote.option!=='string'||!vote.option.trim())continue;
  counts.set(vote.option,(counts.get(vote.option)||0)+1);
 }
 const rows=[...counts].map(([name,count])=>({name,count})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ru',{sensitivity:'base'})||a.name.localeCompare(b.name,'ru'));
 let rank=0,previous=null;
 rows.forEach((row,index)=>{if(row.count===0){row.rank=null;return;}if(row.count!==previous)rank=index+1;row.rank=rank;previous=row.count;});
 return rows;
}
function adminChartTopFive(rankings){return Array.isArray(rankings)?rankings.slice(0,5):[];}
function adminChartCountLabel(value,forms=['голос','голоса','голосов']){
 const count=Math.abs(Number(value)||0),lastTwo=count%100,last=count%10;
 return forms[lastTwo>=11&&lastTwo<=14?2:last===1?0:last>=2&&last<=4?1:2];
}
function adminChartEscape(value){
 return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function adminChartAccessibleLabel(nomination,rankings,totalVotes){
 const total=Number.isFinite(totalVotes)?totalVotes:rankings.reduce((sum,row)=>sum+row.count,0);
 return `Топ-${rankings.length} в горизонтальной диаграмме «${nomination.title}». Всего ${total} ${adminChartCountLabel(total)}. Показаны лидеры рейтинга.`;
}
function adminChartMarkup(nomination,rankings,participants,totalVotes){
 const id=String(nomination.id||'nomination').replace(/[^a-z0-9_-]/gi,'-');
 const total=Number.isFinite(totalVotes)?totalVotes:rankings.reduce((sum,row)=>sum+row.count,0);
 const label=adminChartAccessibleLabel(nomination,rankings,total);
 const accessibleRows=rankings.map(row=>`<li>${row.rank?`${row.rank} место`:'Без голосов'}: ${adminChartEscape(row.name)} — ${row.count} ${adminChartCountLabel(row.count)}</li>`).join('');
 const mobileRows=rankings.map(row=>`<li><span class="admin-chart-mobile-rank">${row.rank||'—'}</span><strong class="admin-chart-mobile-name">${adminChartEscape(row.name)}</strong><span class="admin-chart-mobile-votes">${row.count} <small>${adminChartCountLabel(row.count)}</small></span><span class="admin-chart-mobile-track" aria-hidden="true"><i style="width:${total?Math.round(row.count/total*100):0}%"></i></span></li>`).join('');
 const category=nomination.category==='доп.'?'Дополнительная':'Основная';
 return `<article class="admin-chart-card ${nomination.category==='доп.'?'is-extra':'is-primary'}" data-admin-chart-card="${adminChartEscape(id)}"><header class="admin-chart-card-head"><div class="admin-chart-card-title"><span class="admin-chart-category ${nomination.category==='доп.'?'is-extra':'is-primary'}">${category} номинация</span><h4>${adminChartEscape(nomination.title)}</h4></div><button class="admin-chart-download" type="button" data-admin-chart-download="${adminChartEscape(id)}" aria-label="Скачать диаграмму «${adminChartEscape(nomination.title)}» в PNG, соотношение 4:3">Скачать PNG</button></header><figure class="admin-chart-figure"><canvas class="admin-chart-canvas" width="300" height="225" role="img" aria-label="${adminChartEscape(label)}">${adminChartEscape(label)}</canvas><figcaption class="admin-chart-sr-only">${adminChartEscape(label)}<ol class="admin-chart-accessible-list">${accessibleRows}</ol></figcaption></figure><ol class="admin-chart-mobile-list" aria-hidden="true">${mobileRows}</ol><div class="admin-chart-sr-only" data-admin-chart-data="${adminChartEscape(id)}" data-total-votes="${total}" data-participants="${participants}" data-chart-title="${adminChartEscape(nomination.title)}"></div></article>`;
}
function adminChartRoundRect(ctx,x,y,width,height,radius){
 const r=Math.max(0,Math.min(radius,width/2,height/2));
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+width-r,y);ctx.quadraticCurveTo(x+width,y,x+width,y+r);ctx.lineTo(x+width,y+height-r);ctx.quadraticCurveTo(x+width,y+height,x+width-r,y+height);ctx.lineTo(x+r,y+height);ctx.quadraticCurveTo(x,y+height,x,y+height-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
}
function adminChartWrapText(ctx,text,maxWidth,maxLines=2){
 const words=String(text).trim().split(/\s+/u).filter(Boolean),lines=[];let line='';
 const appendLongWord=word=>{
  let piece='';
  for(const char of word){if(piece&&ctx.measureText(piece+char).width>maxWidth){lines.push(piece);piece=char;if(lines.length>=maxLines)return false;}else piece+=char;}
  if(piece)line=piece;
  return lines.length<maxLines;
 };
 for(const word of words){
  const candidate=line?`${line} ${word}`:word;
  if(ctx.measureText(candidate).width<=maxWidth){line=candidate;continue;}
  if(line){lines.push(line);line='';if(lines.length>=maxLines)return lines;}
  if(ctx.measureText(word).width<=maxWidth){line=word;continue;}
  if(!appendLongWord(word))return lines;
 }
 if(line)lines.push(line);
 if(lines.length>maxLines)lines.length=maxLines;
 if(words.length&&lines.length&&lines.join(' ').length<String(text).trim().length){
  let last=lines[lines.length-1];while(last&&ctx.measureText(`${last}…`).width>maxWidth)last=last.slice(0,-1);lines[lines.length-1]=(last||'').replace(/\s+$/u,'')+'…';
 }
 return lines.length?lines:[''];
}
function adminChartLogoBounds(image,alphaThreshold=6,padding=18){
 const width=Math.floor(image?.naturalWidth||0),height=Math.floor(image?.naturalHeight||0);
 if(!width||!height||typeof document==='undefined')return null;
 const sample=document.createElement('canvas');sample.width=width;sample.height=height;
 const sampleContext=sample.getContext('2d',{willReadFrequently:true});if(!sampleContext)return null;
 let pixels;
 try{sampleContext.drawImage(image,0,0);pixels=sampleContext.getImageData(0,0,width,height).data;}catch{return null;}
 let left=width,top=height,right=-1,bottom=-1;
 for(let y=0;y<height;y++){
  const rowOffset=y*width*4;
  for(let x=0;x<width;x++)if(pixels[rowOffset+x*4+3]>=alphaThreshold){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
 }
 if(right<left||bottom<top)return null;
 left=Math.max(0,left-padding);top=Math.max(0,top-padding);right=Math.min(width-1,right+padding);bottom=Math.min(height-1,bottom+padding);
 return {x:left,y:top,width:right-left+1,height:bottom-top+1};
}
function adminChartRenderCanvas(canvas,chart,raysImage,logoImage,logoBounds){
 const ctx=canvas?.getContext?.('2d');if(!ctx)return false;
 const width=canvas.width,height=canvas.height;if(!width||!height)return false;
 const scale=Math.min(width/1200,height/900),nomination=chart.nomination,rows=chart.rankings,accent=nomination.category==='доп.'?'#D650DD':'#F25467';
 ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,1200,900);
 ctx.fillStyle='#08080a';ctx.fillRect(0,0,1200,900);
 if(raysImage?.complete&&raysImage.naturalWidth){ctx.save();ctx.globalAlpha=.82;ctx.drawImage(raysImage,0,0,1200,900);ctx.restore();}
 const shade=ctx.createLinearGradient(0,0,1050,900);shade.addColorStop(0,'rgba(6,6,9,.62)');shade.addColorStop(.58,'rgba(7,7,9,.78)');shade.addColorStop(1,'rgba(7,7,9,.94)');ctx.fillStyle=shade;ctx.fillRect(0,0,1200,900);
 const glow=ctx.createRadialGradient(1110,760,20,1110,760,420);glow.addColorStop(0,nomination.category==='доп.'?'rgba(214,80,221,.075)':'rgba(242,84,103,.07)');glow.addColorStop(1,'rgba(8,8,10,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,1200,900);
 adminChartRoundRect(ctx,35,35,1130,830,20);ctx.strokeStyle='rgba(255,255,255,.17)';ctx.lineWidth=1.2;ctx.stroke();
 if(logoImage?.complete&&logoImage.naturalWidth&&logoBounds?.width){
  const logoWidth=220,logoHeight=logoWidth*logoBounds.height/logoBounds.width;
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(logoImage,logoBounds.x,logoBounds.y,logoBounds.width,logoBounds.height,80,42,logoWidth,logoHeight);ctx.restore();
 }
 ctx.textBaseline='alphabetic';ctx.textAlign='center';ctx.fillStyle=accent;ctx.font='700 18px "Roundo Cyrillic",sans-serif';ctx.fillText(nomination.category==='доп.'?'ДОПОЛНИТЕЛЬНАЯ НОМИНАЦИЯ':'ОСНОВНАЯ НОМИНАЦИЯ',600,136);
 ctx.fillStyle='#fbf7f1';ctx.font='700 50px "Roundo Cyrillic",sans-serif';
 const titleLines=adminChartWrapText(ctx,nomination.title,1020,2),titleLineHeight=56,titleFirstBaseline=184;
 titleLines.forEach((line,index)=>ctx.fillText(line,600,titleFirstBaseline+index*titleLineHeight));
 const dividerY=titleFirstBaseline+(titleLines.length-1)*titleLineHeight+34;
 ctx.strokeStyle='rgba(255,255,255,.13)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(80,dividerY);ctx.lineTo(1120,dividerY);ctx.stroke();
 const columnY=dividerY+28,plotTop=columnY+28,plotBottom=820;
 ctx.font='500 14px "Roundo Cyrillic",sans-serif';ctx.fillStyle='rgba(234,227,216,.56)';ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText('КАНДИДАТ',122,columnY);ctx.fillText('ДОЛЯ ГОЛОСОВ',510,columnY);ctx.textAlign='center';ctx.fillText('ГОЛОСА',1055,columnY);
 const rowGap=rows.length>=5?14:rows.length===4?18:22,available=Math.max(0,plotBottom-plotTop-rowGap*Math.max(0,rows.length-1)),rowHeight=rows.length?Math.min(96,available/rows.length):0,groupHeight=rowHeight*rows.length+rowGap*Math.max(0,rows.length-1),firstRowY=plotTop+Math.max(0,(plotBottom-plotTop-groupHeight)/2);
 const rankX=96,nameX=122,nameWidth=365,barX=510,barWidth=445,countX=1055;
 rows.forEach((row,index)=>{
  const y=firstRowY+index*(rowHeight+rowGap),center=y+rowHeight/2;
  if(index===0&&row.count>0){ctx.fillStyle=nomination.category==='доп.'?'rgba(214,80,221,.10)':'rgba(242,84,103,.10)';adminChartRoundRect(ctx,78,y+2,1044,Math.max(1,rowHeight-4),Math.min(10,rowHeight/2));ctx.fill();}
  else if(index%2===1){ctx.fillStyle='rgba(255,255,255,.018)';adminChartRoundRect(ctx,78,y+2,1044,Math.max(1,rowHeight-4),Math.min(10,rowHeight/2));ctx.fill();}
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.font=`600 ${Math.max(14,Math.min(18,rowHeight*.22))}px "Roundo Cyrillic",sans-serif`;ctx.fillStyle=row.rank===1?accent:'rgba(235,228,218,.62)';ctx.fillText(row.rank?String(row.rank):'—',rankX,center);
  const fontSize=Math.max(15,Math.min(24,rowHeight*.40));ctx.font=`700 ${fontSize}px "Roundo Cyrillic",sans-serif`;ctx.textAlign='left';ctx.fillStyle=row.rank===1?'#fbf4ed':'rgba(242,237,229,.88)';
  const maxLines=rowHeight>=fontSize*2.15?2:1,lines=adminChartWrapText(ctx,row.name,nameWidth,maxLines),lineHeight=Math.min(fontSize*1.12,(rowHeight-6)/Math.max(1,lines.length)),firstLineY=center-(lines.length-1)*lineHeight/2;
  lines.forEach((line,lineIndex)=>ctx.fillText(line,nameX,firstLineY+lineIndex*lineHeight));
  const barHeight=Math.max(6,Math.min(14,rowHeight*.18)),barY=center-barHeight/2;
  adminChartRoundRect(ctx,barX,barY,barWidth,barHeight,barHeight/2);ctx.fillStyle='rgba(255,255,255,.10)';ctx.fill();
  if(row.count>0&&chart.totalVotes>0){const fillWidth=Math.max(5,barWidth*row.count/chart.totalVotes),gradient=ctx.createLinearGradient(barX,0,barX+Math.max(fillWidth,1),0);gradient.addColorStop(0,accent);gradient.addColorStop(1,nomination.category==='доп.'?'rgba(214,80,221,.72)':'rgba(242,84,103,.72)');adminChartRoundRect(ctx,barX,barY,Math.min(barWidth,fillWidth),barHeight,barHeight/2);ctx.fillStyle=gradient;ctx.fill();}
  ctx.textAlign='center';ctx.font=`600 ${Math.max(16,Math.min(22,rowHeight*.26))}px "Roundo Cyrillic",sans-serif`;ctx.fillStyle=row.rank===1?accent:'#eee6dc';ctx.fillText(String(row.count),countX,center);
  if(index<rows.length-1){ctx.strokeStyle='rgba(255,255,255,.075)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(80,y+rowHeight+rowGap/2);ctx.lineTo(1120,y+rowHeight+rowGap/2);ctx.stroke();}
 });
 return true;
}
function mountAdminCharts(host,initial){
 if(!host)return;
 let summary=initial,model=adminResultModel(summary,nominations),revision=0,updated=new Date();
 const raysImage=new Image(),logoImage=new Image();let resolveAssetsReady,logoBounds=null;
 const assetsReady=new Promise(resolve=>{resolveAssetsReady=resolve;});
 const fontsReady=document.fonts?.ready?Promise.resolve(document.fonts.ready).catch(()=>{}):Promise.resolve();
 let rayLoaded=false,raysReady=false,logoReady=false,assetsLoaded=false;
 const settleAssets=()=>{if(raysReady&&logoReady){assetsLoaded=true;resolveAssetsReady();}};
 raysImage.onload=()=>{rayLoaded=true;raysReady=true;settleAssets();};
 raysImage.onerror=()=>{raysReady=true;settleAssets();};
 logoImage.onload=()=>{logoBounds=adminChartLogoBounds(logoImage);logoReady=true;settleAssets();};
 logoImage.onerror=()=>{logoReady=true;settleAssets();};
 raysImage.src=new URL('assets/brand/flare-rays.png',document.baseURI).href;
 logoImage.src=new URL('assets/brand/flare-logo-header.png',document.baseURI).href;
 const chartsHost=host,find=selector=>chartsHost.querySelector(selector);
 function chartData(){
  return model.nominations.filter(nomination=>nomination.category!=='архив').map(nomination=>{
   const fullRankings=adminChartRankings(model,nomination),rankings=adminChartTopFive(fullRankings),votes=model.votes.filter(vote=>vote.nomination.id===nomination.id);
   return {nomination,rankings,totalVotes:fullRankings.reduce((sum,row)=>sum+row.count,0),participants:new Set(votes.map(vote=>vote.voter)).size};
  });
 }
 function observeCanvases(){
  const canvases=[...chartsHost.querySelectorAll('.admin-chart-canvas')];if(!canvases.length)return;
  if(!('IntersectionObserver'in window)){canvases.forEach(canvas=>renderCanvas(canvas));return;}
  const root=$('.admin-modal');
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
   const canvas=entry.target;
   if(entry.isIntersecting){renderCanvas(canvas);return;}
   if(canvas.dataset.chartRendered==='true'){canvas.width=300;canvas.height=225;canvas.dataset.chartRendered='false';}
  }),{root,rootMargin:'420px 0px'});
  canvases.forEach(canvas=>observer.observe(canvas));
  chartsHost._adminChartObserver?.disconnect();chartsHost._adminChartObserver=observer;
 }
 function renderCanvas(canvas){
  const id=canvas.closest('[data-admin-chart-card]')?.dataset.adminChartCard,chart=chartData().find(entry=>entry.nomination.id===id);
  if(!chart||!assetsLoaded)return;
  canvas.width=1200;canvas.height=900;
  adminChartRenderCanvas(canvas,chart,rayLoaded?raysImage:null,logoImage,logoBounds);canvas.dataset.chartRendered='true';
 }
 function render(){
  const charts=chartData(),refreshLabel=`Обновить диаграммы${updated?` · ${updated.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}`:''}`;
  chartsHost.innerHTML=`<div class="admin-charts-heading"><div><h3>Диаграммы голосования</h3><p>Без фото · по убыванию голосов · PNG 4:3 на каждую номинацию.</p></div><button class="admin-charts-refresh" id="admin-charts-refresh" type="button">${refreshLabel}</button></div><p class="admin-charts-error" id="admin-charts-error" role="alert" hidden></p><div class="admin-chart-list">${charts.length?charts.map(chart=>adminChartMarkup(chart.nomination,chart.rankings,chart.participants,chart.totalVotes)).join(''):'<div class="admin-chart-empty"><strong>Нет номинаций для отображения</strong><p>В этом раунде пока нет диаграмм.</p></div>'}</div>`;
  chartsHost.querySelectorAll('[data-admin-chart-data]').forEach(node=>{
   const chart=charts.find(entry=>entry.nomination.id===node.dataset.adminChartData);if(!chart)return;
   node.textContent=JSON.stringify({totalVotes:chart.totalVotes,participants:chart.participants,updated:updated?.toISOString()||null});
  });
  chartsHost.querySelectorAll('.admin-chart-canvas').forEach(canvas=>{
   const id=canvas.closest('[data-admin-chart-card]')?.dataset.adminChartCard,chart=charts.find(entry=>entry.nomination.id===id);if(!chart)return;
   const label=adminChartAccessibleLabel(chart.nomination,chart.rankings,chart.totalVotes),figcaption=canvas.nextElementSibling;
   canvas.setAttribute('aria-label',label);canvas.setAttribute('data-nomination',id);
   if(figcaption)figcaption.innerHTML=`${adminChartEscape(label)}<ol class="admin-chart-accessible-list">${chart.rankings.map(row=>`<li>${row.rank?`${row.rank} место`:'Без голосов'}: ${adminChartEscape(row.name)} — ${row.count} ${adminChartCountLabel(row.count)}</li>`).join('')}</ol>`;
  });
  chartsHost._adminChartObserver?.disconnect();observeCanvases();
 }
 function downloadChart(button){
  const id=button.dataset.adminChartDownload,chart=chartData().find(entry=>entry.nomination.id===id);if(!chart)return;
  button.disabled=true;const original=button.innerHTML;button.textContent='Готовлю PNG…';
  Promise.all([assetsReady,fontsReady]).then(()=>{
   const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1200;
   if(!adminChartRenderCanvas(canvas,chart,rayLoaded?raysImage:null,logoImage,logoBounds))throw Error('Не удалось создать изображение диаграммы.');
   return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Браузер не смог подготовить PNG.')),'image/png'));
  }).then(blob=>{
   const url=URL.createObjectURL(blob),link=document.createElement('a'),safeId=(id.toLowerCase().replace(/[^a-z0-9-]+/g,'-').replace(/^-+|-+$/g,'')||'nomination').replace(/^flare-/,'');
   link.href=url;link.download=`flare-${safeId}-diagram.png`;link.hidden=true;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }).catch(error=>{
   const area=find('#admin-charts-error');if(area){area.textContent=error.message||'Не удалось скачать диаграмму. Попробуй ещё раз.';area.hidden=false;}
  }).finally(()=>{if(button.isConnected){button.disabled=false;button.innerHTML=original;}});
 }
 chartsHost.addEventListener('click',event=>{
  const download=event.target.closest('[data-admin-chart-download]');if(download){downloadChart(download);return;}
  const refresh=event.target.closest('#admin-charts-refresh');if(!refresh)return;
  refreshCharts(refresh);
 });
 async function refreshCharts(button){
  const current=++revision,token=state.session?.token;if(!token)return;
  const error=find('#admin-charts-error');button.disabled=true;button.textContent='Обновляю диаграммы…';if(error)error.hidden=true;
  try{
   const latest=await rpc('admin_summary',{p_token:token});
   if(!host.isConnected||state.session?.token!==token||current!==revision)return;
   if(!latest||!Array.isArray(latest.votes))throw Error('Сервер не вернул список голосов.');
   summary=latest;model=adminResultModel(summary,nominations);updated=new Date();render();
  }catch(error){
   if(host.isConnected&&state.session?.token===token&&current===revision){const area=find('#admin-charts-error');if(area){area.textContent='Не удалось обновить диаграммы. Показаны ранее загруженные данные. '+(error.message||'Попробуй ещё раз.');area.hidden=false;}button.disabled=false;button.textContent=`Обновить диаграммы · ${updated.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}`;}
  }finally{if(host.isConnected&&current===revision){const active=find('#admin-charts-refresh');if(active){active.disabled=false;active.textContent=`Обновить диаграммы · ${updated.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}`;}}}
 }
 render();
 Promise.all([assetsReady,fontsReady]).then(()=>{if(host.isConnected){host.querySelectorAll('.admin-chart-canvas').forEach(canvas=>{if(canvas.getBoundingClientRect().width>0&&canvas.dataset.chartRendered!=='true')renderCanvas(canvas);});}});
}
