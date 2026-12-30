const fs=require('fs');
const storageKey='unitlens-sandbox-'+Date.now();
const app=fs.readFileSync('UnitLens.html','utf8').replace('unitlens210-v1',storageKey);
const tests=async function(){
 const check=(v,name)=>{if(!v)throw Error(name)};
 const results=[];
 try{
 for(const w of [320,390,600,601,768,960,961,1101,1280]){
  const frame=document.querySelector('iframe');frame.width=w;
  const win=frame.contentWindow,doc=win.document,find=s=>doc.querySelector(s);
  check(find('.brand svg').getBoundingClientRect().width>0,'logo');
  const buttons=[...doc.querySelectorAll('#nav button')];
  check(buttons.length===5&&buttons.every(b=>b.querySelector('svg[aria-hidden="true"]')&&b.innerText.trim()),'icons and labels');
  check(find('#saved').getBoundingClientRect().right<=w,'header fits '+w);
  find('#nav button:last-child').click();
  check(find('#nav [aria-current="page"]').getAttribute('aria-label')==='About UnitLens','active navigation');
  check(find('.about h1')?.textContent==='What is UnitLens?','About navigation');
  find('.about .primary').click();
  check(!find('#choices').hidden,'demo opens');
  for(const button of doc.querySelectorAll('#choices button')){
   button.click();
   check(find('#preview').textContent.includes(button.textContent),'demo decision');
  }
  check(doc.documentElement.scrollWidth<=w,'About overflow '+w);
  check(!localStorage.getItem(storageKey),'demo stays isolated');
  find('.about .big:not(.primary)').click();
  check(find('#i1'),'start inspection');
  for(let j=0;j<7;j++){
   win.go(0,j);
   check(doc.documentElement.scrollWidth<=w,'Overflow '+w+' '+j+' '+doc.documentElement.scrollWidth);
  }
  results.push(w+'px: all rooms fit');
 }
 const frame=document.querySelector('iframe'),win=frame.contentWindow,doc=win.document,find=s=>doc.querySelector(s);
 frame.width=390;win.go(0,0);
 win.writeNote(1,'Door works');
 check(win.summary().all[0].status==='Pending','note only');
 check(find('#i1 .rating .on')===null,'missing rating');
 find('#i1 .rating button:nth-child(5)').click();
 check(win.summary().all[0].status==='Same rating','confirm rating');
 const beforeDemo=win.localStorage.getItem(storageKey);
 win.go(4);
 find('.about .primary').click();
 find('#choices button').click();
 check(beforeDemo===win.localStorage.getItem(storageKey),'demo preserves entries');
 const resume=find('.about .big:not(.primary)');
 check(resume.textContent==='Resume Inspection','resume shown');
 resume.click();
 check(find('#i2 .rating'),'resume at next item');
 find('#i2 .rating button:nth-child(4)').click();
 const note=find('#note2');note.value='A few small scuffs near the hooks';note.dispatchEvent(new win.Event('input'));
 find('#i3 .rating button').click();
 win.writeNote(3,'Alarm gone only bracket left');
 win.example();check(win.summary().pending.length===18,'18 lower scores');
 results.push('26 items entered');
 const c=document.createElement('canvas');c.width=1200;c.height=800;
 for(const k of ['1a','1b','2a','2b','3a','3b']){
 c.getContext('2d').fillText(k,20,20);
 const blob=await new Promise(r=>c.toBlob(r));
 await win.upload({files:[blob]},k);
 }
 check(win.summary().pairs===3,'pairs');
 await Promise.all([...doc.images].map(i=>i.decode()));check(doc.images.length===6,'6 images');

 const dismissZoom=()=>{find('.viewer[open] .done').click();check(!find('.viewer[open]'),'close viewer')};
 const zoomSaved=win.localStorage.getItem(storageKey);
 find('.shot .zoomPhoto').click();
 const single=find('.viewer[open]');
 check(single.querySelectorAll('img').length===1,'single photo');
 single.querySelector('[aria-label="Zoom in"]').click();
 check(single.querySelector('output').textContent==='150%','zoom in');
 single.querySelector('.viewport').dispatchEvent(new win.WheelEvent('wheel',{deltaY:-2000}));
 check(single.querySelector('output').textContent==='800%','wheel limit');
 single.querySelector('.tools button:last-child').click();
 check(single.querySelector('output').textContent==='100%','fit');
 dismissZoom();
 check(zoomSaved===win.localStorage.getItem(storageKey),'zoom leaves stored data unchanged');
 results.push('Single photo, wheel zoom, reset and storage');
 win.go(0,3);win.openVoice();
 find('#transcript').value='Ceiling water stain two out of five, exhaust fan barely turns rating two, towel bar broken 2/5';
 find('#parseVoice').click();check(doc.querySelectorAll('dialog select').length===3,'voice selections');
 check(!find('#use15').checked,'existing record');
 find('#dismissVoice').click();results.push('transcript review');
 win.verify(16);win.go(1);
 const compareButton=find('.compare + .zoomPhoto');
 const wipe=compareButton.previousElementSibling.querySelector('input');
 wipe.value='45';compareButton.click();
 const viewer=find('.viewer[open]'),slider=viewer.querySelector('input'),photos=viewer.querySelectorAll('img');
 await Promise.all([...photos].map(img=>img.decode()));
 check(slider.value==='45'&&photos.length===2,'comparison opens at same split');
 slider.value='72';slider.dispatchEvent(new win.Event('input'));
 viewer.querySelector('.viewport').dispatchEvent(new win.MouseEvent('dblclick'));
 check(photos[0].style.transform.includes('scale(2)')&&photos[0].style.transform===photos[1].style.transform,'synchronized zoom');
 const surface=viewer.querySelector('.viewport'),bounds=surface.getBoundingClientRect();
 // Synthetic events have no OS pointer for the browser to capture.
 surface.setPointerCapture=()=>{};
 const touch=(type,pointerId,dx)=>surface.dispatchEvent(new win.PointerEvent('pointer'+type,{
  pointerId,pointerType:'touch',clientX:bounds.left+bounds.width/2+dx,clientY:bounds.top+bounds.height/2
 }));
 touch('down',1,-30);touch('down',2,30);
 touch('move',1,-60);touch('move',2,60);
 check(viewer.querySelector('output').textContent==='400%','pinch zoom');
 touch('up',2,60);
 const prior=photos[0].style.transform;
 touch('move',1,-20);touch('up',1,-20);
 check(photos[0].style.transform!==prior&&photos[0].style.transform===photos[1].style.transform,'paired pan');
 check(viewer.scrollWidth<=viewer.clientWidth,'viewer fits on phone');
 dismissZoom();
 check(wipe.value==='72','split preserved');
 results.push('Zoom comparison');

 for(const x of win.summary().pending){
   check(!x.label,'suggestion before analysis');
   win.decide(x.i.id,'Normal wear');
 }
 win.pick(3);
 const follow=find('#follow3');
 check(follow&&follow.querySelector('option[value="service"]'),'removal choices');
 follow.value='unknown';follow.dispatchEvent(new win.Event('change'));
 check(find('#follow3').value==='unknown'&&find('[data-item="3"] .follow').textContent.includes('unclear'),'uncertainty');
 const recorded=JSON.parse(win.localStorage.getItem(storageKey)).records[3];
 check(recorded.follow==='unknown'&&recorded.decision==='Normal wear','answer separate from decision');
 check(doc.documentElement.scrollWidth<=390,'dropdown fits');
 results.push('Follow-up evidence and manager control');
 win.pick(2);
 const select=find('article select:not(.follow select)');
 if(select){select.value='Maintenance';select.dispatchEvent(new win.Event('change'))}
 else{
  const button=[...doc.querySelectorAll('[data-item="2"] .choices button')].find(b=>b.textContent.startsWith('Maintenance'));
  check(button,'manager label button');button.click()
 }
 win.go(2);check(doc.querySelectorAll('[data-item]').length===26||doc.querySelectorAll('article').length===26,'report rows');check(!doc.body.innerText.includes('Draft'),'draft');
 win.showPart('rooms',0);check(doc.body.innerText.includes('Manager label · Maintenance'),'override');
 check(!doc.body.innerText.includes('Towel bar'),'one room at a time');
 check(doc.documentElement.scrollWidth<=390,'report overflow');
 find('.sheetroom.cur .zoomPhoto').click();
 check(find('.viewer[open] img'),'report zoom');dismissZoom();
 results.push('report, overrides, 3 pairs and zoom');
 const saved=JSON.parse(win.localStorage.getItem(storageKey));
 check(saved.records[2].decision==='Maintenance'&&Object.keys(saved.photos).length===6,'saved state');
 results.push('stored photos and decision');
 win.go(0,0);
 await win.loadPracticePhotos();
 check(win.summary().pairs===6,'three extra practice pairs');
 const loaded=JSON.parse(win.localStorage.getItem(storageKey));
 for(const id of [8,10,12]){
  check(doc.querySelectorAll('#i'+id+' .photos img').length===2,'kitchen item '+id);
  for(const side of ['b','a'])check(loaded.photos[id+side].startsWith('data:image/jpeg;base64,/9j/'),'JPEG '+id);
 }
 win.go(2);
 check(doc.querySelectorAll('a[href*="commons.wikimedia.org"]').length===6,'report credits');
 win.removePhoto('8a');win.removePhoto('10a');win.removePhoto('10b');
 await win.loadPracticePhotos();
 check(win.summary().pairs===5,'skip partial pair');
 results.push('Kitchen photos, JPEGs, report credits and partial pair protection');
 document.title='PASS UnitLens QA';
 }catch(e){results.push('FAIL '+e.message);document.title='FAIL '+e.message}
 try{localStorage.removeItem(storageKey)}catch{}
 document.getElementById('result').textContent=results.join(' | ');
};
const output=require('node:os').tmpdir()+'/UnitLensQA-'+Date.now()+'.html';
console.log(output);
fs.writeFileSync(output,'<!doctype html><meta charset=utf-8><title>Testing</title><h3 id="result">Testing…</h3><iframe width="390" height="780"></iframe><script>const storageKey='+JSON.stringify(storageKey)+';const f=document.querySelector("iframe");f.onload='+tests.toString()+';f.srcdoc='+JSON.stringify(app).replaceAll('<','\\u003c')+';</script>');
