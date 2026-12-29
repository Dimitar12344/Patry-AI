const aiState={ready:false,busy:null,message:'Local mode · Photo comparisons run here. Start the server for GPT suggestions.'};

let generation=0;
function invalidate(id){
 delete analyses[id];
 if(aiState.busy===id)generation++;
 if(D[id])D[id].verified=false;
 if(aiState.errorId===id)aiState.errorId=null;
}
function combined(i,d){
 const t=assess(i,d),v=analyses[i.id];
 if(!v||!d||d.needsRating)return t;
 if(t.status==='Worse')Object.assign(t,{label:v.label,why:v.reason,uncertain:v.uncertain});
 if(v.conflict&&t.status!=='Cannot compare')t.check=true;
 return t;
}
function controls(i){
 const id=i.id,v=analyses[id],hasEvidence=P[id+'a']||D[id]?.note.trim()||D[id]?.a;
 const visual=visualCheck(id);
 if(!aiState.ready&&!v)return visual;
 return visual+`<div class="line">
 ${v?`<div class="kicker">${esc(v.model)} · Suggested findings</div>
 <p class="note">${esc(v.observation)}</p>
 ${assess(i,D[id]).status==='Worse'?'':'<p>'+esc(v.reason)+'</p>'}
 ${v.conflict?'<span class="tag warn">Check evidence against rating</span>':''}
 ${v.question?'<p class="note"><b>Follow-up</b> '+esc(v.question)+'</p>':''}`:''}
 ${aiState.errorId===id?'<p class="danger">'+esc(aiState.error)+'</p>':''}
 ${aiState.ready?`<small>Sends this item’s notes, ratings and attached photos to OpenAI. API charges may apply.</small>
 <button class="wide primary" ${aiState.busy||!hasEvidence?'disabled':''} onclick="analyze(${id})">${aiState.busy===id?'Analyzing…':v?'Analyze again':P[id+'a']?'Analyze with photos':'Analyze condition'}</button>`:''}</div>`
}
async function analyze(id){
 if(!aiState.ready||aiState.busy)return;
 const ticket=++generation;
 const record={id,a:D[id]?.a??null,note:D[id]?.note||'',before:P[id+'b'],after:P[id+'a']};
 aiState.busy=id;aiState.errorId=null;render();
 try{
   const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(record)});
   const v=await response.json();
   if(ticket!==generation)return;
   if(!response.ok)throw Error(v.error||'Analysis unavailable.');
   analyses[id]=v;
   if(D[id]&&v.conflict)D[id].verified=false;
   save();
 }catch(e){
   if(ticket===generation){aiState.errorId=id;aiState.error=e.message+' No new findings applied.'}
 }finally{aiState.busy=null;render()}
}
async function connect(){
 if(typeof location==='undefined'||location.protocol!=='http:')return;
 try{
   const r=await fetch('/api/status');if(!r.ok)return;
   const cfg=await r.json();
   aiState.ready=cfg.ready===true;
   aiState.message=aiState.ready?cfg.model+' configured · Choose Analyze on an item.':'Local photo comparison · GPT not configured.';
   if(!page){$('audit').innerHTML=audit();for(const i of group(room))$('ai'+i.id).innerHTML=controls(i)}
 }catch{}
}
function departurePlan(rows,photos){
 const checks=[],tasks=[];
 for(const x of rows){
   const {i,d,status,risk,check}=x;
   const before=!!photos[i.id+'b'],after=!!photos[i.id+'a'];
   const notes=d?.note||'';
   const reasons=[];
   let priority=3;
   if(risk){reasons.push('Unsafe rating');priority=0}
   if(check&&!d?.verified){reasons.push('Verify rating against evidence');priority=Math.min(priority,1)}
   if(status==='Cannot compare'){
     reasons.push(!i.b?'Missing move-in rating':'Missing move-out rating');
     priority=Math.min(priority,2)
   }
   if(before!==after)reasons.push(before?'Missing move-out photo':'Missing move-in photo');
   if(status==='Worse'&&!d.decision&&!x.label)reasons.push('Clarify the cause');
   if(reasons.length)checks.push({i,reasons,priority});
   // Never turn a suggested classification into a manager-approved repair.
   if(!risk&&!(status==='Worse'&&d.decision==='Maintenance'))continue;
   const urgent=/\b(leak|wet|moisture|water stain|shuts off|flood)/i.test(notes)&&!(/\b(no|resolved|repaired|fixed)\b/i.test(notes));
   const rank=risk?0:urgent?1:2;
   const action=risk?'Escalate unsafe rating to building staff':
     urgent?'Check current conditions and repair status':'Schedule a maintenance check';
   tasks.push({i,rank,action,source:risk?'Unsafe rating':'Manager label'});
 }
 return {checks:checks.sort((a,b)=>a.priority-b.priority),tasks:tasks.sort((a,b)=>a.rank-b.rank)};
}
function jumpTo(i){return 'go(0,'+rooms.indexOf(i.room)+','+i.id+')'}
function checklist(all){
 const {checks}=departurePlan(all,P);
 const next=all.find(x=>x.status==='Pending');
 return (next?`<button class="flag" onclick="${jumpTo(next.i)}">Next unfinished item<br>${next.i.room} · ${next.i.name} →</button>`:'')+
 (checks.map(({i,reasons,priority})=>`<button class="flag ${priority===0?'danger':'warn'}" onclick="${jumpTo(i)}">${i.room} · ${i.name}<br>${reasons.join(' · ')} ↗</button>`).join('')||'<p class="muted">No flags on recorded items.</p>');
}
function workList(all,report){
 const {tasks}=departurePlan(all,P);
 if(!tasks.length)return '';
 return `<section class="panel"><h3>Safety and maintenance · ${tasks.length}</h3>
 <p class="muted">Unsafe ratings appear here even before a label is chosen. Other tasks require a manager’s maintenance label.</p>
 ${tasks.map(({i,rank,action,source})=>`<div class="line"><div class="row"><b>${i.room} · ${i.name}</b>
 <span class="tag ${['danger','warn','soft'][rank]}">${['Urgent','Priority','Routine'][rank]}</span></div>
 <p>${action}</p><small>${source} · ${esc(D[i.id].note||'No note')}</small>
 ${report?'':`<button class="wide" onclick="${jumpTo(i)}">Review item</button>`}</div>`).join('')}</section>`
}
