const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const elements={},session={};
const context={assert,document:{getElementById:id=>elements[id]??={}},window:{scrollTo(){}},localStorage:{setItem:(k,v)=>session[k]=v,getItem:k=>session[k]}};
const src=fs.readFileSync('UnitLens.html','utf8').match(/<script>([\s\S]*?)<\/script>/g).map(s=>s.slice(8,-9)).join('\n');
vm.runInNewContext(src+`
assert.equal(rooms.length,7);assert.equal(items.length,26);
assert.equal(count(items),0);
update(1,{a:5});update(2,{a:4,note:'Minor scuffs'});update(3,{a:1,note:'Missing alarm'});
example();assert.equal(count(items),26);assert.equal(D[2].note,'Minor scuffs');
assert.equal(summary().pending.length,18);
assert.equal(summary().issues.length,5);
for(const x of summary().pending){assert.equal(x.label,undefined);decide(x.i.id,localAdvice(x.i,x.d.note).label)}
assert.equal(summary().pending.length,0);
assert.equal(assess(items[11],D[12]).status,'Improved');
assert.equal(assess(items[15],D[16]).check,true);
for(const id of [22,26])assert.equal(assess(items[id-1],D[id]).status,'Cannot compare');
verify(16);assert.equal(summary().issues.length,4);
go(1);decide(2,'Maintenance');go(2);
assert.ok($('app').innerHTML.includes('Manager label · Maintenance'));
assert.equal($('app').innerHTML.split('data-item=').length-1,items.length);
assert.ok($('app').innerHTML.includes('Draft'));
for(let j of [1,2,3])P[j+'a']=P[j+'b']='data:image/jpeg;base64,AA';
render();assert.equal(summary().pairs,3);assert.ok(!$('app').innerHTML.includes('Draft'));
assert.equal($('app').innerHTML.split('<img ').length-1,6);
update(2,{note:'<script>test'});assert.equal(D[2].decision,null);assert.ok($('app').innerHTML.includes('&lt;script&gt;'));
`,context);
// A new item can be added to any room by appending to data.js.
vm.runInNewContext(src.replace('const labels=',"items.push({id:27,room:'Kitchen',name:'Range hood',age:'1 year',b:5,bn:'',sample:{a:2,note:'Fan stopped working'}});\nconst labels=")+`
assert.equal(rooms.length,7);assert.equal(group(2).length,7);
update(27,{a:2,note:'Fan stopped working'});assert.ok($('progress').innerHTML.includes('1 / 27'));
go(2);assert.equal($('app').innerHTML.split('data-item=').length-1,27);
decide(27,'Damage');assert.ok($('app').innerHTML.includes('Manager label · Damage'));
`,{...context,localStorage:{setItem(){},getItem(){}}});
console.log('All workflow assertions passed with simulated browser storage and image references.');
