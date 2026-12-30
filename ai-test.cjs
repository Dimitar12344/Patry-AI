const assert = require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {server,requestBody,validate}=require('./server.cjs');
const photo='data:image/jpeg;base64,/9j/AAAA';
const data={id:4,a:2,note:'Scorch mark',before:photo,after:photo};
const answer={label:'Damage',observation:'Surface <mark>',reason:'Localized burn',question:'Is it deep?',conflict:false,uncertain:true};
const response=v=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(v)}]}]});
const body=requestBody(data);
assert.equal(body.store,false);
assert.equal(body.input[0].content.filter(c=>c.type==='input_image').length,2);
assert.ok(!JSON.stringify(body).includes('10 cm wide'));
assert.throws(()=>requestBody({...data,after:'https://example.org/photo.jpg'}));
assert.throws(()=>requestBody({...data,a:6}));
assert.throws(()=>validate(response({...answer,label:'Other'}),data));
for(const [id,a] of [[22,3],[16,4],[12,5],[26,null]])assert.equal(validate(response(answer),{id,a}).label,null);
assert.equal(validate(response(answer),data).label,'Damage');
const unclear=response({...answer,label:'Unclassified'});
const bar=validate(unclear,{id:17,a:2,note:'Pulled out of the wall, two large holes left'});
assert.equal(bar.label,'Damage');
assert.equal(bar.uncertain,true);
assert.equal(validate(unclear,{id:17,a:2,note:''}).label,'Maintenance');
assert.equal(validate(unclear,{id:17,a:5,note:'Pulled out leaving large holes'}).label,null);
const elements={};
const ctx={assert,document:{getElementById:id=>elements[id]??={}},window:{scrollTo(){}},localStorage:{getItem(){},setItem(){}},fetch:async()=>({ok:true,json:async()=>validate(response(answer),data)})};
const src=fs.readFileSync('UnitLens.html','utf8').match(/<script>([\s\S]*?)<\/script>/g).map(s=>s.slice(8,-9)).join('\n');
async function check(){
 await vm.runInNewContext(src+`
 (async()=>{
 aiState.ready=true;
 update(4,{a:2,note:'Unusual defect'});decide(4,'Maintenance');
 await analyze(4);assert.equal(combined(items[3],D[4]).label,'Damage');
 assert.equal(D[4].decision,'Maintenance');
 assert.ok(controls(items[3]).includes('&lt;mark&gt;'));
 let task=analyze(4);update(4,{a:5});await task;
 assert.equal(analyses[4],undefined);
 assert.equal(combined(items[3],D[4]).label,undefined);
 })()`,ctx);
 const s=server('test',async(url,args)=>({ok:true,json:async()=>response(answer)}));
 await new Promise((resolve,reject)=>s.listen(0,'127.0.0.1',resolve).on('error',reject));
 try{
 const base='http://127.0.0.1:'+s.address().port;
 const post=origin=>fetch(base+'/api/analyze',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(2500)});
 assert.equal((await post('https://example.org')).status,403);
 const r=await post(base);assert.equal(r.status,200);assert.equal((await r.json()).label,'Damage');
 }finally{s.close()}
 console.log('Copilot checks passed with simulated provider.');
}
check().catch(e=>{console.error(e);process.exitCode=1});
