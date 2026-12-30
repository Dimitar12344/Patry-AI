const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {comparePixels,visualCheck}=vm.runInNewContext(fs.readFileSync('vision.js','utf8')+';({comparePixels,visualCheck})',{P:{'1a':'photo'}});
const grid=fn=>Float32Array.from({length:128*128},(_,i)=>fn(i%128,i>>7));
const view=(x,y)=>120+(y>96?36:0)+(x>92?40:0);
const before=grid(view);
assert.equal(comparePixels(before,before).kind,'quiet');
assert.equal(comparePixels(before,grid((x,y)=>view(x,y)+21)).kind,'quiet');
assert.equal(comparePixels(before,grid((x,y)=>view(x+3,y-1))).kind,'quiet');
assert.equal(comparePixels(before,grid((x,y)=>x%16<8?10:240)).kind,'retake');
const result=comparePixels(before,grid((x,y)=>x>=25&&x<36&&y>53&&y<65?26:view(x,y)));
assert.equal(result.kind,'check');assert.equal(result.zone,'middle left');
const [x,y,w,h]=result.box;
assert.ok(x<24&&x+w>24&&y<46&&y+h>46);
assert.match(visualCheck(1),/No move-in/);assert.equal(visualCheck(2),'');
assert.throws(()=>comparePixels([],[]));
// A thin, sloping crack deserves a close-up. Check the coordinate sign
// against a scene that has also moved relative to the first frame.
const crack=comparePixels(before,grid((x,y)=>x>=30&&x<65&&y>=x+8&&y<=x+9?15:view(x+3,y-2)));
assert.equal(crack.kind,'check');
assert.deepEqual(Array.from(crack.shift),[3/128,-2/128]);
console.log('Local vision checks passed: unchanged, exposure, shift, mismatch, position and missing photos.');
// The same high-contrast pit is slightly displaced between the two photos.
// Its border must not take priority over a narrow, lower-contrast new crack.
const {lineDetail,samePatch}=vm.runInNewContext(fs.readFileSync('vision.js','utf8')+';({lineDetail,samePatch})');
const pit=(x,y)=>Math.hypot(x-98,y-88)<4?20:165;
const oldPit=grid(pit),movedPit=grid((x,y)=>pit(x+2,y-1));
const candidate={kind:'check',shift:[0,0],box:[87,80,18,18].map(x=>x*100/128)};
assert.ok(samePatch(oldPit,movedPit,candidate));
assert.ok(!samePatch(grid(()=>165),movedPit,candidate));
const chip=movedPit.slice();
for(let y=81;y<85;y++)for(let x=90;x<94;x++)chip[128*y+x]=35;
assert.ok(!samePatch(oldPit,chip,candidate));
const surface=Float32Array.from({length:512*512},(_,i)=>pit((i%512)/4,(i>>9)/4));
const shifted=Float32Array.from({length:512*512},(_,i)=>pit((i%512)/4+2,(i>>9)/4-1));
assert.equal(lineDetail(surface,shifted,candidate,512),undefined);
const fractured=shifted.slice();
for(let y=80;y<410;y++){
 const x=Math.round(310-.45*y+4*Math.sin(y/17));
 fractured[y*512+x]=fractured[y*512+x+1]=95;
}
const marker=lineDetail(surface,fractured,candidate,512);
assert.ok(marker?.line);
const [left,top,width,height]=marker.box.map(x=>x*512/100);
const cy=top+height/2;
assert.ok(Math.abs(left+width/2-(310-.45*cy+4*Math.sin(cy/17)))<4);
assert.ok(left+width<360);
assert.equal(lineDetail(fractured,fractured,candidate,512),undefined);
console.log('Existing pit, new chip, crack localization and unchanged crack passed.');

const saved={1:{visualStatus:'unavailable',marker:[100,200,300,400]}};
const markerUI=vm.runInNewContext(fs.readFileSync('vision.js','utf8')+';({markerFor,outline})',{analyses:saved,P:{}});
assert.deepEqual(Array.from(markerUI.markerFor(1).box),[8.5,18.5,23,23]);
assert.match(markerUI.outline(1),/dashed/);
saved[1].visualStatus='new';
assert.match(markerUI.outline(1),/solid/);
saved[1].marker=[0,50,1000,200];
assert.deepEqual(Array.from(markerUI.markerFor(1).box),[0,3.5,100,18]);
saved[1].visualStatus='existing';
assert.equal(markerUI.outline(1),'display:none');
saved[1]={visualStatus:'unclear',marker:[50,10,-1,999]};
assert.equal(markerUI.outline(1),'display:none');

// A thin-line hint is outlined only when Lens reports something new.
const hinted=vm.runInNewContext(fs.readFileSync('vision.js','utf8')+";localChecks.set(1,{before:'b',after:'a',result:{kind:'quiet',hint:[10,20,24,24]}});({markerFor,saved:analyses})",{analyses:{},P:{'1b':'b','1a':'a'}});
assert.equal(hinted.markerFor(1),undefined);
for(const [status,shown] of [['new',true],['existing',false],['unchanged',false],['unclear',false]]){hinted.saved[1]={visualStatus:status};assert.equal(!!hinted.markerFor(1),shown,status)}
