// Batch labels, second check, retry and accuracy report, with a simulated model.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {localAnalysis}=require('./server.cjs'),{report,cases}=require('./ai-eval.cjs');
const answer={label:'Damage',reason:'Localized burn',question:'How deep is it?'};
async function main(){
 let calls=0;
 const send=async()=>{calls++;return Response.json({done:true,message:{content:calls===1?'not json':'Sure:\n```json\n'+JSON.stringify(answer)+'\n```'}})};
 const v=await localAnalysis({id:4,a:2,note:'Deep burn'},'qwen3.5:4b',send);
 assert.equal(calls,3);assert.equal(v.label,'Damage');assert.equal(v.question,answer.question);assert.equal(v.uncertain,false);
 await assert.rejects(localAnalysis({id:4,a:2,note:'Deep burn'},'qwen3.5:4b',async()=>Response.json({done:true,message:{content:JSON.stringify({...answer,label:'Tenant pays'})}})));
 // Captions differ but the photo step flags nothing: the second look must catch it, and stay quiet otherwise.
 const photos={before:'data:image/jpeg;base64,/9j/AAAA',after:'data:image/jpeg;base64,/9j/BBBB',comparable:true};
 const look=async (change,missing='',id=3)=>localAnalysis({id,a:1,note:'Alarm is gone',...photos},'qwen3.5:4b',async(url,o)=>{
  const b=JSON.parse(o.body),need=b.format.required;
  if(!need.includes('label'))assert.ok(!o.body.includes('Alarm is gone'));
  const images=b.messages[1].images;
  if(need.includes('status'))assert.equal(images.length,2);
  if(need[0]==='change'){assert.equal(images,undefined);assert.equal(id,3)}
  const v=need.includes('label')?answer:need[0]==='change'?{change:missing}:need.includes('status')?{comparison:'Alarm then plate',status:'new',finding:change}:
    images[0]==='/9j/AAAA'?{condition:'no obvious defect',description:'White smoke alarm'}:
    {condition:'visible defect',description:'Mounting plate'};
  return Response.json({done:true,message:{content:JSON.stringify(v)}})});
 assert.match((await look('Alarm missing, only plate remains')).observation,/Check in person · Alarm missing/);
 assert.doesNotMatch((await look('No physical change')).observation,/Check in person/);
 assert.doesNotMatch((await look('')).observation,/Check in person/);
 assert.doesNotMatch((await look('Crack present in both images, not a new defect')).observation,/Check in person/);
 // The screen names the photos as the manager knows them.
 const named=(await look('Mark visible in image 2; absent in image 1')).observation;
 assert.match(named,/in the move-out photo; absent in the move-in photo/);assert.doesNotMatch(named,/image \d/);
 // Changing only the note must not read the photos again; asking for a fresh check must.
 let photoCalls=0;
 const memo=async(note,reuse)=>{photoCalls=0;return localAnalysis({id:2,a:3,note,before:photos.before,after:'data:image/jpeg;base64,/9j/MEMO',comparable:true,reuse},'qwen3.5:4b',async(url,o)=>{
  const need=JSON.parse(o.body).format.required;if(!need.includes('label')&&need[0]!=='question')photoCalls++;
  const v={label:'Damage',reason:note,question:'q',condition:'visible defect',description:'Mark',comparison:'x',status:'new',finding:'New mark'};
  return Response.json({done:true,message:{content:JSON.stringify(Object.fromEntries(need.map(k=>[k,v[k]])))}})})};
 const one=await memo('First note',true);assert.equal(photoCalls,3);
 const two=await memo('Second note',true);assert.equal(photoCalls,0);assert.equal(two.observation,one.observation);assert.equal(two.reason,'Second note');
 await memo('Second note',false);assert.equal(photoCalls,3);
 // Better or equal ratings get plain feedback, never a label, and a contradiction is flagged.
 const calm=(id,a,note,fits)=>localAnalysis({id,a,note},'qwen3.5:4b',async(url,o)=>{assert.ok(JSON.parse(o.body).format.required.includes('fits'));return Response.json({done:true,message:{content:JSON.stringify({summary:'A new unit was installed.',fits})}})});
 let r=await calm(12,5,'New one put in by the landlord','yes');assert.equal(r.label,null);assert.equal(r.reason,'A new unit was installed.');assert.equal(r.conflict,false);
 r=await calm(12,5,'Door is broken','no');assert.equal(r.label,null);assert.equal(r.conflict,true);
 r=await calm(8,3,'Light scratches','no');assert.equal(r.conflict,false);
 assert.match((await localAnalysis({id:12,a:5,note:''},'qwen3.5:4b',async()=>{throw Error('no call needed')})).reason,/repaired or replaced/);
 // A missing part is caught from the descriptions, for parts only.
 assert.match((await look('','Alarm removed, plate remains')).observation,/Check in person · Alarm removed/);
 assert.doesNotMatch((await look('','Alarm removed',2)).observation,/Check in person/);
 const el={},src=fs.readFileSync('UnitLens.html','utf8').match(/<script>([\s\S]*?)<\/script>/g).map(x=>x.slice(8,-9)).join('\n');
 await vm.runInNewContext(src+`
 (async()=>{
  assert.match(analysisSummary(),/No lower ratings/);
  for(const i of items)D[i.id]={...i.sample};
  go(1);assert.ok(!$('app').innerHTML.includes(' suggests</h4>'));
  aiState.ready=true;aiState.model='test-ai';aiState.provider='ollama';render();
  assert.ok($('app').innerHTML.includes('Get '+lens+' labels for 18 changed items'));
  await analyzeAll();
  assert.equal(waiting().length,0);assert.equal(Object.keys(analyses).length,18);
  assert.equal(summary().pending.length,18);
  assert.equal(combined(items[3],D[4]).other,null);
  assert.equal(combined(items[1],D[2]).other,'Normal wear');assert.equal(combined(items[1],D[2]).uncertain,true);
  assert.ok($('app').innerHTML.includes('Second check says Normal wear'));
  assert.ok(!$('app').innerHTML.includes('test-ai'));go(3);assert.ok($('app').innerHTML.includes('It uses test-ai'));go(1);
  // The stub answers Damage every time, but the missing alarm has no known cause.
  assert.equal(combined(items[2],D[3]).label,'Maintenance');assert.equal(combined(items[2],D[3]).guess,true);assert.equal(combined(items[2],D[3]).confidence.level,'Low');assert.equal(combined(items[8],D[9]).guess,undefined);assert.match($('app').innerHTML,/This is a best guess/);assert.equal(combined(items[8],D[9]).label,'Damage');
  assert.match(analyzePanel(),/18 of 18 labels. 1 is a best guess/);
  assert.match(hint(items[1]),/Low confidence/);
  assert.match($('app').innerHTML,/Low confidence/);
  const pred={label:'Maintenance',uncertain:false},same={...pred};
  const level=(v,b,a)=>evidenceConfidence(v,same,'Loose hinge',b,a).level;
  assert.equal(level(pred),'High');
  assert.equal(level(pred,'one'),'Medium');
  assert.equal(level(pred,'one','one'),'Low');
  assert.equal(level({...pred,visualStatus:'unclear'},'one','two'),'Low');
  assert.equal(level({...pred,visualStatus:'unchanged'},'one','two'),'Medium');
  assert.equal(level({...pred,conflict:true}),'Low');
  assert.equal(level({...pred,uncertain:true}),'Low');
  assert.equal(level({...pred,label:null}),'Low');
  // A best guess says what to do next. A firm suggestion says nothing extra.
  assert.match(revise({note:'Tap leaks. Tap is dry.'},{guess:true}),/Revise it/);assert.match(revise({note:'Alarm is gone'},{guess:true}),/maintenance records/);
  assert.match(revise({note:''},{guess:true}),/Add a note/);assert.equal(revise({note:'Tap leaks'},{}),'');
  assert.equal(bestGuess(items[16],'Towel bar is missing'),'Maintenance');assert.equal(bestGuess(items[25],'Small crack, same as at move-in'),'Maintenance');assert.equal(bestGuess(items[16],items[16].sample.note),'Damage');
  // An outlined mark with an unchanged rating asks for a check instead of saying that no label is needed.
  const keepD=D[10],keepV=analyses[10];
  D[10]={a:5,note:''};analyses[10]={label:null,reason:'The rating is the same as at move-in.',observation:'',visualStatus:'unavailable',marker:[400,400,600,600]};
  assert.equal(combined(items[9],D[10]).check,true);assert.match(hint(items[9]),/Check this rating/);assert.match(hint(items[9]),/possible mark/);assert.doesNotMatch(hint(items[9]),/no label needed/);
  verify(10);assert.match(hint(items[9]),/no label needed/);
  D[10]={a:5,note:''};delete analyses[10].marker;assert.match(hint(items[9]),/no label needed/);
  D[10]=keepD;if(keepV)analyses[10]=keepV;else delete analyses[10];
  const fresh={...pred,visualStatus:'new',uncertain:true};
  assert.equal(level(fresh,'one','two'),'High');
  assert.equal(evidenceConfidence(fresh,{label:null},'Loose hinge','one','two').level,'Medium');
  assert.equal(evidenceConfidence(fresh,{label:'Damage'},'Loose hinge','one','two').level,'Low');
  assert.equal(level({...fresh,label:null},'one','two'),'Low');assert.equal(level({...fresh,conflict:true},'one','two'),'Low');assert.equal(level({...fresh,visualStatus:'unclear'},'one','two'),'Low');
  go(2);assert.doesNotMatch($('app').innerHTML,/High confidence|Low confidence|Medium confidence/);go(1);
  analyses[2].label=null;
  aiState.model='different-model';
  assert.match(analyzePanel(),/18 of 18 labels. 2 are best guesses/);
  assert.doesNotMatch(analyzePanel(),/different-model/);
  update(2,{a:4,note:'Edited after the run'});
  assert.equal(analyses[2],undefined);
  assert.match(analyzePanel(),/labels for 1 changed item/);
 })()`,{assert,document:{getElementById:id=>el[id]??={}},window:{scrollTo(){}},localStorage:{getItem(){},setItem(){}},
  fetch:async()=>({ok:true,json:async()=>({...answer,model:'test-ai',observation:'',uncertain:false,conflict:false})})});
 assert.ok(report([{item:'x',note:'a|b',expected:'Damage',ai:'Damage',backup:'none',reason:'r'}]).includes('AI: 1 of 1'));
 // The same crack on both dates is not new, even when the model says so. Another mark, or a clean move-in photo, still counts.
 const crack='A long, dark crack runs horizontally across the white wall';
 const pair=(move,first,finding,detail)=>localAnalysis({id:2,a:5,note:'',before:'data:image/jpeg;base64,/9j/'+Math.random().toString(36).slice(2),after:'data:image/jpeg;base64,/9j/BBBB',comparable:true,detail},'qwen3.5:4b',async(u,o)=>{
  const b=JSON.parse(o.body),need=b.format.required;let v;
  if(need.includes('condition')){const before=b.messages[1].images[0]!=='/9j/BBBB';v={condition:before?move:'visible defect',description:before?first:crack}}
  else if(need.includes('status'))v={comparison:'Compared',status:'new',finding};
  else v={evidence:'e',verdict:'changed',kind:'physical',summary:'s',fits:'yes',change:''};
  return Response.json({done:true,message:{content:JSON.stringify(v)}})});
 assert.equal((await pair('visible defect',crack,crack)).visualStatus,'existing');
 assert.equal((await pair('visible defect',crack,crack,{before:'data:image/jpeg;base64,/9j/CCCC',after:'data:image/jpeg;base64,/9j/DDDD',zone:'overlap'})).visualStatus,'existing');
 assert.equal((await pair('visible defect',crack,'Fist-sized hole beside the window frame')).visualStatus,'new');
 assert.equal((await pair('no obvious defect','Plain white wall',crack)).visualStatus,'new');
 // Something that is simply gone gets no label, unless the note explains it.
 const gone=note=>localAnalysis({id:3,a:1,note},'qwen3.5:4b',async(u,o)=>Response.json({done:true,message:{content:JSON.stringify({label:'Damage',reason:'Loss',question:'q'})}}));
 const lost=await gone('Alarm is gone, only the bracket is left');assert.equal(lost.label,null);assert.match(lost.reason,/nothing here shows why/);assert.match(lost.question,/maintenance records/);
 assert.equal((await gone('Alarm smashed, only the bracket is left')).label,'Damage');
 for(const n of ['Metal has gone dull','Plastic gone yellow and brittle','Hinge has gone rusty'])assert.equal((await gone(n)).label,'Damage',n);
 for(const n of ['Alarm gone','It is completely gone with only a bracket','Alarm is gone and nobody knows why'])assert.equal((await gone(n)).label,null,n);
 assert.equal((await gone('Alarm was removed by building staff for replacement')).label,'Damage');
 assert.equal(cases.length,12);
 console.log('Batch labels, second check, retry and accuracy report passed with a simulated model.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
