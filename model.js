const labels=['Normal wear','Damage','Maintenance'];
// Double-check model output and provide provisional suggestions when the model abstains.
const examples=[
 ['minor scuffs around hooks','tiny nail holes from hanging pictures','light scratches on surface','faded grout and discolouration','dull patch from repeated use','worn thin in high traffic walkway','ordinary fading from age','small marks and scuffs'],
 ['burn mark','scorched melted surface','snapped slats broken off','door torn off missing hardware','impact dents or deep gouges','punched hole fist sized hole','pulled out leaving large holes','chipped edge after impact','missing alarm removed bracket left behind','shattered glass cracked from impact'],
 ['slow drip worn washer leaking tap','shuts off stops working after minutes','water stain from leak in unit above','wet frame black spots moisture mildew','barely turns motor fails','loose railing moves unstable','failed electrical switch','leaking pipe water pooling','stuck or noisy mechanical parts']
];
function terms(s){
 return new Set((s.toLowerCase().match(/[a-z]+/g)||[]).filter(w=>w.length>2&&!/^(the|and|out|from|for|are|has|one|was|with|after|new|its|near|left|off|few|only|there|that|small|large|door|room|about)$/.test(w)).map(w=>w.replace(/(es|s)$/,'')))
}
const corpus=examples.flatMap((group,k)=>group.map(s=>({k,t:terms(s)})));
function assess(i,d){
 if(!d||d.needsRating)return {status:'Pending',why:d?'Choose a rating or explicitly select Unrated.':''};
 const {a,note:n}=d;
 const risk=a===1;
 if(!a||!i.b)return {status:'Cannot compare',risk,why:'Missing '+(!i.b?'move-in':'move-out')+' rating. No label assigned.'};
 if(a>i.b)return {status:'Improved',risk};
 if(a===i.b){
 const check=possibleChange(i.bn,n);
 return {status:'Same rating',risk,check,why:check?'The notes suggest a new issue despite the same score. Verify the condition and record your decision.':''}
 }
 return {status:'Worse',risk};
}

function possibleChange(before,now){
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 if(normalize(before)===normalize(now))return false;
 const relevant=now.split(/\b(?:but|however|except|although)\b|[.;]/i)
   .map(part=>part.replace(/\b(?:no|without)\s+(?:new\s+)?(?:damage|marks?|chips?|cracks?|leaks?|issues?|scratches|dents?|changes?|holes?)(?:\s*(?:,|and|or)\s*(?:marks?|chips?|cracks?|leaks?|scratches|dents?|holes?))*/gi,''))
   .join(' ');
 return /\b(new\s+(?:damage|marks?|scratches?|scuffs?)|chip|broken|dent|crack|leak|burn|missing|hole|stain|snapped|loose|shattered|torn|wet|fails|worse|stopped|gone|not working)/i.test(relevant);
}

function localAdvice(i,n){
 const question='What changed since move-in, and what evidence explains the lower rating?';
 const none={label:null,uncertain:true,why:'The description does not establish the cause of the lower rating.',question};
 if(!n.trim()||/\b(no|not|without|never|unchanged|unknown)\b/i.test(n)||n.trim().toLowerCase()===i.bn.trim().toLowerCase())return none;
 const q=terms(n);
 const scores=labels.map(()=>0);
 for(const {k,t} of corpus){
   const hits=[...q].filter(w=>t.has(w));
   scores[k]=Math.max(scores[k],hits.length/Math.sqrt(t.size*(q.size||1)));
 }
 const k=scores.indexOf(Math.max(...scores));
 if(!scores[k])return none;
 if(scores.filter(x=>scores[k]-x<.09).length>1)return {...none,why:'Several causes match the note. Verify the cause before choosing a label.'};
 const context=[
   ['The description suggests gradual use or ageing.','Are the marks superficial and consistent with daily use?'],
   ['The note suggests breakage, loss or impact. It does not establish who caused it.','What evidence distinguishes an impact from a failed fitting or ordinary use?'],
   ['The description suggests a fault or repair need.','Is the fault still present, and has a repair already been arranged?']
 ][k];
 const details=[
   [0,/walkway|traffic/i,'Wear follows a walking path, consistent with repeated use.','Is wear limited to the main walking route?'],
   [0,/nail holes/i,'Small picture-hanging holes may be ordinary use.','Is there tearing or a larger hole around any fixing?'],
   [1,/burn|scorch/i,'A localized burn suggests a specific incident. Its cause needs confirmation.','Can you document the extent of the mark in a close-up?'],
   [1,/alarm|bracket/i,'The note suggests a missing component. Removal during servicing is also possible.','Was it removed for servicing or replacement?'],
   [2,/unit above|unit [0-9]+ above/i,'The note links the stain to a leak in another unit. Check the repair record.','Is this an old stain or is moisture still present?'],
   [2,/wet|moisture|drip|leak/i,'The recorded moisture suggests a repair or investigation is needed.','Is the area currently wet, and where is the moisture visible?'],
   [2,/railing|unstable/i,'Reported movement suggests a loose fitting that needs inspection.','Has the issue already been reported to building staff?']
 ].find(([type,re])=>type===k&&re.test(n));
 const [why,follow]=details?details.slice(2):context;
 return {label:labels[k],uncertain:scores[k]<.3||k===1,why,question:follow};
}

// Rule from Dimitar12344: when something is simply gone, the note alone cannot show whether it was taken, broken or removed for service.
// It does not apply when the note explains the loss, or when a surface such as paint has worn away.
function unexplainedLoss(note){
 const n=note||'';
 if(!/\bmissing\b|\bgone\b|\b(?:was|were|been) removed\b|\bonly (?:the )?(?:mounting )?(?:bracket|mount|plate)\b/i.test(n))return false;
 if(/\b(?:not|nothing|no|isn.t) (?:is )?(?:missing|gone)\b|\b(?:torn|ripped|pulled|snapped|broken|smashed|shattered|punched)\b/i.test(n))return false;
 if(/\b(?:paint|finish|varnish|sheen|shine|colou?r|grout|caulk\w*|stain|smell|marks?)\b[^.,;]{0,25}\b(?:gone|missing|removed)\b/i.test(n))return false;
 const unsure=/\b(?:unclear|unknown|unsure|not sure|don.t know|no record)\b/i.test(n);
 return unsure||!/\b(?:service|servicing|repairs?|replac\w+|maintenance|landlord|building staff|tenant|took|stolen)\b/i.test(n)
}

// Apply the same policy to both providers and previously saved checks.
// Suggestions never replace a manager's recorded decision.
function suggest(i,d,v){
 if(!i.b||!d.a||d.a>=i.b||d.needsRating)return v;
 const note=(d.note||'').trim();
 const provisional=(label,reason,question)=>({...v,label,uncertain:true,reason:'Provisional suggestion. '+reason,question});
 if(unexplainedLoss(note))return provisional('Maintenance',
  'The item needs checking or replacement. Its absence alone does not explain why it is gone.',
  'Do the maintenance records show that it was removed for service or replacement?');
 if(/\b(?:pulled|ripped|torn)\b[^.]{0,30}\b(?:out|off)\b/i.test(note)&&/\b(?:large|torn|gaping)\s+holes?\b/i.test(note)
    &&!/\b(?:not|never|no|already|failed|faulty|loose|rotten|improperly)\b/i.test(note)&&note.toLowerCase()!==i.bn.trim().toLowerCase())
  return provisional('Damage','The fitting pulled away and left large holes. This suggests more than ordinary wear, but the cause is unclear.',
    'Was there excessive force, or did the anchors or installation fail?');
 if(labels.includes(v.label))return v;
 const match=localAdvice(i,note);
 if(match.label&&!v.conflict&&v.visualStatus!=='existing')return provisional(match.label,match.why,match.question);
 return provisional('Maintenance','The lower rating calls for an inspection. There is too little evidence to identify the cause.',
  v.question||'What changed since move-in?');
}
