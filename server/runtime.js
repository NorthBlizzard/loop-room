import {Context} from '@deepseek-ai/cordis';
import SystemPrompt from '@deepseek-ai/dsh-system-prompt';
import Tools,{validateJsonSchemaValue} from '@deepseek-ai/dsh-tools';
import * as native from '@deepseek-ai/dsh-tool-executor-native';
import * as music from '../harness/plugin.js';
import {capabilities,snapshotSchema} from '../harness/music.js';

export async function createRuntime(){
  const ctx=new Context();
  await ctx.plugin(SystemPrompt);
  await ctx.plugin(Tools);
  await ctx.plugin(native);
  await ctx.plugin(music);
  return {
    async run(snapshot,call,signal){
      if(!Object.hasOwn(capabilities,call?.name)||validateJsonSchemaValue(capabilities[call.name].parameters,call.args).length)
        throw new Error('动作或参数不在工具清单内');
      const batch=await ctx.tools.execute({signal,calls:[{type:'tool-call',id:crypto.randomUUID(),name:call.name,
        arguments:JSON.stringify({...call.args,snapshot})}]});
      const result=batch.results[0].result;
      if(result.isError) throw new Error(result.content.find(x=>x.type==='text')?.text||'音乐动作不可用');
      return result.value;
    },
    close:()=>ctx.fiber.dispose()
  };
}
export function validSnapshot(value){
  if(validateJsonSchemaValue(snapshotSchema,value).length)return false;
  const drums=value.drums;
  return drums.length<=128 && new Set(drums.map(d=>d.id)).size===drums.length
    && drums.every(d=>d.id>0&&d.seed>=0&&d.seed<100000&&d.variants.length<=32
      && new Set(d.variants.map(v=>v.vi)).size===d.variants.length
      && d.variants.some(v=>v.vi===d.vi)&&d.variants.every(v=>v.vi>=0&&v.strikes>=0&&v.strikes<=256));
}
