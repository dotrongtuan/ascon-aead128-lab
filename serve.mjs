import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('./dist', import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json'};
const port=Number(process.env.PORT ?? 4173);
const host=process.env.HOST ?? '127.0.0.1';
createServer(async (request,response)=>{
  try {
    const path=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root+sep)) throw new Error('Invalid path');
    const bytes=await readFile(file);
    response.writeHead(200,{'Content-Type':mime[extname(file)]??'application/octet-stream'});
    response.end(bytes);
  } catch {
    response.writeHead(404);
    response.end('Not found');
  }
}).listen(port,host,()=>console.log('Ascon Lab: http://'+host+':'+port));
