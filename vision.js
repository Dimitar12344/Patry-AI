// A local screening aid for near-aligned views. No inference about cause or liability.
const gridSize=128;
function comparePixels(before,after,registered=false){
 const n=gridSize;
 if(before.length!==n*n||after.length!==n*n)throw Error('Unexpected grid size');
 const retry={kind:'retake',text:'The views differ too much for a reliable comparison. Match the angle, distance and lighting, then try again.'};
 const quiet={kind:'quiet',text:'No clear localized change found. Check edges, fine marks and low-contrast areas manually.'};
 // Compensate for overall exposure and small horizontal/vertical camera offsets.
 const median=a=>a.slice().sort((a,b)=>a-b)[a.length>>1];
 const delta=median(after)-median(before);
 if(Math.abs(delta)>75)return retry;
 let best=Infinity,offset=0;
 const range=registered?0:7;
 for(let y=-range;y<=range;y++)for(let x=-range;x<=range;x++){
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
   if(registered&&diff[j]>10){
     // Subpixel interpolation along high-contrast edges can look like a crack.
     // Discard intensity differences explained by the adjacent move-in pixels.
     let low=before[j],high=low;
     for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++){
       const value=before[j+r*n+c];
       low=Math.min(low,value);high=Math.max(high,value);
     }
     const intensity=after[j]-delta;
     diff[j]=Math.min(diff[j],Math.max(0,low-intensity,intensity-high));
   }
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
// Match distinctive local texture on a bounded grid. All transforms map
// normalized move-out coordinates to the corresponding move-in coordinates.
function landmarks(before,after){
 const n=gridSize,matches=[],radius=24,side=2*radius+1;
 const scores=new Float32Array(side*side);
 const taps=[];
 for(let y=-4;y<=4;y+=2)for(let x=-4;x<=4;x+=2)taps.push(y*n+x);
 // Zero-mean normalized cross correlation ignores a uniform exposure change.
 const patch=new Float32Array(taps.length);
 for(let y=10;y<n-8;y+=9)for(let x=10;x<n-8;x+=9){
   let avg=0,power=0;
   for(const t of taps)avg+=after[y*n+x+t]/taps.length;
   for(let k=0;k<taps.length;k++){
     const v=after[y*n+x+taps[k]]-avg;
     patch[k]=v;power+=v*v;
   }
   if(power<25*9*9)continue;
   let peak=0,ix=0,iy=0;
   scores.fill(-1);
   for(let j=Math.max(-radius,4-y);j<=Math.min(radius,n-5-y);j++){
     for(let i=Math.max(-radius,4-x);i<=Math.min(radius,n-5-x);i++){
       const pos=(y+j)*n+x+i;
       let sum=0,sq=0,dot=0;
       for(let k=0;k<taps.length;k++){
         const v=before[pos+taps[k]];sum+=v;sq+=v*v;dot+=v*patch[k];
       }
       const variance=sq-sum*sum/taps.length;
       if(variance<25*6*6)continue;
       const score=dot/Math.sqrt(variance*power);
       scores[(j+radius)*side+i+radius]=score;
       if(score>peak){peak=score;ix=i;iy=j}
     }
   }
   if(peak<.81)continue;
   const best=(iy+radius)*side+ix+radius;
   let runner=0;
   for(let k=0;k<scores.length;k++){
     if(scores[k]>runner&&(Math.abs(k%side-radius-ix)>3||Math.abs(Math.floor(k/side)-radius-iy)>3))runner=scores[k];
   }
   if(peak-runner<.055)continue; // Ambiguous tile grids and long edges.
   function subpixel(stride){
     const l=scores[best-stride],r=scores[best+stride];
     return l>0&&r>0&&2*peak-l-r>1e-6 ? .5*(r-l)/(2*peak-l-r) : 0;
   }
   matches.push([(x+.5)/n,(y+.5)/n,(x+ix+.5+subpixel(1))/n,(y+iy+.5+subpixel(side))/n]);
 }
 return matches;
}
function project(h,x,y){
 const z=1+h[6]*x+h[7]*y;
 return [(h[0]*x+h[1]*y+h[2])/z,(h[3]*x+h[4]*y+h[5])/z];
}
// Least-squares planar homography with h33 fixed at one.
function fitPlane(points){
 const a=Array.from({length:8},()=>new Float64Array(9));
 for(const [x,y,u,v] of points){
   for(const row of [[x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]]){
     for(let i=0;i<8;i++)if(row[i])for(let j=0;j<9;j++)a[i][j]+=row[i]*row[j];
   }
 }
 for(let k=0;k<8;k++){
   let pivot=k;
   for(let i=k+1;i<8;i++)if(Math.abs(a[i][k])>Math.abs(a[pivot][k]))pivot=i;
   if(Math.abs(a[pivot][k])<1e-9)return;
   [a[k],a[pivot]]=[a[pivot],a[k]];
   const d=a[k][k];
   for(let j=k;j<9;j++)a[k][j]/=d;
   for(let i=0;i<8;i++)if(i!==k){
     const factor=a[i][k];
     for(let j=k;j<9;j++)a[i][j]-=factor*a[k][j];
   }
 }
 return a.map(row=>row[8]);
}
function stablePlane(h){
 if(!h||!h.every(Number.isFinite)||Math.abs(h[6])+Math.abs(h[7])>.48)return false;
 for(const x of [0,1])for(const y of [0,1]){
   const [u,v]=project(h,x,y),z=1+h[6]*x+h[7]*y;
   const a=(h[0]-u*h[6])/z,b=(h[1]-u*h[7])/z,c=(h[3]-v*h[6])/z,d=(h[4]-v*h[7])/z;
   if(Math.hypot(u-x,v-y)>.36||a<.57||d<.57||a*d-b*c<.45||a*d-b*c>1.95||
      Math.abs(b)>.48||Math.abs(c)>.48)return false;
 }
 return true;
}
function estimatePlane(matches){
 if(matches.length<14)return;
 // Deterministic RANSAC. A defect or a moving object must not steer the fit.
 let seed=1741,best=[];
 const next=()=>matches[(seed=(Math.imul(seed,1664525)+1013904223)>>>0)%matches.length];
 function support(h,tolerance){
   return matches.filter(([x,y,u,v])=>{
     const [s,t]=project(h,x,y);
     return (s-u)**2+(t-v)**2<(tolerance/gridSize)**2;
   });
 }
 for(let attempt=0;attempt<300;attempt++){
   const four=[next(),next(),next(),next()];
   if(new Set(four).size<4)continue;
   const h=fitPlane(four);
   if(!stablePlane(h))continue;
   const good=support(h,1.6);
   if(good.length>best.length)best=good;
   if(best.length>.9*matches.length)break;
 }
 if(best.length<12)return;
 let h=fitPlane(best);
 if(!stablePlane(h))return;
 best=support(h,1.2);
 if(best.length<12||best.length<matches.length*.65)return;
 // Require support across the scene, not just a logo or a single appliance.
 const bins=new Set(best.map(([x,y])=>Math.floor(3*x)+3*Math.floor(3*y)));
 if(bins.size<6)return;
 for(const k of [0,1]){
   const axis=best.map(p=>p[k]);
   if(Math.max(...axis)-Math.min(...axis)<.54)return;
 }
 h=fitPlane(best);
 return stablePlane(h)?h:undefined;
}
// A conservative rectangle inside the shared field of view. With a stable
// projective map, checking all four corners also bounds the interior.
function sharedArea(h){
 for(let margin=0;margin<=.20;margin+=.01){
   const ends=[margin,1-margin];
   if(ends.every(x=>ends.every(y=>project(h,x,y).every(v=>v>=0&&v<=1))))
     return [margin,margin,1-2*margin,1-2*margin];
 }
}
function interpolate(data,w,height,x,y,channels=1,channel=0){
 const u=Math.max(0,Math.min(w-1,x*w-.5)),v=Math.max(0,Math.min(height-1,y*height-.5));
 const i=Math.min(w-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v));
 const dx=u-i,dy=v-j,k=(j*w+i)*channels+channel,b=k+w*channels;
 return (1-dy)*((1-dx)*data[k]+dx*data[k+channels])+dy*((1-dx)*data[b]+dx*data[b+channels]);
}
// For a fixed viewpoint, estimate slowly varying light from overlapping
// neighbourhoods. A median limits the influence of a small new mark.
function lightingCheck(before,after,matches){
 const n=gridSize,side=8,step=n/side;
 const fixed=matches.filter(([x,y,u,v])=>Math.hypot(x-u,y-v)*n<1.5);
 if(fixed.length<12||fixed.length<matches.length*.75||
    new Set(fixed.map(([x,y])=>Math.floor(3*x)+3*Math.floor(3*y))).size<6)return;
 const field=new Float32Array(side*side);
 for(let row=0;row<side;row++)for(let col=0;col<side;col++){
   const x=(col+.5)*step,y=(row+.5)*step,samples=[];
   for(let j=Math.max(0,y-step);j<Math.min(n,y+step);j+=2)
     for(let i=Math.max(0,x-step);i<Math.min(n,x+step);i+=2)
       samples.push(after[j*n+i]-before[j*n+i]);
   samples.sort((a,b)=>a-b);
   field[row*side+col]=samples[samples.length>>1];
 }
 const corrected=new Float32Array(n*n);
 let error=0,clipped=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const k=y*n+x;
   if(before[k]<5||after[k]<5||before[k]>250||after[k]>250)clipped++;
   corrected[k]=after[k]-interpolate(field,side,side,(x+.5)/n,(y+.5)/n);
   error+=Math.min(40,Math.abs(corrected[k]-before[k]));
 }
 if(error>10*n*n||clipped>.15*n*n)return;
 const result=comparePixels(before,corrected);
 if(result.kind!=='retake')return {...result,lighting:true};
}
function perspectiveCheck(before,after,original,allowLighting=true){
 const n=gridSize;
 // Very similar frames do not need a second resampling.
 let initial=0;
 for(let k=0;k<before.length;k++)initial+=Math.abs(before[k]-after[k]);
 if(initial/before.length<3&&original.kind!=='retake')return original;
 const matches=landmarks(before,after);
 const retry={kind:'retake',text:'The photos do not share enough matching detail. Retake from the same position.'};
 const h=estimatePlane(matches);
 if(!h){
   // Multiple incompatible motions can be caused by foreground/background parallax.
   const displaced=matches.filter(([x,y,u,v])=>Math.max(Math.abs(x-u),Math.abs(y-v))>7.5/n);
   return matches.length>=14&&displaced.length>matches.length*.55?retry:original;
 }
 const area=sharedArea(h);
 if(!area)return retry;
 const [left,top,width,height]=area;
 const a=new Float32Array(n*n),b=new Float32Array(n*n);
 let baseline=0,aligned=0,delta=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=left+(i+.5)/n*width,y=top+(j+.5)/n*height,k=j*n+i;
   const [u,v]=project(h,x,y);
   a[k]=interpolate(before,n,n,u,v);b[k]=interpolate(after,n,n,x,y);
   delta+=b[k]-a[k];
 }
 delta/=a.length;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=left+(i+.5)/n*width,y=top+(j+.5)/n*height,k=j*n+i;
   aligned+=Math.min(40,Math.abs(a[k]+delta-b[k]));
   baseline+=Math.min(40,Math.abs(interpolate(before,n,n,x,y)+delta-b[k]));
 }
 // Reject parallax, poor photometric agreement or a negligible gain.
 if(Math.abs(delta)>65)return retry;
 if(aligned>n*n*10){
   if(allowLighting)return lightingCheck(before,after,matches)||retry;
   return retry;
 }
 if(aligned>=baseline*.72||baseline-aligned<2*n*n)return original;
 const result=comparePixels(a,b,true);
 if(result.kind==='retake')return result;
 if(result.box){
   const [x,y,w,t]=result.box;
   result.box=[100*left+x*width,100*top+y*height,w*width,t*height];
   const col=Math.floor((result.box[0]+result.box[2]/2)*.03);
   const row=Math.floor((result.box[1]+result.box[3]/2)*.03);
   result.zone=['upper left','upper centre','upper right','middle left','centre','middle right','lower left','lower centre','lower right'][3*row+col];
   result.text='Check the '+result.zone+' of the move-out photo for a physical change, shadow or reflection.';
 }
 result.text='Perspective aligned. Only the shared area was compared. '+result.text;
 return {...result,plane:h,area};
}
// Resample temporary copies in the move-out frame. Neither original is changed.
async function alignedPair(before,after,check){
 let [left,top,width,height]=check.area;
 if(check.box){
   const [x,y,w,h]=check.box.map(v=>v/100);
   const cw=Math.min(width,Math.max(.35,1.8*w)),ch=Math.min(height,Math.max(.35,1.8*h));
   left=Math.max(left,Math.min(left+width-cw,x+(w-cw)/2));
   top=Math.max(top,Math.min(top+height-ch,y+(h-ch)/2));
   width=cw;height=ch;
 }
 const read=async url=>{
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas');
   const scale=Math.min(1,1100/Math.max(img.naturalWidth,img.naturalHeight));
   const w=canvas.width=Math.max(2,Math.round(img.naturalWidth*scale));
   const h=canvas.height=Math.max(2,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,w,h);
   return {w,h,data:ctx.getImageData(0,0,w,h).data};
 };
 const b=await read(after),a=await read(before);
 const scale=Math.min(1,512/Math.max(b.w*width,b.h*height));
 const out=document.createElement('canvas');
 const W=out.width=Math.max(1,Math.round(b.w*width*scale)),H=out.height=Math.max(1,Math.round(b.h*height*scale));
 const ctx=out.getContext('2d');
 function sample(src,warp){
   const image=ctx.createImageData(W,H);
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
     const x=left+(i+.5)/W*width,y=top+(j+.5)/H*height;
     const [u,v]=warp?project(check.plane,x,y):[x,y],k=4*(j*W+i);
     for(let c=0;c<3;c++)image.data[k+c]=interpolate(src.data,src.w,src.h,u,v,4,c);
     image.data[k+3]=255;
   }
   ctx.putImageData(image,0,0);
   return out.toDataURL('image/jpeg',.90);
 }
 return {before:sample(a,true),after:sample(b,false),zone:check.zone||'overlap'};
}
// Keep context around the strongest difference. Match the overlap on both dates
// using the same translation as the grid, without drawing on the inspection originals.
async function detailPair(before,after,check){
 // A shadow boundary can dominate the crop. Keep the full scene for Lens
 // so it can compare the same object and see the direction of the light.
 if(check.lighting)return;
 if(check.plane)return alignedPair(before,after,check);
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
// A small change of viewpoint can make a pre-existing pit the strongest
// residual. Look for a long, narrow new ridge before choosing a detail crop.
function lineDetail(before,after,check,n){
 const size=n*n;
 function ridges(src){
   const out=new Uint8Array(size);
   for(let y=6;y<n-6;y++)for(let x=6;x<n-6;x++){
     const i=y*n+x;
     // Both flanks must be brighter. A single step edge is not a dark line.
     const flank=d=>Math.min((src[i-d]+src[i-d-1]+src[i-d+1]+src[i-d-n]+src[i-d+n])/5,
       (src[i+d]+src[i+d-1]+src[i+d+1]+src[i+d-n]+src[i+d+n])/5);
     const strength=Math.max(flank(4),flank(4*n),flank(3*n+3),flank(3*n-3))-src[i];
     if(strength>=28)out[i]=strength;
   }
   return out;
 }
 const old=ridges(before),now=ridges(after);
 const [dx,dy]=check.shift||[0,0];
 // A matching dark feature may be several pixels away after registration.
 const integral=new Int32Array((n+1)*(n+1)),stride=n+1;
 for(let y=0;y<n;y++){
   let sum=0;
   for(let x=0;x<n;x++){
     sum+=old[y*n+x]>36?1:0;
     integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;
   }
 }
 const points=new Uint8Array(size);
 let count=0;
 for(let i=0;i<size;i++)if(now[i]){
   const x=i%n,y=Math.floor(i/n);
   if(x<12||y<12||x>=n-12||y>=n-12)continue;
   const [u,v]=check.plane?project(check.plane,(x+.5)/n,(y+.5)/n):[(x+.5)/n+dx,(y+.5)/n+dy];
   const a=Math.floor(u*n),b=Math.floor(v*n),r=6;
   if(a<r||b<r||a>=n-r||b>=n-r)continue;
   const top=(b-r)*stride,bottom=(b+r+1)*stride;
   const nearby=integral[bottom+a+r+1]-integral[bottom+a-r]-integral[top+a+r+1]+integral[top+a-r];
   if(nearby<=2){points[i]=1;count++}
 }
 if(count>size*.04)return;
 let best=0,focus;
 for(let i=0;i<size;i++)if(points[i]){
   const q=[i];points[i]=0;
   let x0=n,x1=0,y0=n,y1=0,total=0,sx=0,sy=0;
   for(let k=0;k<q.length;k++){
     const j=q[k],x=j%n,y=Math.floor(j/n);
     x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
     total+=Math.min(90,now[j]);sx+=x;sy+=y;
     for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){
       const p=j+a*n+b;
       if(points[p]){points[p]=0;q.push(p)}
     }
   }
   const span=Math.hypot(x1-x0,y1-y0);
   if(span<n*.14||q.length<span*.6||q.length>span*5)continue;
   const mx=sx/q.length,my=sy/q.length;
   let xx=0,yy=0,xy=0;
   for(const j of q){
     const x=j%n-mx,y=Math.floor(j/n)-my;
     xx+=x*x;yy+=y*y;xy+=x*y;
   }
   // Reject round holes, clusters of texture and wide blobs.
   const anisotropy=Math.hypot(xx-yy,2*xy);
   if(anisotropy<.85*(xx+yy))continue;
   // Straight, uniform ridges often follow joints. Leave these to the broad change check.
   const variance=(xx+yy-anisotropy)/(2*q.length);
   if(variance<2.25)continue;
   const score=span*total/q.length;
   if(score<=best)continue;
   best=score;
   // Centre the marker on a real line pixel, even for a curved crack.
   let distance=Infinity;
   for(const j of q){
     const x=j%n,y=Math.floor(j/n),d=Math.hypot(x-mx,y-my);
     if(d<distance){distance=d;focus=[x,y]}
   }
 }
 if(!focus)return;
 const [x,y]=focus.map(t=>(t+.5)/n);
 const zone=['upper left','upper centre','upper right','middle left','centre','middle right','lower left','lower centre','lower right'][3*Math.floor(3*y)+Math.floor(3*x)];
 const box=[Math.max(0,Math.min(.76,x-.12))*100,Math.max(0,Math.min(.76,y-.12))*100,24,24];
 return {...check,kind:'check',zone,box,line:true,text:'Check the outlined line against the original photo.'};
}

// Before highlighting a compact residual, try a nearby shift of the whole
// patch. A pit present on both dates can move relative to the global fit.
function samePatch(before,after,check){
 const n=gridSize;
 const [l,t,w,h]=check.box.map(v=>Math.round(v*n/100));
 if(check.plane||Math.max(w,h)>n*.22)return false;
 const [sx,sy]=check.shift.map(v=>Math.round(v*n));
 let sum=0,sq=0;
 for(let y=t;y<t+h;y++)for(let x=l;x<l+w;x++){
   const v=after[y*n+x];sum+=v;sq+=v*v;
 }
 const count=w*h,power=sq-sum*sum/count;
 if(power<count*100)return false;
 for(let dy=sy-4;dy<=sy+4;dy++)for(let dx=sx-4;dx<=sx+4;dx++){
   if(l+dx<0||t+dy<0||l+w+dx>n||t+h+dy>n)continue;
   let oldSum=0,oldSq=0,dot=0;
   for(let y=t;y<t+h;y++)for(let x=l;x<l+w;x++){
     const i=y*n+x,a=before[i+dy*n+dx];
     oldSum+=a;oldSq+=a*a;dot+=a*after[i];
   }
   const oldPower=oldSq-oldSum*oldSum/count;
   if(oldPower<count*100)continue;
   const gain=Math.sqrt(power/oldPower);
   if(gain<.65||gain>1.5)continue;
   if(dot-sum*oldSum/count<.94*Math.sqrt(power*oldPower))continue;
   // A good overall match must not hide a small additional chip.
   let outliers=0;
   for(let y=t;y<t+h;y++)for(let x=l;x<l+w;x++){
     const i=y*n+x;
     const residual=after[i]-sum/count-gain*(before[i+dy*n+dx]-oldSum/count);
     if(Math.abs(residual)>24)outliers++;
   }
   if(outliers<=3)return true;
 }
 return false;
}
async function photoGrid(url,side=gridSize){
 const img=new Image();img.src=url;await img.decode();
 const canvas=document.createElement('canvas');canvas.width=canvas.height=side;
 const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,side,side);
 const pixels=ctx.getImageData(0,0,side,side).data;
 const values=new Float32Array(side*side);
 for(let j=0;j<values.length;j++)values[j]=.299*pixels[j*4]+.587*pixels[j*4+1]+.114*pixels[j*4+2];
 return {values,ratio:img.naturalWidth/img.naturalHeight};
}
async function comparePhotos(before,after){
 const a=await photoGrid(before),b=await photoGrid(after);
 const aspect=Math.abs(Math.log(a.ratio/b.ratio));
 const retry={kind:'retake',text:'The crops differ. Retake both photos with matching orientation and framing.'};
 if(aspect>.35)return retry;
 const result=perspectiveCheck(a.values,b.values,aspect>.15?retry:comparePixels(a.values,b.values),aspect<.03);
 if(result.kind==='retake'||result.lighting)return result;
 const thinLine=async()=>{
   const fine=512,first=await photoGrid(before,fine),last=await photoGrid(after,fine);
   return lineDetail(first.values,last.values,result,fine);
 };
 // Long cracks can be too thin for the main check. Keep the spot, and outline it only if Lens also reports something new.
 if(result.kind!=='check'){const line=await thinLine();return line?{...result,hint:line.box}:result}
 // A real new difference stays the main finding. Only when it turns out to be an old detail, look for a thin new line instead.
 if(!samePatch(a.values,b.values,result))return result;
 return await thinLine()||
   {kind:'quiet',text:'The same detail appears on both dates. Check the remaining surface.'};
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
   return after?'<p class="notice">No move-in photo, so this can’t show what changed.</p>':'';
 }
 let entry=localChecks.get(id);
 if(!entry||entry.before!==before||entry.after!==after){
   entry={before,after};localChecks.set(id,entry);
   entry.pending=queueComparison(id,entry).catch(()=>({kind:'retake',text:'Could not read both photos. Try uploading them again.'})).then(result=>{
     if(localChecks.get(id)!==entry||P[id+'b']!==before||P[id+'a']!==after)return;
     entry.result=result;
     const target=$('compare'+id);
     if(target)target.innerHTML=showDifference(result);
     const spot=$('spot'+id);if(spot?.style)spot.style.cssText=outline(id);
   });
 }
 return '<div id="compare'+id+'" aria-live="polite">'+(entry.result?showDifference(entry.result):'<p class="notice">Comparing the photos…</p>')+'</div>';
}
// One short sentence. The spot itself is outlined on the move-out photo.
function showDifference(result){
 if(result.line)return '<p class="notice">The box marks part of a possible new line. Compare both photos at full size.</p>';
 if(result.kind==='retake')return '<p class="notice">'+esc(result.text)+'</p>';
 return '<p class="notice">'+(result.box?'Something looks different in the outlined area.':'No clear change between the photos.')+'</p>';
}
function markerFor(id){
 const v=typeof analyses==='undefined'?null:analyses[id];
 const m=v?.marker;
 if(['new','unclear','unavailable'].includes(v?.visualStatus)&&Array.isArray(m)&&m.length===4&&
    m.every(x=>Number.isInteger(x)&&x>=0&&x<=1000)&&m[2]>m[0]&&m[3]>m[1]){
   // Coordinates refer to the full move-out image, never the aligned crop.
   const [l,t,r,b]=m.map(x=>x/10),left=Math.max(0,l-1.5),top=Math.max(0,t-1.5);
   return {box:[left,top,Math.min(100,r+1.5)-left,Math.min(100,b+1.5)-top],dashed:v.visualStatus!=='new'};
 }
 // A screening candidate is not a confirmed defect. Remove the marker
 // when the comparison cannot support it or identifies an old feature.
 const status=v?.visualStatus;
 if(['existing','unchanged','unclear','unavailable'].includes(status))return;
 const entry=localChecks.get(id),found=entry?.after===P[id+'a']&&entry.before===P[id+'b']&&entry.result,box=found&&(found.box||status==='new'&&found.hint);
 if(box)return {box,dashed:false};
}
function outline(id){
 const marker=markerFor(id),box=marker?.box;
 return box?`border-style:${marker.dashed?'dashed':'solid'};left:${box[0]}%;top:${box[1]}%;width:${box[2]}%;height:${box[3]}%`:'display:none';
}
