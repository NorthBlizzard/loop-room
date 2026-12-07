import { capabilities, snapshotSchema, planSchema, plan } from './music.js';
export const name='loop-room';
export const inject=['tools'];
export function apply(ctx){
  for(const [name,tool] of Object.entries(capabilities)){
    ctx.effect(()=>ctx.tools.register({
      name, description:tool.description+' Supply the host snapshot. Return a v1 plan for the audio client to apply.',
      parameters:{...tool.parameters,properties:{...tool.parameters.properties,snapshot:snapshotSchema},
        required:[...tool.parameters.required,'snapshot']},
      output:{schema:planSchema,render:(_,value)=>[{type:'text',text:JSON.stringify(value)}]},
      async execute({snapshot,...args}){ return plan(snapshot,name,args); }
    }));
  }
}
