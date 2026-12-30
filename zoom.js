// The viewer only works on the displayed copies. No inspection data is updated.
function openZoom(button,id,side){
 const pair=!side, title=itemOf(id).name;
 const original=pair?button.previousElementSibling.querySelector('input'):null;
 const box=document.createElement('dialog');
 box.className='viewer';
 box.setAttribute('aria-label','Photo viewer');
 box.innerHTML=`
  <div class="row"><strong></strong><button class="done">Close</button></div>
  <div class="viewport" tabindex="0" role="group" aria-label="Photo. Use plus or minus to zoom and arrow keys to pan.">
   <img draggable="false" alt="">
   ${pair?'<div class="overlay"><img draggable="false" alt="Move-out"></div><i></i>':''}
  </div>
  ${pair?'<label class="wipe">Move-in<input type="range" aria-label="Compare move-in and move-out" min="0" max="100">Move-out</label>':''}
  <div class="tools"><button aria-label="Zoom out">−</button><output></output><button aria-label="Zoom in">+</button><button>Reset</button></div>
  <small>Pinch, scroll or use + and − to zoom. Drag to pan.</small>`;
 const view=box.querySelector('.viewport'), images=view.querySelectorAll('img');
 const [minus,plus,reset]=box.querySelectorAll('.tools button');
 const date=side==='a'?'Move-out':'Move-in';
 box.querySelector('strong').textContent=title+' · '+(pair?'Compare':date);
 images[0].alt=pair?'Move-in':date;
 images[0].src=P[id+(side||'b')];
 if(pair){
  images[1].src=P[id+'a'];
  const slider=box.querySelector('input');
  slider.value=original.value;
  slider.oninput=()=>{
   view.style.setProperty('--split',slider.value+'%');
   original.value=slider.value;
   original.parentNode.style.setProperty('--x',slider.value+'%');
  };
  slider.oninput();
 }
 const marker=side==='a'?markerFor(id):null;
 let spot;
 if(marker){
   spot=document.createElement('span');
   spot.className='spot';
   spot.style.pointerEvents='none';
   spot.style.borderStyle=marker.dashed?'dashed':'solid';
   view.append(spot);
   const toggle=document.createElement('button');
   toggle.textContent='Hide box';
   toggle.onclick=()=>{
     spot.hidden=!spot.hidden;
     toggle.textContent=spot.hidden?'Show box':'Hide box';
   };
   box.querySelector('.tools').append(toggle);
   if(marker.dashed)box.querySelector('small').textContent='Dashed box shows a possible issue only. Its age is unknown.';
 }
 let scale=1,x=0,y=0;
 const clamp=(n,limit)=>Math.min(limit,Math.max(-limit,n));
 function paint(){
  // Clamp to the visible image, accounting for the letterboxing from object-fit.
  const w=view.clientWidth,h=view.clientHeight;
  let mx=0,my=0;
  for(const img of images){
   if(!img.naturalWidth)continue;
   const fit=Math.min(w/img.naturalWidth,h/img.naturalHeight)*scale;
   mx=Math.max(mx,(img.naturalWidth*fit-w)/2);
   my=Math.max(my,(img.naturalHeight*fit-h)/2);
  }
  x=clamp(x,mx);y=clamp(y,my);
  for(const img of images)img.style.transform=`translate(${x}px,${y}px) scale(${scale})`;
  if(spot&&images[0].naturalWidth){
    const img=images[0],fit=Math.min(w/img.naturalWidth,h/img.naturalHeight)*scale;
    const width=img.naturalWidth*fit,height=img.naturalHeight*fit;
    const [l,t,bw,bh]=marker.box;
    Object.assign(spot.style,{left:((w-width)/2+x+l*width/100)+'px',
      top:((h-height)/2+y+t*height/100)+'px',width:bw*width/100+'px',height:bh*height/100+'px'});
  }
  view.style.cursor=scale>1?'grab':'zoom-in';
  box.querySelector('output').textContent=Math.round(scale*100)+'%';
  minus.disabled=scale===1;plus.disabled=scale===8;
 }
 function zoom(value,cx=0,cy=0){
  const next=Math.min(8,Math.max(1,value));
  x=cx+(x-cx)*next/scale;y=cy+(y-cy)*next/scale;
  scale=next;paint();
 }
 minus.onclick=()=>zoom(scale/1.5);
 plus.onclick=()=>zoom(scale*1.5);
 reset.onclick=()=>zoom(1);
 box.querySelector('.done').onclick=()=>box.close();
 const point=e=>{
  const rect=view.getBoundingClientRect();
  return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2};
 };
 view.onwheel=e=>{
  e.preventDefault();
  const p=point(e);
  zoom(scale*Math.exp(-e.deltaY*(e.deltaMode?0.04:0.002)),p.x,p.y);
 };
 view.ondblclick=e=>{
  const p=point(e);
  zoom(scale>1?1:2,p.x,p.y);
 };
 const pointers=new Map();
 function gesture(){
  const [a,b=a]=pointers.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
 }
 view.onpointerdown=e=>{
  if(e.button!==0||pointers.size>=2)return;
  view.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,point(e));
 };
 view.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const prev=gesture();
  pointers.set(e.pointerId,point(e));
  const now=gesture();
  x+=now.x-prev.x;y+=now.y-prev.y;
  if(prev.d>0)zoom(scale*now.d/prev.d,now.x,now.y);
  else paint();
 };
 view.onpointerup=view.onpointercancel=view.onlostpointercapture=e=>pointers.delete(e.pointerId);
 box.onkeydown=e=>{
  if(e.key==='+'||e.key==='=')plus.click();
  else if(e.key==='-')minus.click();
  else if(e.key==='0')reset.click();
  else if(e.target.tagName==='INPUT')return;
  else if(e.key==='ArrowLeft')x+=48;
  else if(e.key==='ArrowRight')x-=48;
  else if(e.key==='ArrowUp')y+=48;
  else if(e.key==='ArrowDown')y-=48;
  else return;
  e.preventDefault();paint();
 };
 const resize=new ResizeObserver(paint);
 for(const img of images)img.onload=paint;
 box.onclose=()=>{resize.disconnect();box.remove()};
 document.body.append(box);box.showModal();resize.observe(view);paint();
}
