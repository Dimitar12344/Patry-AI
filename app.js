const $=s=>document.getElementById(s),rooms=[...new Set(items.map(i=>i.room))],pages=['Inspect','Review','Report'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='unitlens210-v1';
let state={records:{},photos:{}},page=0,room=0;
try{state=JSON.parse(localStorage.getItem(key))||state}catch{$('saved').textContent='Storage unavailable'}
const analyses=state.analyses??={};
const itemOf=id=>items.find(i=>i.id===id);
const D=state.records,P=state.photos,group=r=>items.filter(i=>i.room===rooms[r]),count=list=>list.filter(i=>D[i.id]&&!D[i.id].needsRating).length;
function save(){
 try{localStorage.setItem(key,JSON.stringify(state));$('saved').textContent='● Saved locally'}
 catch{$('saved').textContent='Storage full · unsaved';return false}return true
}
function go(p,r=room,id){
 page=p;room=r;render();window.scrollTo(0,0);if(id)$('i'+id)?.scrollIntoView({block:'center'})
}
function update(id,changes){
 invalidate(id);
 D[id]={a:null,note:'',...D[id],...changes,needsRating:false,decision:null,verified:false};
 save();render()
}
function decide(id,v){D[id].decision=v||null;save();render()}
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
function photo(i,side){
 const k=i.id+side,v=P[k],name=side==='b'?'Move-in':'Move-out';
 return '<div>'+(state.practice?.[k]?'<small>Practice photo</small>':'')+(v?'<img alt="'+name+' evidence" src="'+esc(v)+'">':'')+'<label class="btn">＋ '+name+' photo<input type="file" accept="image/*" onchange="upload(this,\''+k+'\')"></label> '+(v?'<button onclick="removePhoto(\''+k+'\')">Remove</button>':'')+'</div>'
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
const mark=x=>x?x+'/5':'Unrated';
function editor(i){
 const id=i.id,d=D[id],t=combined(i,d);
 return `<article id="i${id}"><div class="row"><h3>${i.name}</h3><span class="tag ${t.risk?'danger':d?'soft':''}">${t.status}</span></div>
 <div class="baseline"><div class="row"><b>Move-in · ${mark(i.b)}</b><small>Age at move-in · ${i.age}</small></div>${i.bn?'<p>'+i.bn+'</p>':''}</div>
 <b>Move-out rating</b><div class="rating">${[1,2,3,4,5,null].map(v=>`<button class="${d?.a===v&&!d?.needsRating?'on':''}" onclick="update(${id},{a:${v},note:$('note${id}').value})">${v||'Unrated'}</button>`).join('')}</div><div class="row"><small>1 · Unsafe</small><small>5 · Excellent</small></div>
 <textarea id="note${id}" aria-label="${i.name} move-out notes" rows="2" placeholder="What changed? Describe the condition…" oninput="writeNote(${id},this.value)">${esc(d?.note)}</textarea>
 <div class="photos">${photo(i,'b')}${photo(i,'a')}</div><div id="ai${id}">${controls(i)}</div><div id="hint${id}">${hint(i)}</div></article>`
}
function writeNote(id,note){
 invalidate(id);
 let d=D[id];if(!d){d=D[id]={a:null,note:'',needsRating:true}}
 Object.assign(d,{note,verified:false,decision:null});save();
 $('ai'+id).innerHTML=controls(itemOf(id));$('hint'+id).innerHTML=hint(itemOf(id));$('audit').innerHTML=audit();progress();
 const tag=$('i'+id).querySelector('.tag'),result=combined(itemOf(id),d);
 tag.textContent=result.status;
 tag.className='tag '+(result.risk?'danger':d.needsRating?'':'soft');
 refreshCounts()
}
function hint(i){
 const d=D[i.id],t=combined(i,d);
 return !t.why&&!t.check?'':`<div class="line"><b>✧ ${t.label||t.status}</b>${t.uncertain?' · Check evidence':''}<p>${esc(t.why)}</p>${t.question&&!analyses[i.id]?`<p class="muted">Follow-up · ${esc(t.question)}</p>`:''}${t.check&&!d.verified?`<button onclick="verify(${i.id})">Confirm recorded rating</button>`:''}</div>`
}
function verify(id){D[id].verified=true;save();render()}
function summary(){
 const all=items.map(i=>({...combined(i,D[i.id]),i,d:D[i.id]}));
 return {all,issues:all.filter(x=>x.risk||x.check&&!x.d.verified||x.status==='Cannot compare'),pending:all.filter(x=>x.status==='Worse'&&!x.d.decision),pairs:items.filter(i=>P[i.id+'a']&&P[i.id+'b']).length}
}
function audit(){
 const {all,pending,pairs}=summary();
 return `<div class="flex"><span class="star">✧</span><h3>Inspection copilot</h3></div>
 <p class="muted">${esc(aiState.message)}</p>
 <div class="line"><b>Before you leave</b><p>${pending.length} labels to review</p><p>${pairs} photo pairs · Minimum 3</p>
 ${checklist(all)}</div>
 <button class="wide primary" onclick="go(1)">Review changes →</button>`
}
function progress(){
 $('progress').innerHTML=`<div class="row"><b>Inspection progress</b><small>${count(items)} / ${items.length} recorded</small></div><progress value="${count(items)}" max="${items.length}"></progress>`
}
function refreshCounts(){
 $('rooms').innerHTML='<div class="kicker">Rooms</div>'+rooms.map((r,j)=>`<button class="row ${room===j?'on':''}" onclick="go(0,${j})">${r}<small>${count(group(j))}/${group(j).length}</small></button>`).join('');
 $('mobile').innerHTML=rooms.map((r,j)=>`<option value="${j}" ${j===room?'selected':''}>${r} · ${count(group(j))}/${group(j).length}</option>`).join('')
}
function reviewCard({i,d,status,why,risk,label,check,uncertain}){
 const id=i.id,report=page===2;
 return `<article><div class="row"><div><small>${i.room}</small><h3>${i.name}</h3></div><span class="tag ${risk?'danger':check||status==='Cannot compare'?'warn':''}">${risk?'Unsafe · ':''}${status}</span></div>
 <p>Move-in <b>${mark(i.b)}</b> · ${i.bn||'No note'}</p>
 <p class="note">Move-out <b>${d&&!d.needsRating?mark(d.a):'Pending'}</b> · ${esc(d?.note)||'No note'}</p>
 ${P[id+'b']||P[id+'a']?`<div class="photos">${['b','a'].map(s=>`<div><small>${s==='b'?'Move-in':'Move-out'}</small>${P[id+s]?`<img alt="Inspection photo" src="${esc(P[id+s])}">`:'<p>No photo</p>'}</div>`).join('')}</div>`:''}
 ${!report&&status==='Worse'?`<small>${esc(analyses[id]?.model||'Local text match')}</small>`:''}
 ${!report&&check&&!d?.verified?'<p class="warn">Review the evidence in Inspect.</p>':''}
 ${status==='Worse'?`<div class="line">${report?`<b>Manager label · ${d.decision||'Awaiting review'}</b>`:`<b>✧ ${label||'Insufficient evidence'}</b> ${uncertain?'· Verify evidence':''}<p>${esc(why)}</p>
 <div class="flex wrap">${label?`<button class="primary" onclick="decide(${id},'${label}')">Accept</button>`:''}<select aria-label="Manager label for ${i.name}" onchange="decide(${id},this.value)"><option value="">Choose label…</option>${labels.map(l=>`<option ${d.decision===l?'selected':''}>${l}</option>`).join('')}</select>${d.decision?'✓ Saved':''}</div>`}</div>`:why?`<p>${d.verified?'Manager confirmed the recorded rating.':esc(why)}</p>`:''}
 ${report?'':`<button class="wide" onclick="go(0,${rooms.indexOf(i.room)},${id})">Edit inspection</button>`}</article>`
}
function render(){
 progress();$('nav').innerHTML=pages.map((p,j)=>`<button class="${page===j?'on':''}" onclick="go(${j})">${p}</button>`).join('');
 if(!page){
 $('app').innerHTML=`<div class="grid"><div class="rooms panel" id="rooms"></div><section><select class="mobile" id="mobile" aria-label="Room" onchange="go(0,+this.value)"></select><div class="row top"><h2>${rooms[room]}</h2><small>Room ${room+1} of ${rooms.length}</small></div>
 <div class="top"><button onclick="openVoice()" class="primary wide">Dictate or paste room notes</button></div>
 ${group(room).map(editor).join('')}<div class="row"><button onclick="go(0,${Math.max(0,room-1)})">← Previous</button><button class="primary" onclick="${room===rooms.length-1?'go(1)':'go(0,'+(room+1)+')'}">${room===rooms.length-1?'Review':'Next room'} →</button></div></section>
 <aside><div class="panel copilot" id="audit">${audit()}</div><div class="panel"><h3>Practice mode</h3><p class="muted">Fill untouched items outside this room from the sample Move-out sheet. Your entries stay intact.</p><button class="wide" onclick="example()">Fill other rooms</button><p>Load illustrative pairs for the countertop, fridge and stove, and dishwasher. Items with photos are skipped.</p><button class="wide" onclick="loadPracticePhotos()">Load kitchen photos</button><details><summary>Photo credits</summary>${practiceCredits()}</details></div></aside></div>`;refreshCounts();return
 }
 const {all,issues,pending,pairs}=summary(),draft=count(items)<items.length||pending.length||pairs<3||issues.some(x=>x.check&&!x.d.verified),report=page===2;
 $('app').innerHTML=`<section class="review"><div class="row top"><h2>${report?(draft?'Draft · ':'')+'Inspection report':'Review changes'}</h2><button class="primary" onclick="${report?'window.print()':'go(2)'}">${report?'Print / Save PDF':'View report →'}</button></div>
 <div class="panel">${['Worse','Improved','Same rating','Cannot compare','Pending'].map(s=>`<span class="tag">${s} · ${all.filter(x=>x.status===s).length}</span> `).join('')}
 <p>${pending.length} labels outstanding · ${pairs} photo pairs · ${issues.filter(x=>x.check&&!x.d.verified).length} rating conflicts</p>
 ${issues.some(x=>x.risk)?'<p class="tag danger">Unsafe rating · '+issues.filter(x=>x.risk).map(x=>x.i.name).join(', ')+'</p>':''}
 ${report?'':'<p class="muted">Accept a suggestion or choose a different label. Only your decisions appear in the report.</p>'}</div>
 ${workList(all,report)}${all.map(reviewCard).join('')}${Object.keys(state.practice||{}).length?practiceCredits():''}</section>`
}
render();connect();

