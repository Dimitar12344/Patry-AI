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
