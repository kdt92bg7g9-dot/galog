import {createServer} from 'node:http';
import {resolve,join,extname,sep} from 'node:path';
import {stat,readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const root=resolve('out');
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.xml':'application/xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=resolve(root,'.'+path);if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return;}if((await stat(file)).isDirectory())file=join(file,'index.html');const body=await readFile(file);res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:body);}catch{res.writeHead(404).end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{const child=spawn(process.execPath,[process.argv[2]??'scripts/autosave-e2e.cjs'],{stdio:'inherit',env:{...process.env,ASSETLY_TEST_URL:`http://127.0.0.1:${server.address().port}`}});const code=await new Promise((r,j)=>{child.on('exit',r);child.on('error',j);});process.exitCode=code??1;}finally{server.close();server.closeAllConnections();}
