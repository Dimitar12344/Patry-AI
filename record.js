// The move-in record: reading it from an Excel file and checking every value before it is used.
// Nothing is uploaded. The file is opened inside the browser.
const plainText=(v,max)=>String(v??'').replace(/[\u0000-\u001f]+/g,' ').replaceAll('<','‹').replaceAll('>','›').replaceAll('"','”').trim().slice(0,max);
const isDay=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
function cleanItem(v){
 const i={id:v?.id,room:plainText(v?.room,40),name:plainText(v?.name,80),age:plainText(v?.age,60),b:v?.b??null,bn:plainText(v?.bn,500)};
 if(!Number.isInteger(i.id)||i.id<1||i.id>999999||!i.room||!i.name||![null,1,2,3,4,5].includes(i.b))throw Error('item');
 return i
}
// "items" stays null when only the address or dates were edited, so the built-in list is used.
function cleanRecord(v){
 const r={name:plainText(v?.name,80),moveIn:v?.moveIn,moveOut:v?.moveOut,file:plainText(v?.file,120),locked:null,items:null};
 if(!r.name||!isDay(r.moveIn)||!isDay(r.moveOut)||r.moveOut<r.moveIn)throw Error('record');
 if(v.locked){if(Number.isNaN(Date.parse(v.locked)))throw Error('record');r.locked=new Date(v.locked).toISOString()}
 if(v.items){
  if(!Array.isArray(v.items)||!v.items.length||v.items.length>300)throw Error('record');
  r.items=v.items.map(cleanItem);
  if(new Set(r.items.map(i=>i.id)).size!==r.items.length)throw Error('record');
 }
 return r
}
const unxml=s=>s.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi,(_,h,d,n)=>n?{amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[n.toLowerCase()]:String.fromCodePoint(h?parseInt(h,16):+d));
const attr=(s,name)=>unxml(s.match(new RegExp('(?:^|\\s)'+name+'="([^"]*)"'))?.[1]??'');
const richText=s=>Array.from(s.replace(/<rPh[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g),m=>unxml(m[1])).join('');
// An .xlsx file is a zip archive of XML sheets.
async function unzip(buffer){
 const view=new DataView(buffer),bytes=new Uint8Array(buffer),files={};
 let end=bytes.length-22;
 while(end>=0&&view.getUint32(end,true)!==0x06054b50)end--;
 if(end<0)throw Error('This isn’t an Excel .xlsx file.');
 let at=view.getUint32(end+16,true),total=0;
 for(let n=view.getUint16(end+10,true);n>0;n--){
  const method=view.getUint16(at+10,true),size=view.getUint32(at+20,true),name=view.getUint16(at+28,true),start=view.getUint32(at+42,true);
  const path=new TextDecoder().decode(bytes.subarray(at+46,at+46+name));
  if(/^xl\/(workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels|worksheets\/[^/]+\.xml)$/.test(path)){
   total+=view.getUint32(at+24,true);if(total>30e6)throw Error('This Excel file is too large.');
   const from=start+30+view.getUint16(start+26,true)+view.getUint16(start+28,true),data=bytes.slice(from,from+size);
   const text=method?await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text():new TextDecoder().decode(data);
   files[path]=text.replace(/<(\/?)[A-Za-z]\w*:(?=[A-Za-z])/g,'<$1');
  }
  at+=46+name+view.getUint16(at+30,true)+view.getUint16(at+32,true);
 }
 return files
}
// Returns [{name, rows:[{line, cells:{A:'…'}}]}]
async function readSheets(buffer){
 const files=await unzip(buffer),book=files['xl/workbook.xml'];
 if(!book)throw Error('This isn’t an Excel .xlsx file.');
 const shared=Array.from((files['xl/sharedStrings.xml']||'').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g),m=>richText(m[1]));
 const target=Object.fromEntries(Array.from((files['xl/_rels/workbook.xml.rels']||'').matchAll(/<Relationship\s([^>]*)>/g),m=>[attr(m[1],'Id'),attr(m[1],'Target').replace(/^\/?(xl\/)?/,'xl/')]));
 return Array.from(book.matchAll(/<sheet\s([^>]*)>/g),m=>{
  const xml=files[target[attr(m[1],'r:id')]]||'',rows=[];
  for(const r of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)){
   const cells={};
   for(const c of (r[2]||'').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
    const type=attr(c[1],'t'),raw=unxml(c[2]?.match(/<v[^>]*>([\s\S]*?)<\/v>/)?.[1]??'');
    const text=(type==='inlineStr'?richText(c[2]||''):type==='s'?shared[+raw]??'':raw).trim();
    if(text)cells[attr(c[1],'r').replace(/\d+/g,'')]=text;
   }
   rows.push({line:+attr(r[1],'r')||rows.length+1,cells});
  }
  return {name:attr(m[1],'name'),rows}
 })
}
const columns={id:/^(item|no\.?|number|#)$/i,room:/^room/i,name:/^(what to check|what|name|description)/i,age:/^age/i,b:/^rating/i,bn:/^notes?/i};
// Finds the Move-in tab by its name and headings, then reads one item per row.
async function readMoveIn(buffer){
 const sheets=await readSheets(buffer);
 const found=sheets.map(s=>{
  const head=s.rows.findIndex(r=>Object.values(r.cells).some(v=>columns.room.test(v))&&Object.values(r.cells).some(v=>columns.b.test(v)));
  return {...s,head}
 }).filter(s=>s.head>=0&&!/move.?out/i.test(s.name));
 const sheet=found.find(s=>/move.?in/i.test(s.name))||found[0];
 if(!sheet)throw Error('No Move-in tab found. It needs these headings: Item, Room, What to check, Age at move-in, Rating, Note.');
 const at={};
 for(const [col,title] of Object.entries(sheet.rows[sheet.head].cells))for(const k in columns)if(!at[k]&&columns[k].test(title)){at[k]=col;break}
 if(!at.name)throw Error('The Move-in tab needs a “What to check” column.');
 const items=[],used=new Set();
 for(const {line,cells} of sheet.rows.slice(sheet.head+1)){
  const get=k=>cells[at[k]]||'';
  if(!get('room')&&!get('name'))continue;
  if(!get('room')||!get('name'))throw Error('Row '+line+' needs both a room and an item name.');
  const b=get('b')?Number(get('b')):null,id=get('id')?Number(get('id')):items.length+1;
  if(![null,1,2,3,4,5].includes(b))throw Error('Row '+line+': the rating must be a whole number from 1 to 5, or empty.');
  if(!Number.isInteger(id)||id<1||id>999999)throw Error('Row '+line+': the item number must be a whole number.');
  if(used.has(id))throw Error('Row '+line+': item number '+id+' is used twice.');
  used.add(id);items.push(cleanItem({id,room:get('room'),name:get('name'),age:get('age'),b,bn:get('bn')}));
 }
 if(!items.length)throw Error('The Move-in tab has no items.');
 if(items.length>300)throw Error('The Move-in tab has more than 300 items.');
 // The first tab may describe the apartment in words. Anything not found is left for the manager to fill in.
 const about=sheets.flatMap(s=>s.rows.flatMap(r=>Object.values(r.cells))).join('\n');
 const place=about.match(/apartment\s+([\w-]+)\s+at\s+([^.,\n]+)/i),day=re=>{const v=about.match(re)?.[1]||'';return isDay(v)?v:''};
 return {name:place?plainText(place[2]+', apartment '+place[1],80):'',moveIn:day(/moved in on (\d{4}-\d\d-\d\d)/i),moveOut:day(/(?:left|moved out) on (\d{4}-\d\d-\d\d)/i),items}
}
