import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../server/main.js';
import {once} from 'node:events';
import {localIntent} from '../server/interpret.js';
import {snapshotSchema,planSchema} from '../harness/music.js';
import {assertSupportedJsonSchema} from '@deepseek-ai/dsh-tools';

const snapshot={version:1,playing:true,building:false,selected:0,undoId:0,
  drums:[{id:12,family:'hat',seed:1301,vi:0,editable:true,variants:[{vi:0,strikes:8},{vi:1,strikes:16}]}]};
async function fixture(t,config={}){
  const server=await createServer(config);server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  return async(path,body)=>{
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/v1/'+path,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return [res.status,await res.json()];
  };
}
test('DSH schemas project; local planner and direct plugin entry produce the same targeted plan',async t=>{
  assertSupportedJsonSchema(snapshotSchema);assertSupportedJsonSchema(planSchema);
  const post=await fixture(t),text='镲片密一点，旋律别动';
  const result=await post('interpret',{snapshot,text});
  assert.deepEqual(result,[200,{plan:{version:1,op:'swap',id:12,seed:1301,from:0,to:1}}]);
  assert.deepEqual(await post('plan',{snapshot,call:localIntent(text)}),result);
  assert.equal((await post('interpret',{snapshot,text:'不要让镲片密一点'}))[1].plan,undefined);
  assert.equal((await post('interpret',{snapshot,text:'镲片密一点，再改低音'}))[1].plan,undefined);
  assert.equal((await post('interpret',{snapshot:{...snapshot,building:true},text:'开始推进'}))[0],400);
  assert.equal((await post('plan',{snapshot,call:{name:'made_up',args:{}}}))[0],400);
  assert.equal((await post('interpret',{snapshot:{},text}))[0],400);
  const two={...snapshot,drums:[...snapshot.drums,{...snapshot.drums[0],id:13}]};
  assert.equal((await post('interpret',{snapshot:two,text}))[0],400);
  assert.equal((await post('interpret',{snapshot:{...two,selected:13},text}))[1].plan.id,13);
});
test('DeepSeek wire contract, clarification and provider failure through the real DSH executor',async t=>{
  let code=200,calls=[];
  const post=await fixture(t,{apiKey:'test-fixture',model:'fixture',fetchImpl:async(url,req)=>{
    const body=JSON.parse(req.body);assert.equal(body.model,'fixture');assert.equal(body.tools.length,3);
    assert.equal(url,'https://api.deepseek.com/chat/completions');
    assert.equal(req.headers.Authorization,'Bearer test-fixture');
    return Response.json({choices:[{message:{content:'请先选择一个动作',tool_calls:calls}}]},{status:code});
  }});
  const body={snapshot,text:'来一段通鼓对答'};
  const call={type:'function',function:{name:'loop_room_build',arguments:'{"style":"tom"}'}};
  calls=[call];assert.deepEqual((await post('interpret',body))[1].plan,{version:1,op:'build',style:'tom'});
  calls=[call,call];assert.ok((await post('interpret',body))[1].clarification);
  calls=[];assert.equal((await post('interpret',body))[1].clarification,'请先选择一个动作');
  calls=[{...call,function:{...call.function,arguments:'{"style":"extra"}'}}];assert.equal((await post('interpret',body))[0],400);
  code=401;assert.equal((await post('interpret',body))[0],502);
});
