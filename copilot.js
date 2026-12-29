const aiState={ready:false,busy:null,message:'Local mode · Start the Node server to enable photo analysis.'};

let generation=0;
function invalidate(id){
 delete analyses[id];
 if(aiState.busy===id)generation++;
 if(D[id])D[id].verified=false;
 if(aiState.errorId===id)aiState.errorId=null;
}
function combined(i,d){
 const t=assess(i,d),v=analyses[i.id];
 if(!v||!d)return t;
 if(t.status==='Worse')Object.assign(t,{label:v.label,why:v.reason,uncertain:v.uncertain});
 if(v.conflict&&t.status!=='Cannot compare')t.check=true;
 return t;
}
function controls(i){
 const id=i.id,v=analyses[id],hasEvidence=P[id+'a']||D[id]?.note.trim()||D[id]?.a;
 if(!aiState.ready&&!v)return '';
 return `<div class="line">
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
   aiState.message=aiState.ready?cfg.model+' configured · Choose Analyze on an item.':'Local mode · No API key configured.';
   if(!page){$('audit').innerHTML=audit();for(const i of group(room))$('ai'+i.id).innerHTML=controls(i)}
 }catch{}
}
