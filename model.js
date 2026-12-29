const labels=['Normal wear','Damage','Maintenance'];
// Small nearest-neighbour text model trained on illustrative descriptions.
const examples=[
 ['minor scuffs around hooks','tiny nail holes from hanging pictures','light scratches on surface','faded grout and discolouration','dull patch from repeated use','worn thin in high traffic walkway','ordinary fading from age','small marks and scuffs'],
 ['burn mark scorched melted surface','snapped slats broken off','door torn off missing hardware','impact dents or deep gouges','punched hole fist sized hole','pulled out leaving large holes','chipped edge after impact','missing alarm removed bracket left behind','shattered glass cracked from impact'],
 ['slow drip worn washer leaking tap','shuts off stops working after minutes','water stain from leak in unit above','wet frame black spots moisture mildew','barely turns motor fails','loose railing moves unstable','failed electrical switch','leaking pipe water pooling','stuck or noisy mechanical parts']
];
function terms(s){
 return new Set((s.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>w.length>2&&!/^(the|and|out|from|for|are|has|one|was|with|after|new|its|near|left|off|few|only|there|that|small|large|door|room|about)$/.test(w)).map(w=>w.replace(/(es|s)$/,'')))
}
const corpus=examples.flatMap((group,k)=>group.map(s=>({k,t:terms(s)})));
function assess(i,d){
 if(!d)return {status:'Pending'};
 const {a,note:n}=d;
 const risk=a===1;
 if(!a||!i.b)return {status:'Cannot compare',risk,why:'Missing '+(!i.b?'move-in':'move-out')+' rating. No label assigned.'};
 if(a>i.b)return {status:'Improved',risk};
 if(a===i.b){
 const check=/\b(new|chip|broken|dent|crack|leak|burn|missing|hole|stain|snapped|loose)/i.test(n)&&n.toLowerCase()!==i.bn.toLowerCase();
 return {status:'Same rating',risk,check,why:check?'The notes suggest a new issue despite the same score. Verify the condition and record your decision.':''}
 }
 const q=terms(n);
 let scores=labels.map(()=>0),evidence=labels.map(()=>[]);
 for(const {k,t} of corpus){
 let hits=[...q].filter(w=>t.has(w)),score=hits.length/Math.sqrt(t.size*(q.size||1));
 if(score>scores[k]){scores[k]=score;evidence[k]=hits}
 }
 let k=scores.indexOf(Math.max(...scores));
 const uncertain=scores[k]<.3||scores.filter(x=>scores[k]-x<.09).length>1||/\b(no|not|without)\b/i.test(n);
 const why=['The note resembles gradual surface wear. Check age and previous marks.','The note suggests breakage, loss or impact. Confirm the cause before assigning damage.','The note suggests a fault or repair need. Check for a mechanical or building issue.'];
 return {status:'Worse',risk,label:scores[k]?labels[k]:null,uncertain,why:scores[k]?why[k]:'No clear match. Add detail about what changed and its cause.'}
}
