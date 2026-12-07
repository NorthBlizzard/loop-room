import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {capabilities} from '../harness/music.js';
import {createRuntime,validSnapshot} from './runtime.js';
import {localIntent,modelIntent} from './interpret.js';

const assets=new Map([
  ['/','index.html'],['/index.html','index.html'],['/music-console.js','music-console.js'],
  ['/Tone.MIT.txt','Tone.MIT.txt'],['/Three.MIT.txt','Three.MIT.txt'],['/Tone.js.LICENSE.txt','Tone.js.LICENSE.txt']
]);
function json(res,status,value){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(value));
}
async function readBody(req){
  const chunks=[];let length=0;
  for await(const chunk of req){
    length+=chunk.length;if(length>65536)throw new Error('现场数据超过 64 KiB');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function createServer({apiKey='',model='deepseek-v4-flash',fetchImpl=fetch,publicOrigin=''}={}){
  const runtime=await createRuntime();
  let inflight=0;
  const server=http.createServer(async(req,res)=>{
    const path=req.url.split('?')[0];
    try{
      if(req.method==='GET'&&assets.has(path)){
        const file=assets.get(path);
        const data=await readFile(new URL('../'+file,import.meta.url));
        res.writeHead(200,{'Content-Type':(file.endsWith('.html')?'text/html':file.endsWith('.js')?'text/javascript':'text/plain')+'; charset=utf-8'});
        return res.end(data);
      }
      if(req.method==='GET'&&path==='/api/v1/capabilities')
        return json(res,200,{version:1,mode:apiKey?'deepseek':'local',tools:capabilities});
      if(req.method!=='POST'||!['/api/v1/interpret','/api/v1/plan'].includes(path))return json(res,404,{error:'未知接口'});
      if(req.headers.origin&&!(publicOrigin?req.headers.origin===publicOrigin:
        ['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)))return json(res,403,{error:'来源不匹配'});
      if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(res,415,{error:'需要 JSON'});
      const body=await readBody(req);
      if(!body||!validSnapshot(body.snapshot))return json(res,400,{error:'现场快照格式错误'});
      let call=body.call;
      if(path==='/api/v1/interpret'){
        if(typeof body.text!=='string'||!body.text.trim()||body.text.length>500)return json(res,400,{error:'请输入 1 至 500 字的音乐指令'});
        if(apiKey){
          if(inflight>=3)return json(res,429,{error:'有指令正在处理，请稍后再试'});
          inflight++;
          try{call=await modelIntent(body.text,body.snapshot,{apiKey,model,fetchImpl})}
          catch(err){return json(res,502,{error:err.message})}finally{inflight--}
        }else call=localIntent(body.text);
        if(!call||call.clarification)return json(res,200,{clarification:call?.clarification||'本地模式支持「镲片密一点」「通鼓对答推进」和「还原上次换轨」等单步指令。'});
      }
      const plan=await runtime.run(body.snapshot,call,AbortSignal.timeout(5000));
      return json(res,200,{plan});
    }catch(err){return json(res,400,{error:err instanceof SyntaxError?'JSON 格式错误':err.message})}
  });
  server.once('close',()=>runtime.close());
  return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const server=await createServer({apiKey:process.env.DEEPSEEK_API_KEY,model:process.env.DEEPSEEK_MODEL,
    publicOrigin:process.env.LOOP_ROOM_ORIGIN});
  const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';
  server.listen(port,host,()=>console.log('Loop Room on '+host+':'+port+' ('+(process.env.DEEPSEEK_API_KEY?'DeepSeek':'local commands')+')'));
}
