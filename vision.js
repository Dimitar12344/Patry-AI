// A local screening aid for near-aligned views. No inference about cause or liability.
const gridSize=128;
function comparePixels(before,after){
 const n=gridSize;
 if(before.length!==n*n||after.length!==n*n)throw Error('Unexpected grid size');
 const retry={kind:'retake',text:'The views differ too much for a reliable comparison. Match the angle, distance and lighting, then try again.'};
 const quiet={kind:'quiet',text:'No clear localized change found. Check edges, fine marks and low-contrast areas manually.'};
 // Compensate for overall exposure and small horizontal/vertical camera offsets.
 const median=a=>a.slice().sort((a,b)=>a-b)[a.length>>1];
 const delta=median(after)-median(before);
 if(Math.abs(delta)>75)return retry;
 let best=Infinity,offset=0;
 for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++){
   const shift=y*n+x;
   let cost=0;
   for(let r=8;r<n-8;r+=2)for(let c=8;c<n-8;c+=2){
     const j=r*n+c;
     cost+=Math.min(28,Math.abs(after[j]-before[j+shift]-delta));
   }
   cost+=35*(x*x+y*y);
   if(cost<best){best=cost;offset=shift}
 }
 if(best/3136>16)return retry;
 // Require shared structure when both images have prominent edges.
 const edge=(a,j)=>Math.max(Math.abs(a[j+1]-a[j-1]),Math.abs(a[j+n]-a[j-n]));
 let baseline=0,current=0,shared=0;
 const residual=new Float32Array(n*n);
 for(let y=8;y<n-8;y++)for(let x=8;x<n-8;x++){
   const j=y*n+x;
   residual[j]=after[j]-before[j+offset]-delta;
   if(edge(after,j)>18)current++;
   if(edge(before,j+offset)<=18)continue;
   baseline++;
   let found=false;
   for(let dy=-3;dy<=3&&!found;dy++)for(let dx=-3;dx<=3;dx++){
     if(edge(after,j+dy*n+dx)>14){found=true;break}
   }
   if(found)shared++;
 }
 if(baseline>=65&&current>=65&&shared/baseline<.25)return retry;
 const diff=new Float32Array(n*n),samples=[];
 for(let y=8;y<n-8;y++)for(let x=8;x<n-8;x++){
   const j=y*n+x;
   // Discount gradual shadows, keeping sharp local contrasts.
   let total=0,count=0;
   for(let r=Math.max(8,y-9);r<=Math.min(n-9,y+9);r+=3)
     for(let c=Math.max(8,x-9);c<=Math.min(n-9,x+9);c+=3){
       total+=residual[r*n+c];count++;
     }
   diff[j]=Math.abs(residual[j]-.85*total/count);
   samples.push(diff[j]);
 }
 const threshold=Math.max(21,median(samples)*3.5);
 if(samples.filter(v=>v>=threshold).length>samples.length*.18)return retry;
 // Group adjoining changed pixels. Reject isolated speckles and long thin edges.
 const visited=new Uint8Array(n*n);
 let region,top=0;
 for(let p=0;p<diff.length;p++){
   if(visited[p]||diff[p]<threshold)continue;
   const queue=[p];visited[p]=1;
   let left=n,right=0,up=n,down=0,weight=0;
   for(let k=0;k<queue.length;k++){
     const j=queue[k],x=j%n,y=Math.floor(j/n);
     left=Math.min(left,x);right=Math.max(right,x);up=Math.min(up,y);down=Math.max(down,y);
     weight+=Math.min(110,diff[j]);
     for(const m of [j-1,j+1,j-n,j+n,j-n-1,j-n+1,j+n-1,j+n+1]){
       if(!visited[m]&&diff[m]>=threshold){visited[m]=1;queue.push(m)}
     }
   }
   const width=right-left+1,height=down-up+1;
   // Long diagonal cracks can fill very little of their bounding rectangle.
   const minDensity=queue.length>=24 ? .04 : .1;
   if(queue.length<12||Math.min(width,height)<3||Math.max(width,height)>72||queue.length/(width*height)<minDensity)continue;
   // Components cut by the overlap boundary often come from camera movement.
   if(left===8||up===8||right===n-9||down===n-9)continue;
   if(weight>top){top=weight;region={left,up,right,down}}
 }
 if(!region||top<400)return quiet;
 const {left,up,right,down}=region;
 const col=Math.floor(1.5*(left+right)/n),row=Math.floor(1.5*(up+down)/n);
 const zone=['upper left','upper centre','upper right','middle left','centre','middle right','lower left','lower centre','lower right'][3*row+col];
 const dy=Math.round(offset/n),dx=offset-dy*n;
 return {kind:'check',zone,shift:[dx/n,dy/n],box:[left-4,up-4,right-left+9,down-up+9].map(x=>x*100/n),
   text:'Check the '+zone+' of the move-out photo. Is the difference a physical change, shadow or reflection?'};
}
// Keep context around the strongest difference. Match the overlap on both dates
// using the same translation as the grid, without drawing on the inspection originals.
async function detailPair(before,after,check){
 if(check.kind!=='check')return;
 const [x,y,w,h]=check.box.map(v=>v/100),[dx,dy]=check.shift;
 function axis(start,size,shift){
   const lo=Math.max(0,-shift),hi=Math.min(1,1-shift);
   const span=Math.min(hi-lo,Math.max(.35,size*1.8));
   return [Math.max(lo,Math.min(hi-span,start+(size-span)/2)),span];
 }
 const [left,width]=axis(x,w,dx),[top,height]=axis(y,h,dy);
 async function crop(url,u,v){
   const img=new Image(); img.src=url; await img.decode();
   const W=img.naturalWidth,H=img.naturalHeight;
   const scale=Math.min(1,512/Math.max(width*W,height*H));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(width*W*scale));
   canvas.height=Math.max(1,Math.round(height*H*scale));
   canvas.getContext('2d').drawImage(img,u*W,v*H,width*W,height*H,0,0,canvas.width,canvas.height);
   return canvas.toDataURL('image/jpeg',.91);
 }
 return {before:await crop(before,left+dx,top+dy),after:await crop(after,left,top),zone:check.zone};
}
async function photoGrid(url){
 const img=new Image();img.src=url;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=gridSize;
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,gridSize,gridSize);
 const pixels=ctx.getImageData(0,0,gridSize,gridSize).data;
 const values=new Float32Array(gridSize*gridSize);
 for(let j=0;j<values.length;j++)values[j]=.299*pixels[j*4]+.587*pixels[j*4+1]+.114*pixels[j*4+2];
 return {values,ratio:img.naturalWidth/img.naturalHeight};
}
async function comparePhotos(before,after){
 const a=await photoGrid(before),b=await photoGrid(after);
 if(Math.abs(Math.log(a.ratio/b.ratio))>.15)return {kind:'retake',text:'The crops differ. Retake both photos with matching orientation and framing.'};
 return comparePixels(a.values,b.values);
}
const localChecks=new Map();
let comparisonQueue=Promise.resolve();
function queueComparison(id,entry){
 const run=async()=>{
   if(localChecks.get(id)!==entry)return;
   return comparePhotos(entry.before,entry.after);
 };
 const result=comparisonQueue.then(run);
 comparisonQueue=result.catch(()=>{});
 return result;
}
function visualCheck(id){
 const before=P[id+'b'],after=P[id+'a'];
 if(!before||!after){
   localChecks.delete(id);
   return after?'<p class="muted">No move-in photo. This view alone cannot establish what changed.</p>':'';
 }
 let entry=localChecks.get(id);
 if(!entry||entry.before!==before||entry.after!==after){
   entry={before,after};localChecks.set(id,entry);
   entry.pending=queueComparison(id,entry).catch(()=>({kind:'retake',text:'Could not read both photos. Try uploading them again.'})).then(result=>{
     if(localChecks.get(id)!==entry||P[id+'b']!==before||P[id+'a']!==after)return;
     entry.result=result;
     const target=$('compare'+id);
     if(target)target.innerHTML=showDifference(result,after);
   });
 }
 return '<div id="compare'+id+'" aria-live="polite">'+(entry.result?showDifference(entry.result,after):'Comparing photos locally…')+'</div>';
}
function showDifference(result,url){
 let detail='';
 if(result.box){
   const [x,y,w,h]=result.box;
   detail=`<div style="position:relative;max-width:360px;margin:10px auto">
    <img src="${esc(url)}" style="width:100%;height:auto;display:block" alt="Move-out photo. Check the ${result.zone}.">
    <span aria-hidden="true" style="position:absolute;border:3px solid #ffbc31;box-shadow:0 0 0 1px #483818;border-radius:5px;left:${x}%;top:${y}%;width:${w}%;height:${h}%"></span></div>`;
 }
 return `<div class="line"><span class="tag ${result.kind==='quiet'?'':'warn'}">Local photo comparison</span><p>${esc(result.text)}</p>${detail}<small>Visual check only · No rating or label applied.</small></div>`;
}
