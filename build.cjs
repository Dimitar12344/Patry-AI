const fs=require('node:fs');
fs.writeFileSync('UnitLens.html',fs.readFileSync('index.html','utf8').replace(/<script src="(\w+.js)"><\/script>/g,(_,file)=>'<script>\n'+fs.readFileSync(file,'utf8')+'\n</script>'));
