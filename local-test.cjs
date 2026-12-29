const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {server,defaultLocalModel}=require('./server.cjs');
const html=fs.readFileSync('UnitLens.html','utf8');
const elements={};
const code=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]).join('\n');
const context={assert,location:{protocol:'file:'},document:{getElementById:id=>elements[id]??={}},localStorage:{getItem:()=>null}};
vm.runInNewContext(code+`
 assert.equal(Object.keys(practiceImages).length,6);
 assert.equal(aiState.ready,false);
 assert.equal(combined(items[3],{a:2,note:'Deep burn mark'}).label,undefined);
`,context);
async function test(){
 const model='qwen3.5:4b',urls=[];
 assert.equal(defaultLocalModel,model);
 for(const legacy of ['qwen3-vl:2b','qwen3-vl:2b-instruct','qwen3-vl:4b']) assert.doesNotThrow(()=>server('',fetch,legacy));
 assert.throws(()=>server('',fetch,'remote-model'));
 let offline=false,truncated=false;
 const send=async(url,args)=>{
  urls.push(url);
  assert.equal(args.redirect,'error');
  if(offline)throw Error('offline');
  if(url.endsWith('/tags'))return Response.json({models:[{name:model}]});
  assert.equal(args.headers.Authorization,undefined);
  const body=JSON.parse(args.body);
  assert.equal(body.model,model);
  assert.equal(body.think,false);
  if (body.format.required.includes('label')) {
    const decision={label:'Maintenance',reason:'The fitting failed.',question:'Is it still loose?'};
    return Response.json({done:true,message:{content:JSON.stringify(decision)}});
  }
  if(body.messages[1].images.length===1){
    assert.deepEqual(body.messages[1].images,['/9j/AAAA']);
    assert.deepEqual(body.format.required,['moveIn']);
  }else assert.deepEqual(body.messages[1].images,['/9j/AAAA','/9j/BBBB']);
  assert.ok(!args.body.includes('light scratches'));
  assert.ok(!args.body.includes('move-out note'));
  if(truncated)return Response.json({done:true,done_reason:'length',message:{content:''}});
  const captions={moveIn:'Dark surface',moveOut:'Light surface',possibleChange:'Chip near the edge'};
  return Response.json({done:true,message:{content:JSON.stringify(captions)}});
 };
 const s=server('unused',send,model);
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 try{
  const origin='http://127.0.0.1:'+s.address().port;
  const post=(provider,comparable=false)=>fetch(origin+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({id:8,note:'move-out note',a:3,before:'data:image/jpeg;base64,/9j/AAAA',after:'data:image/jpeg;base64,/9j/BBBB',provider,comparable})});
  assert.deepEqual(await (await fetch(origin+'/api/status')).json(),{model,ready:true,provider:'ollama'});
  assert.equal((await post('openai')).status,409);
  const result=await (await post('ollama')).json();
  assert.equal(result.label,null);
  assert.equal(result.model,'Ollama '+model);
  assert.equal(result.uncertain,true);
  assert.equal(result.conflict,false);
  assert.match(result.observation,/Move-in · Dark surface/);
  assert.doesNotMatch(result.observation,/Chip/);
  const matched=await (await post('ollama',true)).json();
  assert.match(matched.observation,/Chip/);
  assert.equal(matched.conflict,true);
  assert.equal(matched.label,null);
  const duplicate=await fetch(origin+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({provider:'ollama',id:8,a:3,note:'',before:'data:image/jpeg;base64,/9j/AAAA',after:'data:image/jpeg;base64,/9j/AAAA',comparable:true})});
  const identical=await duplicate.json();
  assert.match(identical.observation,/same photo/);
  assert.doesNotMatch(identical.observation,/Chip/);
  assert.equal(identical.conflict,false);
  const lower=await fetch(origin+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({provider:'ollama',id:8,a:2,note:'Fitting gave way'})});
  const suggestion=await lower.json();
  assert.equal(suggestion.label,'Maintenance');
  assert.equal(suggestion.reason,'The fitting failed.');
  assert.equal(suggestion.question,'Is it still loose?');
  truncated=true;
  const incomplete=await post('ollama');
  assert.equal(incomplete.status,502);
  assert.match((await incomplete.json()).error,/stopped before completing/);
  offline=true;
  assert.equal((await post('ollama')).status,502);
  assert.equal((await (await fetch(origin+'/api/status')).json()).ready,false);
  assert.ok(urls.every(url=>url.startsWith('http://127.0.0.1:11434/api/')));
 }finally{s.close()}
 console.log('Model-only suggestions and mock Ollama checks passed');
}
test().catch(e=>{console.error(e);process.exitCode=1});
