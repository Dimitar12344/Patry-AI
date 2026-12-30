const aiState={ready:false,busy:null,message:'AI is off. Run Start-UnitLens to get suggested labels. You can still choose labels yourself.'};

let generation=0;
function invalidate(id){
 delete analyses[id];
 if(aiState.busy===id)generation++;
 if(D[id])D[id].verified=false;
 if(aiState.errorId===id)aiState.errorId=null;
}
// A review aid for a saved suggestion, never a probability or a decision.
function evidenceConfidence(v,second,note,before,after){
 const low=reason=>({level:'Low',reason});
 const medium=reason=>({level:'Medium',reason});
 if(v.conflict)return low('The evidence may contradict the rating. Verify the original records.');
 if(!v.label)return low('No clear label. Add evidence or choose a label after inspection.');
 if(second.label&&second.label!==v.label)return low('The AI and the text check disagree. Review the cause.');
 if(before&&after&&before===after)return low('The same photo was used twice. Take a separate move-out photo.');
 if(v.visualStatus==='unclear'||(before&&after&&v.visualStatus==='unavailable'))
   return low('The photos do not establish a reliable comparison. Retake them from the same angle.');
 if(v.visualStatus==='existing')return low('The mark may predate move-out. Check what actually got worse.');
 if(v.uncertain)return low('The analysis flagged uncertainty. Check the evidence in person.');
 if(before||after){
   if(!before||!after)return medium('Only one date has a photo. Verify the change against the original record.');
   if(v.visualStatus!=='new')return medium('The photos do not confirm a new defect. Check the written evidence.');
 }
 if(!note.trim())return medium('Only the images support this suggestion. Confirm the cause on site.');
 if(second.label===v.label&&!second.uncertain)
   return {level:'High',reason:'The AI and the text check agree on the note. Confirm the label before saving.'};
 return medium('The text check could not strongly support the suggestion. Review the note.');
}
function confidenceBadge(value){
 return value?` <span class="conf ${value.level.toLowerCase()}">${value.level} confidence</span>`:''
}
function combined(i,d){
 const t=assess(i,d),v=analyses[i.id];
 if(!v||!d||d.needsRating)return t;
 if(t.status==='Worse'){
  const hold=unresolved(i,d,v.label);
  if(hold)return {...t,label:null,why:hold,uncertain:true,confidence:{level:'Low',reason:'Verify the evidence before choosing a label.'},check:v.conflict||d.follow==='existing'};
  // Second check: a separate text matcher reads the note. Disagreement asks the manager to look closer.
  const second=localAdvice(i,d.note),match=second.label,other=match&&v.label&&match!==v.label?match:null;
  const confidence=evidenceConfidence(v,second,d.note,P[i.id+'b'],P[i.id+'a']);
  Object.assign(t,{label:v.label,why:v.reason,uncertain:confidence.level==='Low',other,confidence})
 }
 if(v.conflict&&t.status!=='Cannot compare')t.check=true;
 return t;
}
function checkButton(i){
 const id=i.id,v=analyses[id],hasEvidence=P[id+'a']||D[id]?.note.trim()||D[id]?.a;
 return aiState.ready?`<button class="${v?'again':'wide primary'}" ${aiState.busy||!hasEvidence?'disabled':''} onclick="analyze(${id})">${aiState.busy===id?'Checking…':v?'Check again with AI':'Check with AI'}</button>${aiState.provider==='openai'&&!v?'<small>Sends this item to OpenAI. Charges may apply.</small>':''}`:''
}
const recheck=i=>analyses[i.id]?checkButton(i):'';
// What the AI saw, in one sentence. The full descriptions open on request.
function controls(i){
 const id=i.id,v=analyses[id];
 const visual=visualCheck(id),error=aiState.errorId===id?'<p class="notice bad">'+esc(aiState.error)+'</p>':'';
 if(!v)return visual+error+checkButton(i);
 const lines=(v.observation||'').split('\n').filter(Boolean),found=lines.find(l=>l.startsWith('Check in person · '));
 const main=(found?found.slice(18):lines.at(-1)||'').replace(/^(upper |lower |middle )?(left|centre|right) · /,'').replace(/^Move-(in|out) · /,'');
 return `${main?`<p class="found"><b>The AI saw:</b> ${esc(main)}</p>`:''}${lines.length>1&&assess(i,D[id]).status!=='Worse'?why(seen(v),'More'):''}${error}`
}
async function analyze(id){
 if(!aiState.ready||aiState.busy)return;
 const ticket=++generation;
 const record={id,follow:D[id]?.follow,provider:aiState.provider,reuse:!analyses[id],a:D[id]?.a??null,note:D[id]?.note||'',before:P[id+'b'],after:P[id+'a']};
 // The server only knows the sample, so a loaded apartment sends the item itself.
 if(state.apartment){const {sample,...item}=itemOf(id);record.item=item;record.dates={in:home().moveIn,out:home().moveOut}}
 aiState.busy=id;aiState.errorId=null;render();
 try{
   visualCheck(id); // make sure the photo comparison has started, even from Review
   const comparison=localChecks.get(id);
   if(record.provider==='ollama'&&comparison&&comparison.before===record.before&&comparison.after===record.after){
     await comparison.pending;
     if(ticket!==generation)return;
     record.comparable=['check','quiet'].includes(comparison.result?.kind);
     if(comparison.result?.kind==='check'||comparison.result?.plane){
       try{record.detail=await detailPair(record.before,record.after,comparison.result)}
       catch{ if(comparison.result.plane)record.comparable=false }
       if(ticket!==generation)return;
     }
   }
   const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json',...auth()},body:JSON.stringify(record)});
   const v=await response.json();
   if(ticket!==generation||record.follow!==D[id]?.follow)return;
   if(!response.ok)throw Error(v.error||'Analysis unavailable.');
   analyses[id]=v;
   if(D[id]&&v.conflict)D[id].verified=false;
   save();
 }catch(e){
   if(ticket===generation){aiState.errorId=id;aiState.error=e.message+' No new findings applied.'}
 }finally{aiState.busy=null;render()}
}
// Label every changed item in one go. Stops if the manager leaves Review or an analysis fails.
const waiting=()=>summary().all.filter(x=>x.status==='Worse'&&!analyses[x.i.id]).map(x=>x.i.id);
async function analyzeAll(){
 if(!aiState.ready||aiState.busy)return;
 aiState.stop=false;aiState.errorId=null;
 for(const id of waiting()){
   if(aiState.stop||page!==1)break;
   await analyze(id);
   if(aiState.errorId)break;
 }
}
function analysisSummary(){
 const worse=summary().all.filter(x=>x.status==='Worse');
 if(!worse.length)return '<p class="muted">No lower ratings to analyze.</p>';
 const suggested=worse.filter(x=>labels.includes(x.label)).length;
 const unclear=worse.length-suggested;
 return '<p class="muted">The AI suggested '+suggested+' of '+worse.length+' labels.'+(unclear?' No clear suggestion for '+unclear+'.':'')+'</p>';
}
function analyzePanel(){
 if(!aiState.ready)return (aiState.provider?`<p class="notice">${esc(aiState.message)}</p>`:'');
 const left=waiting().length;
 if(aiState.busy)return `<p><b>The AI is checking ${esc(itemOf(aiState.busy).name.toLowerCase())}…</b> ${left} left</p><button onclick="aiState.stop=true;this.disabled=true;this.textContent='Stopping…'">Stop</button>`;
 return (aiState.errorId?'<p class="danger">'+esc(aiState.error)+'</p>':'')+(left?`<button class="primary" onclick="analyzeAll()">Get AI labels for ${left} changed item${left>1?'s':''}</button>${aiState.provider==='openai'?'<p class="muted">Sends notes and photos to OpenAI. API charges may apply.</p>':''}`:analysisSummary())
}
async function connect(){
 if(typeof location==='undefined'||location.protocol!=='http:')return;
 try{
   const r=await fetch('/api/status',{headers:auth()});if(!r.ok)return;
   const cfg=await r.json();
   aiState.ready=cfg.ready===true;
   aiState.model=cfg.model;aiState.provider=cfg.provider;
   aiState.message=aiState.ready?cfg.model+(cfg.provider==='openai'?' · OpenAI':link.phone?' · Free, runs on your computer':' · Free, runs on this computer'):'AI is off. '+(cfg.help||'AI not configured.');
   render()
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
   if(status==='Worse'&&!d.decision&&x.label===null)reasons.push('Clarify the cause');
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
function workList(all,report){
 const {tasks}=departurePlan(all,P);
 if(!tasks.length)return '';
 return `<section class="panel worklist"><h3>Safety and maintenance · ${tasks.length}</h3>
 <p class="muted">${report?'Unsafe items and items labelled Maintenance, most urgent first.':'Unsafe ratings appear here even before a label is chosen. Other tasks require a manager’s maintenance label.'}</p>
 ${tasks.map(({i,rank,action,source})=>`<div class="line"><div class="row"><b>${i.room} · ${i.name}</b>
 <span class="tag ${['danger','warn','soft'][rank]}">${['Urgent','Priority','Routine'][rank]}</span></div>
 <p>${action}</p><small>${source} · ${esc(D[i.id].note||'No note')}</small>
 ${report?'':`<button class="wide" onclick="${jumpTo(i)}">Review item</button>`}</div>`).join('')}</section>`
}

function followUp(i){
 const d=D[i.id],v=analyses[i.id];
 if(!d||d.needsRating||!d.a||d.a>=i.b)return '';
 const {question,choices,missing}=followOptions(i,d.note);
 const context=!missing&&v?.question&&!d.follow?para(v.question,'AI follow-up'):'';
 return `<div class="follow">${context}<label for="follow${i.id}">${esc(question)}</label>
 <select id="follow${i.id}" onchange="answerFollow(${i.id},this.value)">
 <option value="">Choose an answer (optional)</option>
 ${Object.entries(choices).map(([code,text])=>`<option value="${code}" ${d.follow===code?'selected':''}>${text}</option>`).join('')}</select>
 ${!v?para(unresolved(i,d)):''}
 ${d.follow?'<small>Answer saved separately. Your final label stays yours.</small>':''}
 ${!v&&aiState.ready&&page===1?checkButton(i):''}
 ${v&&page===1&&aiState.ready&&d.follow?checkButton(i):''}</div>`
}
function answerFollow(id,answer){
 const d=D[id];
 if(!d||!itemOf(id))return;
 if(answer)followEvidence(itemOf(id),{...d,follow:answer});
 invalidate(id);
 if(answer)d.follow=answer;else delete d.follow;
 save();render();
 $('follow'+id)?.focus?.({preventScroll:true});
}
function briefFacts(all){
 const tasks=departurePlan(all,P).tasks;
 const counts=Object.fromEntries(labels.map(label=>[label,all.filter(x=>x.status==='Worse'&&x.d.decision===label).length]));
 return {
  total:all.length,checked:count(items),pending:all.filter(x=>x.status==='Worse'&&!x.d.decision).length,
  counts,taskCount:tasks.length,
  tasks:tasks.slice(0,5).map(({i,action})=>({room:i.room,item:i.name,action,note:(D[i.id]?.note||'').slice(0,240)}))
 };
}
function briefPanel(){
 if(!aiState.ready)return '';
 return `<details class="brief"><summary>What needs attention after this inspection?</summary>
 <small>Draft a summary and suggest next steps for up to five priority repairs. Uses counts, manager labels and repair notes. No photos.
 ${aiState.provider==='openai'?'Sends these details to OpenAI. Charges may apply.':'Runs on the linked computer.'}</small>
 <button onclick="draftBrief(this)">Generate AI draft</button><div role="status"></div></details>`
}
async function draftBrief(button){
 const output=button.nextElementSibling;
 const facts=briefFacts(summary().all);
 button.disabled=true;output.textContent='Preparing a draft…';
 try{
  const response=await fetch('/api/brief',{method:'POST',headers:{'Content-Type':'application/json',...auth()},body:JSON.stringify({facts,provider:aiState.provider})});
  const draft=await response.json();
  if(!response.ok)throw Error(draft.error||'Draft unavailable.');
  if(!button.isConnected||JSON.stringify(facts)!==JSON.stringify(briefFacts(summary().all)))return;
  output.innerHTML='<small>AI draft · Verify before use. Excluded from print.</small>'+para(draft.summary)+
   (facts.tasks.length?para(draft.repairs,'Suggested next steps'):'');
  button.textContent='Regenerate AI draft';
 }catch(e){output.textContent=e.message}
 finally{button.disabled=false}
}
