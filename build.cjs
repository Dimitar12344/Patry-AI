const fs=require('node:fs');
const credits=fs.readFileSync('photos/PHOTO-CREDITS.md','utf8');
function inline(file){
 let src=fs.readFileSync(file,'utf8');
 if(file==='app.js'){
  const images={};
  for(const name of fs.readdirSync('photos').filter(n=>n.endsWith('.png'))){
   if(!credits.includes('**'+name+'**'))throw Error('Missing credit for '+name);
   images[name]='data:image/png;base64,'+fs.readFileSync('photos/'+name,'base64');
  }
  const links=credits.split(/\r?\n/).filter(line=>line.startsWith('- **')&&line.includes('.png**'))
   .map(line=>'<li>'+line.slice(2).replace(/\*\*.*?\*\*.*?\[/,'[').replace(/\[(.*?)\]\((https:\/\/[^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>')+'</li>').join('');
  src=src.replace('const practiceImages={}',()=> 'const practiceImages='+JSON.stringify(images))
   .replace('<!--photo-links-->',()=>'<ul>'+links+'</ul>');
 }
 return '<script>\n'+src+'\n</script>';
}
const html=fs.readFileSync('index.html','utf8').replace(/<script src="(\w+.js)"><\/script>/g,(_,file)=>inline(file));
fs.writeFileSync('UnitLens.html',html.replace(/url\((fonts\/[\w.-]+)\)/g,(_,f)=>'url(data:font/woff2;base64,'+fs.readFileSync(f,'base64')+')'));
