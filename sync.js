// Shares one inspection between the computer and a phone on the same Wi-Fi.
// Each screen keeps its own saved copy, so losing the connection never loses work.
const link={on:false,phone:false,code:'',session:'',rev:0,dirty:new Set(),shadow:new Map(),busy:false,ok:true,again:false};
const linkKey='unitlens-link';
const auth=()=>link.code?{'X-UnitLens-Code':link.code}:{};
const pack=(k,v)=>v===undefined||v===null?'':k[0]==='p'?v:JSON.stringify(v);
function readKey(k){
 const id=k.slice(2);
 return k[0]==='r'?D[id]:k[0]==='p'?P[id]:k[0]==='v'?analyses[id]:k[0]==='m'?state.apartment:state.practice;
}
function writeKey(k,v){
 const id=k.slice(2);
 if(k[0]==='m'){if(v)state.apartment=v;else delete state.apartment;useHome();return}
 if(k[0]==='x'){if(v)state.practice=v;else delete state.practice;return}
 const box=k[0]==='r'?D:k[0]==='p'?P:analyses;
 if(v===null)delete box[id];else box[id]=v;
}
const localKeys=()=>[...Object.keys(D).map(k=>'r:'+k),...Object.keys(P).map(k=>'p:'+k),...Object.keys(analyses).map(k=>'v:'+k),...(state.practice?['x:']:[]),...(state.apartment?['m:']:[])];
function remember(){try{localStorage.setItem(linkKey,JSON.stringify({code:link.phone?link.code:'',session:link.session,dirty:[...link.dirty]}))}catch{}}
// Called after every save: note what changed here, then send it.
function share(){
 if(!link.on)return;
 for(const k of new Set([...link.shadow.keys(),...localKeys()])){
  const now=pack(k,readKey(k));
  if(now!==(link.shadow.get(k)||'')){link.dirty.add(k);link.shadow.set(k,now)}
 }
 remember();
 if(link.dirty.size)exchange();
}
function typing(){const el=document.activeElement;return !!el&&(el.tagName==='TEXTAREA'||el.tagName==='INPUT'&&el.type!=='range'&&el.type!=='file')}
async function exchange(){
 if(!link.on)return;
 if(link.busy){link.again=true;return}
 link.busy=true;
 // Phones can freeze a request while the camera is open. Give up on it and send again, so nothing waits forever.
 const stop=new AbortController();link.stop=stop;
 try{
  // Send in small parts so several photos never make one huge request.
  const changes={},sent=[];let size=0;
  for(const k of link.dirty){
   const text=pack(k,readKey(k));
   if(sent.length&&size+text.length>2500000)break;
   changes[k]=readKey(k)??null;sent.push([k,text]);size+=text.length;
  }
  const wait=setTimeout(()=>stop.abort(),size>20000?30000:6000);
  const r=await fetch('/api/sync',{method:'POST',headers:{'Content-Type':'application/json',...auth()},body:JSON.stringify({since:link.rev,changes}),signal:stop.signal});
  if(!r.ok)throw Object.assign(Error('sync'),{status:r.status});
  const v=await r.json();clearTimeout(wait);
  for(const [k,text] of sent)if(pack(k,readKey(k))===text)link.dirty.delete(k);
  let changed=false;
  if(v.session!==link.session){
   // First contact: the computer's copy is the base, unless this phone still has unsent work.
   for(const k of localKeys())if(!(k in v.changes)&&!link.dirty.has(k)&&!(k in changes)){writeKey(k,null);link.shadow.delete(k);changed=true}
   link.session=v.session;
  }
  for(const [k,value] of Object.entries(v.changes)){
   if(link.dirty.has(k))continue;
   const text=pack(k,value);
   if(text!==pack(k,readKey(k))){writeKey(k,value);changed=true}
   link.shadow.set(k,text);
  }
  link.rev=v.rev;link.ok=true;link.connected=v.connected;
  if(changed){keep();link.stale=true}
  remember();
 }catch(e){link.ok=false;if(e.status===401||e.status===404)endLink()}
 finally{link.busy=false}
 showLink();
 // Do not redraw under someone's fingers.
 if(link.stale&&!typing()){link.stale=false;render()}
 if(link.again||link.ok&&link.dirty.size){link.again=false;exchange()}
}
// The computer stopped sharing or was restarted. Unsent work stays on this phone until the new code is scanned.
function endLink(){
 if(!link.phone){stopLink();return}
 clearInterval(link.timer);link.ended=true
}
function showLink(){
 if(!link.on)return;
 if(link.ended){$('saved').textContent='○ Not connected. Scan the code again';return}
 $('saved').textContent=link.phone?(link.ok?'● Synced with computer':'○ Offline, saved on this phone'):link.connected?'● Phone connected':'○ Waiting for phone';
 const s=$('phoneState');if(s)s.textContent=link.connected?'✓ Your phone is connected. You can close this window.':'Waiting for your phone…';
}
function beginLink(all){
 link.on=true;link.rev=0;link.ended=false;
 for(const k of localKeys()){if(all)link.dirty.add(k);link.shadow.set(k,pack(k,readKey(k)))}
 clearInterval(link.timer);link.timer=setInterval(exchange,1200);
 return exchange();
}
async function phonePost(body){
 const r=await fetch('/api/phone',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const v=await r.json();if(!r.ok)throw Error(v.error||'Could not start the phone link.');
 return v;
}
async function usePhone(){
 const box=document.createElement('dialog');box.className='phonebox';
 box.innerHTML='<p>Opening the phone link…</p>';document.body.appendChild(box);
 box.onclose=()=>box.remove();box.showModal();
 try{
  const fresh=!link.on,v=await phonePost({on:true});let n=0;
  if(fresh){link.session=v.session;await beginLink(true)}
  const draw=()=>{const l=v.links[n];box.innerHTML=`<div class="row"><h2>Use your phone</h2><button onclick="this.closest('dialog').close()">Close</button></div>
   <ol><li>Connect your phone to the same Wi-Fi as this computer.</li><li>Point the phone’s camera at this code and open the link.</li></ol>
   <div class="qr">${l.qr}</div><p class="muted">Or type this address: <b>${esc(l.url)}</b></p>
   <p id="phoneState" class="ok" role="status"></p>
   <p class="muted">If Windows asks, allow access on private networks. Only a phone with this code can connect.</p>
   <div class="flex wrap">${v.links.length>1?'<button id="otherLink">Doesn’t open? Try another address</button>':''}<button id="endLink">Stop sharing</button></div>`;
   if(v.links.length>1)$('otherLink').onclick=()=>{n=(n+1)%v.links.length;draw()};
   $('endLink').onclick=async()=>{await phonePost({on:false}).catch(()=>{});stopLink();box.close();render()};
   showLink()};
  draw();
 }catch(e){box.innerHTML=`<div class="row"><h2>Use your phone</h2><button onclick="this.closest('dialog').close()">Close</button></div><p class="tag danger">${esc(e.message)}</p>`}
}
function stopLink(){clearInterval(link.timer);link.on=false;link.connected=false;link.dirty.clear();link.shadow.clear();link.session='';remember();$('saved').textContent='● Saved locally'}
async function startLink(){
 if(typeof location==='undefined'||location.protocol!=='http:')return;
 let old={};try{old=JSON.parse(localStorage.getItem(linkKey))||{}}catch{}
 link.phone=location.hostname!=='127.0.0.1';
 for(const k of old.dirty||[])link.dirty.add(k);
 if(link.phone){
  link.code=location.hash.slice(1)||old.code||'';
  if(location.hash)history.replaceState(null,'',location.pathname);
  // A reload in the same session keeps this phone's copy; otherwise the computer's copy is loaded.
  await beginLink(false);connect();return;
 }
 try{
  const v=await (await fetch('/api/phone')).json();
  if(v.on){link.session=v.session;await beginLink(false)}else{link.dirty.clear();remember()}
 }catch{}
}
// Back from the camera or another app: drop any frozen request and sync right away.
document.addEventListener?.('visibilitychange',()=>{
 if(document.hidden||!link.on)return;
 if(link.busy){link.again=true;link.stop?.abort()}else exchange()
});
