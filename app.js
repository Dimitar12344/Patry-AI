const $=s=>document.getElementById(s),rooms=[...new Set(items.map(i=>i.room))],pages=[[3,'Overview'],[0,'Walk through'],[1,'Review'],[2,'Report']];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const key='unitlens210-v1';
let state={records:{},photos:{}},page=3,room=0,only=false;
try{state=JSON.parse(localStorage.getItem(key))||state}catch{$('saved').textContent='Storage unavailable'}
const analyses=state.analyses??={};
const itemOf=id=>items.find(i=>i.id===id);
const D=state.records,P=state.photos,group=r=>items.filter(i=>i.room===rooms[r]),count=list=>list.filter(i=>D[i.id]&&!D[i.id].needsRating).length;
function keep(){
 try{localStorage.setItem(key,JSON.stringify(state));if(!link.on)$('saved').textContent='● Saved locally'}
 catch{$('saved').textContent='Storage full · unsaved';return false}return true
}
function save(){const ok=keep();if(ok)share();return ok}
function go(p,r=room,id){
 page=p;room=r;render();window.scrollTo(0,0);if(id)$('i'+id)?.scrollIntoView({block:'center'})
}
function update(id,changes){
 invalidate(id);
 D[id]={a:null,note:'',...D[id],...changes,needsRating:false,decision:null,verified:false,why:''};
 save();render()
}
function decide(id,v){D[id].decision=v||null;save();render()}
function setWhy(id,v){D[id].why=v.slice(0,200);save()}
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
 const k=i.id+side,v=P[k],name=side==='b'?'Move-in':'Move-out',input='<input type="file" accept="image/*" aria-label="'+name+' photo of '+i.name+'" onchange="upload(this,\''+k+'\')">';
 return v?'<div><small>'+name+(state.practice?.[k]?' · Practice photo':'')+'</small><img alt="'+name+' photo" src="'+esc(v)+'"><div class="flex"><label class="btn">Replace'+input+'</label><button class="btn" onclick="removePhoto(\''+k+'\')">Remove</button></div></div>'
 :'<label class="add"><b>＋ '+name+'</b><small>Add photo</small>'+input+'</label>'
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
const floor=r=>'f-'+(planArea[r]||'oth');
const swatch=r=>`<i class="sw ${floor(r)}"></i>`;
const tone=t=>t.risk?'danger':t.check||t.status==='Cannot compare'?'warn':'';
// Five cells: what remains is filled, what was lost since move-in is hatched.
function scale(b,a){
 const text=(b?'Move-in '+b+' of 5':'No move-in rating')+(a?', move-out '+a+' of 5':'');
 return `<span class="scale" role="img" aria-label="${text}">${[1,2,3,4,5].map(n=>`<i class="${a&&b?n<=Math.min(a,b)?'f':n<=b?'lost':n<=a?'gain':'':n<=(b||0)?'f':''}"></i>`).join('')}</span>`
}
function editor(i){
 const id=i.id,d=D[id],t=combined(i,d);
 return `<article id="i${id}" class="edge ${d&&!d.needsRating?'rate'+(d.a||0):''}"><div class="row"><h3>${i.name}</h3><span class="tag ${tone(t)||(d?.needsRating?'warn':d?'soft':'')}">${say(t,d)}</span></div>
 <div class="baseline"><span>Move-in</span>${scale(i.b)}<b>${mark(i.b)}</b><small>${i.bn?i.bn+'. ':''}Age at move-in: ${i.age.toLowerCase()}</small></div>
 <div class="ask">How is it now?</div><div class="rating">${[1,2,3,4,5,null].map(v=>`<button class="r${v||0} ${d?.a===v&&!d?.needsRating?'on':''}" onclick="update(${id},{a:${v},note:$('note${id}').value})">${v?v+'<small>'+words[v]+'</small>':'–<small>Not rated</small>'}</button>`).join('')}</div>
 <textarea id="note${id}" aria-label="${i.name} move-out notes" rows="2" placeholder="What changed? For example: deep scratch by the door" oninput="writeNote(${id},this.value)">${esc(d?.note)}</textarea>
 <div class="photos">${photo(i,'b')}${photo(i,'a')}</div><div id="ai${id}">${controls(i)}</div><div id="hint${id}">${hint(i)}</div></article>`
}
function writeNote(id,note){
 invalidate(id);
 let d=D[id];if(!d){d=D[id]={a:null,note:'',needsRating:true}}
 Object.assign(d,{note,verified:false,decision:null});save();
 $('ai'+id).innerHTML=controls(itemOf(id));$('hint'+id).innerHTML=hint(itemOf(id));$('audit').innerHTML=audit();progress();
 const tag=$('i'+id).querySelector('.tag'),result=combined(itemOf(id),d);
 tag.textContent=say(result,d);
 tag.className='tag '+(tone(result)||(d.needsRating?'warn':'soft'));
 refreshCounts()
}
function hint(i){
 const d=D[i.id],t=combined(i,d);
 return !t.why&&!t.check?'':`<div class="line"><b>✧ ${t.label?'Suggested: '+t.label:t.status==='Worse'&&analyses[i.id]?'No clear suggestion':say(t,d)}</b>${confidenceBadge(t.confidence)}<p>${esc(t.why)}</p>${t.question&&!analyses[i.id]?`<p class="muted"><b>Follow-up</b> ${esc(t.question)}</p>`:''}${t.check&&!d.verified?`<button onclick="verify(${i.id})">Keep the ${mark(d.a)} rating</button>`:''}</div>`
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
 <div class="line"><b>Before you leave</b><p>${pending.length} label${pending.length===1?'':'s'} to review</p><p>${pairs} photo pairs · Minimum 3</p>
 ${checklist(all)}</div>
 <button class="wide primary" onclick="go(1)">Review changes</button>`
}
function progress(){
 $('progress').innerHTML=`<div class="row"><span>Items checked</span><b>${count(items)} / ${items.length}</b></div><progress value="${count(items)}" max="${items.length}"></progress>`
}
function refreshCounts(){
 $('rooms').innerHTML=rooms.map((r,j)=>`<button class="row ${room===j?'on':''}" onclick="go(0,${j})"><span>${swatch(r)}${r}</span><small>${count(group(j))}/${group(j).length}</small></button>`).join('');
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
 return `<div class="sides"><div><small>Move-in, Sep 1, 2024</small><p><b>${mark(i.b)}</b> ${i.bn||'No note'}</p></div><div><small>Move-out, Dec 15, 2026</small><p class="note"><b>${d&&!d.needsRating?mark(d.a):'Not rated yet'}</b> ${esc(d?.note)||'No note'}</p></div></div>
 ${both&&page===1?compare(i):both||P[i.id+'b']||P[i.id+'a']?`<div class="photos">${['b','a'].map(s=>P[i.id+s]?`<img alt="${s==='b'?'Move-in':'Move-out'} photo of ${i.name}" src="${esc(P[i.id+s])}">`:`<p class="nophoto">No ${s==='b'?'move-in':'move-out'} photo</p>`).join('')}</div>`:''}`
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
 const {i,d,status,why,label,check}=x,ask=analyses[x.i.id]?.question||x.question,id=i.id,report=page===2,edit=`go(0,${rooms.indexOf(i.room)},${id})`;
 let action='';
 if(status==='Worse')action=report?`<div class="verdict ${tint[d.decision]||''}"><b>Manager label · ${d.decision||'Awaiting review'}</b>${d.why&&d.decision&&d.decision!==label?`<p>${esc(d.why)}</p>`:''}</div>`
 :`<div class="ai ${analyses[id]?'':'none'}">${analyses[id]?`<b>✧ ${label?'Suggested: '+label:'No clear suggestion'}</b>${confidenceBadge(x.confidence)}
 <p>${esc(why)}</p>`:'<p class="muted">No AI suggestion yet.</p>'}${ask?`<p class="muted"><b>Follow-up</b> ${esc(ask)}</p>`:''}${x.other?`<div><p class="tag warn">Second check says ${x.other}. Please decide.</p></div>`:''}${analyses[id]?`<small>Source: ${esc(analyses[id].model)}</small>`:''}
 </div><div class="pick"><div class="ask">Your label</div><div class="choices">${labels.map(l=>`<button class="${tint[l]} ${d.decision===l?'on':''}" aria-pressed="${d.decision===l}" onclick="decide(${id},'${d.decision===l?'':l}')">${l}${l===label?'<small>Suggested</small>':''}</button>`).join('')}</div>
 ${!d.decision?`<p class="muted">${label?'Tap a label to accept or correct the suggestion.':'Tap the label that fits.'}</p>`:!label?'<p class="ok">✓ Label saved</p>':d.decision===label?'<p class="ok">✓ Suggestion accepted</p>':'<p class="ok">✓ Your label replaces the suggestion</p>'}
 ${d.decision&&d.decision!==label?`<input class="why" maxlength="200" aria-label="Reason for your label" placeholder="Why? Shown in the report (optional)" value="${esc(d.why)}" oninput="setWhy(${id},this.value)">`:''}</div>`;
 else if(check)action=`<div class="line"><p>${d.verified?'Manager checked this and kept the rating.':esc(why)||'The evidence may not match the rating.'}</p>${report||d.verified?'':`<div class="choices"><button onclick="verify(${id})">Keep ${mark(d.a)}</button><button onclick="${edit}">Change rating</button></div>`}</div>`;
 else if(why)action=`<div class="line"><p>${esc(why)}</p></div>`;
 return `<article data-item="${id}" class="edge ${itemState(x)[0]}"><div class="row head"><div><small>${swatch(i.room)}${i.room}</small><h3>${i.name}</h3></div><div class="drop">${i.b&&d?.a?scale(i.b,d.a):''}<span class="tag ${tone(x)}">${x.risk?'Unsafe · ':''}${say(x,d)}</span></div></div>
 ${!report&&x.flags?.length?'<p class="tag warn">'+x.flags.join(' · ')+'</p>':''}
 ${sides(x)}${action}${!report&&status==='Worse'&&check&&!d.verified?`<button onclick="verify(${id})">Keep ${mark(d.a)} rating</button>`:''}${report?'':`<button class="link" onclick="${edit}">Edit inspection</button>`}</article>`
}
const hasPhoto=x=>!!(P[x.i.id+'a']||P[x.i.id+'b']);
const plainRow=x=>`<div class="plain" data-item="${x.i.id}"><span><b>${x.i.name}</b> <small>${x.i.room}</small></span><span>${mark(x.i.b)} → ${x.d&&!x.d.needsRating?mark(x.d.a):'–'}</span></div>`;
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
function floorPlan(all){
 return `<div class="plan">${rooms.map((r,j)=>{
  const xs=all.filter(x=>x.i.room===r),done=count(group(j));
  return `<button class="${floor(r)}" style="grid-area:${planArea[r]||'auto'}" onclick="go(0,${j})"><b>${r}</b><small>${done===xs.length?'All '+xs.length+' checked':done+' of '+xs.length+' checked'}</small><span class="marks">${xs.map(x=>{const [c,t]=itemState(x);return `<i class="${c}" title="${x.i.name}: ${t}"></i>`}).join('')}</span></button>`}).join('')}</div>
 <p class="legend">${[['p','Not checked'],['s','No change or better'],['q','Needs you'],['wear','Normal wear'],['dmg','Damage'],['mnt','Maintenance'],['x','Can’t compare']].map(([c,t])=>`<span><i class="${c}"></i>${t}</span>`).join('')}</p>`
}
function overview(){
 const {all,pending}=summary(),n=count(items),next=all.find(x=>x.status==='Pending');
 const [label,action]=!n?['Start in the '+rooms[0].toLowerCase(),'go(0,0)']:next?['Continue in the '+next.i.room.toLowerCase(),jumpTo(next.i)]:pending.length?['Review '+pending.length+' changes','go(1)']:['Open the report','go(2)'];
 return `<section class="home"><div class="band"><div class="lead"><h2>What changed in this apartment?</h2>
 <p>Walk through each room and rate what you see. UnitLens compares it with the move-in record, and the AI suggests whether each change is normal wear, damage or maintenance. You make the final call.</p>
 <div class="flex wrap"><button class="primary big" onclick="${action}">${label}</button>${typeof location!=='undefined'&&location.protocol==='http:'&&!link.phone?'<button class="big" onclick="usePhone()">Use your phone</button>':''}</div></div>
 <div class="planwrap">${floorPlan(all)}</div></div>
 <div class="record"><h2>Move-in record</h2><p class="muted">${items.length} items in ${rooms.length} rooms, inspected Sep 1, 2024</p><div class="cols">
 ${rooms.map((r,j)=>`<div class="room"><h3 class="${floor(r)}"><span>${r}</span></h3>${group(j).map(i=>`<div class="entry"><span>${i.name}${i.bn?`<small>${i.bn}</small>`:''}</span>${scale(i.b)}<b>${i.b||'–'}</b></div>`).join('')}</div>`).join('')}</div></div></section>`
}
function render(){
 progress();$('nav').innerHTML=pages.map(([p,t])=>`<button class="${page===p?'on':''}" onclick="go(${p})">${t}</button>`).join('');
 if(page===3){$('app').innerHTML=overview();return}
 if(!page){
 const last=room===rooms.length-1;
 $('app').innerHTML=`<div class="grid"><div class="rooms" id="rooms"></div><section><div class="chips" id="mobile" aria-label="Rooms"></div><div class="roomhead ${floor(rooms[room])}"><h2>${rooms[room]}</h2><small>Room ${room+1} of ${rooms.length}</small></div>
 <button class="wide dictate" onclick="openVoice()">Dictate or paste room notes</button>
 ${group(room).map(editor).join('')}<div class="row steps"><button ${room?'':'disabled'} onclick="go(0,${room-1})">Previous</button><button class="primary" onclick="${last?'go(1)':'go(0,'+(room+1)+')'}">${last?'Review changes':'Next: '+rooms[room+1]}</button></div></section>
 <aside><div class="panel copilot" id="audit">${audit()}</div><details class="panel practice"><summary>Practice mode</summary><p class="muted">Fill untouched items outside this room from the sample Move-out sheet. Your entries stay intact.</p><button class="wide" onclick="example()">Fill other rooms</button><p class="muted">Load illustrative pairs for the countertop, fridge and stove, and dishwasher. Items with photos are skipped.</p><button class="wide" onclick="loadPracticePhotos()">Load kitchen photos</button><details><summary>Photo credits</summary>${practiceCredits()}</details></details></aside></div>`;refreshCounts();return
 }
 const {all,issues,pending,pairs}=summary(),report=page===2,left=items.length-count(items),conflicts=issues.filter(x=>x.check&&!x.d.verified).length;
 const missing=[left&&left+' items not checked',pending.length&&pending.length+' labels to choose',conflicts&&conflicts+' rating to confirm',pairs<3&&(3-pairs)+' more photo pairs needed'].filter(Boolean);
 const checking=report?0:checkReviewPhotos(all);
 const flagged=report?[]:all.map(x=>({...x,flags:attentionReasons(x)})).filter(x=>x.flags.length);
 const list=sections(!report&&only?flagged:all),whole=sections(all),n=s=>whole.find(x=>x[0]===s)?.[1].length||0,labelled=l=>all.filter(x=>x.status==='Worse'&&x.d.decision===l).length;
 $('app').innerHTML=`<section class="review"><div class="row top"><h2>${report?(missing.length?'Draft · ':'')+'Inspection report':'Review changes'}</h2><button class="primary" onclick="${report?'window.print()':'go(2)'}">${report?'Print / Save PDF':'View report'}</button></div>
 <div class="summary"><p class="big">${n('Got worse')} of ${items.length} items got worse${n('Got better')||n('Can’t be compared')?`, ${n('Got better')} got better and ${n('Can’t be compared')} can’t be compared`:''}.</p>
 ${report?`<div class="tally">${labels.map(l=>`<span class="${tint[l]}"><b>${labelled(l)}</b> ${l}</span>`).join('')}</div>`:'<p class="muted">Suggestions are only a starting point. Your labels are the ones that appear in the report.</p>'+analyzePanel()}
 ${missing.length?`<p class="tag warn">${report?'Before this is final':'Still to do'}: ${missing.join(', ')}</p>`:'<p class="ok">✓ Every item is reviewed</p>'}</div>
 ${report?'':`<div class="filter" style="flex-wrap:wrap"><button aria-pressed="${!only}" class="${only?'':'on'}" onclick="only=false;render()">All changes</button><button aria-pressed="${only}" class="${only?'on':''}" onclick="only=true;render()">Needs attention (${flagged.length})</button></div>
 ${checking?'<p role="status">Checking photo pairs…</p>':only&&!flagged.length?'<p role="status" class="ok">No items match this filter.</p>':''}`}
 ${report?workList(all,true)+'<div class="where"><h3>Where the changes are</h3>'+floorPlan(all)+'</div>':''}
 ${list.map(([title,xs,plain])=>`<h2 class="group">${title} <small>${xs.length}</small></h2>${plain&&!(only&&!report)?xs.filter(hasPhoto).map(reviewCard).join('')+(xs.every(hasPhoto)?'':'<div class="panel">'+xs.filter(x=>!hasPhoto(x)).map(plainRow).join('')+'</div>'):xs.map(reviewCard).join('')}`).join('')}
 ${Object.keys(state.practice||{}).length?practiceCredits():''}
 ${report?'<p class="muted">Labels were chosen by the property manager. This report doesn’t decide who pays.</p>':''}</section>`
}
render();connect();startLink();
