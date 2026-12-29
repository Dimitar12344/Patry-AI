const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('UnitLens.html','utf8');
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]).join('\n');
const elements={};
const document={
 getElementById:id=>elements[id]??={value:'',replaceChildren(){this.innerHTML=''},focus(){},scrollIntoView(){}},
 body:{appendChild(){}},
 createElement:()=>({style:{},setAttribute(){},showModal(){},close(){this.onclose()},remove(){}})
};
const context={document,assert,window:{scrollTo(){}},localStorage:{getItem(){},setItem(){}}};
vm.runInNewContext(scripts+`
 const bathroom=group(3);
 const sample='The ceiling has a water stain, two out of five, the exhaust fan barely turns, rating two, and the towel bar is pulled out with two large holes.';
 const rows=splitInspection(sample,bathroom);
 assert.deepEqual(rows.map(r=>[r.i.id,r.score]),[[15,'2'],[18,'2'],[17,'']]);
 assert.equal(splitInspection('The ceiling is stained',group(0)).length,0);
 for(const i of items)assert.ok(splitInspection(i.name,items.filter(x=>x.room===i.room)).some(r=>r.i.id===i.id),i.name);
 for(const t of ['10 cm burn','1/5 inch scratch','2.5 out of 5','rated 3.5','two point five out of five','rating two actually three'])assert.equal(spokenScore(t),'',t);
 assert.equal(spokenScore('one out of five, actually two out of five'),'');
 assert.equal(spokenScore('not checked'),'none');
 assert.equal(spokenScore('4/5'),'4');
 assert.equal(spokenScore('was three out of five'),'');
 assert.equal(spokenScore('three nail holes'),'');
 assert.equal(voiceCommit([{id:1,a:2,note:'wrong room'}],bathroom),false);
 assert.equal(count(items),0);
 let currentMic;
 window.SpeechRecognition=class {
   start(){currentMic=this}
   stop(){this.onend()}
   abort(){this.aborted=true}
 };
 go(0,3);update(15,{a:3,note:'Old note'});decide(15,'Maintenance');
 P['15a']='test';
 openVoice();$('listenVoice').onclick();
 currentMic.onresult({results:[[{transcript:sample}]]});
 currentMic.onerror({error:'not-allowed'});
 assert.equal(D[15].note,'Old note');assert.equal(count(items),1);
 assert.equal($('parseVoice').disabled,false);
 $('parseVoice').onclick();
 assert.ok($('voiceRows').innerHTML.includes('id="use15" >'));
 $('use15').checked=false;$('use18').checked=true;$('use17').checked=true;
 $('score18').value='2';$('say18').value=rows[1].note;
 $('say17').value=rows[2].note;
 $('applyVoice').onclick();assert.equal(count(items),1);
 $('score17').value='2';$('applyVoice').onclick();
 assert.equal(count(items),3);assert.equal(D[15].decision,'Maintenance');
 assert.equal(D[17].a,2);assert.equal(D[18].a,2);
 analyses[15]={model:'test'};
 const change=[{id:15,a:null,note:'not checked'}];
 const original=localStorage.setItem;
 localStorage.setItem=()=>{throw Error('storage full')};
 assert.equal(voiceCommit(change,bathroom),false);
 assert.equal(D[15].decision,'Maintenance');assert.equal(analyses[15].model,'test');
 localStorage.setItem=original;
 assert.ok(voiceCommit(change,bathroom));assert.equal(D[15].a,null);
 assert.equal(D[15].decision,null);assert.equal(analyses[15],undefined);assert.equal(P['15a'],'test');
 openVoice();$('listenVoice').onclick();$('dismissVoice').onclick();assert.equal(currentMic.aborted,true);
`,context);
console.log('Room extraction, simulated microphone, review, rollback and evidence checks passed.');
