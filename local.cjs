const {server,defaultLocalModel}=require('./server.cjs');
const selection=process.argv[2] || '4b';
const aliases={'4b':defaultLocalModel,'2b':'qwen3.5:2b','2b-instruct':'qwen3-vl:2b-instruct'};
const model=aliases[selection] || selection;
server('',fetch,model).on('error',e=>{
 console.error(e.code==='EADDRINUSE'?'Close the other UnitLens server before starting local mode.':e.message);
 process.exitCode=1;
}).listen(4178,'127.0.0.1',()=>console.log('UnitLens is running with '+model+' (free, on this computer).\nOpen http://127.0.0.1:4178 in Chrome. Keep this window open.\nTo walk through with your phone, choose Use your phone on the Overview page.'));
