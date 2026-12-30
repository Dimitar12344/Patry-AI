// Phone link: access code, value checks, syncing both ways, and what stays closed.
const assert=require('node:assert/strict');
const {server}=require('./server.cjs'),{clean}=require('./phone.cjs');
assert.equal(clean('v:4',{visualStatus:'unclear'}).visualStatus,'unclear');
assert.equal(clean('v:4',{visualStatus:'made-up'}).visualStatus,null);
const photo='data:image/jpeg;base64,/9j/AAAA';
assert.equal(clean('r:4',{a:2,note:'Burn',decision:'<img>',extra:1}).decision,null);
assert.equal(clean('r:4',{a:2,note:'Burn',extra:1}).extra,undefined);
assert.equal(clean('v:4',{label:'Tenant pays',model:'m'}).label,null);
assert.equal(clean('p:4a',photo),photo);
for(const [k,v] of [['p:4a','https://example.org/a.jpg'],['__proto__',{}],['r:4',{a:9}],['p:4a','data:image/svg+xml;base64,AAAA']])assert.throws(()=>clean(k,v));
async function main(){
 const s=server('',async()=>{throw Error('offline')},'qwen3.5:4b',0,['127.0.0.1']);
 await new Promise(r=>s.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+s.address().port;
 const post=(b,path,body,code,origin=b)=>fetch(b+path,{method:'POST',headers:{origin,'Content-Type':'application/json',...(code?{'X-UnitLens-Code':code}:{})},body:JSON.stringify(body)});
 try{
  assert.deepEqual(await (await fetch(base+'/api/phone')).json(),{on:false});
  assert.equal((await post(base,'/api/sync',{})).status,404);
  assert.equal((await post(base,'/api/phone',{on:true},'','https://example.org')).status,403);
  const v=await (await post(base,'/api/phone',{on:true})).json();
  assert.equal(v.on,true);assert.ok(v.links[0].qr.startsWith('<svg'));
  const [wifi,code]=v.links[0].url.split('/#');assert.match(code,/^[A-Z2-9]{8}$/);
  assert.equal((await fetch(wifi+'/')).status,200);
  assert.equal((await fetch(wifi+'/api/status')).status,401);
  assert.equal((await post(wifi,'/api/sync',{},'WRONGXYZ')).status,401);
  assert.equal((await post(wifi,'/api/phone',{on:false},code)).status,404);
  const changes={'r:4':{a:2,note:'Burn'},'p:4a':photo};
  let r=await (await post(base,'/api/sync',{since:0,changes})).json();assert.equal(r.rev,2);
  r=await (await post(wifi,'/api/sync',{since:0},code)).json();
  assert.equal(r.changes['r:4'].note,'Burn');assert.equal(r.changes['p:4a'],photo);
  await post(wifi,'/api/sync',{since:r.rev,changes:{'r:5':{a:4,note:'Nail holes'},'p:4a':null}},code);
  const back=await (await post(base,'/api/sync',{since:2})).json();
  assert.deepEqual(Object.keys(back.changes).sort(),['p:4a','r:5']);assert.equal(back.changes['p:4a'],null);assert.equal(back.connected,true);
  assert.equal((await post(wifi,'/api/sync',{changes:{'r:4':{a:12}}},code)).status,400);
  await post(base,'/api/phone',{on:false});
  await assert.rejects(fetch(wifi+'/'));
  const again=await (await post(base,'/api/phone',{on:true})).json();
  assert.notEqual(again.links[0].url.split('#')[1],code);
 }finally{s.close();s.closeAllConnections()}
 console.log('Phone link: code, checks, two-way sync, stop and new code passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1});

assert.deepEqual(clean('v:4',{marker:[100,200,500,600]}).marker,[100,200,500,600]);
assert.equal(clean('v:4',{marker:[0,1,2,1001]}).marker,undefined);
assert.equal(clean('v:4',{marker:[300,100,50,200]}).marker,undefined);
