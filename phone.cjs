// Phone link: opens a second, code-protected address on the local Wi-Fi and keeps the shared inspection in memory.
const os=require('node:os'),crypto=require('node:crypto');
const qrcode=require('./vendor/qrcode.js');
const {runInNewContext}=require('node:vm');
const cleanRecord=runInNewContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'record.js'),'utf8')+'\ncleanRecord');
const labels=['Normal wear','Damage','Maintenance'];
const text=(v,max)=>typeof v==='string'?v.slice(0,max):'';
// Rebuild every value from known fields, so nothing unexpected reaches the other screen.
function clean(key,v){
 if(!/^(r:\d{1,6}|v:\d{1,6}|p:\d{1,6}[ab]|x:|m:)$/.test(key))throw Error('key');
 if(v===null)return null;
 if(key[0]==='p'){
  if(typeof v!=='string'||v.length>3000000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]*={0,2}$/.test(v))throw Error('photo');
  return v;
 }
 if(typeof v!=='object'||Array.isArray(v))throw Error('value');
 if(key[0]==='m')return cleanRecord(v);
 if(key[0]==='x')return Object.fromEntries(Object.keys(v).filter(k=>/^\d{1,6}[ab]$/.test(k)&&v[k]===true).map(k=>[k,true]));
 if(key[0]==='r'){
  if(![null,1,2,3,4,5].includes(v.a))throw Error('rating');
  return {a:v.a,note:text(v.note,4000),needsRating:v.needsRating===true,decision:labels.includes(v.decision)?v.decision:null,verified:v.verified===true,why:text(v.why,200)};
 }
 const m=v.marker;
 const valid=Array.isArray(m)&&m.length===4&&m.every(x=>Number.isInteger(x)&&x>=0&&x<=1000)&&m[0]<m[2]&&m[1]<m[3];
 return {...(valid?{marker:m}:{}),visualStatus:['new','existing','unchanged','unclear','unavailable'].includes(v.visualStatus)?v.visualStatus:null,model:text(v.model,80),label:labels.includes(v.label)?v.label:null,reason:text(v.reason,1200),observation:text(v.observation,1200),question:text(v.question,1200),uncertain:v.uncertain===true,conflict:v.conflict===true};
}
function addresses(){
 // Unusual network? Set UNITLENS_PHONE_IP to this computer's Wi-Fi address.
 if(process.env.UNITLENS_PHONE_IP)return [process.env.UNITLENS_PHONE_IP];
 const skip=/vethernet|wsl|virtualbox|vmware|loopback|tailscale|zerotier|vpn|docker|hyper-v|tun|tap/i;
 const rank=ip=>ip.startsWith('192.168.')?0:ip.startsWith('10.')?1:2;
 return Object.entries(os.networkInterfaces()).flatMap(([name,list])=>(list||[])
  .filter(a=>(a.family==='IPv4'||a.family===4)&&!a.internal&&/^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address))
  .map(a=>({ip:a.address,poor:skip.test(name)}))).sort((a,b)=>a.poor-b.poor||rank(a.ip)-rank(b.ip)).map(a=>a.ip);
}
class Phone{
 constructor(){this.stop()}
 stop(){this.server?.close();this.server?.closeAllConnections?.();this.server=null;this.code='';this.store=new Map();this.rev=0;this.seen=0;this.bad=0;this.hosts=[]}
 get on(){return !!this.server}
 // The code uses letters and digits that are hard to confuse.
 newCode(){const set='ABCDEFGHJKMNPQRSTUVWXYZ23456789';return Array.from(crypto.randomBytes(8),b=>set[b%set.length]).join('')}
 async start(makeServer,port,ips=addresses()){
  if(this.on)return;
  if(!ips.length)throw Error('No Wi-Fi or network address found. Connect this computer to the same Wi-Fi as your phone.');
  const server=makeServer();
  await new Promise((ok,fail)=>server.once('error',fail).listen(port,'0.0.0.0',ok));
  this.server=server;this.code=this.newCode();this.session=crypto.randomBytes(6).toString('hex');
  this.hosts=ips.map(ip=>ip+':'+server.address().port);
 }
 info(){
  if(!this.on)return {on:false};
  return {on:true,session:this.session,connected:Date.now()-this.seen<6000,links:this.hosts.map(h=>{
   const url='http://'+h+'/#'+this.code,q=qrcode(0,'M');q.addData(url);q.make();
   return {url,qr:q.createSvgTag({cellSize:6,margin:12,scalable:true})}})};
 }
 allowed(req){
  if(this.bad>=30)return false;
  const given=String(req.headers['x-unitlens-code']||'');
  if(this.code&&given===this.code){this.seen=Date.now();return true}
  this.bad++;return false;
 }
 sync({since=0,changes={}}){
  const entries=Object.entries(changes).map(([k,v])=>[k,clean(k,v)]);
  for(const [k,v] of entries)this.store.set(k,{v,rev:++this.rev});
  return {session:this.session,rev:this.rev,connected:Date.now()-this.seen<6000,
   changes:Object.fromEntries([...this.store].filter(([k,e])=>e.rev>since&&!(k in changes)).map(([k,e])=>[k,e.v]))};
 }
}
module.exports={Phone,clean,addresses};
