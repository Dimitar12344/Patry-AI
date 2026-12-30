// Measures the local AI on made-up notes that are not in the sample workbook. Needs Ollama running.
const fs=require('node:fs'),vm=require('node:vm');
const {localAnalysis,localModels,defaultLocalModel,items}=require('./server.cjs');
// Usage: node ai-eval.cjs [final|reworded|ratings] [model]
const args=process.argv.slice(2).filter(a=>a!=='ratings'),sets={final:'eval-final.json',reworded:'eval-reworded.json'};
const set=args.find(a=>a in sets)||'',localModel=args.find(a=>!(a in sets))||defaultLocalModel;
if(!localModels.includes(localModel))throw Error('Choose one of: '+localModels.join(', '));
const match=vm.runInNewContext(fs.readFileSync('model.js','utf8')+';localAdvice');
const cases=JSON.parse(fs.readFileSync(sets[set]||'eval-cases.json','utf8'));
async function run(ask=d=>localAnalysis(d,localModel,fetch)){
 const rows=[];
 for(const c of cases){
  const i=items.find(x=>x.id===c.id);
  let ai,ms=Date.now();
  try{ai=await ask({id:c.id,a:c.a,note:c.note})}catch(e){ai={label:'(failed: '+e.message+')',reason:''}}
  ms=Date.now()-ms;
  const row={item:i.room+' · '+i.name,note:c.note,expected:c.expected,ai:ai.label||'Not sure',backup:match(i,c.note).label||'none',reason:ai.reason,ms};
  rows.push(row);
  console.log((row.ai===c.expected?'OK   ':'MISS ')+row.item+' | expected '+c.expected+' | AI '+row.ai+' | '+(ms/1000).toFixed(1)+' s');
 }
 return rows;
}
function report(rows){
 const n=k=>rows.filter(r=>r[k]===r.expected).length,cell=s=>String(s).replaceAll('|','/').replace(/\s+/g,' ');
 const about={final:'New notes that are not from the sample file, run once after the AI was finished.',reworded:'Rewordings of the sample inspection. This checks consistency, not accuracy on new cases.'}[set]||'Used while building the tool.';
 return `# AI test results\n\nModel: ${localModel}. ${rows.length} made-up notes, no photos. Expected labels were set before the run. ${about}\n\n- AI: ${n('ai')} of ${rows.length} correct\n- Simple text matching: ${n('backup')} of ${rows.length} correct\n\n| Item | Note | Expected | AI | Text matching | AI reason |\n|---|---|---|---|---|---|\n`+
 rows.map(r=>'| '+[r.item,r.note,r.expected,r.ai===r.expected?r.ai:'**'+r.ai+'**',r.backup,r.reason].map(cell).join(' | ')+' |').join('\n')+'\n';
}
module.exports={run,report,cases};
// Compares suggested ratings with the ones a person gave, on the sample notes and on the notes in eval-cases.json.
// The AI is never shown the person's rating. "Always 2" is what a tool that answers 2 every time would score.
async function ratings(){
 const all=[];
 for(const [name,list] of [['Sample notes',items.filter(i=>i.sample?.a&&i.sample.note).map(i=>({id:i.id,a:i.sample.a,note:i.sample.note}))],['Other notes',cases]]){
  const rows=[];
  for(const c of list){
   const i=items.find(x=>x.id===c.id);let r=null;
   try{r=(await localAnalysis({id:c.id,a:null,note:c.note},localModel,fetch)).rating}catch{}
   rows.push({r,a:c.a});
   console.log((r===c.a?'OK   ':'MISS ')+i.room+' · '+i.name+' | person '+c.a+' | AI '+(r||'none'));
  }
  const near=(n,f)=>rows.filter(x=>f(x)&&Math.abs(f(x)-x.a)<=n).length,of=' of '+rows.length;
  all.push(name+': same '+near(0,x=>x.r)+of+', within one point '+near(1,x=>x.r)+of+'. Always 2: same '+near(0,()=>2)+of+', within one point '+near(1,()=>2)+of+'.');
 }
 console.log(all.join('\n'));
}
if(require.main===module)(async()=>{
 try{
  const r=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(3000)});
  if(!(await r.json()).models.some(m=>m.name===localModel)){console.error('Run: ollama pull '+localModel);process.exit(1)}
 }catch{console.error('Open Ollama first, then try again.');process.exit(1)}
 if(process.argv.includes('ratings'))return ratings();
 console.log('Testing '+localModel+' on '+cases.length+' notes…');
 const text=report(await run());
 const file='ai-eval-results'+(set?'-'+set:'')+(localModel===defaultLocalModel?'':'-'+localModel.replace(/\W+/g,'-'))+'.md';
 fs.writeFileSync(file,text);
 console.log(text.split('\n').filter(l=>l.startsWith('- ')).join('\n')+'\nSaved to '+file);
})();
