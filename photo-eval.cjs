// Optional development fixture. No photographs or customer data required.
const fs=require('node:fs'),vm=require('node:vm');
const {createCanvas, Image}=require('@napi-rs/canvas');
const {localAnalysis,defaultLocalModel}=require('./server.cjs');
const vision=vm.runInNewContext(fs.readFileSync('vision.js','utf8')+
  ';({comparePhotos,crop:typeof detailPair==="function"?detailPair:null})',
  {Image,document:{createElement:()=>createCanvas(1,1)}});
const jpeg=c=>c.toDataURL('image/jpeg',.91);
function scene(i,after){
 const c=createCanvas(640,480),g=c.getContext('2d');
 const tile=i%2===0;
 g.fillStyle=after&&i>=25?'#524639':tile?'#e5e9e5':'#dfd5bf';
 g.fillRect(0,0,640,480);
 if(tile){
  g.strokeStyle='#98968e'; g.lineWidth=4;
  for(let x=0;x<640;x+=160)g.strokeRect(x,0,160,480);
  for(let y=0;y<480;y+=120)g.strokeRect(0,y,640,120);
 }else{
  g.fillStyle='#f9f8f0';g.fillRect(0,415,640,42);
  g.fillStyle='#976944';g.fillRect(0,457,640,23);
  g.fillStyle='#aaa496';g.fillRect(48,270,48,70);
  g.fillStyle='#fff';g.fillRect(50,271,44,67);
  g.fillStyle='#393532';for(let y of [290,316])for(let x of [65,77])g.fillRect(x,y,4,9);
 }
 if((i<10&&after)||(i>=20&&i<25)){
  g.translate(200+(i*79)%280,110+(i*47)%190);
  if(i%4<2){
   g.strokeStyle='#382822';g.lineWidth=4;
   g.beginPath();g.moveTo(-39,-68);for(let j=0;j<11;j++)g.lineTo(j*7+(j%2?12:-6),j*12-55);g.stroke();
  }else{
   for(const [scale,color] of [[1.2,'#a28b73'],[1,'#372820']]){
    g.fillStyle=color;g.beginPath();
    for(let j=0;j<24;j++){const t=j*Math.PI/12,r=scale*(28+6*Math.sin(j*11));g.lineTo(Math.cos(t)*r,Math.sin(t)*r)}
    g.closePath();g.fill();
   }
  }
 }
 if(after&&i>=10&&i<25){
  g.fillStyle='rgba(0,0,0,'+(.025*(1+i%5))+')';g.fillRect(0,0,640,480);
  if(i>=15&&i<20){g.fillStyle='#0002';g.fillRect(180,75,105,150)}
 }
 return jpeg(c);
}
async function run(){
 for(let i=0;i<33;i++){
  const group=i<10?'new':i<20?'unchanged':i<25?'existing':i<30?'lighting':'practice';
  const id=i<30?(i%2?2:14):[8,10,12][i-30];
  function photo(after){
   if(i<30)return scene(i,after);
   const file=fs.readdirSync('photos').find(f=>f.startsWith(String(id).padStart(2,'0')+'-')&&f.endsWith(after?'out.png':'in.png'));
   return 'data:image/png;base64,'+fs.readFileSync('photos/'+file,'base64');
  }
  const before=photo(false),after=photo(true);
  const check=await vision.comparePhotos(before,after);
  const detail=(check.kind==='check'||check.plane)&&vision.crop?await vision.crop(before,after,check):undefined;
  const start=Date.now();
  const result=await localAnalysis({id,a:4,note:'',before,after,comparable:check.kind!=='retake',detail},defaultLocalModel,fetch);
  console.log(JSON.stringify({i,group,screen:check.kind,crop:!!detail,ms:Date.now()-start,
   flagged:result.observation.includes('Check in person ·'),finding:result.observation}));
 }
}
run().catch(e=>{console.error(e);process.exitCode=1});
