const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const v=vm.runInNewContext(fs.readFileSync('vision.js','utf8')+';({perspectiveCheck,comparePixels,estimatePlane,project,interpolate})',{Math,Set,Float32Array,Float64Array,Uint8Array,Number,Array});
function texture(seed){
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const grid=new Float32Array(128*128).fill(155);
 for(let i=0;i<170;i++){
  const x=Math.floor(rand()*128),y=Math.floor(rand()*128),w=2+Math.floor(rand()*16),h=2+Math.floor(rand()*16),val=40+rand()*195;
  for(let r=y;r<Math.min(128,y+h);r++)for(let c=x;c<Math.min(128,x+w);c++)grid[r*128+c]=val;
 }
 return grid;
}
const planes=[
 [1.05,.055,-.065,-.06,.96,.06,.12,-.08],
 [.89,-.12,.105,.06,.94,-.032,-.095,.06],
 [1.04,.13,-.11,-.1,1.08,.037,.07,.03],
 [.96,.07,-.03,.03,.91,.04,.20,-.17],
 [1.03,-.08,.06,.08,1.06,-.065,-.12,.14]
];
function tilt(src,h,damage=false){
 return Float32Array.from(src,(_,i)=>{
   const x=(i%128+.5)/128,y=((i>>7)+.5)/128;
   const [s,t]=v.project(h,x,y);
   return damage&&x>.58&&x<.66&&y>.38&&y<.48?5:v.interpolate(src,128,128,s,t)+6;
 });
}
const compare=(a,b)=>v.perspectiveCheck(a,b,v.comparePixels(a,b));
for(const seed of [5,88]){
 const src=texture(seed);
 for(const h of planes){
  for(const changed of [false,true]){
   const b=tilt(src,h,changed),r=compare(src,b);
   const error=r.plane?Math.max(...[[.2,.2],[.2,.8],[.8,.2],[.8,.8]].map(([x,y])=>{
    const [u,w]=v.project(h,x,y),[p,q]=v.project(r.plane,x,y);
    return Math.hypot(u-p,w-q)*128;
   })):Infinity;
   assert.ok(error<1,'Registration exceeded one grid pixel');
   assert.equal(r.kind,changed?'check':'quiet');
   if(changed){
    const [x,y,w,height]=r.box;
    assert.ok(x<=62&&x+w>=62&&y<=43&&y+height>=43,'Wrong move-out region');
   }
  }
 }
}
const first=texture(83);
assert.equal(compare(first,texture(33)).kind,'retake');
assert.equal(compare(first,tilt(first,[1,0,.38,0,1,.11,0,0])).kind,'retake');
const half=tilt(first,planes[0]);
assert.equal(compare(first,Float32Array.from(first,(x,i)=>i<8192?half[i]:x)).kind,'retake');
assert.equal(compare(first,first).plane,undefined);
assert.equal(v.estimatePlane([]),undefined);
assert.equal(v.estimatePlane(Array(25).fill([.1,.3,.1,.4])),undefined);
assert.equal(v.estimatePlane(Array.from({length:20},(_,i)=>[i/20,.3,i/20,.3])),undefined);
console.log('Perspective checks passed on 10 tilted pairs with a mark, 10 without, and invalid matches.');
