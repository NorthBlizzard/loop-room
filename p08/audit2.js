/* 配器 / 和声是否真的匹配主旋律：逐首量化 */
const fs=require('fs');
const src=fs.readFileSync('app-p08.js','utf8').split('\n');
const a=src.findIndex(l=>l.startsWith('const THEMES={'));
const b=src.findIndex((l,i)=>i>a&&l==='};');
fs.writeFileSync('/tmp/th2.js','const M=a=>a.map(([s,deg,len,v])=>({s,deg,len,v:v===undefined?.85:v}));\n'+src.slice(a,b+1).join('\n')+'\nmodule.exports=THEMES;');
const THEMES=require('/tmp/th2.js');
const KITS=require('/tmp/kits.js');
const HSCALE=[0,2,4,5,7,9,11],HPREF=[1,.15,0,.55,.65,.35,-.8];
const hpc=d=>HSCALE[((d%7)+7)%7]%12,hDegs=d=>[0,2,4,6].map(k=>((d+k)%7+7)%7);
function harmonize(th,bs0){const ev=th.events,B=Math.max(1,Math.round(th.bars||1)),L=[];
 for(let b=0;b<B;b++){const row=[];for(let d=0;d<7;d++){const degs=hDegs(d),pcs=degs.map(hpc);let sc=HPREF[d];
  for(const e of ev){if(Math.floor(e.s/bs0)!==b)continue;const w=e.v*Math.min(e.len,8)/4*((e.s%bs0)%4===0?1.5:1);const p=hpc(e.deg),dg=((e.deg%7)+7)%7;
   if(degs.includes(dg))sc+=2*w;else if(pcs.some(q=>Math.min((p-q+12)%12,(q-p+12)%12)===1))sc-=3.5*w;else sc-=.5*w;}
  row.push(sc);}L.push(row);}
 const dp=[],par=[];for(let b=0;b<B;b++){dp.push(new Array(7).fill(-1e9));par.push(new Array(7).fill(0));}
 for(let d=0;d<7;d++)dp[0][d]=L[0][d];
 for(let b=1;b<B;b++)for(let d=0;d<7;d++){let best=-1e9,bp=0;for(let p=0;p<7;p++){const step=(d-p+7)%7;let t=0;
  if(step===3||step===4)t=.35;else if(step===0)t=-.25;else if(step===1||step===6)t=.05;const v=dp[b-1][p]+t;if(v>best){best=v;bp=p}}
  dp[b][d]=best+L[b][d];par[b][d]=bp;}
 let d=0;for(let x=1;x<7;x++)if(dp[B-1][x]>dp[B-1][d])d=x;const out=new Array(B);
 for(let b=B-1;b>=0;b--){out[b]=d;if(b>0)d=par[b][d]}return out;}
const KEY=5; /* 主题模式锁 mood=0 → MOODS[0].key */
const midiOf=e=>60+KEY+[0,2,4,5,7,9,11][((e.deg%7)+7)%7]+12*Math.floor(e.deg/7);
let tot={n:0,in:0,clash:0,out:0,strongClash:0,strongN:0};
for(const [id,th] of Object.entries(THEMES)){
 const bs=th.barSteps||16,bars=Math.ceil(th.totalSteps/bs);
 const prog=harmonize({...th,bars},bs);
 let n=0,inside=0,clash=0,out=0,sc=0,sn=0;
 for(const e of th.events){const b=Math.floor(e.s/bs),d=prog[b%prog.length],degs=hDegs(d),pcs=degs.map(hpc);
  const p=hpc(e.deg),dg=((e.deg%7)+7)%7;const strong=(e.s%bs)%4===0||e.len>=bs/2;
  if(strong)sn++;
  n++;
  if(degs.includes(dg)){inside++;continue}
  const isClash=pcs.some(q=>Math.min((p-q+12)%12,(q-p+12)%12)===1);
  if(isClash){clash++;if(strong)sc++}else out++;}
 const ms=th.events.map(midiOf),lo=Math.min(...ms),hi=Math.max(...ms);
 const wrapped=ms.filter(m=>m<60||m>88).length;
 const k=KITS[id];
 console.log(`${id.padEnd(9)} ${String(bars).padStart(2)}小节/${String(bs).padStart(2)}步  和弦内 ${String(Math.round(inside/n*100)).padStart(3)}%  强拍冲突 ${sc}/${sn}  全部冲突 ${clash}  和弦外 ${out}  音域 ${lo}-${hi}${wrapped?`  ⚠ ${wrapped} 个音被折回`:''}  主奏 ${k.lead}`);
 tot.n+=n;tot.in+=inside;tot.clash+=clash;tot.out+=out;tot.strongClash+=sc;tot.strongN+=sn;
}
console.log(`\n合计：和弦内 ${tot.in}/${tot.n} (${(tot.in/tot.n*100).toFixed(1)}%)  强拍半音冲突 ${tot.strongClash}/${tot.strongN} (${(tot.strongClash/tot.strongN*100).toFixed(1)}%)  全部冲突 ${tot.clash}`);
