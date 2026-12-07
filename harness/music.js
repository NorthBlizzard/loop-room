// Protocol v1. A plan is data; the browser that owns the audio clock commits it.
export const families = ['kick','snare','hat','perc'];
export const styles = ['cycle','roll','tom','prism','skip'];
const object = properties => ({type:'object', properties, required:Object.keys(properties), additionalProperties:false});
const oneOf = values => ({type:'string', enum:values});
const uint = {type:'integer'};
const flag = {type:'boolean'};
const array = items => ({type:'array',items});
const variant = object({vi:uint, strikes:{type:'number'}});
const track = object({id:uint, family:oneOf(families), seed:uint, vi:uint, editable:flag, variants:array(variant)});
export const snapshotSchema = object({
  version:{type:'integer',enum:[1]}, playing:flag, building:flag, selected:uint, undoId:uint,
  drums:array(track)
});
const version={type:'integer',const:1};
export const planSchema={oneOf:[
  object({version,op:{type:'string',const:'swap'},id:uint,seed:uint,from:uint,to:uint}),
  object({version,op:{type:'string',const:'build'},style:oneOf(styles)}),
  object({version,op:{type:'string',const:'undo'},id:uint})
]};
export const capabilities = {
  loop_room_density: {
    description:'Change only one audible percussion track to a denser or sparser pattern. Leave all other tracks intact.',
    parameters:object({family:oneOf(families),direction:oneOf(['denser','sparser'])})
  },
  loop_room_build: {
    description:'Queue a two-bar build and its matching drop. cycle rotates between fills.',
    parameters:object({style:oneOf(styles)})
  },
  loop_room_undo: {
    description:'Restore the last assistant percussion edit if its track still has that edit.',
    parameters:object({})
  }
};
export function plan(snapshot, name, args) {
  if(snapshot.version!==1) throw new Error('不支持的现场版本');
  if(!snapshot.playing) throw new Error('请先开始演奏');
  if(name==='loop_room_build'){
    if(snapshot.building) throw new Error('已有推进在排队或演奏中');
    if(!styles.includes(args.style)) throw new Error('未知推进方式');
    return {version:1,op:'build',style:args.style};
  }
  if(name==='loop_room_undo'){
    if(!snapshot.undoId) throw new Error('没有可还原的指令换轨');
    return {version:1,op:'undo',id:snapshot.undoId};
  }
  if(name!=='loop_room_density'||!families.includes(args.family)||!['denser','sparser'].includes(args.direction))
    throw new Error('不支持这个音乐动作');
  const matches=snapshot.drums.filter(track=>track.family===args.family&&track.editable);
  const target=matches.length===1?matches[0]:matches.find(track=>track.id===snapshot.selected);
  if(!target) throw new Error(matches.length?'有多个同类声部，请先选中一条':'当前没有可换型的对应声部');
  const current=target.variants.find(v=>v.vi===target.vi);
  if(!current) throw new Error('缺少当前鼓型');
  const sign=args.direction==='denser'?1:-1;
  const choices=target.variants.filter(v=>sign*(v.strikes-current.strikes)>0)
    .sort((a,b)=>sign*(b.strikes-a.strikes)||a.vi-b.vi);
  if(!choices.length) throw new Error('当前素材里没有更符合这个密度方向的鼓型');
  return {version:1,op:'swap',id:target.id,seed:target.seed,from:target.vi,to:choices[0].vi};
}
