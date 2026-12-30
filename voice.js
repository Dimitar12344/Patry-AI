// Everyday names for the sample items, in order. Items from another apartment use their own names.
const spokenNames=[
 'door and lock|front door|door|lock','walls?','smoke (?:alarm|detector)|alarm',
 'laminate(?: flooring)?|flooring|floor','walls?','window and blinds|window|blinds?|slats?',
 'baseboard heater|heater','counter ?tops?|counter','cabinets?|cupboards?',
 'fridge and stove|fridge|refrigerator|stove|oven','tap|faucet','dish ?washer',
 'vinyl(?: flooring)?|flooring|floor','bathtub and tiles|bath ?tub|tub|tiles?|grout',
 'ceiling','sink and mirror|sink|mirror','towel (?:bar|rack|rail)','exhaust fan|fan',
 'carpet(?:ing)?|flooring|floor','door','closet|wardrobe','walls?','window',
 'washer and dryer|washing machine|washer|dryer','railing|rail|banister','floor|deck'
];
function spokenScore(text){
 // Decimal scores, measurements and corrections need a person to resolve them.
 if(/\b(?:\d+[.,]\d+|(?:one|two|three|four|five) point \w+)\s*(?:out of|\/)|\b(?:rated?|rating|score|give it)\D{0,10}\d+[.,]\d+|\b[1-5]\s*\/\s*5\s*(?:inch|in\b|cm\b|mm\b|ft\b|["″])|\b(?:actually|correction|instead)\b/i.test(text))return '';
 const re=/\b(one|two|three|four|five|[1-5])\s*(?:out of|\/)\s*(?:five|5)\b|\b(?:rating|rated|rate|score|give it)(?: is| it| of)?(?: a)?[ :,-]+(one|two|three|four|five|[1-5])\b/gi;
 const numbers=Array.from(text.matchAll(re),m=>{
   const v=(m[1]||m[2]).toLowerCase();
   return Number(v)||['','one','two','three','four','five'].indexOf(v)
 });
 const unknown=/\b(?:unrated|not (?:checked|rated)|no rating|cannot rate|can't rate)\b/i.test(text);
 if(unknown&&!numbers.length)return 'none';
 if(numbers.length!==1||unknown||/\b(?:not|was|previously|before|used to be)\s+(?:a )?(?:one|two|three|four|five|[1-5])\b/i.test(text))return '';
 return String(numbers[0]);
}
function splitInspection(text,allowed){
 const mentions=[];
 for(const i of allowed){
   const name=i.name.replace(/[^a-z0-9 ]/gi,' ').trim().split(/\s+/).join('\\W+');
   if(!name)continue;
   const re=new RegExp('\\b(?:'+(sampleItems.some(x=>sameItem(x,i))&&spokenNames[i.id-1]||name)+')\\b','gi');
   for(const m of text.matchAll(re))mentions.push({pos:m.index,i});
 }
 mentions.sort((a,b)=>a.pos-b.pos);
 const parts=mentions.filter((m,j)=>m.i!==mentions[j-1]?.i);
 const rows=new Map();
 parts.forEach(({pos,i},j)=>{
   const fragment=text.slice(j?pos:0,parts[j+1]?.pos).replace(/(?:[,;.]?\s+and\s+|[,;\s]+)(?:the\s+)?$/i,'').trim();
   rows.set(i.id,{i,note:[rows.get(i.id)?.note,fragment].filter(Boolean).join('. ')});
 });
 return Array.from(rows.values(),r=>({...r,score:spokenScore(r.note)}));
}
function voiceCommit(changes,allowed){
 if(!changes.length)return false;
 const seen=new Set();
 for(const c of changes){
   if(!allowed.some(i=>i.id===c.id)||seen.has(c.id)||![null,1,2,3,4,5].includes(c.a)||!c.note.trim()||c.note.length>4000)return false;
   seen.add(c.id);
 }
 const prev=changes.map(({id})=>({id,d:D[id]&&{...D[id]},v:analyses[id]}));
 for(const {id,a,note} of changes){
   invalidate(id);
   D[id]={a,note,decision:null,verified:false};
 }
 if(save())return true;
 for(const {id,d,v} of prev){
   if(d)D[id]=d;else delete D[id];
   if(v)analyses[id]=v;
 }
 return false;
}
function openVoice(){
 const current=group(room),Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','voice-title');
 dialog.style.cssText='color:inherit;width:min(540px,95vw);max-height:90dvh;border:1px solid #ccdcd5;border-radius:16px;padding:20px';
 dialog.innerHTML=`<div class="row"><h2 id="voice-title">${rooms[room]} · Room notes</h2><button id="dismissVoice">Close</button></div>
 <p>Name each item, describe what you see and say its rating out of five.</p>
 <small>${current.map(i=>i.name).join(' · ')}</small>
 <textarea rows="5" maxlength="4000" id="transcript" aria-label="Room transcript" placeholder="Type, paste or dictate observations…"></textarea>
 <div class="flex wrap"><button id="listenVoice" ${Speech?'':'disabled'}>Start dictation</button><button class="primary" id="parseVoice">Review entries</button></div>
 <p class="muted">${Speech?'Your browser may send audio to its speech service. Use fictional observations only.':'Dictation is unavailable in this browser. Type or paste your notes above.'}</p>
 <p id="voiceStatus" role="status"></p><div id="voiceRows"></div>`;
 document.body.appendChild(dialog);
 const input=$('transcript'),status=$('voiceStatus'),listen=$('listenVoice'),parse=$('parseVoice'),list=$('voiceRows');
 let mic=null;
 function clear(){list.replaceChildren();status.textContent=''}
 dialog.onclose=()=>{const active=mic;mic=null;active?.abort();dialog.remove()};
 $('dismissVoice').onclick=()=>dialog.close();
 input.oninput=clear;
 listen.onclick=()=>{
   if(mic){mic.stop();listen.disabled=true;return}
   clear();
   const base=input.value.trim(),session=new Speech();
   mic=session;session.lang='en-CA';session.continuous=true;session.interimResults=true;
   const restore=()=>{
     mic=null;listen.disabled=false;listen.textContent='Start dictation';input.readOnly=false;parse.disabled=false;
   };
   session.onresult=e=>{
     if(mic!==session)return;
     input.value=[base,...Array.from(e.results,r=>r[0].transcript.trim())].filter(Boolean).join(' ');
   };
   session.onerror=e=>{
     if(mic!==session)return;
     restore();status.textContent=e.error==='not-allowed'?'Microphone access denied. Type or paste your notes.':'Dictation interrupted. Check the text or enter notes manually.';
   };
   session.onend=()=>{
     if(mic!==session)return;
     restore();status.textContent='Check the transcript before reviewing entries.';
   };
   try{
     session.start();input.readOnly=true;parse.disabled=true;
     listen.textContent='Stop dictation';status.textContent='Listening…';
   }catch{restore();status.textContent='Could not start dictation. Type or paste notes instead.'}
 };
 parse.onclick=()=>{
   clear();
   const rows=splitInspection(input.value.trim(),current);
   if(!rows.length){status.textContent='No matching items. Mention an item listed above.';return}
   status.textContent='Check each note and rating. Saving replaces selected records and clears their previous labels. Photos stay attached.';
   list.innerHTML=rows.map(({i,note,score})=>{
     const prior=D[i.id];
     return `<div class="line">
     <label><input type="checkbox" id="use${i.id}" ${prior||analyses[i.id]?'':'checked'}> <b>${i.name}</b></label>
     ${prior?`<p class="muted">Existing · ${mark(prior.a)} · ${esc(prior.note)} ${esc(prior.decision)}</p>`:''}
     <textarea aria-label="${i.name} proposed note" rows="2" id="say${i.id}">${esc(note)}</textarea>
     <select aria-label="${i.name} proposed rating" id="score${i.id}"><option value="">Choose rating</option>
     ${['1','2','3','4','5','none'].map(v=>`<option value="${v}" ${score===v?'selected':''}>${v==='none'?'Unrated':v+' / 5'}</option>`).join('')}</select>
     ${!score?'<p class="warn">No single rating detected. Choose a rating or mark unrated.</p>':''}</div>`;
   }).join('')+'<button class="primary wide" id="applyVoice">Save selected items</button>';
   $('applyVoice').onclick=()=>{
     const changes=[];
     for(const {i} of rows){
       if(!$('use'+i.id).checked)continue;
       const value=$('score'+i.id).value,note=$('say'+i.id).value.trim();
       if(!value||!note||note.length>4000){status.textContent='Check the rating and note for '+i.name+'.';$(value?'say'+i.id:'score'+i.id).focus();return}
       changes.push({id:i.id,a:value==='none'?null:Number(value),note});
     }
     if(!changes.length){status.textContent='Select at least one entry.';return}
     if(!voiceCommit(changes,current)){status.textContent='Could not save. Check local storage. No records were replaced.';return}
     dialog.close();render();$('i'+changes[0].id).scrollIntoView({block:'center'});
   }
 };
 dialog.showModal();
}

