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
for(const x of summary().pending){assert.ok(x.label);decide(x.i.id,x.label)}
assert.equal(summary().pending.length,0);
assert.equal(assess(items[11],D[12]).status,'Improved');
assert.equal(assess(items[15],D[16]).check,true);
for(const id of [22,26])assert.equal(assess(items[id-1],D[id]).status,'Cannot compare');
verify(16);assert.equal(summary().issues.length,4);
go(1);decide(2,'Maintenance');go(2);
assert.ok($('app').innerHTML.includes('Manager label · Maintenance'));
assert.equal($('app').innerHTML.split('<article>').length-1,26);
assert.ok($('app').innerHTML.includes('Draft'));
for(let j of [1,2,3])P[j+'a']=P[j+'b']='data:image/jpeg;base64,AA';
render();assert.equal(summary().pairs,3);assert.ok(!$('app').innerHTML.includes('Draft'));
assert.equal($('app').innerHTML.split('<img ').length-1,6);
update(2,{note:'<script>test'});assert.equal(D[2].decision,null);assert.ok($('app').innerHTML.includes('&lt;script&gt;'));
`,context);
console.log('All workflow assertions passed with simulated browser storage and image references.');
