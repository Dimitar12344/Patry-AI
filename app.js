const $=s=>document.getElementById(s),rooms=[...new Set(items.map(i=>i.room))],sampleItems=[...items];
const pages=[
 [3,'Overview','M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
 [0,'Walk through','M4 21h16 M6 21V4l11-2v19 M14 12h.1'],
 [1,'Review','M9 5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3 M9 3h6v4H9z M8 14l3 3 5-6'],
 [2,'Report','M14 2H5v20h14V7z M14 2v6h5 M9 12h6 M9 16h6'],
 [4,'About UnitLens','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M11 11h1v6 M10.5 17h3 M12 7v.25']
];
function navButton([id,label,path]){
 const active=page===id;
 return `<button class="${active?'on':''}" onclick="go(${id})" aria-label="${label}"${active?' aria-current="page"':''}>
  <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
  <span>${id===4?'About<span> UnitLens</span>':label}</span></button>`
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='unitlens210-v1';
let state={records:{},photos:{}},page=3,room=0,only=false;
try{state=JSON.parse(localStorage.getItem(key))||state}catch{$('saved').textContent='Storage unavailable'}
const analyses=state.analyses??={};
const itemOf=id=>items.find(i=>i.id===id);
const D=state.records,P=state.photos,group=r=>items.filter(i=>i.room===rooms[r]),count=list=>list.filter(i=>D[i.id]&&!D[i.id].needsRating).length;
// The apartment on screen. The sample is used until another record is loaded.
const sampleHome={name:'Maple Court, apartment 210',moveIn:'2024-09-01',moveOut:'2026-12-15',file:'',locked:null,items:null};
const home=()=>state.apartment||sampleHome;
const day=v=>['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+v.slice(5,7)-1]+' '+ +v.slice(8,10)+', '+v.slice(0,4);
const lockedDay=v=>{const d=new Date(v);return day(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))};
const sameItem=(x,y)=>!!x&&!!y&&x.id===y.id&&x.room===y.room&&x.name===y.name;
function useHome(){
 if(state.apartment)try{state.apartment=cleanRecord(state.apartment)}catch{delete state.apartment}
 const list=state.apartment?.items?.map(i=>{const s=sampleItems.find(x=>sameItem(x,i))?.sample;return s?{...i,sample:s}:{...i}})||sampleItems;
 const moved=list.length!==items.length||list.some((i,n)=>!sameItem(i,items[n]));
 items.splice(0,items.length,...list);
 rooms.splice(0,rooms.length,...new Set(items.map(i=>i.room)));
 if(moved){openItems=null;current=null;stay=null;reportRoom=0;room=0}
}
function keep(){
 try{localStorage.setItem(key,JSON.stringify(state));if(!link.on)$('saved').textContent='● Saved locally'}
 catch{$('saved').textContent='Storage full · unsaved';return false}return true
}
function save(){const ok=keep();if(ok)share();return ok}
// What is on screen: the open items in a room, the item under review, and the report section on screen.
let openItems=null,current=null,stay=null,listOpen=false,part='summary',reportRoom=0;
const toStart=el=>el?.scrollIntoView?.({block:'start'});
function go(p,r=room,id){
 page=p;room=r;listOpen=false;stay=null;
 if(p===0)openItems=id?[id]:null;
 if(p===1&&id)current=id;
 render();window.scrollTo(0,0);if(id)toStart($('i'+id))
}
// Items stay open until they are closed, so two or more can be compared.
function toggle(id){
 const opening=!openItems.includes(id);
 openItems=opening?[...openItems,id]:openItems.filter(x=>x!==id);
 render();
 // Move the page as little as possible, so the items being compared stay on screen.
 if(opening)$('i'+id)?.scrollIntoView?.({block:openItems.length>1?'nearest':'start'})
}
function closeAll(){openItems=[];render();window.scrollTo(0,0)}
function pickRoom(id){current=id;stay=null;render()}
function pick(id){current=id;stay=null;listOpen=false;render();toStart($('pane'))}
function showPart(p,r=reportRoom){part=p;reportRoom=r;render();toStart($('tabs'))}
function update(id,changes){
 invalidate(id);
 D[id]={a:null,note:'',...D[id],...changes,needsRating:false,decision:null,verified:false,why:''};
 save();render()
}
function decide(id,v){stay=id;D[id].decision=v||null;save();render()}
function setWhy(id,v){D[id].why=v.slice(0,200);save()}
// Loading, checking and locking the move-in record.
const hasWork=i=>!!(D[i.id]||P[i.id+'a']||P[i.id+'b']);
async function loadRecord(input){
 const file=input.files?.[0];input.value='';
 if(!file)return;
 try{
  if(file.size>10e6)throw Error('This Excel file is too large.');
  recordForm({...await readMoveIn(await file.arrayBuffer()),file:file.name})
 }catch(e){alert('Could not load '+file.name+'.\n'+(e instanceof RangeError||e instanceof TypeError?'The file may be damaged. Save it again as .xlsx.':e.message))}
}
function recordForm(draft){
 const box=document.createElement('dialog'),loading=!!draft.items,list=draft.items||items;
 const lost=loading?items.filter(i=>hasWork(i)&&!list.some(x=>sameItem(x,i))).length:0,n=new Set(list.map(i=>i.room)).size;
 box.className='recordbox';
 box.innerHTML=`<div class="row"><h2>${loading?'Check the move-in record':'Address and dates'}</h2><button data-close>Close</button></div>
 ${loading?`<p>Found <b>${list.length} items in ${n} room${n===1?'':'s'}</b> in ${esc(draft.file)}.</p>`:''}
 ${lost?`<p class="tag danger">This replaces the current apartment. The move-out ratings and photos of ${lost} item${lost===1?'':'s'} will be deleted.</p>`:loading&&items.some(hasWork)?'<p class="muted">Your move-out ratings and photos stay.</p>':''}
 ${loading?'':'<p class="muted">This only corrects the text. For a different apartment, load its Excel file.</p>'}
 <form><label for="homeName">Address</label><input id="homeName" required maxlength="80" value="${esc(draft.name)}">
 <div class="two"><div><label for="homeIn">Move-in date</label><input id="homeIn" type="date" required value="${esc(draft.moveIn)}"></div><div><label for="homeOut">Move-out date</label><input id="homeOut" type="date" required value="${esc(draft.moveOut)}"></div></div>
 <p class="tag danger" id="homeError" role="alert" hidden></p>
 <div class="flex wrap"><button class="primary" value="lock" ${loading?'autofocus':''}>${loading?'Load and lock':'Save and lock'}</button><button value="save">${loading?'Load':'Save'}</button></div></form>`;
 document.body.appendChild(box);box.onclose=()=>box.remove();box.querySelector('[data-close]').onclick=()=>box.close();
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault();
  const v={...draft,name:$('homeName').value,moveIn:$('homeIn').value,moveOut:$('homeOut').value,items:draft.items||null};
  if(v.moveOut<v.moveIn){$('homeError').hidden=false;$('homeError').textContent='The move-out date must be after the move-in date.';return}
  if(e.submitter?.value==='lock')v.locked=new Date().toISOString();
  box.close();applyRecord(v)
 };
 box.showModal()
}
function applyRecord(v){
 const next=cleanRecord(v),before=JSON.stringify(state);
 if(v.items)for(const i of [...items]){
  const now=next.items.find(x=>sameItem(x,i));
  if(!now){
   invalidate(i.id);delete D[i.id];
   for(const s of ['a','b']){delete P[i.id+s];if(state.practice)delete state.practice[i.id+s]}
  }else if(now.b!==i.b||now.bn!==i.bn||now.age!==i.age){
   // The baseline changed, so an earlier AI result or label no longer applies.
   invalidate(i.id);if(D[i.id])Object.assign(D[i.id],{decision:null,verified:false,why:''});
  }
 }
 state.apartment=next;useHome();
 if(!save()){alert('This browser’s storage is full, so the record is only on screen. Export the report before closing.');}
 page=3;render();toStart($('record'))
}
function lockRecord(on){
 if(!on&&!confirm('Unlock the move-in record? The address, dates and move-in ratings can then be changed, and the lock date is removed.'))return;
 state.apartment=cleanRecord({...home(),locked:on?new Date().toISOString():null});
 save();render()
}
function recordBar(){
 const h=home();
 if(link.phone)return h.locked?`<p class="ok">✓ Locked on ${lockedDay(h.locked)}</p>`:'';
 return `<div class="recordbar">${h.locked?`<span class="ok">✓ Locked on ${lockedDay(h.locked)}</span><button class="link" onclick="lockRecord(false)">Unlock</button>`
 :`<button class="primary" onclick="$('recordFile').click()">Load from Excel</button><input id="recordFile" type="file" accept=".xlsx" aria-label="Move-in record, Excel file" hidden onchange="loadRecord(this)"><button onclick="recordForm({...home(),items:null})">Edit address and dates</button><button onclick="lockRecord(true)">Lock record</button>`}</div>`
}
function example(){
 for(const i of items)if(i.sample&&!D[i.id]&&!analyses[i.id]&&i.room!==rooms[room])D[i.id]={...i.sample};
 save();render()
}
const practiceImages={};
const practiceItems={8:'08-countertop',10:'10-fridge-stove',12:'12-dishwasher'};
function practiceCredits(){
 return '<div class="panel" style="overflow-wrap:anywhere"><b>Illustrative photos</b><p>Same-day kitchen views and two unrelated dishwasher models illustrate fictional records. Previews resized and converted to JPEG.</p><!--photo-links--></div>'
}
async function loadPracticePhotos(){
 const additions={};
 try{
  for(const [id,stem] of Object.entries(practiceItems)){
   if(P[id+'b']||P[id+'a'])continue;
   for(const [side,date] of [['b','in'],['a','out']]){
    const file=stem+'-move-'+date+'.png';
    const image=new Image();
    image.src=practiceImages[file]||'photos/'+file;
    await image.decode();
    additions[id+side]=await photoJPEG(image);
   }
  }
 }catch{alert('Could not load practice photos. Open the built UnitLens.html file.');return}
 const ids=Object.keys(practiceItems).filter(id=>additions[id+'b']&&!P[id+'b']&&!P[id+'a']);
 if(!ids.length){alert('Each practice item already has photos. Remove both photos from an item to reload its pair.');return}
 const previous=JSON.stringify(state);
 state.practice??={};
 for(const id of ids){
  invalidate(+id);
  for(const side of ['b','a']){
   const k=id+side;
   P[k]=additions[k];state.practice[k]=true;
  }
 }
 if(!save()){
  const old=JSON.parse(previous);
  for(const id of ids){
   for(const side of ['b','a'])delete P[id+side];
   if(old.analyses[id])analyses[id]=old.analyses[id];
   if(D[id])D[id].verified=old.records[id].verified;
  }
  state.practice=old.practice;
  alert('Storage full. No practice photos were added.');return
 }
 go(0,rooms.indexOf('Kitchen'),+ids[0])
}

async function photoJPEG(file){
 const bitmap=await createImageBitmap(file),s=Math.min(1,1100/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');
 canvas.width=bitmap.width*s;canvas.height=bitmap.height*s;canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
 return canvas.toDataURL('image/jpeg',.76)
}
function zoomButton(i,side=''){
 const label=side?(side==='a'?'move-out photo':'move-in photo'):'comparison';
 return `<button class="zoomPhoto" aria-label="Zoom ${label} for ${esc(i.name)}" onclick="openZoom(this,${i.id},'${side}')"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/></svg>Zoom${side?'':' comparison'}</button>`
}
function photo(i,side){
 const k=i.id+side,v=P[k],name=side==='b'?'Move-in':'Move-out',input='<input type="file" accept="image/*" aria-label="'+(v?'Change the ':'Add a ')+name.toLowerCase()+' photo of '+i.name+'" onchange="upload(this,\''+k+'\')">';
 return v?'<div class="shot"><label title="Tap to change the photo"><span class="frame"><img alt="'+name+' photo" src="'+esc(v)+'">'+(side==='a'?'<i class="spot" id="spot'+i.id+'" style="'+outline(i.id)+'"></i>':'')+'</span>'+input+'</label><small>'+name+(state.practice?.[k]?', practice photo':'')+'</small>'+zoomButton(i,side)+'<button class="remove" aria-label="Remove the '+name.toLowerCase()+' photo" title="Remove" onclick="removePhoto(\''+k+'\')">×</button></div>'
 :'<label class="add"><b>＋ '+name+' photo</b>'+input+'</label>'
}
function removePhoto(k){invalidate(parseInt(k));delete P[k];if(state.practice)delete state.practice[k];save();render()}
async function upload(el,k){
 const file=el.files[0];if(!file)return;
 try{
 const id=parseInt(k),old=P[k],analysis=analyses[id],verified=D[id]?.verified;
 const jpeg=await photoJPEG(file);
 const practice=state.practice?.[k];if(practice)delete state.practice[k];
 invalidate(id);P[k]=jpeg;
 if(!save()){
   if(practice)state.practice[k]=true;
   if(old)P[k]=old;else delete P[k];
   if(analysis)analyses[id]=analysis;
   if(D[id])D[id].verified=verified;
   alert('Photo could not be saved. Try a smaller image.')}
 render()
 }catch{alert('Cannot open this image. Try JPEG or PNG.')}
}
const mark=x=>x?x+'/5':'Not rated';
const words=['','Unsafe','Poor','Fair','Good','Excellent'];
// Plain-language status shown to the manager.
function say(t,d){
 if(d?.needsRating)return 'Needs a rating';
 if(t.status==='Same rating')return t.check?(d?.verified?'Rating confirmed':'New mark, same rating'):'No change';
 return {Pending:'Not checked yet',Worse:'Got worse',Improved:'Got better','Cannot compare':'Can’t compare'}[t.status]
}
// Each room has its own floor. A room with another name gets a floor that no other room is using.
function floor(r){
 if(planArea[r])return 'f-'+planArea[r];
 const free=Object.values(planArea).filter(f=>!rooms.some(x=>planArea[x]===f));
 return 'f-'+(free[rooms.filter(x=>!planArea[x]).indexOf(r)]||'oth')
}
const swatch=r=>`<i class="sw ${floor(r)}"></i>`;
const tone=t=>t.risk?'danger':t.check||t.status==='Cannot compare'?'warn':'';
// Five cells: what remains is filled, what was lost since move-in is hatched.
// The rating in the colour that shows how the item is: green, yellow, orange or red.
const score=v=>`<b class="score n${v||0}">${mark(v)}</b>`;
function scale(b,a){
 const text=(b?'Move-in '+b+' of 5':'No move-in rating')+(a?', move-out '+a+' of 5':'');
 return `<span class="scale n${a||b||0}" role="img" aria-label="${text}">${[1,2,3,4,5].map(n=>`<i class="${a&&b?n<=Math.min(a,b)?'f':n<=b?'lost':n<=a?'gain':'':n<=(b||0)?'f':''}"></i>`).join('')}</span>`
}
function editor(i){
 const id=i.id,d=D[id],t=combined(i,d),open=openItems.includes(id);
 return `<article id="i${id}" class="item edge ${d&&!d.needsRating?'rate'+(d.a||0):''} ${open?'open':''}"><div class="itemhead" onclick="toggle(${id})"><button class="fold" aria-expanded="${open}" aria-controls="body${id}">${i.name}</button>${!open&&d&&!d.needsRating&&d.a?scale(i.b,d.a):''}<span class="tag ${tone(t)||(d?.needsRating?'warn':d?'soft':'')}">${say(t,d)}</span></div><div class="itembody" id="body${id}">
 <div class="baseline"><span>At move-in</span>${scale(i.b)}<b>${mark(i.b)}</b><small>${i.bn?i.bn+'. ':''}${/year/.test(i.age)?i.age+' old':i.age}.</small></div>
 <div class="ask">How is it now?</div><div class="rating">${[1,2,3,4,5,null].map(v=>`<button class="r${v||0} ${d?.a===v&&!d?.needsRating?'on':''}" onclick="update(${id},{a:${v},note:$('note${id}').value})">${v?v+'<small>'+words[v]+'</small>':'–<small>Not rated</small>'}</button>`).join('')}</div>
 <textarea id="note${id}" aria-label="${i.name} move-out notes" rows="2" placeholder="What changed? For example: deep scratch by the door" oninput="writeNote(${id},this.value)">${esc(d?.note)}</textarea>
 <div class="photos">${photo(i,'b')}${photo(i,'a')}</div><div id="ai${id}">${controls(i)}</div><div id="hint${id}">${hint(i)}</div><div id="again${id}">${recheck(i)}</div></div></article>`
}
function writeNote(id,note){
 invalidate(id);
 let d=D[id];if(!d){d=D[id]={a:null,note:'',needsRating:true}}
 Object.assign(d,{note,verified:false,decision:null});save();
 $('ai'+id).innerHTML=controls(itemOf(id));$('hint'+id).innerHTML=hint(itemOf(id));$('again'+id).innerHTML=recheck(itemOf(id));progress();
 const tag=$('i'+id).querySelector('.tag'),result=combined(itemOf(id),d);
 tag.textContent=say(result,d);
 tag.className='tag '+(tone(result)||(d.needsRating?'warn':'soft'));
 refreshCounts()
}
const why=(html,label='Why?')=>html?`<details class="reveal"><summary>${label}</summary>${html}</details>`:'';
const para=(t,name='')=>t?`<p>${name?'<b>'+name+'</b> ':''}${esc(t)}</p>`:'';
const seen=v=>(v.observation||'').split('\n').filter(l=>l&&!l.startsWith('Check in person')).map(l=>para(l.replace(' · ',': '))).join('');
// The suggestion in one line. Reasons and follow-up questions open on request.
function hint(i){
 const d=D[i.id],t=combined(i,d),v=analyses[i.id];
 if(t.status==='Worse')return !v?'':`<div class="result"><b>${lens} ${t.label?'suggests: '+t.label:'isn’t sure'}</b>${confidenceBadge(t.confidence)}${revise(d,t)}${why(para(t.why)+(t.guess?'':para(t.confidence?.reason))+para(v.question,'Worth asking:')+seen(v))}</div>`;
 const calm=t.status==='Improved'||t.status==='Same rating',open=t.check&&!d.verified;
 if(calm&&!d.needsRating&&(v||!t.check)){
  const title=open?(t.photo?'Check this rating':t.why?'Something new was noted':'Check this rating'):t.status==='Improved'?'Got better, no label needed':'Same as at move-in, no label needed';
  return `<div class="result ${open?'':'good'}"><b>${title}</b>${para(t.photo&&open?t.why:v?.reason||t.why)}${v?why(seen(v)):''}${open?`<button onclick="verify(${i.id})">Keep the ${mark(d.a)} rating</button>`:''}</div>`
 }
 return !t.why&&!t.check||d?.needsRating?'':`<p class="notice">${esc(t.why)}</p>${t.check&&!d.verified?`<button onclick="verify(${i.id})">Keep the ${mark(d.a)} rating</button>`:''}`
}
function verify(id){stay=id;D[id].verified=true;save();render()}
function summary(){
 const all=items.map(i=>({...combined(i,D[i.id]),i,d:D[i.id]}));
 return {all,issues:all.filter(x=>x.risk||x.check&&!x.d.verified||x.status==='Cannot compare'),pending:all.filter(x=>x.status==='Worse'&&!x.d.decision),pairs:items.filter(i=>P[i.id+'a']&&P[i.id+'b']).length}
}
function progress(){
 $('progress').innerHTML=`<div class="row"><span>Items checked</span><b>${count(items)} / ${items.length}</b></div><progress value="${count(items)}" max="${items.length}"></progress>`
}
function refreshCounts(){
 $('rooms').innerHTML=rooms.map((r,j)=>`<button class="row ${room===j?'on':''}" onclick="go(0,${j})"><span class="withicon">${roomIcon(r)}${r}</span><small>${count(group(j))}/${group(j).length}</small></button>`).join('');
 const chips=$('mobile');
 chips.innerHTML=rooms.map((r,j)=>`<button class="${room===j?'on':''}" onclick="go(0,${j})">${r} <small>${count(group(j))}/${group(j).length}</small></button>`).join('');
 const on=chips.querySelector?.('.on');if(on)chips.scrollLeft=on.offsetLeft-60
}
const tint={'Normal wear':'wear',Damage:'dmg',Maintenance:'mnt'};
// Drag to wipe between the two dates.
function compare(i){
 return `<div class="compare"><img alt="Move-in photo of ${i.name}" src="${esc(P[i.id+'b'])}"><img class="after" alt="Move-out photo of ${i.name}" src="${esc(P[i.id+'a'])}"><span>Move-in</span><span>Move-out</span><input type="range" min="0" max="100" value="28" aria-label="Slide between the move-in and move-out photos of ${i.name}" oninput="this.parentNode.style.setProperty('--x',this.value+'%')"></div>`
}
function sides({i,d}){
 const both=P[i.id+'b']&&P[i.id+'a'];
 return `<div class="sides"><div><small>Move-in, ${day(home().moveIn)}</small><p>${score(i.b)} ${i.bn||'No note'}</p></div><div><small>Move-out, ${day(home().moveOut)}</small><p class="note">${d&&!d.needsRating?score(d.a):'<b>Not rated yet</b>'} ${esc(d?.note)||'No note'}</p></div></div>
 ${both&&page===1?compare(i)+zoomButton(i):both||P[i.id+'b']||P[i.id+'a']?`<div class="photos">${['b','a'].map(s=>P[i.id+s]?`<div><img alt="${s==='b'?'Move-in':'Move-out'} photo of ${i.name}" src="${esc(P[i.id+s])}">${zoomButton(i,s)}</div>`:`<p class="nophoto">No ${s==='b'?'move-in':'move-out'} photo</p>`).join('')}</div>`:''}`
}
// A photo pair is optional for most items. Flag a missing half, not two absent photos.
function attentionReasons(x){
 const id=x.i.id,b=P[id+'b'],a=P[id+'a'],reasons=[];
 // The manager has decided, so nothing here still needs them. A missing move-in photo can never be retaken.
 if(!x.d?.needsRating&&(x.status==='Worse'&&x.d?.decision&&!(x.check&&!x.d.verified)||x.status==='Same rating'&&x.check&&x.d?.verified))return reasons;
 if(x.status==='Worse'&&!x.d?.decision)reasons.push('Choose a label');
 if(x.confidence?.level==='Low')reasons.push('Low confidence');
 if(x.check&&!x.d?.verified)reasons.push('Confirm the rating');
 if(x.d?.needsRating)reasons.push('Enter a rating');
 if(!!b!==!!a)reasons.push(b?'Add move-out photo':'Add move-in photo');
 if(b&&a){
   const entry=localChecks.get(id),status=analyses[id]?.visualStatus;
   if(b===a)reasons.push('Same photo on both dates');
   else if(status==='unclear'||status==='unavailable'||
     (entry?.before===b&&entry.after===a&&entry.result?.kind==='retake'))reasons.push('Retake photos');
 }
 return reasons;
}
// Run existing local checks even when Review opens before the room editor.
let attentionBatch=0;
function checkReviewPhotos(all){
 const ticket=++attentionBatch,pending=[];
 for(const {i} of all){
   const b=P[i.id+'b'],a=P[i.id+'a'];
   if(!b||!a||b===a)continue;
   const entry=localChecks.get(i.id);
   if(!entry||entry.before!==b||entry.after!==a)visualCheck(i.id);
   const current=localChecks.get(i.id);
   if(current&&!current.result)pending.push(current.pending);
 }
 if(pending.length)Promise.all(pending).then(()=>{
   if(page!==1||ticket!==attentionBatch)return;
   if(typing())document.activeElement.addEventListener('blur',()=>{
     if(page===1&&ticket===attentionBatch)render();
   },{once:true});
   else render();
 });
 return pending.length;
}
function reviewCard(x){
 const {i,d,status,why:reason,label,check}=x,ask=analyses[x.i.id]?.question||x.question,id=i.id,report=page===2,edit=`go(0,${rooms.indexOf(i.room)},${id})`;
 let action='';
 if(status==='Worse')action=report?`<div class="verdict ${tint[d.decision]||''}"><b>Manager label · ${d.decision||'Awaiting review'}</b>${d.why&&d.decision&&d.decision!==label?`<p>${esc(d.why)}</p>`:''}</div>`
 :`${analyses[id]?`<div class="ai"><h4>What ${lens} suggests</h4><b>${label?label:'Not sure'}</b>${confidenceBadge(x.confidence)}
 ${revise(d,x)}${para(reason)}${x.confidence?.level==='Low'&&label&&!x.guess?para(x.confidence.reason):''}${why((x.confidence?.level==='Low'&&label?'':para(x.confidence?.reason))+para(x.other?'Second check says '+x.other+'.':'')+para(ask,'Worth asking:'),'More')}</div>`:''}
 <div class="pick ${tint[d.decision]||'open'}"><h4>${d.decision?'Your label':'Choose a label'}</h4><div class="choices">${labels.map(l=>`<button class="${tint[l]} ${d.decision===l?'on':''}" aria-pressed="${d.decision===l}" onclick="decide(${id},'${d.decision===l?'':l}')">${l}${l===label?'<small>Suggested</small>':''}</button>`).join('')}</div>
 ${d.decision&&d.decision!==label?`<input class="why" maxlength="200" aria-label="Reason for your label" placeholder="Why? Shown in the report (optional)" value="${esc(d.why)}" oninput="setWhy(${id},this.value)">`:''}</div>`;
 else if(check)action=`<div class="line ${report?'':'pick '+(d.verified?'wear':'open')}">${report?'':`<h4>${d.verified?'Rating confirmed':'Confirm the rating'}</h4>`}<p>${d.verified?'Manager checked this and kept the rating.':esc(reason||analyses[id]?.reason)||'The evidence may not match the rating.'}</p>${report||d.verified?'':`<div class="choices"><button onclick="verify(${id})">Keep ${mark(d.a)}</button><button onclick="${edit}">Change rating</button></div>`}</div>`;
 else if(!report&&analyses[id]?.reason&&status!=='Cannot compare')action=`<div class="ai"><h4>What ${lens} says</h4>${para(analyses[id].reason)}</div>`;
 else if(reason)action=`<div class="line">${report?'':`<h4>${say(x,d)}</h4>`}<p>${esc(reason)}</p></div>`;
 return `<article data-item="${id}" class="edge ${itemState(x)[0]} ${id===current?'cur':''}">${report?`<div class="row head"><div><small>${swatch(i.room)}${i.room}</small><h3>${i.name}</h3></div><div class="drop">${i.b&&d?.a?scale(i.b,d.a):''}<span class="tag ${tone(x)}">${x.risk?'Unsafe · ':''}${say(x,d)}</span></div></div>`:`<div class="roomhead ${floor(i.room)}">${roomArt(i.room)}<h2>${i.name}</h2><div class="roomtools"><span class="tag">${i.room}</span><span class="tag ${x.risk?'danger':''}">${x.risk?'Unsafe · ':''}${say(x,d)}</span></div></div>`}
 ${report?'':para(notes(x).join('. '),'To do:')}
 ${report?'':'<div class="look"><section><h4>What changed</h4>'}${sides(x)}${report?'':'</section><section>'}${action}${!report&&status==='Worse'&&check&&!d.verified?`<button onclick="verify(${id})">Keep ${mark(d.a)} rating</button>`:''}${report?'':`<button class="link" onclick="${edit}">Edit inspection</button>`}${report?'':'</section></div>'}</article>`
}
// The card already asks for a label or a rating check, so only the other reasons need words.
const notes=x=>(x.flags||[]).filter(f=>!['Choose a label','Low confidence','Confirm the rating'].includes(f));
// One or two words for the list on the left.
function short(x){
 if(x.status==='Worse')return x.d.decision||'Choose label';
 if(x.check&&!x.d.verified)return 'Check rating';
 if(x.d?.needsRating)return 'Not rated';
 if(x.flags?.length)return 'Check photos';
 return {Improved:'Better','Cannot compare':'Can’t compare'}[x.status]||'Same'
}
const hasPhoto=x=>!!(P[x.i.id+'a']||P[x.i.id+'b']);
const plainRow=x=>`<div class="plain" data-item="${x.i.id}"><span><b>${x.i.name}</b> <small class="where-room">${x.i.room}</small>${x.i.bn||x.d?.note?`<small class="notes">${x.i.bn||'No note'} → ${esc(x.d?.note)||'No note'}</small>`:''}</span><span>${score(x.i.b)} → ${x.d&&!x.d.needsRating?score(x.d.a):'–'}</span></div>`;
// Changes first, unsafe items at the top. The order does not depend on decisions, so cards stay put while labelling.
function sections(all){
 const worse=all.filter(x=>x.status==='Worse');
 return [
 ['Got worse',[...worse.filter(x=>x.risk),...worse.filter(x=>!x.risk)]],
 ['New mark, same rating',all.filter(x=>x.status==='Same rating'&&x.check)],
 ['Can’t be compared',all.filter(x=>x.status==='Cannot compare')],
 ['Got better',all.filter(x=>x.status==='Improved')],
 ['No change',all.filter(x=>x.status==='Same rating'&&!x.check),1],
 ['Not checked yet',all.filter(x=>x.status==='Pending'),1]
 ].filter(s=>s[1].length)
}
const planArea={'Entrance':'ent','Living room':'liv',Kitchen:'kit',Bathroom:'bat',Bedroom:'bed','Laundry closet':'lau',Balcony:'bal'};
// One mark per item: what the manager needs to know at a glance.
function itemState(x){
 if(x.status==='Pending')return ['p','not checked'];
 if(x.status==='Worse')return x.d.decision?[tint[x.d.decision],x.d.decision.toLowerCase()]:['q','needs your label'];
 if(x.status==='Cannot compare')return ['x','can’t compare'];
 if(x.check&&!x.d.verified)return ['q','needs your check'];
 return ['s',x.status==='Improved'?'got better':'no change']
}
function floorPlan(all,inReport){
 return `<div class="plan ${rooms.length===7&&rooms.every(r=>planArea[r])?'':'free'}">${rooms.map((r,j)=>{
  const xs=all.filter(x=>x.i.room===r),done=count(group(j));
  return `<button class="${floor(r)}" style="grid-area:${planArea[r]||'auto'}" onclick="${inReport?`showPart('rooms',${j})`:`go(0,${j})`}">${roomArt(r)}<b>${r}</b><small>${done===xs.length?'All '+xs.length+' checked':done+' of '+xs.length+' checked'}</small><span class="marks">${xs.map(x=>{const [c,t]=itemState(x);return `<i class="${c}" title="${x.i.name}: ${t}"></i>`}).join('')}</span></button>`}).join('')}</div>
 <p class="legend">${[['p','Not checked'],['s','No change or better'],['q','Needs you'],['wear','Normal wear'],['dmg','Damage'],['mnt','Maintenance'],['x','Can’t compare']].map(([c,t])=>`<span><i class="${c}"></i>${t}</span>`).join('')}</p>`
}
function about(){
 const next=items.find(i=>!D[i.id]||D[i.id].needsRating);
 return `<section class="home about">
 <div class="band"><div class="lead">
 <h1>What is UnitLens?</h1>
 <p>UnitLens helps property managers compare move-in and move-out inspections. See what changed in each room without sorting through separate notes and photos.</p>
 <p>${lens}, our AI, can suggest normal wear, damage or maintenance. You decide what goes in the report.</p>
 <div class="flex wrap"><button class="primary big" onclick="tryDemo()">Try a Demo</button>
 <button class="big" onclick="${next?jumpTo(next):'go(0,0)'}">${Object.keys(D).length?'Resume Inspection':'Start Inspection'}</button></div>
 </div>
 <article class="case" id="demo" aria-labelledby="caseTitle">
 <small>Sample inspection · Kitchen</small><h2 id="caseTitle">Countertop</h2>
 <div class="observation"><b>Move-in</b><strong>5 / 5</strong><p>Clean surface with no visible marks.</p></div>
 <div class="observation"><b>Move-out</b><strong>3 / 5</strong><p>Round burn mark beside the stove.</p></div>
 <div class="exampleAI"><b>Example of what ${lens} suggests · Damage</b><p>The move-in record shows no marks. A single burn suggests a specific incident.</p></div>
 <div id="choices" hidden><h3>What would you report?</h3>
 <div class="flex wrap">${Object.keys(tint).map(t=>`<button aria-pressed="false" onclick="demoChoice(this)">${t}</button>`).join('')}</div>
 <p id="preview" role="status">Your choice only affects this demo.</p></div>
 </article></div>
 <div class="guide"><h2>How an inspection works</h2><ol>
 <li><h3>Walk through each room</h3><p>Use the sample or import a move-in record from Excel on Overview. Rate each item and add notes or photos.</p></li>
 <li><h3>Review changes</h3><p>Compare photos side by side. Ask ${lens} for a suggestion, check its reasoning and choose your own label.</p></li>
 <li><h3>Prepare the report</h3><p>Resolve missing ratings and open decisions, then print the report with your final labels.</p></li>
 </ol><h2>Where does the data go?</h2>
 <p>UnitLens saves the inspection in this browser. ${lens} is our AI. By default it runs on this computer through Ollama, which processes the notes and photos there. A linked phone shares inspection data with that computer.</p>
 <p>If you enable the optional OpenAI provider, requests to ${lens} send notes and photos to OpenAI. You can also complete an inspection without ${lens}.</p></div></section>`
}
function tryDemo(){
 $('choices').hidden=false;
 $('choices').querySelector('button').focus({preventScroll:true});
 $('demo').scrollIntoView({block:'nearest'})
}
function demoChoice(button){
 for(const option of $('choices').querySelectorAll('button'))option.setAttribute('aria-pressed',String(option===button));
 $('preview').textContent='Sample report · Kitchen · Countertop · '+button.textContent+' — Round burn mark beside the stove.'
}
function overview(){
 const {all,pending}=summary(),n=count(items),next=all.find(x=>x.status==='Pending');
 const [label,action]=!n?['Start in the '+rooms[0].toLowerCase(),'go(0,0)']:next?['Continue in the '+next.i.room.toLowerCase(),jumpTo(next.i)]:pending.length?['Review '+pending.length+' changes','go(1)']:['Open the report','go(2)'];
 return `<section class="home"><div class="band"><div class="lead"><h2>What changed in this apartment?</h2>
 <p>Walk through each room and rate what you see. UnitLens compares it with the move-in record, and ${lens}, our AI, suggests whether each change is normal wear, damage or maintenance. You make the final call.</p>
 <div class="flex wrap"><button class="primary big" onclick="${action}">${label}</button>${typeof location!=='undefined'&&location.protocol==='http:'&&!link.phone?'<button class="big" onclick="usePhone()">Use your phone</button>':''}</div></div>
 <div class="planwrap">${floorPlan(all)}</div></div>
 <div class="record" id="record"><h2>Move-in record</h2><p class="muted">${items.length} items in ${rooms.length} rooms, inspected ${day(home().moveIn)}${home().file?'. Loaded from '+home().file:''}</p>${recordBar()}<div class="cols">
 ${rooms.map((r,j)=>`<div class="room"><h3 class="${floor(r)}"><span>${r}</span></h3>${group(j).map(i=>`<div class="entry"><span>${i.name}${i.bn?`<small>${i.bn}</small>`:''}</span>${scale(i.b)}<b>${i.b||'–'}</b></div>`).join('')}</div>`).join('')}</div>${aiState.ready?`<p class="muted">${lens} is our AI. It uses ${esc(aiState.model)}, ${aiState.provider==='openai'?'through OpenAI':'running on '+(link.phone?'your':'this')+' computer'}. Your notes and photos ${aiState.provider==='openai'?'are sent to OpenAI when you ask for a label':'stay with you'}.</p>`:''}</div></section>`
}
function render(){
 progress();$('place').innerHTML=`<h1>${esc(home().name)}</h1><div class="muted">Move-in ${day(home().moveIn)}. Move-out ${day(home().moveOut)}.</div>`;document.title=home().name;
 $('nav').innerHTML=pages.map(navButton).join('');
 if(page===4){$('app').innerHTML=about();return}
 if(page===3){$('app').innerHTML=overview();return}
 if(!page){
 const last=room===rooms.length-1,here=group(room);
 // Open the first item that still needs a rating.
 if(!openItems)openItems=[(here.find(i=>!D[i.id]||D[i.id].needsRating)||here[0]).id];
 $('app').innerHTML=`<div class="grid"><div class="rooms" id="rooms"></div><section><div class="chips" id="mobile" aria-label="Rooms"></div><div class="roomhead ${floor(rooms[room])}">${roomArt(rooms[room])}<h2>${rooms[room]}</h2><div class="roomtools">${openItems.length>1?'<button class="dictate" onclick="closeAll()">Close all</button>':''}<button class="dictate" onclick="openVoice()">Dictate notes</button></div></div>
 ${aiState.provider&&!aiState.ready?'<p class="notice">'+esc(aiState.message)+'</p>':''}
 ${group(room).map(editor).join('')}<div class="row steps ${openItems.includes(here.at(-1).id)||!openItems.length?'':'later'}"><button ${room?'':'disabled'} onclick="go(0,${room-1})">Previous</button><button class="primary" onclick="${last?'go(1)':'go(0,'+(room+1)+')'}">${last?'Review changes':'Next: '+rooms[room+1]}</button></div></section>
 ${items.some(i=>i.sample)?`<aside><details class="practice"><summary>Practice mode</summary><p class="muted">Fill untouched items outside this room from the sample Move-out sheet. Your entries stay intact.</p><button class="wide" onclick="example()">Fill other rooms</button><p class="muted">Load illustrative pairs for the countertop, fridge and stove, and dishwasher. Items with photos are skipped.</p><button class="wide" onclick="loadPracticePhotos()">Load kitchen photos</button><details><summary>Photo credits</summary>${practiceCredits()}</details></details></aside>`:''}</div>`;refreshCounts();return
 }
 const {all,issues,pending,pairs}=summary(),report=page===2,left=items.length-count(items),conflicts=issues.filter(x=>x.check&&!x.d.verified).length;
 const missing=[report&&left&&left+' items not checked',pending.length&&pending.length+' labels to choose',conflicts&&conflicts+' rating to confirm',items.some(i=>i.sample)&&pairs<3&&(3-pairs)+' more photo pairs needed'].filter(Boolean);
 const checking=report?0:checkReviewPhotos(all);
 const flagged=report?[]:all.map(x=>({...x,flags:attentionReasons(x)})).filter(x=>x.flags.length);
 const whole=sections(all),n=s=>whole.find(x=>x[0]===s)?.[1].length||0,labelled=l=>all.filter(x=>x.status==='Worse'&&x.d.decision===l).length;
 const headline=`${n('Got worse')} of ${items.length} items got worse${n('Got better')||n('Can’t be compared')?`, ${n('Got better')} got better and ${n('Can’t be compared')} can’t be compared`:''}.`;
 const credits=Object.keys(state.practice||{}).length?practiceCredits():'';
 if(report){
  const tab=(k,t)=>`<button role="tab" aria-selected="${part===k}" class="${part===k?'on':''}" onclick="showPart('${k}')">${t}</button>`,sheet=(k,html)=>`<div class="part ${part===k?'cur':''}">${html}</div>`,jobs=departurePlan(all,P).tasks.length;
  $('app').innerHTML=`<section class="review report"><div class="row top"><h2>${missing.length?'Draft · ':''}Inspection report</h2><button class="primary" onclick="window.print()">Print / Save PDF</button></div>
  <div class="tabs" id="tabs" role="tablist">${tab('summary','Summary')}${tab('repairs','Repairs ('+jobs+')')}${tab('rooms','Room by room')}</div>
  ${sheet('summary',`<div class="summary"><p class="big">${headline}</p>
   <div class="tally">${labels.map(l=>`<span class="${tint[l]}"><b>${labelled(l)}</b> ${l}</span>`).join('')}</div>
   ${missing.length?`<p class="tag warn">Before this is final: ${missing.join(', ')}</p>`:'<p class="ok">✓ Every item is reviewed</p>'}<p class="muted">Labels were chosen by the property manager. This report doesn’t decide who pays.${home().locked?` Move-in record locked on ${lockedDay(home().locked)}.`:''}</p></div>
   <div class="where"><h3>Where the changes are</h3>${floorPlan(all,true)}</div>`)}
  ${sheet('repairs',workList(all,true)||'<p class="muted">No repairs or safety issues.</p>')}
  ${sheet('rooms',`<div class="chips always">${rooms.map((r,j)=>`<button class="${reportRoom===j?'on':''}" onclick="showPart('rooms',${j})">${swatch(r)}${r}</button>`).join('')}</div>
   ${rooms.map((r,j)=>{
    const xs=all.filter(x=>x.i.room===r),plain=xs.filter(x=>!hasPhoto(x)&&(x.status==='Pending'||x.status==='Same rating'&&!x.check)),cards=xs.filter(x=>!plain.includes(x)),k=xs.filter(x=>x.status==='Worse').length;
    return `<div class="sheetroom ${reportRoom===j?'cur':''}"><div class="roomhead ${floor(r)}">${roomArt(r)}<h2>${r}</h2><small>${k?k+' of '+xs.length+' got worse':'Nothing got worse'}</small></div>${cards.map(reviewCard).join('')}${plain.length?'<div class="panel">'+plain.map(plainRow).join('')+'</div>':''}</div>`}).join('')}${credits}`)}</section>`;return
 }
 // Keep the item on screen after a decision, so a reason can still be added.
 const shown=all.map(x=>flagged.find(f=>f.i.id===x.i.id)||x).filter(x=>only?x.i.id===stay||x.flags:x.status!=='Pending'||x.flags);
 // Grouped by room, like the walk through. Inside a room, changes come first.
 const list=rooms.map(r=>[r,sections(shown.filter(x=>x.i.room===r)).flatMap(s=>s[1])]).filter(s=>s[1].length),order=list.flatMap(s=>s[1]);
 if(!order.some(x=>x.i.id===current))current=(order.find(x=>flagged.some(f=>f.i.id===x.i.id))||order[0])?.i.id??null;
 const at=order.findIndex(x=>x.i.id===current),now=order[at],before=order[at-1],next=order[at+1];
 const start=all.find(x=>x.status==='Pending'),resume=start?jumpTo(start.i):'';
 if(!count(items)&&!order.length&&!flagged.length){
  $('app').innerHTML=`<section class="review"><div class="empty"><h2>Nothing to review yet</h2><p>Rate the rooms first. Everything that got worse will appear here, with a label suggested by ${lens} for you to accept or change.</p>
  <button class="primary big" onclick="${resume}">Start in the ${start.i.room.toLowerCase()}</button></div></section>`;return
 }
 $('app').innerHTML=`<section class="review inbox"><div class="row top"><h2>Review changes</h2><div class="filter"><button aria-pressed="${!only}" class="${only?'':'on'}" onclick="only=false;render()">All</button><button aria-pressed="${only}" class="${only?'on':''}" onclick="only=true;stay=null;render()">Needs attention (${flagged.length})</button></div></div>
 <div class="summary">${analyzePanel()}${missing.length||left?'':'<p class="ok">✓ Every item is reviewed</p>'}</div>
 ${left?`<p class="more">${left} item${left===1?' is':'s are'} not checked yet. <button class="link" onclick="${resume}">Continue in the ${start.i.room.toLowerCase()}</button></p>`:''}
 ${checking?'<p role="status">Checking photo pairs…</p>':only&&!order.length?'<p role="status" class="ok">No items match this filter.</p>':''}
 ${now?`<div class="split"><button class="listbutton" aria-expanded="${listOpen}" onclick="listOpen=!listOpen;render()">Item ${at+1} of ${order.length}: ${now.i.name}, ${now.i.room.toLowerCase()} <small>${listOpen?'Hide list':'Show list'}</small></button>
 <nav class="list ${listOpen?'open':''}" aria-label="Items to review">${list.map(([r,xs])=>{
  const todo=xs.filter(x=>x.flags).length,here=xs.some(x=>x.i.id===current);
  return `<button class="roomrow ${here?'here':''}" aria-expanded="${here}" onclick="pickRoom(${(xs.find(x=>x.flags)||xs[0]).i.id})">${roomIcon(r)}<b>${r}</b><small>${todo?todo+' to do':'Done'}</small></button>${here?xs.map(x=>`<button class="${x.i.id===current?'on':''}" ${x.i.id===current?'aria-current="true"':''} onclick="pick(${x.i.id})"><i class="${x.flags?'todo':''}"></i><span>${x.i.name}</span><small>${short(x)}</small></button>`).join(''):''}`}).join('')}</nav>
 <div class="pane" id="pane">${order.map(reviewCard).join('')}
 <div class="row steps"><button ${before?`onclick="pick(${before.i.id})"`:'disabled'}>Previous</button><small>${at+1} of ${order.length}</small><button class="primary" onclick="${next?'pick('+next.i.id+')':'go(2)'}">${next?'Next: '+next.i.name:'View report'}</button></div></div></div>`:''}
 ${credits}</section>`
}
useHome();render();connect();startLink();
