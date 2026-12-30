// Measures the local AI on made-up notes that are not in the sample workbook. Needs Ollama running.
const fs=require('node:fs'),vm=require('node:vm');
const {localAnalysis,localModels,defaultLocalModel,items}=require('./server.cjs');
// Usage: node ai-eval.cjs [final|reworded] [model]
const args=process.argv.slice(2),sets={final:'eval-final.json',reworded:'eval-reworded.json'};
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
 return `# AI test results\n\nModel: ${localModel}. ${rows.length} made-up notes, no photos. Expected labels were set before the run. “Not sure” means the AI gave no firm label. The app then shows a low-confidence best guess. ${about}\n\n- AI: ${n('ai')} of ${rows.length} correct\n- Simple text matching: ${n('backup')} of ${rows.length} correct\n\n| Item | Note | Expected | AI | Text matching | AI reason |\n|---|---|---|---|---|---|\n`+
 rows.map(r=>'| '+[r.item,r.note,r.expected,r.ai===r.expected?r.ai:'**'+r.ai+'**',r.backup,r.reason].map(cell).join(' | ')+' |').join('\n')+'\n';
}
module.exports={run,report,cases};
if(require.main===module)(async()=>{
 try{
  const r=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(3000)});
  if(!(await r.json()).models.some(m=>m.name===localModel)){console.error('Run: ollama pull '+localModel);process.exit(1)}
 }catch{console.error('Open Ollama first, then try again.');process.exit(1)}
 console.log('Testing '+localModel+' on '+cases.length+' notes…');
 const text=report(await run());
 const file='ai-eval-results'+(set?'-'+set:'')+(localModel===defaultLocalModel?'':'-'+localModel.replace(/\W+/g,'-'))+'.md';
 fs.writeFileSync(file,text);
 console.log(text.split('\n').filter(l=>l.startsWith('- ')).join('\n')+'\nSaved to '+file);
})();
