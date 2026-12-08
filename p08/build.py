#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Loop Room P0.7 构建脚本

从 /Users/zhangrenju/Downloads/index.html（原件，不改动）生成 loop-room-p07.html。

相对 P0.6 的三处根本修正（都是用户实听反馈）：
  1. 听不出圣诞旋律
     · P0.6 主题音高 = sn(c.d + rel, 5)，跟着每小节和弦根音走 → 和弦一换旋律整体平移。
       P0.7 改用 tp（相对主音的固定音阶级数）→ sn(tp, 4)，只随调号移调，不随和弦变。
     · P0.6 记谱只有 2 小节 / 11 个音，且几乎是同一个音重复 → 不是 Jingle Bells。
       P0.7 每首 8 小节 / 128 步 / 20+ 音符的真实旋律轮廓，含「Jingle bells …
       jingle all the way … oh what fun … one-horse open sleigh … Hey」。
     · P0.6 陈述段第 3 小节起把主题削成碎片 → 听不到完整一句。
       P0.7 陈述段 / 落点段各完整唱一遍（8 小节，112 BPM ≈ 17 秒），窗口内
       不重算 steps、不变奏、不丢音、不打断，l.start 对齐到该段第一小节。
  2. 伴奏缺圣诞质感
     · 9 条派生 loop 的音色换成雪橇铃 / 手铃 / 钟琴 / 玻璃和弦 / 星尘铃 /
       钢片琴主奏（新增 carol preset：FM 主音 + 高八度短铃叠层）。
     · 铃串多击、句尾铃簇、Hey 落点，都在派生规则里，不新增外挂轨。
  3. UI 太啰嗦
     · 面板从 18 个控件砍到 4 个：曲目下拉 / 开启-关闭 / 一句话风格 / 一行状态。
       删掉浓度、脉冲、轮换、手动段落、续写声部、时间线、快捷键说明、版权提示。

  4. 主旋律太小声（本轮修正）
     · 根因：lead 的 vol=.55 → 基础增益 .333，底鼓 vol=.9 → .891；
       钢片琴自身 -8 dB；且 lead 与 bass/chord/arp/air 共接 A.duck，
       每一下底鼓 duckAt() 都把旋律压到 1-.55*v。
     · 修法：新增 A.melBus，主题模式下 lead 单独走这条不受侧链的母线；
       钢片琴 -8→-2 dB、高八度铃 -22→-12 dB、衰减 .4→.52s；
       主题增益乘数 1.725→3.42，完整陈述时伴奏 ×.52、其余主题段 ×.82；
       lead 混响发送 ×.55 让旋律更干；风格框可再说「主旋律响一点 / 太响」。

不含音乐生成模型、不接外部 API、不加载采样、不改动原件。
"""
import re
import json
from pathlib import Path

SRC = Path('/Users/zhangrenju/Downloads/index.html')
OUT = Path('/Users/zhangrenju/Downloads/loop-room-p08.html')
WORK = Path('/Users/zhangrenju/WorkBuddy/2026-12-07-17-56-00/p08')

# ---- 权威转录（公有领域 7 首）----
# 由 p07/themes_v2.json 经 fix_octave.py 归一化八度后得到。
# 注意：只有 jingle 的旋律形状核对通过，其余 6 首（wish/silent/joy/deck/noel/holy）
# 与标准简谱对不上，接入后需要实听确认。
V2 = json.loads((WORK / 'themes_v2_fixed.json').read_text(encoding='utf-8'))

PANEL_CSS = r'''
/* ---- P0.7 极简面板 ---- */
#thPanel{position:fixed;z-index:9;left:16px;bottom:16px;width:min(268px,calc(100vw - 32px));padding:10px 12px;background:rgba(14,16,30,.94);border:1px solid var(--line2);border-radius:12px;backdrop-filter:blur(16px);font-size:12px;color:var(--ink)}
#thPanel.th-collapsed{width:auto;padding:7px 11px}
#thPanel .th-head{display:flex;align-items:center;gap:12px;color:var(--warm);white-space:nowrap}
#thPanel button{font:inherit;font-size:11px;padding:4px 12px;border:1px solid var(--line2);border-radius:999px;background:none;color:var(--ink);cursor:pointer}
#thPanel button:hover{border-color:var(--ink)}
#thPanel button.on{border-color:var(--warm);color:var(--warm)}
#thBody{margin-top:10px;display:grid;gap:8px}
#thPanel.th-collapsed #thBody{display:none}
.th-row{display:flex;align-items:center;gap:7px}
#thPanel select,#thPanel input[type=text]{font:inherit;font-size:11px;color:var(--ink);background:rgba(255,255,255,.05);border:1px solid var(--line2);border-radius:7px;padding:5px 7px;min-width:0;width:100%}
#thPanel select{flex:1;width:auto}
#thPanel button{flex:none}
#thPanel #thSing,#thPanel #thNext,#thPanel #thBuild{flex:1;padding:4px 0}
#thStatus{color:var(--mute);font-size:11px;line-height:1.45}
'''

PANEL_HTML = r'''<aside id="thPanel" class="glass" aria-label="圣诞主题">
 <div class="th-head"><span>✦ 圣诞主题</span><button id="thToggle" type="button">收起</button></div>
 <div id="thBody">
  <div class="th-row"><select id="thTheme"></select><button id="thModeBtn" type="button">开启</button></div>
  <div class="th-row"><button id="thSing" type="button">唱一遍</button><button id="thNext" type="button">换一轮</button><button id="thBuild" type="button">重推进</button></div>
  <input id="thStyle" type="text" placeholder="说一句风格，回车应用" autocomplete="off">
  <div id="thStatus">自由模式</div>
 </div>
</aside>
'''

# ---------------------------------------------------------------- 纯逻辑核心
CORE = r'''
/* ============ 2.5 主题模式 P0.7：完整旋律 + 角色 + 曲式 + 续写 ============
   旋律只存「相对主音的音阶级数 + 十六分位置 + 时值」：
   不存绝对音高、不存音频、不用采样。跨八度用 deg>6 / deg<0 表示。
   声音仍全部由本地 Tone.js 合成；LLM（P1）只输出编排决策。 */
const M=a=>a.map(([s,deg,len,v])=>({s,deg,len,v:v===undefined?.85:v}));
const FULL_STEPS=128;
/* 每小节几拍：barSteps 只说明一小节多少个十六分步，分不出 3/4 与 6/8。
   反拍落在第 2 拍（4/4 再加第 4 拍）；6/8 的第 2 拍是附点四分。 */
const THEME_BEATS={jingle:2,joy:2,wish:3,noel:3,silent:2,deck:4,holy:4,
  last:4,alliwant:4,snow:4,santa:4};
/* 变拍号：每小节的十六分步数。2/4→8、3/4 与 6/8→12、4/4→16。
   引擎原本写死 16（bar=step>>4、s16=step%16、L=32），但权威转录里有
   2/4 与 3/4、6/8 拍的曲子。BS 跟着当前曲目走，自由模式恒为 16。
   注意：换 BS 会改变「同一个 step 属于哪一小节」，所以换曲与回自由模式
   都必须把所有 layer 的 start 重新对齐到新网格（见 realignLayers）。 */
let BS=16;
const barOf=s=>Math.floor(s/BS);
const setBS=n=>{BS=Math.max(4,n|0)||16};
const baseSteps=()=>2*BS;                 /* 伴奏 loop 的基准长度：2 小节 */
const themeSteps=()=>THEME.totalSteps||FULL_STEPS;
const THEMES={
 jingle:{name:'Jingle Bells',events:M([
  [0,2,4,.95],[4,2,4,.90],[8,2,8,.95],
  [16,2,4,.90],[20,2,4,.86],[24,2,8,.93],
  [32,2,2,.90],[34,4,2,.86],[36,0,4,.88],[40,1,4,.86],[44,2,4,.92],
  [48,2,12,.95],[60,2,4,.70],
  [64,3,4,.90],[68,3,4,.86],[72,3,4,.88],[76,3,4,.86],
  [80,3,4,.86],[84,2,4,.84],[88,2,4,.84],[92,2,4,.84],
  [96,2,2,.86],[98,1,2,.82],[100,1,4,.84],[104,2,4,.86],[108,1,4,.84],
  [112,0,10,.94],[124,4,2,1.0]])},
 deck:{name:'Deck the Halls',events:M([
  [0,4,4,.90],[4,4,4,.86],[8,4,8,.90],
  [16,4,4,.86],[20,4,4,.84],[24,4,8,.88],
  [32,4,2,.88],[34,5,2,.84],[36,4,4,.86],[40,3,4,.84],[44,2,8,.90],
  [48,1,16,.86],
  [64,3,4,.82],[68,4,2,.80],[70,3,2,.80],[72,2,4,.84],[76,1,4,.82],
  [80,0,4,.82],[84,2,4,.80],[88,3,4,.82],[92,2,4,.80],
  [96,1,4,.84],[100,2,4,.80],[104,1,4,.82],[108,0,4,.80],
  [112,0,16,.90]])},
 silent:{name:'Silent Night',events:M([
  [0,4,6,.82],[6,5,2,.72],[8,4,8,.86],
  [16,2,12,.84],[28,2,4,.66],
  [32,8,8,.88],[40,8,8,.82],
  [48,6,12,.86],[60,6,4,.70],
  [64,7,8,.86],[72,7,4,.78],[76,5,4,.80],
  [80,4,6,.82],[86,5,2,.72],[88,4,8,.84],
  [96,7,8,.84],[104,7,4,.76],[108,5,4,.78],
  [112,4,16,.88]])},
 wish:{name:'We Wish You a Merry Christmas',events:M([
  [0,0,4,.90],[4,3,4,.86],[8,3,2,.84],[10,4,2,.84],[12,3,4,.88],
  [16,2,4,.84],[20,1,4,.82],[24,1,8,.86],
  [32,2,4,.84],[36,2,2,.80],[38,3,2,.80],[40,2,2,.82],[42,1,2,.80],[44,0,4,.86],
  [48,0,8,.84],[56,0,8,.80],
  [64,5,4,.88],[68,5,2,.82],[70,6,2,.82],[72,5,2,.84],[74,4,2,.82],[76,3,4,.86],
  [80,4,4,.82],[84,4,2,.80],[86,3,2,.80],[88,2,2,.82],[90,1,2,.80],[92,1,4,.84],
  [96,2,4,.84],[100,2,4,.80],[104,3,4,.82],[108,1,4,.80],
  [112,0,16,.90]])},
 holy:{name:'O Holy Night',events:M([
  [0,0,4,.82],[4,2,4,.78],[8,4,8,.86],
  [16,5,6,.88],[22,4,2,.72],[24,2,8,.82],
  [32,4,4,.80],[36,5,4,.78],[40,7,8,.90],
  [48,6,4,.84],[52,5,4,.80],[56,4,8,.84],
  [64,2,4,.80],[68,4,4,.78],[72,5,4,.82],[76,7,4,.88],
  [80,9,12,.90],[92,7,4,.76],
  [96,5,4,.82],[100,4,4,.78],[104,2,4,.80],[108,4,4,.78],
  [112,0,16,.86]])},
 joy:{name:'Joy to the World',events:M([
  [0,7,4,.90],[4,6,6,.86],[10,5,2,.80],[12,5,4,.86],
  [16,4,4,.84],[20,4,4,.82],[24,4,8,.88],
  [32,3,4,.84],[36,2,4,.82],[40,1,4,.84],[44,0,4,.82],
  [48,2,4,.84],[52,3,4,.82],[56,4,8,.86],
  [64,4,4,.86],[68,5,4,.82],[72,6,4,.84],[76,7,4,.90],
  [80,7,8,.90],[88,6,4,.84],[92,5,4,.82],
  [96,4,4,.84],[100,3,4,.80],[104,2,4,.82],[108,1,4,.80],
  [112,0,16,.90]])},
 noel:{name:'The First Noel',events:M([
  [0,2,4,.86],[4,1,4,.82],[8,0,4,.84],[12,1,4,.80],
  [16,2,4,.84],[20,3,4,.82],[24,4,8,.88],
  [32,4,4,.86],[36,5,4,.82],[40,6,4,.84],[44,7,4,.88],
  [48,7,8,.90],[56,6,8,.84],
  [64,5,4,.84],[68,4,4,.80],[72,3,4,.82],[76,2,4,.80],
  [80,2,4,.84],[84,3,4,.80],[88,4,4,.82],[92,5,4,.84],
  [96,4,8,.86],[104,3,4,.80],[108,2,4,.82],
  [112,0,16,.90]])},
 /* 以下四首是「风格匹配」的原创旋律：只取原曲可观察的调 / 速度 / 拍号 /
    律动型 / 配器，旋律重新写，不复制受保护的词曲作品。 */
 last:{name:'Last Christmas 风格（原创旋律）',events:M([
  [0,4,2,.88],[2,4,2,.80],[4,2,2,.84],[6,4,4,.88],[10,5,2,.80],[12,4,4,.86],
  [16,2,2,.82],[18,1,2,.78],[20,0,4,.84],[24,1,2,.80],[26,2,2,.82],[28,4,4,.88],
  [32,4,2,.88],[34,4,2,.80],[36,5,2,.84],[38,7,4,.90],[42,6,2,.82],[44,5,4,.86],
  [48,4,2,.82],[50,2,2,.78],[52,1,4,.84],[56,2,2,.80],[58,1,2,.80],[60,0,4,.88],
  [64,7,2,.90],[66,7,2,.82],[68,6,2,.84],[70,4,4,.88],[74,5,2,.82],[76,7,4,.90],
  [80,6,2,.84],[82,5,2,.80],[84,4,4,.86],[88,2,2,.80],[90,4,2,.84],[92,5,4,.88],
  [96,7,2,.90],[98,6,2,.82],[100,5,2,.84],[102,4,4,.88],[106,2,2,.80],[108,1,4,.84],
  [112,2,2,.84],[114,1,2,.80],[116,0,4,.88],[120,4,4,.86],[124,0,4,.94]])},
 alliwant:{name:'All I Want 风格（原创旋律）',events:M([
  [0,0,2,.90],[2,2,2,.82],[4,4,2,.86],[6,2,1,.78],[7,4,1,.80],[8,5,2,.86],[10,4,2,.80],[12,2,4,.88],
  [16,1,2,.80],[18,2,2,.82],[20,4,2,.86],[22,5,2,.84],[24,7,4,.90],[28,5,2,.80],[30,4,2,.82],
  [32,0,2,.90],[34,2,2,.82],[36,4,2,.86],[38,2,1,.78],[39,4,1,.80],[40,5,2,.86],[42,7,2,.88],[44,5,4,.88],
  [48,4,2,.82],[50,2,2,.80],[52,1,2,.78],[54,0,4,.86],[58,1,2,.80],[60,2,4,.88],
  [64,4,2,.88],[66,5,2,.84],[68,7,2,.90],[70,5,1,.80],[71,7,1,.82],[72,8,4,.92],[76,7,2,.84],[78,5,2,.82],
  [80,4,2,.84],[82,5,2,.82],[84,7,4,.90],[88,5,2,.82],[90,4,2,.80],[92,2,4,.86],
  [96,0,2,.88],[98,2,2,.82],[100,4,2,.86],[102,5,2,.84],[104,7,2,.90],[106,5,2,.82],[108,4,2,.80],[110,2,4,.86],
  [112,1,2,.80],[114,2,2,.82],[116,4,2,.86],[118,2,2,.80],[120,1,2,.78],[122,2,2,.82],[124,0,4,.94]])},
 snow:{name:'Let It Snow 风格（原创旋律）',events:M([
  [0,2,4,.86],[4,4,2,.82],[6,5,2,.84],[8,4,4,.86],[12,2,2,.80],[14,1,2,.78],
  [16,0,6,.86],[22,1,2,.80],[24,2,4,.84],[28,4,4,.88],
  [32,5,4,.86],[36,4,2,.82],[38,2,2,.80],[40,4,4,.86],[44,5,2,.84],[46,7,2,.88],
  [48,5,6,.88],[54,4,2,.82],[56,2,8,.86],
  [64,7,4,.90],[68,6,2,.84],[70,5,2,.84],[72,4,4,.88],[76,2,2,.82],[78,4,2,.84],
  [80,5,6,.88],[86,4,2,.82],[88,2,4,.86],[92,1,4,.80],
  [96,2,4,.84],[100,4,2,.82],[102,5,2,.84],[104,7,4,.90],[108,5,2,.84],[110,4,2,.82],
  [112,2,2,.82],[114,1,2,.80],[116,2,2,.84],[118,4,2,.86],[120,1,4,.80],[124,0,4,.94]])},
 /* 稀疏 R&B 圣诞：留白多、长音、弱起进入 */
 santa:{name:'Santa Tell Me 风格（原创旋律）',events:M([
  [0,4,6,.86],[6,5,2,.80],[8,4,4,.84],[12,2,4,.82],
  [16,1,2,.78],[18,2,6,.86],[24,4,8,.88],
  [32,5,4,.86],[36,4,2,.80],[38,2,4,.84],[42,1,2,.78],[44,0,4,.86],
  [48,2,6,.84],[54,4,2,.80],[56,5,8,.88],
  [64,7,4,.90],[68,5,2,.82],[70,4,4,.86],[74,2,2,.80],[76,4,4,.86],
  [80,5,6,.88],[86,4,2,.82],[88,2,4,.84],[92,1,4,.80],
  [96,0,4,.84],[100,2,4,.86],[104,4,4,.88],[108,5,4,.88],
  [112,4,2,.84],[114,2,2,.80],[116,1,2,.78],[118,0,10,.92]])}
};
/* 四类基因。loopRhythm / loopEvents 是折叠到「2 小节」的短循环版本，
   供非主题角色使用；主题完整陈述用原始 ev（长度 = th.totalSteps）。
   折叠长度随拍号走：4/4 是 32 步，3/4 与 6/8 是 24 步，2/4 是 16 步。 */
function themeGenes(th){
 const ev=th.events,degs=ev.map(e=>e.deg),rhythm=ev.map(e=>e.s);
 const bs=th.barSteps||16,base=2*bs;
 const contour=degs.slice(1).map((d,i)=>d-degs[i]);
 const pitches=[...new Set(degs.map(d=>((d%7)+7)%7))].sort((a,b)=>a-b);
 const complement=[0,1,2,3,4,5,6].filter(d=>!pitches.includes(d));
 const span=Math.max(...ev.map(e=>e.s+e.len));
 return {ev,degs,rhythm,contour,pitches,complement,span,bs,base,
  gaps:ev.slice(1).map((e,i)=>e.s-ev[i].s),
  downbeat:rhythm.filter(s=>s%bs===0),
  loopRhythm:[...new Set(rhythm.map(s=>s%base))].sort((a,b)=>a-b),
  loopEvents:ev.map(e=>({...e,s:e.s%base})),
  sum:contour.reduce((n,x)=>n+x,0)};
}
/* ---- 旋律 → 和声：补上原件缺的「反向」链路 ----
   原本只有 chordAt(bar) → ct(c,i) → 各声部 play 的正向链路：给一组
   和弦进行，所有 loop 从「当前小节和弦」取音。没有谁负责「看这条旋律
   该配什么和弦」。这里按小节给 7 个调内七和弦打分：强拍/长音落在
   和弦音加分，与任一和弦音相差半音重罚，根音四五度运动加分；再用
   动态规划挑一条 8 小节最少打架的进行。
   主题模式锁定 ion 大调，故用固定大调音阶，与 lead 的 tp 公式一致。 */
const HSCALE=[0,2,4,5,7,9,11];
const HPREF=[1,.15,0,.55,.65,.35,-.8];
const hpc=d=>HSCALE[((d%7)+7)%7]%12;
const hDegs=d=>[0,2,4,6].map(k=>((d+k)%7+7)%7);
function harmonizeTheme(th,bs){
 /* 小节数与每小节步数都从谱面来：4/4 的 8 小节 = 128 步，
    3/4 的 24 小节 = 288 步，2/4 的 16 小节 = 128 步 —— 同样的步数可以
    是不同的小节数，所以不能写死 B=8。 */
 const ev=th.events,bs0=bs||th.barSteps||16;
 const B=Math.max(1,Math.round((th.bars||th.totalSteps/bs0)||1)),L=[];
 for(let b=0;b<B;b++){
  const row=[];
  for(let d=0;d<7;d++){
   const degs=hDegs(d),pcs=degs.map(hpc);
   let sc=HPREF[d];
   for(const e of ev){
    if(Math.floor(e.s/bs0)!==b)continue;
    const w=e.v*Math.min(e.len,8)/4*((e.s%bs0)%4===0?1.5:1);
    const p=hpc(e.deg),dg=((e.deg%7)+7)%7;
    if(degs.includes(dg))sc+=2*w;
    else if(pcs.some(q=>Math.min((p-q+12)%12,(q-p+12)%12)===1))sc-=3.5*w;
    else sc-=.5*w;
   }
   row.push(sc);
  }
  L.push(row);
 }
 const dp=[],par=[];
 for(let b=0;b<B;b++){dp.push(new Array(7).fill(-1e9));par.push(new Array(7).fill(0))}
 for(let d=0;d<7;d++)dp[0][d]=L[0][d];
 for(let b=1;b<B;b++)for(let d=0;d<7;d++){
  let best=-1e9,bp=0;
  for(let p=0;p<7;p++){
   const step=(d-p+7)%7;
   let t=0;
   if(step===3||step===4)t=.35;
   else if(step===0)t=-.25;
   else if(step===1||step===6)t=.05;
   const v=dp[b-1][p]+t;
   if(v>best){best=v;bp=p}
  }
  dp[b][d]=best+L[b][d];par[b][d]=bp;
 }
 let d=0;for(let x=1;x<7;x++)if(dp[B-1][x]>dp[B-1][d])d=x;
 const out=new Array(B);
 for(let b=B-1;b>=0;b--){out[b]=d;if(b>0)d=par[b][d]}
 return out;
}
/* 只读统计：某条进行下，旋律里有多少音符与和弦撞半音 / 落在和弦外。
   给测试和诊断用，不参与发声。 */
function clashStats(th,prog){
 let clash=0,outside=0;
 for(const e of th.events){
  const bs=th.barSteps||16,b=Math.floor(e.s/bs),d=prog[b%prog.length],degs=hDegs(d),pcs=degs.map(hpc);
  const p=hpc(e.deg),dg=((e.deg%7)+7)%7;
  if(degs.includes(dg))continue;
  if(pcs.some(q=>Math.min((p-q+12)%12,(q-p+12)%12)===1))clash++;
  else outside++;
 }
 return {clash,outside};
}
const THEME={
 on:false,theme:'jingle',genes:null,prog:[],progBar:0,
 themeGain:.85,seed:20261208,
 barHint:0,roleHint:null,lastVariation:'—',
 fullStatement:false,fullSteps:FULL_STEPS,prev:null,
 /* 当前曲目的谱面形状：bars=小节数、totalSteps=完整一遍的总步数。
    都跟着曲目走 —— Jingle Bells 是 16 小节 128 步（2/4），
    The First Noel 是 24 小节 288 步（3/4）。 */
 bars:8,totalSteps:FULL_STEPS,beats:4,
 /* 本次完整一遍的变体（由 flowStep 挑选，窗口结束后失效） */
 stmtOct:0,stmtLead:null,canon:false,stmtTail:false,stmtThicken:false
};
/* 初始化必须和 setThemeGenes 走同一套拍号设置，否则首次进入主题模式
   时 BS / bars 还停在默认的 16 步 8 小节，而 prog 已经按 16 小节算好了 ——
   旋律窗口会比和声进行短一半。 */
setThemeShape(THEMES.jingle);

/* ---- 角色：一条轨只取基因的一个侧面 ---- */
const ROLE_OF={kick:'rhythm',snare:'rhythm',hat:'rhythm',perc:'counter',
 bass:'harmony',chord:'harmony',arp:'continuation',lead:'theme',air:'harmony'};
const ROLE_LABEL={theme:'主旋律',continuation:'续写',counter:'对位',
 rhythm:'节奏',harmony:'和声'};
const ROLES=['theme','continuation','counter','rhythm','harmony'];
/* ---- 每首主旋律一套专属配器 ----
   原先七首（十首）共用一张 XP 表，换曲只有旋律和和声在变，音色一模一样，
   听感上就是「同一套东西换了个调」。现在按原曲气质逐首配器：
   音色映射 + 速度都跟着曲子走，换曲时 makeVoice 会按新 preset 重建合成器。 */
const KITS={
 /* 雪橇铃打头 + 钢片琴主奏 + 钟琴琶音：最典型的铃铛感，轻快 */
 jingle:{bpm:132,kick:'kick',snare:'clap',hat:'sleigh',perc:'tinkle',bass:'saw',
  chord:'glass',arp:'glock',lead:'carol',air:'sparkle'},
 /* 八音盒 + 长笛 + 手铃：3/4 圆舞曲，温暖合唱感 */
 wish:{bpm:120,kick:'soft',snare:'rim',hat:'sleigh',perc:'handbell',bass:'fm',
  chord:'keys',arp:'musicbox',lead:'flute',air:'swell'},
 /* 管钟 + 钢片琴 + 风声：6/8 摇篮曲，几乎没有鼓，静 */
 silent:{bpm:88,kick:'soft',snare:'none',hat:'chime',perc:'tubular',bass:'sub',
  chord:'glass',arp:'celesta',lead:'celesta',air:'wind'},
 /* 号角 + 管钟 + 管风琴：庄严宣告 */
 joy:{bpm:116,kick:'kick',snare:'snare',hat:'sleigh',perc:'tubular',bass:'saw',
  chord:'organ',arp:'glock',lead:'horn',air:'swell'},
 /* 八音盒 + 木鱼：4/4 舞蹈感，跳跃 */
 deck:{bpm:126,kick:'kick',snare:'clap',hat:'sleigh',perc:'wood',bass:'fm',
  chord:'keys',arp:'musicbox',lead:'musicbox',air:'sparkle'},
 /* 手铃主奏 + 钢片琴：3/4 牧歌，庄重 */
 noel:{bpm:96,kick:'soft',snare:'rim',hat:'chime',perc:'handbell',bass:'sub',
  chord:'pad',arp:'celesta',lead:'handbell',air:'swell'},
 /* 合唱 + 管钟 + 管风琴：4/4 抒情宏大 */
 holy:{bpm:92,kick:'soft',snare:'rim',hat:'chime',perc:'tubular',bass:'sub',
  chord:'organ',arp:'glass',lead:'choir',air:'swell'},
 /* 80 年代合成器流行：FM 贝斯 + 拨弦 + 钟琴主奏 */
 last:{bpm:108,kick:'kick',snare:'clap',hat:'hat',perc:'tinkle',bass:'fm',
  chord:'keys',arp:'harp',lead:'bell',air:'sparkle'},
 /* 放克圣诞：FM 贝斯 + 切音和弦 + 钢片琴 */
 alliwant:{bpm:150,kick:'kick',snare:'clap',hat:'hat',perc:'wood',bass:'fm',
  chord:'stab',arp:'pluck',lead:'carol',air:'sparkle'},
 /* 爵士圣诞：钢琴主奏 + 钢片琴琶音 + 风声 */
 snow:{bpm:120,kick:'kick',snare:'rim',hat:'sleigh',perc:'shaker',bass:'sub',
  chord:'keys',arp:'celesta',lead:'piano',air:'wind'},
 /* 稀疏 R&B：软底鼓 + 边击 + 钟琴主奏 + 风声，速度取原曲半速 96 */
 santa:{bpm:96,kick:'soft',snare:'rim',hat:'hat',perc:'tinkle',bass:'fm',
  chord:'pad',arp:'harp',lead:'glock',air:'wind'}
};
const kitOf=id=>KITS[id]||KITS.jingle;
/* 「换主奏音色」变体：只在完整一遍期间、且只对 lead 生效；
   其它时候一律用套件原配。备选按 seed 稳定挑选，测试可复现。 */
const leadPresetOf=f=>{
 const base=kitOf(THEME.theme)[f];
 if(f!=='lead'||!THEME.stmtLead||!THEME.fullStatement)return base;
 const alt=LEAD_ALT[base];if(!alt||!alt.length)return base;
 return alt[(THEME.seed>>>0)%alt.length];
};
/* 「换主奏音色」变体用：每首曲子主奏的同气质备选，全部是库里已存在的 preset */
const LEAD_ALT={carol:['glock','celesta'],flute:['celesta','glock'],
 celesta:['glock','musicbox'],glock:['celesta','musicbox'],
 musicbox:['glock','celesta'],handbell:['celesta','glock'],
 horn:['handbell','celesta'],choir:['celesta','handbell'],
 bell:['glock','celesta'],piano:['celesta','glock']};
const XP=KITS.jingle;   /* 旧名保留：默认套件 = Jingle Bells */

/* ---- 圣诞音色扩展表 ----
   原件 makeVoice 的分支里没有的 preset 全部走这里；main() 会在 makeVoice 里
   插一个钩子，命中 XV[family][preset] 就用这里的合成器并提前 return。
   全部是 Tone.js 实时合成（FM / 加法 / 噪声 / 拨弦），不加载任何采样文件。
   钟类音色的关键是「非整数 harmonicity」——真实钟声有非谐泛音，
   整数比听起来是电子琴而不是钟。 */
const _leadPitch=(e,c,l)=>{let m=(e.tp!==undefined?
 60+md().key+[0,2,4,5,7,9,11][((e.tp%7)+7)%7]+12*Math.floor(e.tp/7)
 :sn(c.d+e.rel,5))+12*l.oct;while(m>88)m-=12;while(m<60)m+=12;return m};
const _arpPlay=(syn,l,extra)=>{const order=[];let k=0;
 l.steps.forEach((e,i)=>order[i]=e?k++:0);
 return (e,tm,c,i,sx)=>{const list=[0,1,2,3,4,5,6,7].map(j=>ct(c,j,4)+12*l.oct),n=list.length;
  let j=order[i];
  const idx=l.dir==='up'?j%n:l.dir==='down'?n-1-j%n:
   l.dir==='updown'?[...Array(n).keys(),...[...Array(n-2).keys()].map(x=>n-2-x)][j%(2*n-2)]
   :(j*5+l.seed)%n;
  syn.triggerAttackRelease(midi(list[idx]),sx*1.5,tm,e.v);
  if(extra)extra(list[idx],tm,e.v)}};
const XV={
 hat:{
  /* 真·雪橇铃：一串高频金属小铃碰撞 = 三个非谐 FM 颗粒 + 一点噪声底。
     原先的 sleigh 只是带通噪声，听起来是「沙沙」不是铃。 */
  sleigh:({t,into,fm,env,midi})=>{
   const g1=fm(.09,3.51,9),g2=fm(.07,5.13,7),g3=fm(.05,7.21,5);
   [g1,g2,g3].forEach((g,i)=>{g.volume.value=[-17,-20,-23][i];into(g)});
   const nz=new Tone.NoiseSynth({envelope:env(.001,.03,0,.02)});
   into(nz,new Tone.Filter({frequency:5200+t*1200,type:'bandpass',Q:1.6}));
   nz.volume.value=-21;
   return {syns:[g1,g2,g3,nz],play:(e,tm,c,i,sx)=>{const r=e.r||1;
    for(let k=0;k<r;k++){const tt=tm+k*sx/r,v=e.v*(1-k*.15);
     g1.triggerAttackRelease(midi(91+((i*3+k)%4)),.03,tt,v);
     g2.triggerAttackRelease(midi(96+((i*5+k)%5)),.025,tt+.011,v*.8);
     g3.triggerAttackRelease(midi(101+((i*7+k)%3)),.02,tt+.023,v*.6);
     nz.triggerAttackRelease(.02,tt,v*.5)}}}},
  /* 风铃：高音区长衰减的两个非谐 FM 颗粒，稀疏地响 */
  chime:({into,fm,midi})=>{
   const g1=fm(1.1,2.76,3),g2=fm(.8,5.4,2);
   g1.volume.value=-18;g2.volume.value=-22;into(g1);into(g2);
   return {syns:[g1,g2],play:(e,tm,c,i,sx)=>{const r=e.r||1;
    for(let k=0;k<r;k++){const tt=tm+k*sx/r,v=e.v*(1-k*.2);
     g1.triggerAttackRelease(midi(93+((i*5+k)%7)),.25,tt,v);
     g2.triggerAttackRelease(midi(98+((i*3+k)%5)),.18,tt+.02,v*.6)}}}}
 },
 perc:{
  /* 小铃（Tinkle Bell）：高次谐波、短衰减 */
  tinkle:({into,fm,midi})=>{const s=fm(.28,6.4,4);s.volume.value=-16;into(s);
   return {syns:[s],play:(e,tm,c)=>s.triggerAttackRelease(midi(ct(c,e.d,6)),'16n',tm,e.v)}},
  handbell:({into,fm,midi})=>{const s=fm(1.3,2.4,5),s2=fm(.4,4.8,3);
   s.volume.value=-13;s2.volume.value=-21;into(s);into(s2);
   return {syns:[s,s2],play:(e,tm,c)=>{const m=ct(c,e.d,5);
    s.triggerAttackRelease(midi(m),'8n',tm,e.v);s2.triggerAttackRelease(midi(m+12),'16n',tm,e.v*.4)}}},
  /* 管钟（Tubular Bells）：低八度、长衰减、非整数比 3.51 */
  tubular:({into,fm,midi})=>{const s=fm(2.4,3.51,4),s2=fm(.9,7.02,2);
   s.volume.value=-11;s2.volume.value=-19;into(s);into(s2);
   return {syns:[s,s2],play:(e,tm,c)=>{const m=ct(c,e.d,3);
    s.triggerAttackRelease(midi(m),'4n',tm,e.v);s2.triggerAttackRelease(midi(m+12),'8n',tm,e.v*.3)}}}
 },
 arp:{
  /* 钟琴（Glockenspiel）：整数比 4 + 短衰减，亮 */
  glock:({into,fm,l})=>{const s=fm(.55,4,2);s.volume.value=-13;
   into(s,new Tone.Filter({frequency:9000,type:'lowpass'}));
   return {syns:[s],play:_arpPlay(s,l)}},
  /* 钢片琴（Celesta）：低调制指数，柔和 */
  celesta:({into,fm,l})=>{const s=fm(.8,2,1.4);s.volume.value=-11;into(s);
   return {syns:[s],play:_arpPlay(s,l)}},
  /* 八音盒（Music Box）：高次谐波 + 高八度泛音层 */
  musicbox:({into,fm,l})=>{const s=fm(.5,5.01,3),s2=fm(.2,10.02,2);
   s.volume.value=-13;s2.volume.value=-21;into(s);into(s2);
   return {syns:[s,s2],play:_arpPlay(s,l,(m,tm,v)=>s2.triggerAttackRelease(midi(m+12),.12,tm,v*.35))}},
  /* 竖琴：拨弦合成 */
  harp:({into,l})=>{const s=new Tone.PluckSynth({attackNoise:1.5,dampening:4200,resonance:.96,release:1.2});
   s.volume.value=-9;into(s);
   return {syns:[s],play:_arpPlay(s,l)}}
 },
 lead:{
  celesta:({into,fm,l})=>{const s=fm(.75,2,1.4),s2=fm(.3,4,1);
   s.volume.value=-6;s2.volume.value=-17;into(s);into(s2);
   return {syns:[s,s2],play:(e,tm,c,i,sx)=>{const m=_leadPitch(e,c,l),d=Math.max(.08,(e.len||2)*sx*.9);
    s.triggerAttackRelease(midi(m),d,tm,e.v);s2.triggerAttackRelease(midi(m+12),.12,tm,e.v*.3)}}},
  glock:({into,fm,l})=>{const s=fm(.9,4,2.5);s.volume.value=-7;into(s);
   return {syns:[s],play:(e,tm,c,i,sx)=>{const m=_leadPitch(e,c,l);
    s.triggerAttackRelease(midi(m),Math.max(.1,(e.len||2)*sx*.9),tm,e.v)}}},
  musicbox:({into,fm,l})=>{const s=fm(.6,5.01,3),s2=fm(.22,10.02,2);
   s.volume.value=-7;s2.volume.value=-16;into(s);into(s2);
   return {syns:[s,s2],play:(e,tm,c,i,sx)=>{const m=_leadPitch(e,c,l),d=Math.max(.1,(e.len||2)*sx*.9);
    s.triggerAttackRelease(midi(m),d,tm,e.v);s2.triggerAttackRelease(midi(m+12),.14,tm,e.v*.32)}}},
  /* 手铃主奏：长衰减，旋律音之间会自然叠出余韵 */
  handbell:({into,fm,l})=>{const s=fm(1.6,2.4,5),s2=fm(.5,4.8,3);
   s.volume.value=-8;s2.volume.value=-18;into(s);into(s2);
   return {syns:[s,s2],play:(e,tm,c,i,sx)=>{const m=_leadPitch(e,c,l),d=Math.max(.1,(e.len||2)*sx*.9);
    s.triggerAttackRelease(midi(m),d,tm,e.v);s2.triggerAttackRelease(midi(m+12),.2,tm,e.v*.3)}}},
  /* 圆号：锯齿 + 慢起音 + 低通包络 + 轻微颤音 */
  horn:({into,env,l})=>{const s=new Tone.MonoSynth({oscillator:{type:'sawtooth'},portamento:.05,
    filter:{Q:1.2,type:'lowpass',rolloff:-24},envelope:env(.05,.2,.75,.35),
    filterEnvelope:{attack:.06,decay:.25,sustain:.5,release:.35,baseFrequency:220,octaves:2.4}});
   s.volume.value=-9;into(s,new Tone.Vibrato(4.6,.05));
   return {syns:[s],play:(e,tm,c,i,sx)=>{const m=_leadPitch(e,c,l);
    s.triggerAttackRelease(midi(m),Math.max(.1,(e.len||2)*sx*.92),tm,e.v)}}},
  /* 合唱：三个失谐三角波 + 低通 + 颤音，慢起音 */
  choir:({into,poly,l})=>{const s=poly({type:'fattriangle',count:3,spread:24},
    env(.12,.3,.85,.6),-10);
   into(s,new Tone.Filter({frequency:1900,type:'lowpass'}),new Tone.Vibrato(4.8,.09));
   return {syns:[s],play:(e,tm,c,i,sx)=>{const m=_leadPitch(e,c,l);
    s.triggerAttackRelease([midi(m),midi(m+12)],Math.max(.12,(e.len||2)*sx*.92),tm,e.v*.8)}}}
 },
 chord:{
  /* 管风琴：加法合成（自定义泛音列），长延音 */
  organ:({into,t,l})=>{const s=new Tone.PolySynth(Tone.Synth,
    {oscillator:{type:'custom',partials:[1,.5,.33,.25,.2,.12,.08]},envelope:env(.03,.1,.9,.5)});
   s.maxPolyphony=12;s.volume.value=-12;
   into(s,new Tone.Filter({frequency:2600+t*1200,type:'lowpass'}));
   return {syns:[s],play:(e,tm,c,i,sx)=>{let v=[0,1,2,3].map(k=>{let m=ct(c,k,3)+12*l.oct;
     while(m<53)m+=12;while(m>=75)m-=12;return m}).sort((a,b)=>a-b);
    if(t>.55)v[v.length-1]=ct(c,4,4);if(e.inv)v=v.slice(1).concat(v[0]+12);
    s.triggerAttackRelease(v.map(midi),Math.max(.06,e.len*sx*.95),tm,e.v*.8)}}}
 },
 kick:{
  /* 软底鼓：少八度、少冲击，给慢歌用 */
  soft:({into,env,midi})=>{const s=into(new Tone.MembraneSynth({pitchDecay:.05,octaves:3.5,
    envelope:env(.004,.34,0,.12)}));s.volume.value=-12;
   return {syns:[s],play:(e,tm)=>{s.triggerAttackRelease(midi(24+md().key+(md().key>6?-12:0)+5),'8n',tm,e.v*.7);
    duckAt(tm,e.v*.5)}}}
 },
 snare:{
  rim:({into,env})=>{const s=new Tone.NoiseSynth({envelope:env(.001,.03,0,.02)});
   into(s,new Tone.Filter({frequency:2600,type:'bandpass',Q:7}));s.volume.value=-12;
   return {syns:[s],play:(e,tm)=>s.triggerAttackRelease(.02,tm,e.v*.8)}},
  /* 静音：慢歌不要军鼓，但轨还在，UI 上不会缺一条 */
  none:({into})=>({syns:[],play:()=>{},_keep:into(new Tone.Gain(0))})
 }
};

const DEF_SEC={id:'free',label:'—',len:8,enter:[],
 presence:{theme:1,continuation:1,counter:1,rhythm:1,harmony:1}};
/* originBar：本周期原点（pos=0 的那一小节）。cycleBase：周期号基准 ——
   「换一轮」直接跳到下一周期时把它 +1，变体才不会又抽回第一套。 */
const ARR={
 on:true,originBar:0,offset:0,cycle:0,cycleBase:0,sectionId:'',section:null,
 entered:new Set(),brkByUs:false,buildFired:false,lastBar:-1,manual:false,
 statementFrom:-1,statementLen:0,pendingJump:null
};
/* ---- 周期编排：主旋律 → drop → 推进（衔接下一段主旋律）----
   早先是「推进 → 主旋律」，一开场先听 16 小节铺垫，主旋律要等很久；
   而且推进段后面直接接主旋律，没有落点，听感上一直悬着。
   现在每个周期按这个顺序走：

     旋律段 themeBars 小节   第一部分直接给主旋律：完整唱一遍（短曲唱两遍），
                             能量保持高位轻微起伏（一个拱形）
     drop   dropBars 小节     落点：全配器全开，主题轨只出动机碎片（不唱完整旋律），
                             能量到顶 —— 主旋律唱完的「落点」
     推进段 buildBars 小节   能量从 .20 线性爬到 .86，角色密度跟着涨（flowPresence），
                             作用只有一个：衔接下一段主旋律
     周期末                  换一套变体组合（移八度 / 换主奏 / 卡农 / 尾巴加花 / 对位加厚）
                             然后回到旋律段

   遍数规则：谱面 ≤12 小节唱两遍，否则一遍；周期 = 旋律段 + drop + 推进，
   推进段最少 8 小节，周期不短于 32 小节。

   硬约束（一个都不能松）：
     · 主旋律整段绝不被掐断、绝不掐头去尾 —— inStatement() 窗口锁，
       窗口步数必须严格等于旋律层 L（谱面补齐到整小节，见 normalizeTheme）
     · 窗口只能从小节线开始：进入窗口时若落在半途，强制把周期原点挪到本小节，
       永远从第一个音唱起；铺音符时 l.start 按窗口位置对齐
     · 能量变化率限幅 ±.17，角色进出走 thEnterRamp 渐入，不允许一小节内突变
     · 换曲归零、和声与旋律相位对齐不变
     · 固定 seed 的伪随机，测试可复现 */
const CYCLE=32;
const DROP_BARS=4;
const FLOW={E:.72,target:.8,bar:-1,pos:0,cycle:0,phase:'theme',rep:0,tb:0,
  seed:20261208,form:'none',variant:null,sings:0,wasSinging:false,
  bars:8,reps:1,themeBars:8,dropBars:DROP_BARS,buildBars:24,cyc:CYCLE,
  /* P / thr 保留为展示口径：推进段已过小节数 / 推进段总长 */
  P:0,thr:24,cool:0,
  /* painted：本小节是否已把窗口里的音符铺到图层上。flowStep 只「立窗口」
     （纯逻辑层也要能推进周期），applyFlow 才「铺音符」—— 两者各做一次，不能互相抵消。
     paintedRep：已经铺过的是第几遍。跳小节（卡顿 / 切后台）时可能错过
     「某一遍的第 1 小节」，靠它兜底重铺，否则第 2 遍会按 L 取模错位。 */
  painted:false,paintedRep:-1,baseVariant:null,prevVariant:null,
  /* 手动「换一轮 / 重推进」在唱的时候不掐断旋律：等窗口自然结束后再生效 */
  pendingNext:false,pendingBuild:false,
  hist:[],last:null};
const FLOW_LABEL={none:'推进',full:'主旋律',drop:'落点'};
const flowRng=bar=>rng((((FLOW.seed>>>0)*7919+(bar>>>0)*104729)>>>0));
const clamp01=x=>Math.max(0,Math.min(1,x));
const ci=(x,a,b)=>Math.max(a,Math.min(b,Math.round(Number(x)||0)));
const inStatement=b=>ARR.statementFrom>=0&&b>=ARR.statementFrom&&b<ARR.statementFrom+ARR.statementLen;
function rolePresence(role,sec,bar){
 if(role!=='theme')return clamp01(sec.presence[role]??1);
 if(inStatement(bar))return 1;               // 旋律窗口内绝不让路
 return clamp01(sec.presence.theme??0);      // 窗口外主题轨只当动机碎片，密度由 E 决定
}
/* 谱面归一化：把「非整小节」的谱面补齐到整小节，并且补到偶数小节。
   权威转录里有 15.75 小节（deck）与 25.8125 小节（holy）—— 窗口按整数小节算，
   旋律层却按 totalSteps 算，两者不等就会在末尾回卷：尾巴被掐掉、开头又冒出来。
   补齐后窗口步数 ≡ 旋律层长度，一个音都不会丢。
   补到偶数小节是为了让 2 小节一循环的伴奏 loop 永远和乐句对齐。 */
function normalizeTheme(th){
 const bs=th.barSteps||16;
 const span=Math.max(...th.events.map(e=>e.s+e.len));
 const ts=Math.max(th.totalSteps||0,span);
 let bars=Math.max(1,Math.ceil(ts/bs));
 if(bars%2)bars+=1;
  return {...th,barSteps:bs,bars,totalSteps:bars*bs};
}
/* 把一首曲子的「形状」装进 THEME：拍号 / 小节数 / 总步数 / 基因 / 和声进行。
   初始化与换曲共用这一条路径，窗口长度与和声长度才不会各算各的。 */
function setThemeShape(th){
  const n=normalizeTheme(th);
  setBS(n.barSteps);
  THEME.bars=n.bars;
  THEME.totalSteps=n.totalSteps;
  THEME.beats=THEME_BEATS[THEME.theme]||Math.max(2,Math.round(n.barSteps/4));
  THEME.genes=themeGenes(n);
  THEME.prog=harmonizeTheme(n,BS);
  return n;
}
/* 周期规划：旋律段（≤12 小节唱两遍）→ drop → 推进（衔接下一段主旋律）。 */
function cyclePlan(th){
  const bars=Math.max(1,Math.round(normalizeTheme(th).bars||8));
  const reps=bars<=12?2:1;
  const themeBars=bars*reps;
  const dropBars=DROP_BARS;
  const cyc=Math.max(CYCLE,themeBars+dropBars+8);
  return {bars,reps,themeBars,dropBars,buildBars:cyc-themeBars-dropBars,cyc};
}
/* 周期位置：originBar 是本周期原点，cycleBase 让「手动换一轮」也能推进周期号 */
function flowPos(bar){
  const cyc=FLOW.cyc,off=Math.max(0,bar-(ARR.originBar||0));
  return {off,pos:off%cyc,cycle:(ARR.cycleBase||0)+Math.floor(off/cyc)};
}
/* 变体池：每个周期换一套。canon 与 tail 都占用续写声部，互斥；
   oct / lead / thicken 相互独立，可叠加。 */
function pickVariant(R,first,avoid){
  if(first)return {oct:0,lead:null,canon:false,tail:false,thicken:false,label:'原样'};
  const roll=()=>{
    const v={oct:0,lead:null,canon:false,tail:false,thicken:false,label:''};
    if(R()<.24)v.oct=R()<.5?1:-1;
    if(R()<.28)v.lead='alt';
    const k=R();
    if(k<.22)v.canon=true;else if(k<.44)v.tail=true;else if(k<.62)v.thicken=true;
    /* 兜底：非首周期不允许又抽到「原样」（自然概率约 21%）——
       连着两个周期一模一样，「换一轮」就没有意义了。 */
    if(!v.oct&&!v.lead&&!v.canon&&!v.tail&&!v.thicken){
      const f=R();
      if(f<.34)v.oct=f<.17?1:-1;else if(f<.67)v.lead='alt';else v.thicken=true;
    }
    const lb=[];
    if(v.oct)lb.push(v.oct>0?'高八度':'低八度');
    if(v.lead)lb.push('换主奏');
    if(v.canon)lb.push('卡农');
    if(v.tail)lb.push('尾巴加花');
    if(v.thicken)lb.push('对位加厚');
    v.label=lb.length?lb.join('+'):'原样';
    return v;
  };
  /* 不与上一周期重复：最多再抽 3 次 */
  let v=roll();
  for(let i=0;i<3&&avoid&&v.label===avoid;i++)v=roll();
  return v;
}
/* 第 2 遍起：同一段旋律再唱一遍，但配器推一点 ——
   对位声部一定加厚，再按概率叠高八度 / 换主奏。canon / tail 沿用第 1 遍的选择
   （它们占用续写声部，和 thicken 不冲突）。 */
function thickenVariant(R,base){
  const v={...(base||{oct:0,lead:null,canon:false,tail:false,thicken:false})};
  v.thicken=true;
  if(!v.oct&&R()<.6)v.oct=1;
  if(!v.lead&&R()<.3)v.lead='alt';
  const lb=[];
  if(v.oct)lb.push(v.oct>0?'高八度':'低八度');
  if(v.lead)lb.push('换主奏');
  if(v.canon)lb.push('卡农');
  if(v.tail)lb.push('尾巴加花');
  lb.push('对位加厚');
  v.label='第2遍 · '+lb.join('+');
  return v;
}
/* 角色密度是能量 E 的函数：推进段 E 爬升 → 节奏 / 和声 / 续写 / 对位一起变厚。
   主题轨的密度不在这里给 —— 它由窗口锁决定（rolePresence 在窗口内恒为 1）。

   每个声部都有保底密度（不是 0）：这直接决定「每首曲子自己的圣诞配器能不能听到」。
   早先 counter 的下限是 0，而推进段能量从 .20 爬到 .86 —— 前一半都在 .55 以下，
   于是手铃 / 管钟 / 木鱼 / 沙锤（KITS 里最像圣诞的那几个声部）整段被 rederiveSteps
   判成 active=false、steps 全填 null，完全静音。用户听到的就是「配器都一样」。 */
function flowPresence(E,form){
  const mid=1-Math.abs(E-.55)*1.9;
  if(form==='drop'){
    /* drop：全配器全开，主题轨只出动机碎片（完整旋律留给旋律段） */
    return {theme:.7,continuation:1,counter:1,rhythm:1,harmony:1};
  }
  return {
    /* 推进段里主题轨也出碎片，但很稀 —— 推进的作用是衔接，不是抢主旋律 */
    theme:form==='full'?0:clamp01(.12+E*.22),
    continuation:Math.max(.3,Math.min(1,mid)),          /* 琶音：钟琴 / 钢片琴 / 八音盒 / 竖琴 */
    counter:Math.max(.24,Math.min(1,(E-.3)/.55)),        /* 对位：手铃 / 管钟 / 木鱼 / 沙锤 */
    rhythm:Math.max(.26,Math.min(1,.26+E*.8)),           /* 鼓组：雪橇铃 / 风铃 / 底鼓 / 边击 */
    harmony:Math.max(.46,Math.min(1,.46+E*.6))           /* 贝斯 / 和弦 / 空气：管风琴 / 风声 / 铃簇 */
  };
}
function flowSec(bar){
  const form=FLOW.form;
  const id=form==='full'?'theme':form==='drop'?'drop':'build';
  return {id,label:FLOW_LABEL[form],len:FLOW.cyc,
    enter:[],flow:true,presence:flowPresence(FLOW.E,form),
    E:FLOW.E,P:FLOW.P,form,variant:FLOW.variant};
}
function flowStep(bar){
  if(bar===FLOW.bar)return FLOW.last;         // 同一小节只决策一次
  FLOW.bar=bar;
  const R=flowRng(bar),cyc=FLOW.cyc,wasS=FLOW.wasSinging;
  let {off,pos,cycle}=flowPos(bar);
  /* 1) 挂起的「换一轮 / 重推进」：只在上一小节还在唱、这一小节窗口已自然结束时生效
        —— 绝不从中间掐断主旋律。next = 新周期（换变体，从主旋律重新唱）；
        build = 直接跳到推进段起点（衔接下一段主旋律）。 */
  if((FLOW.pendingNext||FLOW.pendingBuild)&&wasS&&pos>=FLOW.themeBars){
    if(FLOW.pendingNext){
      ARR.cycleBase=(ARR.cycleBase||0)+Math.floor(off/cyc)+1;
      ARR.originBar=bar;
    }else{
      ARR.originBar=bar-(FLOW.themeBars+FLOW.dropBars);
    }
    FLOW.pendingNext=FLOW.pendingBuild=false;
    ({off,pos,cycle}=flowPos(bar));
  }
  /* 2) 进入旋律窗口时若落在半途（跳小节 / 中途开启），把周期原点挪到本小节：
        永远从第一个音开始唱，绝不掐头去尾。已经在唱（窗口已立）时不挪，
        旋律靠图层按 L 取模自然续上。 */
  if(pos>0&&pos<FLOW.themeBars&&ARR.statementFrom!==bar-pos){
    ARR.originBar=bar;
    ({off,pos,cycle}=flowPos(bar));
  }
  const inTheme=pos<FLOW.themeBars;
  const inDrop=!inTheme&&pos<FLOW.themeBars+FLOW.dropBars;
  const tpos=inTheme?pos:0;
  const rep=Math.floor(tpos/FLOW.bars),tb=tpos%FLOW.bars;
  FLOW.pos=pos;FLOW.cycle=cycle;FLOW.phase=inTheme?'theme':inDrop?'drop':'build';
  FLOW.rep=rep;FLOW.tb=tb;
  /* 3) 能量：旋律段高位拱形；drop 顶到最高；推进段从 .20 线性爬到 .86 */
  const bpos=pos-FLOW.themeBars-FLOW.dropBars;
  const target=inTheme
    ?.72+Math.sin((tpos+.5)/Math.max(1,FLOW.themeBars)*Math.PI)*.16
    :inDrop
    ?.86+Math.sin((pos-FLOW.themeBars+.5)/Math.max(1,FLOW.dropBars)*Math.PI)*.1
    :.2+.66*(FLOW.buildBars>1?bpos/(FLOW.buildBars-1):1);
  /* 上升限幅 +.17（不许一小节内突然变厚）；下降放宽到 −.30：
     drop 之后要塌下来才像「落点 → 推进」，慢慢掉会把推进段的头几小节吃掉。 */
  const d=Math.max(-.3,Math.min(.17,target-FLOW.E));
  FLOW.E=clamp01(FLOW.E+d+(R()-.5)*.04);
  FLOW.target=target;
  /* 4) 变体按遍抽（判据是 tb===0，即「这一遍的第 1 小节」）：
        第 1 遍用本周期的基础变体；第 2 遍起「配器推一点」——
        强制叠一层对位加厚（再抽一个高八度 / 换主奏），不是原样重复一遍。 */
  if(inTheme&&tb===0){
    if(rep===0){
      FLOW.baseVariant=pickVariant(R,cycle<=0,FLOW.prevVariant);
      FLOW.prevVariant=FLOW.baseVariant.label;
    }
    FLOW.variant=rep===0?FLOW.baseVariant:thickenVariant(R,FLOW.baseVariant);
  }
  /* 5) 窗口：完全由 pos 幂等推导，不靠 wasSinging 记账 ——
        已经在唱时算出来的 wantFrom / wantLen 与现状相同，窗口不会被重立。 */
  const wantFrom=inTheme?bar-tpos:-1,wantLen=inTheme?FLOW.themeBars:0;
  if(ARR.statementFrom!==wantFrom||ARR.statementLen!==wantLen){
    ARR.statementFrom=wantFrom;ARR.statementLen=wantLen;
    FLOW.painted=false;FLOW.paintedRep=-1;
  }
  const singing=inStatement(bar);
  if(wasS&&!singing)FLOW.sings++;
  FLOW.wasSinging=singing;
  const form=inTheme?'full':inDrop?'drop':'none';
  FLOW.form=form;
  FLOW.P=inTheme||inDrop?0:bpos;FLOW.thr=FLOW.buildBars;FLOW.cool=0;
  FLOW.hist.push({bar,pos,cycle,E:+FLOW.E.toFixed(3),form,rep});
  if(FLOW.hist.length>64)FLOW.hist.shift();
  FLOW.last={bar,form,E:FLOW.E,P:FLOW.P,thr:FLOW.thr,cool:0,
    variant:FLOW.variant,singing,sec:flowSec(bar),
    pos,cycle,phase:FLOW.phase,rep,tb,inTheme,inDrop};
  return FLOW.last;
}
function flowReset(bar,seed){
  const p=cyclePlan(THEMES[THEME.theme]);
  /* 第一部分直接给主旋律：能量从旋律段的高位起步，不从 .22 慢慢爬 */
  FLOW.E=.72;FLOW.target=.8;FLOW.bar=-1;FLOW.form='full';FLOW.variant=null;
  FLOW.sings=0;FLOW.wasSinging=false;FLOW.pos=0;FLOW.cycle=0;
  FLOW.phase='theme';FLOW.rep=0;FLOW.tb=0;
  FLOW.bars=p.bars;FLOW.reps=p.reps;FLOW.themeBars=p.themeBars;
  FLOW.dropBars=p.dropBars;FLOW.buildBars=p.buildBars;FLOW.cyc=p.cyc;
  FLOW.P=0;FLOW.thr=p.buildBars;FLOW.cool=0;
  FLOW.painted=false;FLOW.paintedRep=-1;FLOW.baseVariant=null;FLOW.prevVariant=null;
  FLOW.pendingNext=FLOW.pendingBuild=false;
  FLOW.hist=[];FLOW.last=null;
  FLOW.seed=seed===undefined?FLOW.seed:seed;
  /* 换曲 / 开启从周期原点开始：直接唱主旋律 —— 结构一致，没有特例 */
  ARR.originBar=bar;ARR.cycleBase=0;ARR.offset=0;ARR.cycle=0;ARR.lastBar=-1;
  ARR.statementFrom=-1;ARR.statementLen=0;ARR.pendingJump=null;
  ARR.manual=false;ARR.buildFired=false;ARR.brkByUs=false;
  ARR.sectionId='flow';ARR.section=null;
  ARR.entered=new Set(['rhythm','harmony','continuation','counter']);
  THEME.stmtOct=0;THEME.stmtLead=null;THEME.canon=false;
  THEME.stmtTail=false;THEME.stmtThicken=false;
}
/* ---- 续写：从动机尾音出发生成「新的乐句」，每 2 小节换一句 ---- */
function continuePhrase(G,seed,cycle,sectionId){
 const phrase=Math.floor((THEME.barHint||0)/2);
 const R=rng((((seed>>>0)*131+(cycle||0)*7919+THEME.seed+phrase*104729)>>>0));
 const gaps=G.gaps.length?G.gaps:[2,2,4,2],contour=G.contour.length?G.contour:[0,1,-1,2];
 const mode=['sequence','invert','question'][((cycle||0)+phrase+(sectionId==='drop'?1:0))%3];
 const ev=[];let s=0,deg=G.degs[G.degs.length-1]??0,ci2=0;
 const used=new Set();
 while(s<30&&ev.length<13){
  const gap=Math.max(1,Math.min(7,Math.round((gaps[(ci2+2)%gaps.length]||2)*(.7+R()*.9))));
  let step=contour[ci2%contour.length]||1;
  if(mode==='invert')step=-step;
  if(mode==='question'&&ci2%4>=2)step=-step;
  step=Math.max(-3,Math.min(3,step));
  deg=Math.max(0,Math.min(6,deg+step));
  ev.push({s,deg,len:Math.max(1,Math.min(6,gap)),v:.5+R()*.45});
  used.add(deg);s+=gap;ci2++;
 }
 return {ev,mode,cover:used.size};
}
/* 由「角色 + 段落」派生一条 loop，返回结构与 makeLoop() 完全一致，
   因此 makeVoice / tick / VIS / replaceLayer / audible 全部无需改动。 */
function deriveLoop(fi,seed,vi,aff,section,roleHint,cycle){
 const G=THEME.genes,a=clamp01(aff);
 const sec=section||DEF_SEC;
 const role=roleHint||ROLE_OF[FAM[fi].id]||'rhythm';
 const p=clamp01(sec.presence&&sec.presence[role]!==undefined?sec.presence[role]:1);
 const R=rng((((seed>>>0)*7919+fi*104729+Math.round(a*1000)+THEME.seed+(cycle||0)*17)>>>0));
 const f=FAM[fi].id,vars=GEN[f],idx=(((vi??0)%vars.length)+vars.length)%vars.length;
 /* 长度：完整一遍 = 谱面总步数 / 半句 = 一半 / 卡农时续写声部也要整段才能延后复述。
    伴奏声部的基准长度是 2 小节（4/4 是 32 步，3/4 与 6/8 是 24 步，2/4 是 16 步）。 */
 const FULL=themeSteps(),BASE=baseSteps(),HALF=BS/2;
 const canonOn=role==='continuation'&&THEME.canon&&THEME.fullStatement;
 const L=role==='theme'?(THEME.fullStatement?(THEME.fullSteps||FULL):BASE)
        :canonOn?FULL:BASE;
 const steps=Array(L).fill(null);
 const at=(s,e)=>{
  if(s<0||s>=L)return;
  const o={v:Math.max(.05,Math.min(1.1,e.v??.7))};
  if(f==='lead'){
   o.rel=((ci(e.rel??e.deg??0,-12,12)%7)+7)%7;o.len=ci(e.len??2,1,32);
   if(e.tp!==undefined)o.tp=e.tp;               // 固定主音音级，不跟和弦
  }
  else if(f==='bass'){o.d=ci(e.d??e.deg??0,0,2);o.len=ci(e.len??4,1,16)}
  else if(f==='chord'){o.len=ci(e.len??8,1,32);if(e.inv)o.inv=1}
  else if(f==='hat'){o.len=ci(e.len??1,1,8);o.r=ci(e.r??1,1,4)}
  else if(f==='perc'){o.d=ci(e.d??e.deg??0,0,4);o.r=ci(e.r??1,1,4);o.len=ci(e.len??1,1,8)}
  else if(f==='arp'){o.len=ci(e.len??1,1,8)}
  else if(f==='air'){o.len=ci(e.len??8,1,32);o.d=ci(e.d??e.deg??0,0,4);o.r=ci(e.r??1,1,4)}
  if(!steps[s]||o.v>=steps[s].v)steps[s]=o;
 };
 let variation='—';
 if(role==='theme'){
  if(THEME.fullStatement){
   /* 完整一遍 / 半句：一个音符都不丢、不变奏、不随浓度起伏。
      半句只是把窗口截到一半，音符本身一字不改。 */
   variation=THEME.fullSteps===FULL?'完整一遍':'半句';
   G.ev.forEach(e=>{if(e.s<L)at(e.s,{v:e.v,rel:e.deg,tp:e.deg,deg:e.deg,len:e.len})});
  }else{
   variation='主题碎片';
   const keep=p>.6?.75:p>.25?.45:.18;
   G.loopEvents.forEach(e=>{
    if(R()>keep)return;
    at(e.s,{v:e.v*(.6+.4*p),rel:e.deg,tp:e.deg,deg:e.deg,len:Math.min(e.len,8)});
   });
  }
 }
 else if(role==='continuation'){
  if(canonOn){
   /* 卡农：把主题整体延后 2 小节复述一遍，音量压低，
      听感上是「主旋律在前面唱，续写声部在后面追」。 */
   variation='卡农·延后2小节';
   G.ev.forEach(e=>{const s2=e.s+BASE;if(s2<L)at(s2,{v:e.v*.62,rel:e.deg,deg:e.deg,d:e.deg%5,len:Math.min(e.len,6)})});
  }else{
   const cp=continuePhrase(G,seed,cycle,sec.id);
   variation='续写·'+cp.mode;
   const keep=clamp01(.35+p*.7)*(.75+a*.25);
   cp.ev.forEach(e=>{
    if(R()>keep)return;
    at(e.s,{v:e.v*(.68+p*.32),rel:e.deg,deg:e.deg,d:e.deg%5,len:e.len});
   });
   if(f==='arp'||f==='hat')for(let i=0;i<L;i+=4)if(R()<(1-p)*.28)at(i,{v:.3,deg:0,len:1});
  }
  /* 尾巴加花：完整一遍的最后一小节由琶音接一个上行音阶 */
  if(THEME.stmtTail&&THEME.fullStatement&&f==='arp'
     &&(THEME.barHint||0)===ARR.statementFrom+ARR.statementLen-1){
   variation='尾巴加花';
   for(let i=0;i<BS;i++)at(i,{v:.34+i*.03,deg:i%7,d:i%5,len:1,rel:i%7});
  }
 }
 else if(role==='counter'){
  const pool=G.complement.length?G.complement:[...G.pitches].reverse();
  const pk=THEME.stmtThicken&&THEME.fullStatement?1:p;   // 对位加厚：窗口内拉满
  G.loopRhythm.forEach((s,i)=>{
   const off=(s+HALF)%L;
   if(R()<pk*.9)at(off,{v:.48+R()*.32,deg:pool[i%pool.length],len:2});
  });
  const fill=E(5,BASE,Math.floor(R()*4));
  for(let i=0;i<L;i++)if(fill[i]&&R()<pk*.35)at(i,{v:.32,deg:pool[i%pool.length],len:1});
  if(pk===1)variation='对位加厚';
 }
 else if(role==='rhythm'){
  const dens=clamp01(.3+p*.7);
  if(f==='kick'){
   G.loopRhythm.filter(s=>s%BS===0).forEach(s=>at(s,{v:1}));at(0,{v:1});at(BS,{v:.9});
   const fill=E(3,BASE);for(let i=0;i<L;i++)if(fill[i]&&R()<dens*.32)at(i,{v:.5});
  }else if(f==='snare'){
   /* 反拍：第 2 拍（4/4 再加第 4 拍）。barSteps 只说明一小节多少个十六分步，
      分不出 3/4 与 6/8 —— 早先写死 HALF/2、HALF*1.5，在 3/4 与 2/4 下
      军鼓落在拍子中间，听起来就是「配器和旋律对不上」。 */
   const beats=THEME.beats||Math.max(2,Math.round(BS/4)),bl=BS/beats;
   const back=beats>=4?[1,3]:[1];
   for(let b=0;b*BS<L;b++)back.forEach(i=>{
    const s=b*BS+Math.round(i*bl);
    if(s<L&&!G.loopRhythm.includes(s))at(s,{v:.9});
   });
   for(let i=2;i<L;i+=4)if(R()<dens*.38)at(i,{v:.25});
  }else if(f==='hat'){
   /* 雪橇铃：每拍后半多击，句尾一串铃簇 */
   G.loopRhythm.forEach(s=>at(s,{v:.7,len:1,r:2}));
   for(let i=0;i<L;i++)if(R()<dens*.45)at(i,{v:.35+R()*.3,len:1,r:2});
   [BASE-4,BASE-3,BASE-2,BASE-1].forEach((s,i)=>at(s,{v:.72+i*.03,len:1,r:3}));
  }else{
   G.loopRhythm.forEach(s=>at(s,{v:.6,deg:0,len:1}));
  }
 }
 else{ /* harmony */
  if(f==='bass'){
   G.pitches.slice(0,4).forEach((d,i)=>at(i*HALF,{v:.7+p*.25,d:i%3,len:Math.max(2,HALF-(i%3)*2)}));
   if(!steps[0])at(0,{v:.9,d:0,len:6});
  }else if(f==='chord'){
   const cuts=[0,BS,...G.loopRhythm.filter((s,i)=>i>0&&s-G.loopRhythm[i-1]>=4)]
    .filter((x,i,arr)=>arr.indexOf(x)===i).sort((x,y)=>x-y);
   cuts.forEach((s,i)=>{const next=cuts[i+1]??L;
    at(s,{v:.58+p*.3,len:Math.max(2,next-s-1),inv:p>.6&&i%2===1?1:0})});
  }else if(f==='air'){
   at(0,{v:.48+p*.3,len:L-1,d:0});
   [BASE-4,BASE-2,BASE-1].forEach(s=>at(s,{v:.34,d:2,len:1,r:2}));
  }else{
   G.pitches.filter((_,i)=>i%2===0).forEach((d,i)=>
    at((i*HALF)%L,{v:.4+p*.2,deg:d,d:d%5,len:6,rel:d}));
  }
 }
 if(!steps.some(Boolean)&&p>0)at(0,{v:.6,deg:0,rel:0,d:0,len:2});
 const hits=steps.filter(Boolean).length;
 return {
  id:UID++,fi,seed,vi:idx,name:ROLE_LABEL[role]+' · '+FAM[fi].name,steps,L,
  preset:leadPresetOf(f),
  tags:{family:f,pattern:ROLE_LABEL[role],preset:leadPresetOf(f),bars:L/16,
   hitsPerBar:hits*16/L,
   strikesPerBar:steps.reduce((n,e)=>n+(e?(e.r||1):0),0)*16/L,
   onDownbeat:!!steps[0]},
  generatorVersion:4,themeMode:true,themeRole:role,themeVariation:variation,
  tone:R(),dir:G.sum>0?'up':G.sum<0?'down':'updown',
  /* 移八度变体：只对完整一遍期间的主题轨生效 */
  oct:role==='theme'&&THEME.fullStatement?(THEME.stmtOct||0):0,
  vol:[.9,.7,.5,.55,.8,.55,.5,.55,.6][fi],
  muted:false,solo:false,flash:new Float32Array(L)
 };
}
'''

# ---- 把权威转录注入 CORE 的 THEMES ----
# 每首都补上 barSteps / bars / totalSteps 三个字段，引擎靠它们参数化拍号与窗口长度。
# 不在 V2 里的 4 首现代曲目（原创旋律）沿用原 4/4、8 小节、128 步。
THEME_KEYS = ['jingle', 'deck', 'silent', 'wish', 'holy', 'joy', 'noel',
              'last', 'alliwant', 'snow', 'santa']


def inject_v2(core: str) -> str:
    for tid in THEME_KEYS:
        pat = re.compile(
            r"(\b%s:\{name:'[^']*',)events:M\(\[(.*?)\]\)\}" % re.escape(tid), re.S)
        m = pat.search(core)
        if not m:
            raise SystemExit(f'THEMES 里找不到条目: {tid}')
        th = V2.get(tid)
        if th:
            meta = 'barSteps:%d,bars:%g,totalSteps:%d,' % (
                th['barSteps'], th['bars'], th['totalSteps'])
            rows = []
            for e in th['events']:
                rows.append('[%d,%d,%d,%s]' % (e[0], e[1], e[2], repr(e[3])))
            body = ',\n  '.join(rows)
        else:
            meta = 'barSteps:16,bars:8,totalSteps:128,'
            body = m.group(2)
        core = core[:m.start()] + m.group(1) + meta + 'events:M([\n  ' + body + '])}' \
               + core[m.end():]
    return core


CORE = inject_v2(CORE)

# ---------------------------------------------------------------- 运行时
RUNTIME = r'''
/* 注入到原生 applyGains：主旋律突出 + 完整陈述时其它轨让路 + 未入场轨渐入 */
function themeGainOf(l,g){
 if(!THEME.on||!l.thRole||g<=0)return g;
 if(!l.thActive)return 0;
 let o=g*(l.thEnterRamp??1);
 /* 原来听不清的混音根因：fi=7 的 vol=.55 → 基础增益 .333，主题只乘 1.725；
    底鼓 vol=.9 → .891，且底鼓还通过 A.duck 把旋律再压 55%。
    现在把主题独立抬到约 1.1，并给伴奏让出余量（完整一遍时更明显）。 */
 if(l.thRole==='theme'){
  o*=2.4+THEME.themeGain*1.2;   // .85 → 3.42
  /* 窗口外的动机碎片（drop / 推进）只做点缀，不能用完整旋律的音量去抢 */
  if(!inStatement(barOf(T.step)))o*=.5;
 }
 else if(inStatement(barOf(T.step)))o*=.62;           // 完整陈述时伴奏退让（主旋律仍 ≥2 倍）
 else o*=.82;                                        // 主题模式下其它轨整体略退
 return Math.max(0,o);
}
/* L 变化时必须重建 voice（arp 的 order 数组）与 ring（InstancedMesh 实例数） */
function swapSteps(l,d){
 /* preset 变化也必须重建 voice：makeVoice 在创建时按 l.preset 决定合成器，
    单看 L 是否变化会漏掉「32 步 → 32 步但换成圣诞音色」的情形。 */
 const changed=l.L!==d.L||l.preset!==d.preset;
 l.steps=d.steps;l.L=d.L;l.flash=new Float32Array(d.L);
 l.name=d.name;l.tags=d.tags;l.dir=d.dir;l.preset=d.preset;l.tone=d.tone;
 if(!changed)return;
 if(A.ready&&l.voice){try{l.voice.dispose(Tone.now())}catch(_){ }l.voice=makeVoice(l);applyGains(.018)}
 const old=VIS.rings.get(l);
 if(old){try{scene.remove(old.grp);old.beads.dispose();old.trail.geometry.dispose()}catch(_){ }VIS.rings.delete(l)}
 VIS.addRing(l);
}
function roleFor(l){
 if(l.thRole)return l.thRole;
 const base=ROLE_OF[FAM[l.fi].id]||'rhythm';
 const same=layers.filter(x=>x.fi===l.fi&&!x.leaving);
 if(same.indexOf(l)<=0)return base;
 return l.fi===7?'continuation':base==='rhythm'?'counter':'continuation';
}
/* 原件初始只有 6 条轨（kick/snare/hat/bass/chord/air），没有 lead/arp/perc。
   若不补齐，主题(lead)、续写(arp)、对位(perc) 三个角色根本没有声部承载 ——
   这正是「切到主题模式却听不到主旋律」的根因。走正规 layers + 星环，不是外挂轨。 */
function ensureRoleLayers(bar){
 for(const fi of [7,6,3]){                       // lead / arp / perc
  if(layers.some(l=>!l.leaving&&l.fi===fi))continue;
  const l=makeLoop(fi,1000+fi*37,0);           // THEME.on 已 true → 自动派生
  l.live=true;l.start=bar*BS;
  layers.push(l);
  if(A.ready)l.voice=makeVoice(l);
  VIS.addRing(l);
 }
 if(A.ready)applyGains(.018);
}
/* 移八度变体的音域校验：lead 的 play 里有 while(m>88)m-=12 / while(m<60)m+=12，
   超出音域的音会被折回另一个八度 —— 旋律就会突然跳下去。
   所以只有整条旋律移完仍在 60..88 内才允许移，否则退回原八度。 */
function octFits(th,oct){
 if(!oct)return 0;
 const key=md().key;let lo=1e9,hi=-1e9;
 for(const e of th.events){
  const m=60+key+[0,2,4,5,7,9,11][((e.deg%7)+7)%7]+12*Math.floor(e.deg/7);
  lo=Math.min(lo,m);hi=Math.max(hi,m);
 }
 return (lo+12*oct>=60&&hi+12*oct<=88)?oct:0;
}
/* 起一次旋律窗口（或重铺第 2 遍）：variant 决定这一遍怎么唱。
   窗口内 rederiveSteps 会跳过主题轨，所以这几小节一个音符都不会被改写、
   也不会被掐断。 */
function startStatement(bar,variant,pass){
 /* 兜底：用户可能中途删掉旋律轨 */
 ensureRoleLayers(bar);
 for(const l of layers)if(!l.leaving&&!l.thRole)l.thRole=roleFor(l);
 const v=variant||{oct:0,lead:null,canon:false,tail:false,thicken:false,label:'原样'};
 THEME.stmtOct=octFits(THEMES[THEME.theme],v.oct);
 THEME.stmtLead=v.lead;THEME.canon=!!v.canon;
 THEME.stmtTail=!!v.tail;THEME.stmtThicken=!!v.thicken;
 /* 这一遍的第 1 小节。跳小节（卡顿 / 切后台）时 bar 可能已经过了几小节，
    必须按窗口位置回推，旋律层才会落在正确的相位上 —— 既不掐头也不掐尾。 */
 const from=bar-(FLOW.tb||0);
 /* pass>0 表示「同一段旋律的第 2 遍」：窗口与和声相位都不动，只把主题轨
    按新变体重铺一遍（配器推一点）。第 1 遍才立窗口、对齐和声相位。 */
 if(!pass){
  /* 和声跟着旋律走：进行与旋律从第 1 小节严格对齐。 */
  H.mood=0;H.queued=null;
  H.prog=[...THEME.prog];H.startBar=from;THEME.progBar=from;
  /* 窗口长度 = 遍数 × 谱面小节。短曲（≤12 小节）唱两遍。 */
  ARR.statementFrom=from;ARR.statementLen=(THEME.bars||8)*FLOW.reps;
  /* 伴奏 loop 也从旋律段第 1 小节重新起相位：伴奏是 2 小节一循环，
     周期长度不是 2 的倍数时，句尾铃簇 / 鼓花会落在乐句中间 ——
     这就是「配器循环的节数和主旋律对不上」。 */
  for(const l of layers)if(!l.leaving&&l.live)l.start=from*BS;
 }
 const FULL=themeSteps();
 THEME.fullStatement=true;THEME.fullSteps=FULL;
 for(const l of layers){
  if(l.leaving)continue;
  /* 卡农时续写声部也要在这里铺一次：它那 L=谱面总步数 的内容是「延后 2 小节的主题」，
     rederiveSteps 在窗口内会锁住它，但没人替它铺 —— 早先这个分支是空的。 */
  const role=l.thRole;
  if(role!=='theme'&&!(role==='continuation'&&THEME.canon))continue;
  THEME.roleHint=role;
  const d=deriveLoop(l.fi,l.seed,l.vi,1,ARR.section||DEF_SEC,role,ARR.cycle);
  THEME.roleHint=null;
  swapSteps(l,d);
  l.start=from*BS;l.thActive=true;l.thEnterRamp=1;
  if(role==='theme')THEME.lastVariation=d.themeVariation+(v.label&&v.label!=='原样'?' · '+v.label:'');
 }
 THEME.fullStatement=false;THEME.fullSteps=themeSteps();
}
/* 窗口结束后清掉变体，避免污染后面的碎片 / 续写 */
function endStatement(){
 ARR.statementFrom=-1;ARR.statementLen=0;
 THEME.stmtOct=0;THEME.stmtLead=null;THEME.canon=false;
 THEME.stmtTail=false;THEME.stmtThicken=false;
}
function rederiveSteps(bar,sec){
 sec=sec||flowSec(bar);
 const dyn={...sec,presence:{...sec.presence}};
 dyn.presence.theme=rolePresence('theme',sec,bar);
 THEME.barHint=bar;
 const locked=inStatement(bar);
 for(const l of layers){
  if(l.leaving)continue;
  if(!l.thRole)l.thRole=roleFor(l);
  if(l.thBaseVol===undefined)l.thBaseVol=l.vol;
  if(l.thRole==='theme'&&locked){
   l.thActive=true;l.thEnterRamp=1;continue;   // 旋律窗口内，保持 steps / start
  }
  /* 卡农期间续写声部也必须锁住：它的 128 步是「延后 2 小节的主题」，
     每小节重算会把相位打乱。 */
  if(l.thRole==='continuation'&&locked&&THEME.canon){
   l.thActive=true;l.thEnterRamp=1;continue;
  }
  const active=ARR.entered.has(l.thRole)&&(dyn.presence[l.thRole]??0)>0;
  l.thActive=active;
  THEME.roleHint=l.thRole;
  const d=deriveLoop(l.fi,l.seed,l.vi,.6,dyn,l.thRole,ARR.cycle);
  THEME.roleHint=null;
  if(!active){d.steps=Array(d.L).fill(null);d.name=ROLE_LABEL[l.thRole]+' · 待入';d.tags.hitsPerBar=0}
  swapSteps(l,d);
  l.thEnterRamp=Math.min(1,(l.thEnterRamp??(active?1:0))+.25);
  if(l.thRole==='theme')THEME.lastVariation=d.themeVariation;
 }
}
function restoreSteps(){
 if(ARR.brkByUs){T.brk=false;ARR.brkByUs=false;try{$('brk').classList.remove('on')}catch(_){}}
 if(THEME.prev){
  H.mood=THEME.prev.mood;H.prog=[...THEME.prev.prog];H.startBar=THEME.prev.startBar;
  if(A.ready){Tone.Transport.bpm.value=THEME.prev.bpm;UI.bpm(THEME.prev.bpm)}
  if(THEME.prev.auto!==undefined){T.auto=THEME.prev.auto;
   try{$('auto').classList.toggle('on',T.auto)}catch(_){}}
  UI.harmony();THEME.prev=null;
 }
 endStatement();FLOW.form='none';FLOW.variant=null;FLOW.wasSinging=false;FLOW.painted=false;
 /* 回自由模式：拍号回到 4/4，step 落回 16 网格的小节线 */
 setBS(16);THEME.bars=8;THEME.totalSteps=FULL_STEPS;
 T.step=barOf(T.step)*BS;
 for(const l of layers){
  if(l.leaving)continue;
  swapSteps(l,makeLoop(l.fi,l.seed,l.vi));
  if(l.thBaseVol!==undefined)l.vol=l.thBaseVol;
  delete l.thRole;delete l.thBaseVol;delete l.thEnterRamp;delete l.thActive;
  l.start=barOf(T.step)*BS;
 }
 applyGains(.05);
}
function setThemeGenes(id){
 if(!THEMES[id])return;
 THEME.theme=id;
 /* 拍号跟着曲目走：2/4 → 8 步、3/4 与 6/8 → 12 步、4/4 → 16 步；
    谱面补齐到整偶数小节，窗口步数与旋律层长度严格相等。
    必须在 harmonizeTheme 之前设好，它按小节逐个打分。 */
 setThemeShape(THEMES[id]);
 /* 每首曲子有自己的速度：Silent Night 88、O Holy Night 92、Jingle Bells 132。
    原先所有曲子都锁 112 BPM，慢歌听起来像快进。 */
 if(A.ready){const b=kitOf(id).bpm;Tone.Transport.bpm.value=b;UI.bpm(b)}
 const s=$('thTheme');if(s)s.value=id;
}
/* 换曲 / 重新开启 = 曲式归零到引子，从第一小节重新走一轮。
   旧实现只调 startStatement()，不改 ARR.sectionId / ARR.offset：
   换曲时若正处于续写段，续写与对位声部仍在响；且 8 小节完整窗口会
   跨进 build 段被 onEnterSection 的 else 分支清掉，旋律唱一半就断。 */
/* 换拍号之后，同一个 step 属于哪一小节会变（barOf 用的是新的 BS）。
   所有 layer 的 start 必须重新对齐到新网格，否则 loop 会落在小节中间，
   底鼓与和弦的相位全乱。 */
function realignLayers(bar){
 for(const l of layers){if(l.leaving||!l.live)continue;l.start=bar*BS}
}
function resetArrangement(bar){
 if(ARR.brkByUs){T.brk=false;ARR.brkByUs=false;
  try{$('brk').classList.remove('on')}catch(_){}}
 if(T.build){T.build=null;try{$('build').classList.remove('on')}catch(_){}}
 try{T.ops.delete('build')}catch(_){}
 endStatement();
 flowReset(bar);
 realignLayers(bar);
}
/* 所有换曲入口（下拉 / M 键 / 「换个旋律」/ P1 决策）统一走这里。
   换曲后从周期原点开始：直接唱主旋律 —— 没有特例。 */
function switchTheme(id){
 if(!THEMES[id])return;
 /* 只能在小节线上换曲：小节中间铺音符，等于把这一小节前面的音掐掉。 */
 if(THEME.on&&T.playing&&(T.step%BS)!==0){queue(()=>switchTheme(id),'themeSwitch');return}
 const bsBefore=BS;
 setThemeGenes(id);
 if(!THEME.on){updateThemeUI(barOf(T.step));toast('✦ '+THEMES[id].name);return}
 /* 拍号变了之后，同一个 step 属于哪一小节会变（barOf 用的是新的 BS）。
    新旧网格不整除时（如 16 → 12）还要再等一次小节线。 */
 if(BS!==bsBefore){
  if(T.playing&&(T.step%BS)!==0){queue(()=>switchTheme(id),'themeSwitch');return}
  T.step=barOf(T.step)*BS;
 }
 const bar=barOf(T.step);
 resetArrangement(bar);
 /* flowReset 已把周期原点设到这一小节：第一部分直接给主旋律。
     不需要额外 startStatement —— 让 flowStep 自己决定，行为才一致。 */
 applyFlow(flowStep(bar),bar,Tone.now());
 if(A.ready)applyGains(.05);
 UI.layers();UI.cards();
 updateThemeUI(bar);
 toast('✦ '+THEMES[id].name+' · 直接唱主旋律');
}
function setThemeMode(on,themeId){
 const id=themeId||THEME.theme;
 if(!THEMES[id])return;
 queue((tm,bar)=>{
  if(!on){
   THEME.on=false;restoreSteps();
   UI.layers();UI.cards();updateThemeUI(bar);
   toast('已回到自由模式');return;
  }
  /* 先存原速度再换曲：setThemeGenes 现在会按套件改 BPM，
     顺序反了会把「主题模式的速度」当成「自由模式的速度」存进 THEME.prev，
     关掉主题模式后速度就还原不回去。 */
  if(!THEME.prev)THEME.prev={mood:H.mood,prog:[...H.prog],startBar:H.startBar,
   bpm:A.ready?Tone.Transport.bpm.value:Number($('bpmOut').value),auto:T.auto};
  if(themeId&&THEMES[themeId])setThemeGenes(themeId);
  THEME.on=true;
  /* 和弦进行由 harmonizeTheme 从旋律推出，在 startStatement 里与旋律窗口
     严格对齐；这里只锁调性与速度。∞ 漫游每 8 小节会随机 setMood，会把
     大调旋律配到小调和弦上，主题模式下先暂停。 */
  H.mood=0;H.queued=null;H.startBar=bar;UI.harmony();
  if(A.ready){const b=kitOf(id).bpm;Tone.Transport.bpm.value=b;UI.bpm(b)}
  T.auto=false;try{$('auto').classList.remove('on')}catch(_){}
  /* 换拍号后必须落在新网格的小节线上：没在播就直接对齐 step */
  if(!T.playing)T.step=barOf(T.step)*BS;
  const b0=barOf(T.step);
  resetArrangement(b0);
  ensureRoleLayers(b0);
  applyFlow(flowStep(b0),b0,tm);
  UI.layers();UI.cards();updateThemeUI(b0);
  toast('✦ '+THEMES[THEME.theme].name+' · 直接唱主旋律');
 },'themeMode');
}
/* ---- 手动干预：改的是周期相位，不是段落 ----
   sing  = 现在就从主旋律第 1 个音唱（正在唱则不打断）
   next  = 换一轮：换一套变体，从主旋律重新唱（正在唱则唱完再生效）
   build = 跳到推进段起点，衔接下一段主旋律（正在唱则唱完再生效） */
function flowAction(kind,bar){
 if(!THEME.on)return;
 /* 手动动作只能落在小节线上：小节中间铺音符会把这一小节前面的音掐掉。 */
 if(T.playing&&bar===barOf(T.step)&&(T.step%BS)!==0){
  queue((tm,b)=>flowAction(kind,b),'flowAct');return;
 }
 if(kind==='sing'){
  if(inStatement(bar)){toast('✦ 主旋律正在唱');return}
  ARR.originBar=bar;                   // 这一小节就是旋律段第 1 小节
  FLOW.bar=-1;
  const d=flowStep(bar);
  applyFlow(d,bar,Tone.now());
  toast('✦ 现在唱一遍'+(FLOW.variant&&FLOW.variant.label!=='原样'?' · '+FLOW.variant.label:''));
 }else if(kind==='next'||kind==='build'){
  if(inStatement(bar)){
   /* 硬约束：主旋律绝不从中间掐断。挂起，窗口自然结束后再生效。 */
   if(kind==='next')FLOW.pendingNext=true;else FLOW.pendingBuild=true;
   toast(kind==='next'?'✦ 唱完换一轮':'✦ 唱完回到推进');
   return;
  }
  const {cycle}=flowPos(bar);
  if(kind==='next'){ARR.cycleBase=cycle+1;ARR.originBar=bar}
  else ARR.originBar=bar-(FLOW.themeBars+FLOW.dropBars);   // 推进段起点
  endStatement();FLOW.painted=false;FLOW.paintedRep=-1;FLOW.bar=-1;
  const d=flowStep(bar);
  applyFlow(d,bar,Tone.now());
  toast(kind==='next'?'✦ 换一轮 · 新变体从头唱':'✦ 回到推进 · 衔接下一段');
 }else if(kind==='drop'){
  if(inStatement(bar)){toast('✦ 主旋律正在唱');return}
  ARR.originBar=bar-FLOW.themeBars;          // drop 的第 1 小节
  endStatement();FLOW.painted=false;FLOW.paintedRep=-1;FLOW.bar=-1;
  const d=flowStep(bar);
  applyFlow(d,bar,Tone.now());
  toast('✦ 落点');
 }else return;
 if(A.ready)applyGains(.05);
 updateThemeUI(bar);
}
/* 把 flowStep 的决策落到图层上：起窗口（按遍铺）/ 结束窗口 / 每小节重算伴奏 */
function applyFlow(d,bar,time){
 if(!d)return;
 ARR.section=d.sec;ARR.sectionId=d.sec.id;
 /* 旋律窗口：flowStep 已经把窗口立起来了（纯逻辑层也要能推进周期），
    这里只负责「把窗口里的音符铺到图层上」—— 用 painted / paintedRep 区分
    「刚立窗口、本小节还没铺」和「窗口进行中」：
      · 刚立起 → 必须调 startStatement，否则主题轨还是 2 小节碎片，
        THEME.fullStatement/fullSteps 从未置位，完整旋律根本不会响；
      · 进行中 → 绝不能再调，否则会把旋律从中间掐断；
      · paintedRep 兜住「跳过某一遍的第 1 小节」：那一遍仍要按新变体重铺，
        否则第 2 遍会靠图层按 L 取模原样重复。 */
 if(d.form==='full'){
  if(!FLOW.painted||FLOW.paintedRep!==d.rep){
   startStatement(bar,d.variant,d.rep);
   FLOW.painted=true;FLOW.paintedRep=d.rep;
  }
 }else if(!inStatement(bar)){
  endStatement();FLOW.painted=false;FLOW.paintedRep=-1;
 }
 if(bar!==ARR.lastBar){ARR.lastBar=bar;rederiveSteps(bar,d.sec)}
 /* drop 的落点：主旋律唱完、全配器全开的那一小节给一次闪白 */
 if(d.phase==='drop'&&d.pos===FLOW.themeBars){
  try{Tone.Draw.schedule(()=>{if(VIS&&VIS.drop)VIS.drop()},time===undefined?Tone.now():time)}catch(_){}
 }
 if(time!==undefined)Tone.Draw.schedule(()=>{updateThemeUI(bar)},time);
}
/* 主题模式锁定调性与和声：外部（风格框 / 情绪按钮 / 和弦槽 / 上一段
   setMood 残留的 queue）任何对 H.mood / H.prog / H.startBar 的改动，
   下一小节都纠正回来。否则旋律走固定大调音阶，和弦却切到小调调式，
   会瞬间出现大面积半音冲突。 */
/* 主题模式锁定调性与和声：外部（风格框 / 情绪按钮 / 和弦槽 / 上一段
   setMood 残留的 queue）任何对 H.mood / H.prog / H.startBar 的改动，
   下一小节都纠正回来。否则旋律走固定大调音阶，和弦却切到小调调式，
   会瞬间出现大面积半音冲突。 */
function lockHarmony(){
 if(!THEME.on)return;
 if(H.mood!==0||H.queued!==null){H.mood=0;H.queued=null;
  try{T.ops.delete('mood')}catch(_){}}
 if(THEME.prog.length){
  if(H.prog.join()!==THEME.prog.join())H.prog=[...THEME.prog];
  if(H.startBar!==THEME.progBar)H.startBar=THEME.progBar;
 }
}
function themeGains(at){if(!A.ready||!THEME.on)return;applyGains(.05,at)}
function maybeTheme(time,bar){
 if(!A.ready||!T.playing)return;
 if(!THEME.on){return}
 lockHarmony();
 /* 每小节读一次状态 → 决策 → 落到图层。没有段落表，没有 pendingJump。 */
 const d=flowStep(bar);
 applyFlow(d,bar,time);
 const decide=window.LR_THEME_DECIDE;
 if(typeof decide==='function'){
  const c=decide(bar,getStyleContext());
  if(c&&c.action)flowAction(c.action,bar);
  if(c&&c.themeId&&THEMES[c.themeId]&&c.themeId!==THEME.theme)switchTheme(c.themeId);
 }
 themeGains(time);
}
/* 兼容旧接口：旧段落名映射到周期相位动作。
   theme / statement = 现在就唱；drop = 跳到落点；build / breakdown = 跳到推进起点。 */
function jumpToSection(id,bar){
 const map={theme:'sing',statement:'sing',drop:'drop',build:'build',breakdown:'build'};
 flowAction(map[id]||'next',bar);
}
function nextSection(){flowAction('next',barOf(T.step))}
/* ---- 风格输入：本地关键词，P1 换成 SSE / NDJSON，返回结构不变 ---- */
const STYLE_WORDS=[
 [/午夜|暗|夜|忧郁|深夜/,2],[/晴天|明亮|阳光|轻快/,1],[/温暖|暖阳|午后|温柔/,7],
 [/漂浮|空灵|梦|朦胧|太空/,3],[/霓虹|电子|赛博|舞池/,4],[/史诗|宏大|壮阔/,5],
 [/紧张|张力|悬疑/,6],[/窗边|安静|柔和|轻/,0]
];
function parseStyleLocal(text){
 const t=String(text||'').trim();if(!t)return {};
 const cmd={},hit=STYLE_WORDS.find(([re])=>re.test(t));
 if(hit)cmd.mood=hit[1];
 if(/慢一点|慢些|舒缓/.test(t))cmd.bpm=-8;
 if(/快一点|快些|更嗨/.test(t))cmd.bpm=8;
 if(/主题|动机|圣诞|jingle/i.test(t))cmd.mode='theme';
 if(/自由|恢复模板|关掉主题/.test(t))cmd.mode='free';
 /* 32 小节周期没有段落，只有三个相位动作：现在唱 / 换一轮 / 回到推进。
    「续写 / 展开」不对应某一段 —— 续写声部的密度由能量 E 决定。 */
 if(/主旋律|回到旋律|唱主旋律|唱一遍|现在唱|theme/i.test(t))cmd.action='sing';
 if(/换一轮|换个花样|换变体|下一轮|重新来|drop/i.test(t))cmd.action='next';
 if(/推进|推上去|加压|高潮|落点|爆发|全开|build|安静一点|收一收/.test(t))cmd.action='build';
 if(/换个旋律|换首|下一首|换动机/.test(t))cmd.nextTheme=true;
 if(/主旋律(再)?(响一点|响些|大声点|大点|突出一点)|突出旋律|旋律大声|旋律再响|旋律响一点/.test(t))cmd.themeGain=1.3;
 if(/主旋律(轻一点|小声点|小点|太响|收一点)|旋律小声|旋律太响/.test(t))cmd.themeGain=.5;
 return cmd;
}
function applyStyle(cmd){
 if(!cmd||typeof cmd!=='object')return;
 if(Number.isInteger(cmd.mood)&&cmd.mood>=0&&cmd.mood<MOODS.length){
  if(THEME.on)toast('主题模式固定大调 · 和弦跟着旋律走');
  else setMood(cmd.mood);
 }
 if(Number.isFinite(cmd.bpm)){const v=Math.max(60,Math.min(160,Number($('bpmOut').value)+cmd.bpm));setTempo(v,Tone.now())}
 if(cmd.mode==='theme'||cmd.mode==='free')window.LR_THEME_API.setMode(cmd.mode==='theme',cmd.themeId);
 if(cmd.themeId&&THEMES[cmd.themeId])window.LR_THEME_API.setTheme(cmd.themeId);
 if(cmd.action)window.LR_THEME_API.act(cmd.action);
 if(cmd.section)window.LR_THEME_API.setSection(cmd.section);   /* 旧接口兼容 */
 if(cmd.nextTheme)window.LR_THEME_API.nextTheme();
 if(Number.isFinite(cmd.themeGain))window.LR_THEME_API.setThemeGain(cmd.themeGain);
}
function getStyleContext(){
 const bar=barOf(T.step),sec=flowSec(bar);
 return {mood:H.mood,bpm:Number($('bpmOut').value),bar,
  layers:layers.filter(l=>l.live).map(l=>({family:FAM[l.fi].id,preset:l.preset,vol:l.vol,role:l.thRole||null})),
  theme:{on:THEME.on,id:THEME.theme,name:THEMES[THEME.theme].name,
   themeGain:THEME.themeGain,variation:THEME.lastVariation,
   playingFull:inStatement(bar),fullLeft:inStatement(bar)
    ?ARR.statementLen-(bar-ARR.statementFrom):0},
  /* 编排是 32 小节周期：给外部的是相位（pos / phase / 第几遍）与能量，而不是「第几段」 */
  arrangement:{mode:'cycle',cycle:FLOW.cyc,pos:FLOW.pos,phase:FLOW.phase,
   rep:FLOW.rep,barInPass:FLOW.tb,bars:FLOW.bars,reps:FLOW.reps,
   buildBars:FLOW.buildBars,themeBars:FLOW.themeBars,
   energy:+FLOW.E.toFixed(3),pressure:FLOW.P,threshold:FLOW.thr,cooldown:0,
   form:FLOW.form,label:FLOW_LABEL[FLOW.form],
   variant:FLOW.variant?FLOW.variant.label:null,sings:FLOW.sings,
   presence:sec.presence,entered:[...ARR.entered],
   actions:['sing','drop','next','build'],hist:FLOW.hist.slice(-16)},
  themes:Object.keys(THEMES),quality:{hq:HQ.on}};
}
function requestStyle(text){
 const ctx=getStyleContext();
 // P1：把这行换成 SSE 连接，逐行 NDJSON 收到就 applyStyle(一行) 即可。
 window.LR_STYLE_HOOK(text,ctx,cmd=>{
  const list=Array.isArray(cmd)?cmd:[cmd];
  list.forEach(applyStyle);
  toast('风格已应用');
 });
}
window.LR_STYLE_HOOK=(text,ctx,done)=>done(parseStyleLocal(text));
/* P1: (bar,ctx)=>({section,themeId}) —— LLM 只决定编排，不碰音符 */
window.LR_THEME_DECIDE=null;
function updateThemeUI(bar){
 const st=$('thStatus'),btn=$('thModeBtn'),sel=$('thTheme');
 if(btn){btn.textContent=THEME.on?'关闭':'开启';btn.classList.toggle('on',THEME.on)}
 if(sel)sel.value=THEME.theme;
 if(!st)return;
 if(!THEME.on){st.textContent='自由模式';return}
 const left=inStatement(bar)?ARR.statementLen-(bar-ARR.statementFrom):0;
 const v=FLOW.variant&&FLOW.variant.label!=='原样'?' · '+FLOW.variant.label:'';
 /* 三个相位各显示自己的小节计数：旋律段按遍计，drop 与推进段都从各自起点算。
    （早先只有 theme / 其它两支，drop 被显示成「推进 16/12」这种越界读数。） */
 const bpos=FLOW.pos-FLOW.themeBars-FLOW.dropBars;
 const ph=FLOW.phase==='theme'
  ?'主旋律 第'+(FLOW.rep+1)+'遍 '+FLOW.tb+'/'+FLOW.bars
  :FLOW.phase==='drop'
  ?'drop '+(FLOW.pos-FLOW.themeBars)+'/'+FLOW.dropBars
  :'推进 '+bpos+'/'+FLOW.buildBars;
 st.textContent=THEMES[THEME.theme].name+' · '+ph
  +' · 能量 '+Math.round(FLOW.E*100)+'%'
  +(inStatement(bar)?' · 剩 '+left+' 小节'+v:'');
}
/* 只读快照 + 一个测试用推进钩子：让外部（含自动化测试）能核对
   完整一遍期间主题轨的 steps / 相位确实没被改写，而不必碰内部变量。 */
function themeTrackView(){
 const l=layers.find(x=>x.thRole==='theme'&&!x.leaving);
 if(!l)return null;
 const es=l.steps.filter(Boolean);
 return {L:l.L,start:l.start,notes:es.length,
  tps:es.map(e=>e.tp),sig:JSON.stringify(l.steps),
  preset:l.preset,active:!!l.thActive,role:l.thRole};
}
window.LR_THEME_API={
 setMode:(on,id)=>setThemeMode(!!on,id),
 setTheme:id=>switchTheme(id),
 nextTheme:()=>{const ids=Object.keys(THEMES);
  switchTheme(ids[(ids.indexOf(THEME.theme)+1)%ids.length])},
 setSection:id=>{jumpToSection(id,barOf(T.step))},
 nextSection:()=>nextSection(),
 /* 32 小节周期的三个相位动作：sing = 跳过推进现在唱 / next = 换一轮 / build = 回到推进 */
 act:k=>flowAction(k,barOf(T.step)),
 setThemeGain:v=>{THEME.themeGain=Math.max(0,Math.min(1.4,Number(v)||0));if(THEME.on)themeGains(Tone.now());updateThemeUI(barOf(T.step))},
 surge:()=>{if(!THEME.on)return;flowAction('sing',barOf(T.step))},
 setHQ,
 state:()=>({on:THEME.on,theme:THEME.theme,name:THEMES[THEME.theme].name,
  themeGain:THEME.themeGain,bar:barOf(T.step),barSteps:BS,
  /* 谱面形状：让测试按曲目断言，而不是写死 128 步 / 8 小节 */
  totalSteps:THEME.totalSteps,bars:THEME.bars,
  /* 兼容旧字段：section 现在是「当前形态」，不是段落 */
  section:FLOW.form,form:FLOW.form,label:FLOW_LABEL[FLOW.form],
  energy:+FLOW.E.toFixed(3),pressure:FLOW.P,threshold:FLOW.thr,cooldown:0,
  sings:FLOW.sings,variant:FLOW.variant?FLOW.variant.label:null,
  /* 32 小节周期相位 */
  pos:FLOW.pos,phase:FLOW.phase,rep:FLOW.rep,barInPass:FLOW.tb,
  cyc:FLOW.cyc,bars:FLOW.bars,reps:FLOW.reps,
  buildBars:FLOW.buildBars,themeBars:FLOW.themeBars,dropBars:FLOW.dropBars,
  pendingNext:FLOW.pendingNext,pendingBuild:FLOW.pendingBuild,
  hist:FLOW.hist.slice(-32),cycle:FLOW.cycle,
  playingFull:inStatement(barOf(T.step)),fullFrom:ARR.statementFrom,fullLen:ARR.statementLen,
  entered:[...ARR.entered],hq:HQ.on,layers:layers.filter(l=>l.live).length,
  themes:Object.keys(THEMES),prog:[...H.prog],
  mood:H.mood,progBar:THEME.progBar,auto:T.auto,
  harmony:[...THEME.prog],
  themeTrack:themeTrackView(),
  otherTracks:layers.filter(x=>x.thRole&&x.thRole!=='theme').map(x=>({L:x.L,p:x.preset,role:x.thRole})),
  freeLayersOK:layers.every(x=>(x.L===16||x.L===32)&&!x.thRole)}),
 gainView:()=>layers.filter(l=>l.live&&l.thRole&&!l.leaving).map(l=>{
  const g=l.vol*l.vol*1.1;
  return {role:l.thRole,preset:l.preset,base:g,out:themeGainOf(l,g),
   active:!!l.thActive,ramp:l.thEnterRamp??1};
 }),
 /* 测试钩子：从当前小节逐小节推进到 bar（必须逐小节，否则状态机会漏决策） */
 debugAdvance:bar=>{
  const from=Math.max(FLOW.bar<0?bar:FLOW.bar+1,0);
  for(let b=from;b<=bar;b++){
   T.step=b*BS;
   applyFlow(flowStep(b),b,Tone.now());
  }
  if(bar<from){T.step=bar*BS;applyFlow(flowStep(bar),bar,Tone.now())}
  return themeTrackView();
 },
 /* 测试钩子：模拟外部（情绪按钮 / ∞漫游 / 和弦槽）篡改 H，验证锁能纠正 */
 debugLock:sim=>{
  if(sim){H.mood=2;H.queued=5;H.prog=[0,1,2,3];H.startBar=-99}
  lockHarmony();
  return {mood:H.mood,queued:H.queued,prog:[...H.prog],startBar:H.startBar};
 },
 applyStyle,requestStyle,context:getStyleContext
};
/* ---- 高清模式：MSAA 作用到后处理链 / 干净泛光 / 512 光晕 ---- */
const HQ={on:false};
function glowCanvas(px){
 const c=document.createElement('canvas');c.width=c.height=px;
 const g=c.getContext('2d'),r=px/2,gr=g.createRadialGradient(r,r,0,r,r,r);
 gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');
 g.fillStyle=gr;g.fillRect(0,0,px,px);return c;
}
function rebuildComposer(){
 if(!GL)return;
 try{if(composer&&composer.dispose)composer.dispose();if(bloom&&bloom.dispose)bloom.dispose()}catch(_){}
 const pr=HQ.on?Math.min(devicePixelRatio,2):1;
 renderer.setPixelRatio(pr);
 const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:HQ.on?4:0});
 composer=new EffectComposer(renderer,rt);
 composer.addPass(new RenderPass(scene,camera));
 bloom=new UnrealBloomPass(new THREE.Vector2(1,1),HQ.on?.42:.7,HQ.on?.35:.45,HQ.on?.72:.16);
 composer.addPass(bloom);composer.addPass(new OutputPass());
 composer.setSize(innerWidth,innerHeight);
}
function setHQ(on){
 HQ.on=!!on;
 rebuildComposer();
 GLOW.image=glowCanvas(HQ.on?512:128);GLOW.needsUpdate=true;
 renderer.setSize(innerWidth,innerHeight);
 toast(HQ.on?'✦ 高清':'已回到原画质');
 updateThemeUI(barOf(T.step));
}
'''

UI_BIND = r'''
/* ---- P0.7 极简面板绑定 ---- */
(function bindThemePanel(){
 const panel=$('thPanel'),toggle=$('thToggle'),sel=$('thTheme');
 toggle.onclick=()=>{const c=panel.classList.toggle('th-collapsed');toggle.textContent=c?'展开':'收起'};
 Object.keys(THEMES).forEach(id=>sel.add(new Option(THEMES[id].name,id)));
 sel.value=THEME.theme;
 sel.onchange=e=>window.LR_THEME_API.setTheme(e.target.value);
 $('thModeBtn').onclick=()=>window.LR_THEME_API.setMode(!THEME.on);
 $('thSing').onclick=()=>window.LR_THEME_API.act('sing');
 $('thNext').onclick=()=>window.LR_THEME_API.act('next');
 $('thBuild').onclick=()=>window.LR_THEME_API.act('build');
 $('thStyle').addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();requestStyle($('thStyle').value);$('thStyle').value=''}
 });
 addEventListener('keydown',e=>{
  if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
  const k=e.key.toLowerCase();
  if(k==='t'){e.preventDefault();window.LR_THEME_API.surge()}
  else if(k==='h'){e.preventDefault();setHQ(!HQ.on)}
  else if(k==='m'){e.preventDefault();window.LR_THEME_API.nextTheme()}
  else if(k==='n'){e.preventDefault();window.LR_THEME_API.act('next')}
  else if(k==='b'){e.preventDefault();window.LR_THEME_API.act('build')}
 });
 updateThemeUI(0);
})();
'''


def replace_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        raise SystemExit(f'锚点不唯一/未找到: {label} (count={n})')
    return text.replace(old, new, 1)


def main():
    html = SRC.read_text(encoding='utf-8')

    html = replace_once(html, '</style>', PANEL_CSS + '\n</style>', 'CSS')
    html = replace_once(html, '<div id="tip"></div>', PANEL_HTML + '<div id="tip"></div>', 'PANEL_HTML')

    ms = list(re.finditer(r'(<script[^>]*>)(.*?)(</script>)', html, re.S))
    if len(ms) != 4:
        raise SystemExit(f'script 块数异常: {len(ms)}')
    app = ms[3].group(2)
    original_app = app

    # ---- 主旋律独立母线：绕开底鼓侧链 duckAt()，并让旋律更干 ----
    # 原件把 lead 和 bass/chord/arp/air 一起接到 A.duck，每次底鼓都会
    # setValueAtTime(1-.55*v) 把主旋律压掉一半以上；主题模式下单独走
    # A.melBus → A.bus，仍经过同一套滤波 / 压缩 / 限幅，只是不再被侧链压。
    app = replace_once(app,
                       'A.bus=new Tone.Gain(1);A.duck=new Tone.Gain(1);A.duck.connect(A.bus);',
                       'A.bus=new Tone.Gain(1);A.duck=new Tone.Gain(1);A.duck.connect(A.bus);'
                       'A.melBus=new Tone.Gain(1);A.melBus.connect(A.bus);', 'melBus init')
    app = replace_once(app,
                       "pan.connect(out);out.connect(['chord','arp','air','lead','bass'].includes(f)?A.duck:A.bus);",
                       "pan.connect(out);out.connect(f==='lead'&&THEME.on&&A.melBus?A.melBus:"
                       "(['chord','arp','air','lead','bass'].includes(f)?A.duck:A.bus));", 'lead bus')
    app = replace_once(app,
                       'if(REV[l.fi])out.connect(N(new Tone.Gain(REV[l.fi])).connect(A.revAmt));',
                       "if(REV[l.fi])out.connect(N(new Tone.Gain(f==='lead'&&THEME.on?"
                       "REV[l.fi]*.55:REV[l.fi])).connect(A.revAmt));", 'lead dry')

    # 主题核心 + 运行时插在 GEN 之后、makeLoop 之前
    app = replace_once(app,
                       'let UID=1;\nfunction makeLoop(fi,seed,vi){',
                       CORE + RUNTIME +
                       '\nlet UID=1;\nfunction makeLoop(fi,seed,vi){\n'
                       ' if(THEME.on)return deriveLoop(fi,seed,vi,.6,ARR.section,THEME.roleHint,ARR.cycle);',
                       'THEME_MODULE')

    # 主题增益注入原生 applyGains
    app = replace_once(app,
                       'const g=audible(l)?l.vol*l.vol*1.1:0;l.voice.out.gain.rampTo(g,ramp,at)',
                       'const g=audible(l)?l.vol*l.vol*1.1:0;'
                       'l.voice.out.gain.rampTo(themeGainOf(l,g),ramp,at)', 'applyGains duck')

    # 小节边界钩子
    app = replace_once(app, ' applyGains(landing?.008:.018,time);',
                       ' applyGains(landing?.008:.018,time);\n maybeTheme(time,bar);', 'maybeTheme')

    # ---- 步数网格：引擎原本写死「一小节 = 16 个十六分步」----
    # 主题模式引入了 2/4（8 步）、3/4 与 6/8（12 步）的谱面，但 tick 仍然是
    # s16=step%16、bar=step>>4、layer.start=bar*16。结果：
    #   · 旋律层的 start 少算一半（jingle 是 8 步一小节）→ 旋律从半中间开始、提前结束；
    #   · 和弦按 16 步换一次，而旋律 8/12 步就换小节 → 和声与旋律错位；
    #   · 伴奏 loop 的相位跟着 bar 走，和旋律的小节对不上。
    # 下面把这条链路全部改成按 BS 取。
    app = replace_once(app,
                       'const step=T.step,s16=step%16,bar=step>>4,sx=Tone.Time(\'16n\').toSeconds();',
                       'const step=T.step,s16=step%BS,bar=barOf(step),sx=Tone.Time(\'16n\').toSeconds();',
                       'tick grid')
    app = replace_once(app,
                       'if(T.build)playBuild(T.build,(bar-T.build.bar)*16+s16,time,c,sx);',
                       'if(T.build)playBuild(T.build,'
                       'Math.min(31,Math.floor(((bar-T.build.bar)*BS+s16)*32/(2*BS))),time,c,sx);',
                       'build grid')
    app = replace_once(app,
                       'if(landing){T.bridgeFill=T.build.fill;T.build=null;T.bridgeStart=bar*16}',
                       'if(landing){T.bridgeFill=T.build.fill;T.build=null;T.bridgeStart=bar*BS}',
                       'bridge start')
    app = replace_once(app,
                       'if(T.bridgeStart!==null&&bar*16-T.bridgeStart>=32){',
                       'if(T.bridgeStart!==null&&bar*BS-T.bridgeStart>=2*BS){',
                       'bridge end')
    app = replace_once(app,
                       'else fn(Tone.now(),T.step>>4)',
                       'else fn(Tone.now(),barOf(T.step))',
                       'queue grid')
    app = replace_once(app,
                       'queue((tm,bar)=>{l.live=true;l.start=bar*16;if(!T.playing)applyGains(.018,tm)});',
                       'queue((tm,bar)=>{l.live=true;l.start=bar*BS;if(!T.playing)applyGains(.018,tm)});',
                       'addLayer grid')
    app = replace_once(app,
                       'Object.assign(next,{vol:old.vol,oct:old.oct,muted:old.muted,solo:old.solo,live:true,start:bar*16});',
                       'Object.assign(next,{vol:old.vol,oct:old.oct,muted:old.muted,solo:old.solo,live:true,start:bar*BS});',
                       'swapLayer grid')
    app = replace_once(app,
                       'let bp=0;if(T.build&&A.ready)bp=Math.max(0,Math.min(1,(pos-T.build.bar*16)/32));',
                       'let bp=0;if(T.build&&A.ready)bp=Math.max(0,Math.min(1,(pos-T.build.bar*BS)/(2*BS)));',
                       'build progress')
    # 落点过门：32 步的 fill 表按 2 小节映射到当前拍号
    app = replace_once(app,
                       ' const k=step-T.bridgeStart;\n if(k<0||k>=32)return;',
                       ' const k=step-T.bridgeStart,span=2*BS,k32=Math.min(31,Math.floor(k*32/span));\n'
                       ' if(k<0||k>=span)return;',
                       'landing span')
    app = replace_once(app,
                       'const answer=fill.reply.find(([at])=>at===k);',
                       'const answer=fill.reply.find(([at])=>at===k32);',
                       'landing reply')
    app = replace_once(app,
                       'const grid=kick||fill.bridge.includes(k);',
                       'const grid=kick||fill.bridge.includes(k32);',
                       'landing grid')
    app = replace_once(app,
                       'fillNote(fill,time,chord,answer[1],.50*(1-k/40),sx*.8)',
                       'fillNote(fill,time,chord,answer[1],.50*(1-k/span*1.25),sx*.8)',
                       'landing vel')

    # 主题模式下界面上的和弦槽 / 情绪按钮仍可点，但渲染前把 H 纠正回来，
    # 用户不会真的把旋律配好的和声改乱（lockHarmony 是运行时的第二道锁）。
    app = replace_once(app,
                       'UI.harmony=()=>{const bar=T.step>>4,c=chordAt(Math.max(0,(T.playing?T.step-1:T.step)>>4)),'
                       'cur=((Math.max(0,(T.playing?T.step-1:T.step)>>4)-H.startBar)%H.prog.length+H.prog.length)%H.prog.length;',
                       "UI.harmony=()=>{if(THEME.on&&THEME.prog.length){"
                       "H.mood=0;H.queued=null;H.prog=[...THEME.prog];"
                       "H.startBar=THEME.progBar;}\n"
                       " const bar=barOf(T.step),last=barOf(Math.max(0,T.playing?T.step-1:T.step)),"
                       "c=chordAt(last),cur=((last-H.startBar)%H.prog.length+H.prog.length)%H.prog.length;",
                       'harmony UI guard')

    # 主旋律音高：tp 是相对主音固定音级，不跟和弦；自由模式仍走原路径
    # tp 走固定大调音阶（不用 sn() 的 mode()，否则用户切到小调 mood 会把
    # Jingle Bells 奏成自然小调）；仍随调号移调，但绝不与和弦根音绑定。
    app = replace_once(app,
                       '  play=(e,tm,c,i,sx)=>{let m=sn(c.d+e.rel,5)+12*l.oct;while(m>88)m-=12;while(m<60)m+=12;syn.triggerAttackRelease(midi(m),Math.max(.08,(e.len||2)*sx*.9),tm,e.v)}',
                       '  play=(e,tm,c,i,sx)=>{let m=(e.tp!==undefined?'
                       '60+md().key+[0,2,4,5,7,9,11][((e.tp%7)+7)%7]+12*Math.floor(e.tp/7)'
                       ':sn(c.d+e.rel,5))+12*l.oct;'
                       'while(m>88)m-=12;while(m<60)m+=12;'
                       'syn.triggerAttackRelease(midi(m),Math.max(.08,(e.len||2)*sx*.9),tm,e.v);'
                       'if(bell2)bell2.triggerAttackRelease(midi(m+12),.14,tm,e.v*.32)}',
                       'lead fixed pitch')

    # 圣诞音色扩展钩子：命中 XV[family][preset] 就用扩展合成器并提前 return。
    # 放在 poly 之后、第一个 if(f==='kick') 之前，所有分支都还走不到。
    app = replace_once(app,
                       'const poly=(o,e,vol=-8)=>{const s=new Tone.PolySynth(Tone.Synth,{oscillator:o,envelope:e});s.volume.value=vol;s.maxPolyphony=12;return s};',
                       'const poly=(o,e,vol=-8)=>{const s=new Tone.PolySynth(Tone.Synth,{oscillator:o,envelope:e});s.volume.value=vol;s.maxPolyphony=12;return s};\n'
                       " if(typeof XV!=='undefined'&&XV[f]&&XV[f][p]){const v=XV[f][p]({f,p,t,l,into,N,fm,poly,env,midi});\n"
                       '  return {out,play:v.play,dispose(at){out.gain.rampTo(0,.016,at);\n'
                       '   try{(v.syns||[]).forEach(s=>s.releaseAll?.(at+.016))}catch(_){}\n'
                       '   setTimeout(()=>nodes.forEach(n=>{try{n.dispose()}catch(_){}}),2500)}}}\n',
                       'XV hook')

    # 钢片琴主奏：FM 主音 + 高八度短铃叠层
    app = replace_once(app, 'let syn,play,body,lfo;const p=l.preset;',
                       'let syn,play,body,lfo,bell2;const p=l.preset;', 'bell2 decl')
    app = replace_once(app,
                       "  if(p==='bell'){syn=fm(1.2,3.01,10);syn.volume.value=-12}",
                       "  if(p==='carol'){syn=fm(.52,2.01,5);syn.volume.value=-2;"
                       "bell2=fm(.16,4.01,3);bell2.volume.value=-12;into(bell2)}\n"
                       "  else if(p==='bell'){syn=fm(1.2,3.01,10);syn.volume.value=-12}",
                       'carol preset')
    app = replace_once(app,
                       "  if(p==='flute'||p==='saw')into(syn,new Tone.Vibrato(5.2,.07));else into(syn);",
                       "  if(p==='flute'||p==='saw'||p==='carol')into(syn,new Tone.Vibrato(5.2,.07));else into(syn);",
                       'carol vibrato')

    # 雪橇铃：镲片走带通 + 多击
    app = replace_once(app,
                       " else if(f==='hat'){syn=new Tone.NoiseSynth({envelope:env(.001,.04,0,.02)});into(syn,new Tone.Filter({frequency:7200+t*2600,type:'highpass'}));",
                       " else if(f==='hat'){syn=new Tone.NoiseSynth({envelope:env(.001,.04,0,.02)});"
                       "into(syn,new Tone.Filter({frequency:p==='sleigh'?4600+t*1400:7200+t*2600,"
                       "type:p==='sleigh'?'bandpass':'highpass',Q:p==='sleigh'?1.4:1}));",
                       'sleigh preset')

    # 画质
    app = replace_once(app,
                       'if(GL){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));'
                       'bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.7,.45,.16);'
                       'composer.addPass(bloom);composer.addPass(new OutputPass())}',
                       'if(GL)rebuildComposer();', 'rebuildComposer')
    app = replace_once(app, 'IcosahedronGeometry(1,48)', 'IcosahedronGeometry(1,8)', 'core detail')
    app = replace_once(app,
                       'bloom.strength=.68+bp*.8+UI.space*.35;bloom.radius=.42+UI.space*.25;',
                       'const BQ=HQ.on?.55:1;bloom.strength=(.68+bp*.8+UI.space*.35)*BQ;'
                       'bloom.radius=(.42+UI.space*.25)*(HQ.on?.8:1);', 'bloom HQ')

    head, tail = app.rsplit('})();', 1)
    app = head + UI_BIND + '})();' + tail

    html = html[:ms[3].start(2)] + app + html[ms[3].end(2):]
    OUT.write_text(html, encoding='utf-8')
    WORK.mkdir(parents=True, exist_ok=True)
    (WORK / 'app-p08.js').write_text(app, encoding='utf-8')
    (WORK / 'app-original.js').write_text(original_app, encoding='utf-8')
    (WORK / 'theme-core.js').write_text(
        CORE + '\nif(typeof module!=="undefined")module.exports='
        '{THEMES,M,themeGenes,continuePhrase,deriveLoop,THEME,ARR,'
        'rolePresence,ROLE_OF,ROLE_LABEL,ROLES,DEF_SEC,XP,KITS,kitOf,XV,FULL_STEPS,'
        'inStatement,clamp01,harmonizeTheme,clashStats,HSCALE,hpc,hDegs,'
        'FLOW,FLOW_LABEL,CYCLE,DROP_BARS,cyclePlan,flowPos,flowRng,flowStep,flowReset,flowSec,'
        'flowPresence,pickVariant,thickenVariant,'
        'normalizeTheme,setThemeShape,THEME_BEATS,'
        'leadPresetOf,LEAD_ALT,BS,barOf,setBS,baseSteps,themeSteps};\n', encoding='utf-8')

    blocks = re.findall(r'<script[^>]*>(.*?)</script>', html, re.S)
    checks = {
        'script 块仍为 4': len(blocks) == 4,
        'Tone.js 块未改动': len(blocks[1]) == 349171,
        'Three.js 块未改动': len(blocks[2]) == 694953,
        '面板只留 7 个控件': all(f'id="{i}"' in html for i in
                          ['thPanel', 'thToggle', 'thTheme', 'thModeBtn',
                           'thSing', 'thNext', 'thBuild', 'thStyle', 'thStatus'])
                      and not any(f'id="{i}"' in html for i in
                          ['thMode', 'thAuto', 'thGain', 'thBase', 'thRotate', 'thWave',
                           'thPush', 'thCalm', 'thAddCont', 'thSurge', 'thHQ', 'thStyleGo',
                           'thTimeline', 'thWarn']),
        'UI 无版权/商用字样': '商用需授权' not in html and '非原曲转录' not in html
                       and '公有领域' not in html,
        'P0 外挂轨已移除': 'scheduleMotif' not in app and 'initMotifVoice' not in app
                       and 'mtPanel' not in html,
        'makeLoop 分支已注入': app.count('if(THEME.on)return deriveLoop') == 1,
        '主旋律音高固定不跟和弦、固定大调音阶': 'e.tp!==undefined?'
                       '60+md().key+[0,2,4,5,7,9,11]' in app
                       and 'c.d+e.rel' in app,
        '极简面板默认展开': '<aside id="thPanel" class="glass" aria-label="圣诞主题">' in html,
        '钢片琴 + 高八度铃叠层': "p==='carol'" in app and 'if(bell2)bell2.triggerAttackRelease' in app,
        '主旋律独立母线绕开底鼓侧链': 'A.melBus=new Tone.Gain(1);A.melBus.connect(A.bus);' in app
                       and "f==='lead'&&THEME.on&&A.melBus?A.melBus" in app,
        '钢片琴音量提升且尾音更长': 'syn=fm(.52,2.01,5);syn.volume.value=-2' in app
                       and 'bell2.volume.value=-12' in app,
        '主题增益高于伴奏且陈述段让路': 'o*=2.4+THEME.themeGain*1.2' in app
                       and 'o*=.62' in app and 'o*=.82' in app,
        '主旋律混响更干': "REV[l.fi]*.55" in app,
        '风格框可再抬/压主旋律': 'cmd.themeGain=1.3' in app and 'cmd.themeGain=.5' in app,
        '风格框映射到三个相位动作': "cmd.action='sing'" in app and "cmd.action='next'" in app
                       and "cmd.action='build'" in app,
        '增益快照可外部验证': 'gainView:()=>layers.filter(' in app,
        '雪橇铃带通多击': "p==='sleigh'?'bandpass'" in app and "r:3" in app,
        '11 首都带谱面形状（barSteps/bars/totalSteps）': all(
            re.search(r"\b%s:\{name:'[^']*',barSteps:\d+,bars:[\d.]+,totalSteps:\d+," % t, app)
            for t in THEME_KEYS),
        '主旋律轨长度 = 谱面总步数': 'const FULL=themeSteps()' in app
                       and 'THEME.fullStatement=true;THEME.fullSteps=FULL' in app,
        '完整窗口内不重算主题轨': "l.thRole==='theme'&&locked" in app,
        '没有固定段落表': 'const SECTIONS=[{id:\'build\'' not in app
                       and "id:'intro'" not in app and "id:'statement'" not in app
                       and "id:'develop'" not in app and "id:'breakdown'" not in app
                       and 'function onEnterSection(' not in app,
        '32 小节周期：主旋律 → drop → 推进': 'const CYCLE=32' in app
                       and 'const DROP_BARS=4' in app
                       and 'function cyclePlan(th){' in app
                       and 'function flowStep(bar){' in app
                       and 'function flowPresence(E,form){' in app
                       and 'function applyFlow(d,bar,time){' in app,
        '短曲唱两遍 / 长曲一遍': 'const reps=bars<=12?2:1' in app
                       and 'const cyc=Math.max(CYCLE,themeBars+dropBars+8)' in app,
        '窗口长度 = 遍数 × 谱面小节': 'ARR.statementLen=(THEME.bars||8)*FLOW.reps' in app
                       and 'wantLen=inTheme?FLOW.themeBars:0' in app,
        '谱面补齐到整偶数小节（窗口 ≡ 旋律层）': 'function normalizeTheme(th){' in app
                       and 'if(bars%2)bars+=1' in app
                       and 'totalSteps:bars*bs' in app
                       and 'function setThemeShape(th){' in app,
        '铺音符按窗口位置对齐（不掐头去尾）': 'const from=bar-(FLOW.tb||0);' in app
                       and 'l.start=from*BS' in app
                       and 'H.startBar=from;THEME.progBar=from' in app,
        '进入窗口强制从小节线开始': 'if(pos>0&&pos<FLOW.themeBars&&ARR.statementFrom!==bar-pos){' in app,
        '换曲 / 手动动作只落在小节线上': "queue(()=>switchTheme(id),'themeSwitch')" in app
                       and "queue((tm,b)=>flowAction(kind,b),'flowAct')" in app,
        '步数网格按 BS（不再写死 16 步）': 'const step=T.step,s16=step%BS,bar=barOf(step)' in app
                       and 'l.start=bar*BS;if(!T.playing)applyGains(.018,tm)' in app
                       and 'live:true,start:bar*BS' in app
                       and 'else fn(Tone.now(),barOf(T.step))' in app
                       and 's16=step%16,bar=step>>4' not in app,
        '伴奏 loop 从旋律段第 1 小节重新起相位': 'for(const l of layers)if(!l.leaving&&l.live)l.start=from*BS;' in app,
        '反拍按拍号生成（3/4、6/8、2/4）': 'const beats=THEME.beats||Math.max(2,Math.round(BS/4))' in app
                       and 'const THEME_BEATS={' in app,
        '能量变化率限幅（升 +.17 / 降 −.30）': 'Math.max(-.3,Math.min(.17,target-FLOW.E))' in app,
        '推进段能量线性爬升 / 旋律段拱形': 'target=inTheme' in app
                       and ':.2+.66*(FLOW.buildBars>1?bpos/(FLOW.buildBars-1):1)' in app,
        '窗口由 pos 幂等推导（不重立）': 'const wantFrom=inTheme?bar-tpos:-1' in app
                       and 'if(ARR.statementFrom!==wantFrom||ARR.statementLen!==wantLen){' in app,
        '第 2 遍配器推一点': 'function thickenVariant(R,base){' in app
                       and 'v.thicken=true' in app
                       and "v.label='第2遍 · '" in app
                       and 'FLOW.variant=rep===0?FLOW.baseVariant:thickenVariant(R,FLOW.baseVariant)' in app,
        '按遍重铺主题轨（窗口不动）': 'function startStatement(bar,variant,pass){' in app
                       and 'if(!pass){' in app
                       and 'startStatement(bar,d.variant,d.rep)' in app
                       and 'FLOW.paintedRep!==d.rep' in app,
        '卡农时续写声部也在窗口起点铺一次': "if(role!=='theme'&&!(role==='continuation'&&THEME.canon))continue" in app,
        '完整一遍绝不被掐断': "l.thRole==='theme'&&locked" in app
                       and 'const inStatement=b=>' in app
                       and 'function endStatement(){' in app,
        '卡农期间续写声部也锁定': "l.thRole==='continuation'&&locked&&THEME.canon" in app,
        '变体池存在且首遍原样': 'function pickVariant(R,first,avoid){' in app
                       and '非首周期不允许又抽到「原样」' in app
                       and '不与上一周期重复' in app
                       and "if(first)return {oct:0,lead:null,canon:false,tail:false,thicken:false,label:'原样'}" in app
                       and 'FLOW.baseVariant=pickVariant(R,cycle<=0,FLOW.prevVariant)' in app,
        '移八度有音域校验': 'function octFits(th,oct){' in app
                       and '(lo+12*oct>=60&&hi+12*oct<=88)?oct:0' in app,
        '换主奏音色只影响 lead': 'const leadPresetOf=f=>{' in app
                       and "if(f!=='lead'||!THEME.stmtLead||!THEME.fullStatement)return base" in app
                       and 'const LEAD_ALT={' in app,
        '卡农 = 延后 2 小节复述主题': "variation='卡农·延后2小节'" in app
                       and 'const s2=e.s+BASE' in app,
        '尾巴加花只在最后一小节': "variation='尾巴加花'" in app
                       and '===ARR.statementFrom+ARR.statementLen-1' in app,
        '对位加厚只在窗口内': "const pk=THEME.stmtThicken&&THEME.fullStatement?1:p" in app,
        '换曲与开启共用编排归零': 'function resetArrangement(bar){' in app
                       and app.count('resetArrangement(') >= 3
                       and 'flowReset(bar)' in app and 'endStatement();' in app,
        '换曲从周期原点起（直接唱主旋律）': "toast('✦ '+THEMES[id].name+' · 直接唱主旋律')" in app
                       and 'ARR.originBar=bar;ARR.cycleBase=0' in app,
        '所有换曲入口统一走 switchTheme': 'setTheme:id=>switchTheme(id)' in app
                       and 'switchTheme(ids[(ids.indexOf(THEME.theme)+1)%ids.length])' in app
                       and 'switchTheme(c.themeId)' in app,
        '四个相位动作': "act:k=>flowAction(k,barOf(T.step))" in app
                       and "if(kind==='sing'){" in app and "else if(kind==='next'||kind==='build'){" in app
                       and "else if(kind==='drop'){" in app,
        '手动动作绝不掐断主旋律': 'FLOW.pendingNext=true' in app and 'FLOW.pendingBuild=true' in app
                       and 'if((FLOW.pendingNext||FLOW.pendingBuild)&&wasS&&pos>=FLOW.themeBars){' in app,
        '不抽离（32 小节周期里没有 brk）': 'd.wantBrk' not in app and 'd.wantBuild' not in app
                       and 'T.brk=true' not in app,
        '状态行显示相位与能量': "const ph=FLOW.phase==='theme'" in app
                       and "' · 能量 '+Math.round(FLOW.E*100)+'%'" in app
                       and "FLOW.phase==='drop'\n  ?'drop '" in app
                       and "'推进 '+bpos+'/'+FLOW.buildBars" in app,
        '旋律驱动和声（硬写进行已删除）': 'function harmonizeTheme(' in app
                       and 'H.prog=[...THEME.prog]' in app
                       and 'H.prog=[0,3,4,0]' not in app
                       and 'THEME.prog=harmonizeTheme(n,BS)' in app,
        '和声与旋律窗口从第 1 小节对齐': 'H.startBar=from;THEME.progBar=from;' in app
                       and 'function startStatement(bar,variant,pass){' in app,
        '主题模式锁定调性（mood / 漫游 / UI 三道锁）': 'function lockHarmony(' in app
                       and 'lockHarmony();' in app
                       and 'if(THEME.on&&THEME.prog.length){H.mood=0;' in app
                       and 'auto:T.auto' in app and 'T.auto=false' in app
                       and "if(THEME.on)toast('主题模式固定大调" in app,
        '低音只取三和弦音': 'd:i%3' in app and "f==='bass'){o.d=ci(e.d??e.deg??0,0,2)" in app,
        '速度按套件走（不再是写死 112）': 'Tone.Transport.bpm.value=112' not in app
                       and 'const b=kitOf(id).bpm;Tone.Transport.bpm.value=b' in app,
        '每首曲子一套专属配器': 'const KITS={' in app and 'const kitOf=id=>KITS[id]||KITS.jingle' in app
                       and 'preset:leadPresetOf(f)' in app,
        '圣诞音色扩展钩子已注入 makeVoice': "XV[f]&&XV[f][p]" in app,
        '真雪橇铃（非带通噪声）': 'g1=fm(.09,3.51,9)' in app,
        'L 变化重建 voice 与 ring': 'function swapSteps(' in app and 'VIS.rings.get(l)' in app,
        'preset 变化也重建音色': 'l.preset=d.preset' in app
                       and 'l.L!==d.L||l.preset!==d.preset' in app,
        '补齐 lead/arp/perc 三条缺失声部': 'function ensureRoleLayers(' in app
                       and 'for(const fi of [7,6,3])' in app
                       and app.count('ensureRoleLayers(bar)') >= 2,
        '小节钩子在 applyGains 之后': app.find('maybeTheme(time,bar);')
                             > app.find('applyGains(landing?.008:.018,time);'),
        '画质钩子齐全': 'if(GL)rebuildComposer();' in app
                    and 'IcosahedronGeometry(1,8)' in app and 'samples:HQ.on?4:0' in app,
        'P1 接口已暴露': all(k in app for k in
                       ['window.LR_STYLE_HOOK', 'window.LR_THEME_DECIDE', 'window.LR_THEME_API']),
        '外部决策改用 action 而非 section': 'if(c&&c.action)flowAction(c.action,bar)' in app,
    }
    for k, v in checks.items():
        print(('  OK  ' if v else ' FAIL ') + k)
    if not all(checks.values()):
        raise SystemExit('静态自检未通过')
    print(f'\n输出: {OUT}  ({OUT.stat().st_size} bytes)')
    print(f'可读副本: {WORK / "app-p08.js"}')


if __name__ == '__main__':
    main()
