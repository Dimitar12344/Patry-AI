const assert=require('node:assert/strict');
const {server,requestBody,localAnalysis,validate}=require('./server.cjs');
const {clean}=require('./phone.cjs');
const alarm={id:3,a:1,note:'Smoke alarm gone, only the bracket is left'};
const answer={observation:'',label:'Damage',uncertain:false,question:'Why?',reason:'Missing',conflict:false};
const cloud=v=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(v)}]}]});
const local=v=>({done:true,message:{content:JSON.stringify(v)}});
async function run(){
 for(const follow of [undefined,'unknown','existing']){
  const d={...alarm,follow};
  assert.equal(validate(cloud(answer),d).label,null);
  const held=await localAnalysis(d,'qwen3.5:4b',async()=>{throw Error('No model needed')});
  assert.equal(held.label,null);assert.equal(held.uncertain,true);
 }
 const service={...alarm,follow:'service'};
 assert.equal(clean('r:3',service).follow,'service');
 assert.equal(clean('r:3',{...alarm,follow:'bogus'}).follow,undefined);
 assert.throws(()=>requestBody({...alarm,follow:'incident'}));
 assert.match(JSON.stringify(requestBody(service)),/Maintenance removed it/);
 assert.equal(validate(cloud(answer),service).label,null);
 for(const label of ['Damage','Maintenance']){
  const result=await localAnalysis(service,'qwen3.5:4b',async(_,opts)=>{
   assert.match(opts.body,/Maintenance removed it/);
   return Response.json(local({...answer,label}));
  });
  assert.equal(result.label,label==='Damage'?null:label);
 }
 const facts={total:26,checked:2,pending:1,counts:{Maintenance:1,Damage:0,'Normal wear':0},taskCount:1,
  tasks:[{room:'Kitchen',item:'Tap',note:'Drip',action:'Schedule a check',photo:'not for the model'}]};
 const draft={summary:'Two items checked.',repairs:'Schedule a check of the tap.'};
 for(const provider of ['ollama','openai']){
  const fake=async(_,options)=>{
   assert.doesNotMatch(options.body,/not for the model/);
   assert.match(options.body,/Drip/);
   return Response.json(provider==='ollama'?local(draft):cloud(draft));
  };
  const s=server('test',fake,provider==='ollama'?'qwen3.5:4b':undefined);
  await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
  try{
   const origin='http://127.0.0.1:'+s.address().port;
   const post=f=>fetch(origin+'/api/brief',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({provider,facts:f})});
   assert.equal((await post({...facts,checked:100})).status,400);
   const r=await post(facts);assert.equal(r.status,200);assert.deepEqual(await r.json(),draft);
  }finally{s.close()}
 }
 console.log('Follow-up evidence, uncertainty, sync and report drafts passed with simulated providers.');
}
run().catch(e=>{console.error(e);process.exitCode=1});
