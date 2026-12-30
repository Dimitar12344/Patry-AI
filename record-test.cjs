// Move-in record: reading an Excel file, refusing bad ones, loading another apartment, locking, and the AI request.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {requestBody,localAnalysis}=require('./server.cjs'),{clean}=require('./phone.cjs');
const {readMoveIn,cleanRecord,cleanItem,columns}=vm.runInNewContext(fs.readFileSync('record.js','utf8')+'\n({readMoveIn,cleanRecord,cleanItem,columns})',{TextDecoder,Response,Blob,DecompressionStream,DataView,Uint8Array,console});
// A tiny .xlsx, made here so no workbook has to be stored in the repository.
function xlsx(sheets){
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;'),zlib=require('node:zlib'),parts=[],index=[];let at=0;
 const files={'xl/workbook.xml':'<workbook xmlns:r="r"><sheets>'+Object.keys(sheets).map((n,i)=>`<sheet name="${n}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+'</sheets></workbook>',
 'xl/_rels/workbook.xml.rels':'<Relationships>'+Object.keys(sheets).map((n,i)=>`<Relationship Id="rId${i+1}" Target="worksheets/sheet${i+1}.xml"/>`).join('')+'</Relationships>'};
 const shared=[];
 Object.values(sheets).forEach((rows,i)=>files[`xl/worksheets/sheet${i+1}.xml`]='<worksheet><cols><col min="1"/></cols><sheetData>'+rows.map((r,y)=>`<row r="${y+1}">`+r.map((v,x)=>{const ref=String.fromCharCode(65+x)+(y+1);return v===null?`<c r="${ref}" s="1"/>`:typeof v==='number'?`<c r="${ref}"><v>${v}</v></c>`:`<c r="${ref}" t="s"><v>${shared.push(v)-1}</v></c>`}).join('')+'</row>').join('')+'</sheetData></worksheet>');
 files['xl/sharedStrings.xml']='<sst>'+shared.map(s=>`<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')+'</sst>';
 for(const [name,text] of Object.entries(files)){
  const raw=Buffer.from(text),data=zlib.deflateRawSync(raw),n=Buffer.from(name),h=Buffer.alloc(30),c=Buffer.alloc(46);
  h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(8,8);h.writeUInt32LE(data.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(8,10);c.writeUInt32LE(data.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(at,42);
  parts.push(h,n,data);index.push(c,n);at+=30+n.length+data.length;
 }
 const dir=Buffer.concat(index),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(Object.keys(files).length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(at,16);
 const all=Buffer.concat([...parts,dir,end]);return all.buffer.slice(all.byteOffset,all.byteOffset+all.length);
}
const head=['Item','Room','What to check','Age at move-in','Rating (1 to 5)','Note'];
const about=[['Read this first'],['It is made up: apartment 4B at Birch House. The tenant moved in on 2025-02-01 and left on 2026-11-30.']];
const rows=[head,[1,'Kitchen','Range hood','3 years',5,'Clean & working'],[2,'Kitchen','Tap',null,4,null],[7,'Den','Walls','New',null,'Not checked <b>']];
const plain=v=>JSON.parse(JSON.stringify(v));
async function main(){
 const v=plain(await readMoveIn(xlsx({'Read first':about,'Move-in':rows,'Move-out':[['Item','Room','What to check','Rating (1 to 5)','Note'],[1,'Kitchen','Range hood',2,'Dent']]})));
 assert.equal(v.name,'Birch House, apartment 4B');assert.equal(v.moveIn,'2025-02-01');assert.equal(v.moveOut,'2026-11-30');
 assert.deepEqual(v.items[0],{id:1,room:'Kitchen',name:'Range hood',age:'3 years',b:5,bn:'Clean & working'});
 assert.equal(v.items[1].bn,'');assert.equal(v.items[2].b,null);assert.equal(v.items[2].bn,'Not checked ‹b›');
 for(const [bad,message] of [
  [[head,[1,'Kitchen','Tap','',7,'']],/Row 2: the rating/],[[head,[1,'Kitchen','Tap','',4,''],[1,'Den','Walls','',4,'']],/used twice/],
  [[head,[1,'Kitchen',null,'',4,'']],/both a room and an item/],[[head],/no items/],[[['a','b']],/No Move-in tab/]])
  await assert.rejects(readMoveIn(xlsx({'Move-in':bad})),message);
 await assert.rejects(readMoveIn(new TextEncoder().encode('just some text, not a zip archive').buffer),/isn’t an Excel/);
 assert.throws(()=>cleanRecord({...v,moveOut:'2024-01-01'}));assert.throws(()=>cleanRecord({...v,moveIn:'2025-02-31'}));assert.throws(()=>cleanItem({id:1,room:'x',name:'y',b:9}));
 // The phone receives the same record, rebuilt from known fields.
 assert.equal(clean('m:',{...v,extra:1}).extra,undefined);assert.throws(()=>clean('m:',{name:''}));
 // The AI is given the loaded item, not the sample item with the same number.
 const body=requestBody({id:1,a:2,note:'Dent',item:v.items[0],dates:{in:v.moveIn,out:v.moveOut}}),sent=JSON.parse(body.input[0].content[0].text);
 assert.equal(sent.item,'Range hood');assert.equal(sent.moveIn.date,'2025-02-01');
 assert.throws(()=>requestBody({id:2,a:2,note:'',item:v.items[0]}));
 let seen='';await localAnalysis({id:1,a:2,note:'Dent',item:v.items[0]},'qwen3.5:4b',async(u,o)=>{seen+=o.body;return Response.json({done:true,message:{content:JSON.stringify({label:'Damage',reason:'r',question:'q'})}})});
 assert.match(seen,/Item: Range hood/);assert.ok(!seen.includes('Door and lock'));
 // On screen: same apartment keeps its work, a different one replaces it, and a locked record can't be loaded over.
 const el={},code=Array.from(fs.readFileSync('UnitLens.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]).join('\n');
 vm.runInNewContext(code+`
 const html=()=>$('app').innerHTML;
 const same=sampleItems.map(({sample,...i})=>({...i}));
 D[4]={a:2,note:'Burn',decision:'Damage'};D[5]={a:4,note:'Holes',decision:'Normal wear'};P['4a']='x';
 applyRecord({...sampleHome,file:'sample.xlsx',items:same});
 assert.equal(D[4].decision,'Damage');assert.equal(P['4a'],'x');assert.ok(itemOf(4).sample);assert.match(html(),/Loaded from sample.xlsx/);
 applyRecord({...sampleHome,items:same.map(i=>i.id===4?{...i,bn:'Already marked'}:i)});
 assert.equal(D[4].decision,null);assert.equal(D[5].decision,'Normal wear');
 applyRecord({...sampleHome,items:[...same,{id:27,room:'Kitchen',name:'Range hood',age:'',b:5,bn:''}]});
 assert.equal(items.length,27);assert.equal(group(rooms.indexOf('Kitchen')).at(-1).name,'Range hood');assert.equal(D[5].note,'Holes');
 lockRecord(true);assert.match(html(),/Locked on/);assert.ok(!html().includes('Load from Excel'));go(2);assert.match(html(),/Move-in record locked on/);
 lockRecord(false);assert.ok(html().includes('Draft'));go(3);assert.ok(html().includes('Load from Excel'));
 applyRecord(other);
 assert.equal(items.length,3);assert.deepEqual([...rooms],['Kitchen','Den']);assert.equal(Object.keys(D).length+Object.keys(P).length,0);
 assert.match($('place').innerHTML,/Birch House, apartment 4B/);assert.match(html(),/plan free/);
 go(0,0);assert.ok(html().includes('Range hood')&&!html().includes('Practice mode'));
 D[1]={a:2,note:'Dent'};go(1);assert.ok(html().includes('Range hood'));go(2);assert.ok(!html().includes('photo pairs'));
 writeKey('m:',null);assert.equal(items.length,26);
 `,{assert,other:v,confirm:()=>true,alert(){throw Error('alert')},document:{getElementById:id=>el[id]??={}},window:{scrollTo(){}},localStorage:{getItem(){},setItem(){}}});
 console.log('Move-in record: Excel reading, refusals, loading, locking, phone and AI request passed.');
}
main();
