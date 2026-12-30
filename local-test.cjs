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
 let expectedImages=['/9j/AAAA','/9j/BBBB'],verdict='new';
 let marker=[100,200,300,400];
 let fixture=false,reviewKind,reviewCount=0;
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
  const images=body.messages[1].images;
  assert.ok(!args.body.includes('light scratches'));
  assert.ok(!args.body.includes('move-out note'));
  if(truncated)return Response.json({done:true,done_reason:'length',message:{content:''}});
  const answer=value=>Response.json({done:true,message:{content:JSON.stringify(value)}});
  if(body.format.required.includes('box')){
    assert.deepEqual(images,['/9j/BBBB']);
    return answer({description:'chip',box:marker});
  }
  if(body.format.required.includes('condition')){
    assert.equal(images.length,1);
    if(fixture){
      assert.match(body.messages[1].content,/dents, cracks/);
      return answer({condition:'no obvious defect',description:'Intact fixture'});
    }
    assert.match(body.messages[1].content,/gouges|chips/);
    return answer(images[0]==='/9j/AAAA'
      ?{condition:'no obvious defect',description:'Dark surface'}
      :{condition:'visible defect',description:'Light surface with chip'});
  }
  if(body.format.required.includes('evidence')){
    reviewCount++;
    assert.deepEqual(images,['/9j/AAAA','/9j/BBBB']);
    assert.doesNotMatch(body.messages[1].content,/Chip near the edge/);
    if(body.format.required.includes('verdict'))return answer({verdict:reviewKind,evidence:'Same surface seen from different angles'});
    return answer({kind:reviewKind,evidence:reviewKind==='transient'?'Rotating blades':'Check the housing'});
  }
  assert.deepEqual(images,expectedImages);
  return answer({comparison:"Edge marks differ",status:verdict,finding:'Chip near the edge'});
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
  assert.match(result.observation,/Move-in · No obvious defect/);assert.doesNotMatch(result.observation,/Dark surface/);
  assert.doesNotMatch(result.observation,/Chip/);
  const matched=await (await post('ollama',true)).json();
  assert.match(matched.observation,/Chip/);
  assert.equal(matched.conflict,true);
  assert.equal(matched.label,null);
  const detail={zone:'upper left',before:'data:image/jpeg;base64,/9j/CCCC',after:'data:image/jpeg;base64,/9j/DDDD'};
  const inspect=detail=>fetch(origin+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({provider:'ollama',id:8,a:3,note:'',before:'data:image/jpeg;base64,/9j/AAAA',after:'data:image/jpeg;base64,/9j/BBBB',comparable:true,detail})});
  expectedImages=['/9j/CCCC','/9j/DDDD'];
  assert.match((await (await inspect(detail)).json()).observation,/upper left · Chip/);
  const overlap=await (await inspect({...detail,zone:'overlap'})).json();
  assert.match(overlap.observation,/Check in person · Chip/);
  assert.equal((await inspect({...detail,zone:'arbitrary'})).status,400);
  for(verdict of ['existing','unclear','unchanged']){
    const result=await (await inspect(detail)).json();
    assert.equal(result.conflict,false);
    assert.doesNotMatch(result.observation,/Check in person ·/);
  }
  assert.equal((await inspect({...detail,after:'bad'})).status,400);
  fixture=true;
  const fan=(name='Ceiling fan',zone=detail.zone)=>fetch(origin+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({provider:'ollama',id:8,item:{id:8,name,room:'Bedroom',b:4},
      dates:{in:'2024-01-01',out:'2025-01-01'},a:4,note:'',before:'data:image/jpeg;base64,/9j/AAAA',after:'data:image/jpeg;base64,/9j/BBBB',comparable:true,detail:{...detail,zone}})});
  for(const [initial,review,expected] of [['new','transient','unchanged'],['unclear','transient','unchanged'],
    ['new','unresolved','unclear'],['new','physical','new'],['existing','physical','existing']]){
    verdict=initial;reviewKind=review;
    const result=await (await fan()).json();
    assert.equal(result.visualStatus,expected);
    assert.equal(result.conflict,expected==='new');
    assert.equal(result.observation.includes('Check in person ·'),expected==='new');
  }
  assert.equal(reviewCount,5);
  verdict='new';
  for(const [item,review,expected] of [['Appliance heater','consistent','unchanged'],['Appliance heater','uncertain','unclear'],
    ['Appliance heater','changed','unclear'],['Washer','transient','unchanged'],['Washer','physical','unclear']]){
    reviewKind=review;
    const result=await (await fan(item,'overlap')).json();
    assert.equal(result.visualStatus,expected);
    assert.equal(result.conflict,false);
    assert.match(result.observation,/The aligned view/);
    assert.doesNotMatch(result.observation,/Check in person ·/);
  }
  assert.equal(reviewCount,10);
  fixture=false;
  const locate=async()=> (await (await fetch(origin+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},
    body:JSON.stringify({provider:'ollama',id:8,a:4,note:'',before:'data:image/jpeg;base64,/9j/AAAA',after:'data:image/jpeg;base64,/9j/BBBB',comparable:false,locate:true})})).json());
  const marked=await locate();
  assert.deepEqual(marked.marker,marker);
  assert.equal(marked.visualStatus,'unavailable');
  assert.equal(marked.conflict,false);
  assert.equal(marked.label,null);
  for(marker of [[0,0,1000,1000],[300,20,100,40],[-1,100,200,300],[1,2,3]]){
    const bad=await locate();
    assert.equal(bad.marker,undefined);
    assert.equal(bad.visualStatus,'unavailable');
  }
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
