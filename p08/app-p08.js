
(()=>{
'use strict';
const {THREE,OrbitControls,EffectComposer,RenderPass,UnrealBloomPass,OutputPass}=window.LR3;

const $=id=>document.getElementById(id);
/* ================= 1. 乐理：调式 / 和弦 / 情绪 ================= */
const MODES={ion:[0,2,4,5,7,9,11],dor:[0,2,3,5,7,9,10],aeo:[0,2,3,5,7,8,10],lyd:[0,2,4,6,7,9,11],mix:[0,2,4,5,7,9,10],hmi:[0,2,3,5,7,8,11],phr:[0,1,3,5,7,8,10]};
const NOTE=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const MOODS=[
 {name:'窗边',key:5,mode:'ion',prog:[1,4,0,5],bpm:84,hue:.07},
 {name:'晴空',key:7,mode:'ion',prog:[0,4,5,3],bpm:104,hue:.13},
 {name:'午夜',key:9,mode:'aeo',prog:[0,5,2,6],bpm:92,hue:.68},
 {name:'漂浮',key:3,mode:'lyd',prog:[0,1,5,1],bpm:78,hue:.55},
 {name:'霓虹',key:2,mode:'dor',prog:[0,3,6,3],bpm:112,hue:.85},
 {name:'史诗',key:2,mode:'aeo',prog:[5,2,6,0],bpm:96,hue:.0},
 {name:'张力',key:4,mode:'hmi',prog:[0,5,3,4],bpm:100,hue:.95},
 {name:'暖阳',key:0,mode:'mix',prog:[0,6,3,0],bpm:96,hue:.1}
];
const H={mood:0,prog:[...MOODS[0].prog],queued:null,startBar:0};
const md=()=>MOODS[H.mood],mode=()=>MODES[md().mode];
// 度数 → MIDI（oct: 以 C(oct) 为基准）
const sn=(deg,oct)=>{const m=mode();return 12*(oct+1)+md().key+m[((deg%7)+7)%7]+12*Math.floor(deg/7)};
function chordAt(bar){const p=H.prog,d=p[((bar-H.startBar)%p.length+p.length)%p.length];return makeChord(d)}
function makeChord(d){
 const tones=[0,2,4,6,8].map(k=>d+k);
 const root=sn(d,3),ints=tones.slice(1,4).map(t=>(sn(t,3)-root+120)%12);
 const q={'4,7,11':'maj7','3,7,10':'m7','4,7,10':'7','3,6,10':'m7♭5','3,7,11':'mMaj7','4,8,11':'maj7♯5','3,6,9':'dim7'}[ints.join()]||'';
 const roman=['I','II','III','IV','V','VI','VII'][((d%7)+7)%7];
 return {d,tones,name:NOTE[(md().key+mode()[((d%7)+7)%7])%12]+q,roman:ints[0]===3?roman.toLowerCase():roman,minor:ints[0]===3};
}
const ct=(c,i,oct)=>sn(c.tones[i%4]+7*Math.floor(i/4),oct); // 第 i 个和弦音
/* ================= 2. 声部家族 & 无限生成器 ================= */
const FAM=[
 {id:'kick',name:'底鼓',en:'KICK',c:'#ff6a4d'},{id:'snare',name:'军鼓',en:'SNARE',c:'#ffa04a'},
 {id:'hat',name:'镲片',en:'HATS',c:'#ffe07a'},{id:'perc',name:'打击',en:'PERC',c:'#7fe0a0'},
 {id:'bass',name:'贝斯',en:'BASS',c:'#36d6c8'},{id:'chord',name:'和弦',en:'CHORDS',c:'#5ea2ff'},
 {id:'arp',name:'琶音',en:'ARP',c:'#9a82ff'},{id:'lead',name:'旋律',en:'LEAD',c:'#ff72cf'},
 {id:'air',name:'氛围',en:'AIR',c:'#cdd6ff'}];
const ADJ=['微光','雨夜','林间','日落','远岸','薄雾','微醺','旷野','清晨','深蓝','琥珀','霓虹','雪原','潮汐','星尘','回声','纸鸢','晚风','橘灯','青苔'];
function rng(s){let a=s>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const E=(k,n,rot=0)=>Array.from({length:n},(_,i)=>{const j=(i+n-rot)%n;return j===0||Math.floor(j*k/n)>Math.floor((j-1)*k/n)});
const S=(L,pos,f=()=>({v:1}))=>{const s=Array(L).fill(null);pos.forEach((p,i)=>s[p%L]=f(p,i));return s};
const B=(L,bools,f=()=>({v:1}))=>S(L,bools.map((b,i)=>b?i:-1).filter(i=>i>=0),f);
const pick=(R,a)=>a[Math.floor(R()*a.length)];
const GEN={
 kick:[
  {n:'四拍直行',g:R=>S(16,[0,4,8,12],p=>({v:p?.86:1}))},
  {n:'碎步布姆',g:R=>S(16,[0,7,10].concat(R()<.5?[14]:[]),p=>({v:p===7?.7:1}))},
  {n:'半速重拍',g:R=>S(16,[0,R()<.5?11:10],()=>({v:1}))},
  {n:'断续心跳',g:R=>S(16,[0,3,8,11],p=>({v:p%8?.7:1}))},
  {n:'星点欧几',g:R=>B(16,E(3+Math.floor(R()*3),16),p=>({v:p?.8:1}))}],
 snare:[
  {n:'正拍拍手',g:R=>S(16,[4,12]),p:'clap'},
  {n:'鬼音小军',g:R=>{const s=S(16,[4,12]);[2,7,9,14,15].forEach(p=>{if(R()<.45)s[p]={v:.22}});return s},p:'snare'},
  {n:'半速回响',g:R=>S(16,[8]),p:'snare'},
  {n:'切分掌声',g:R=>S(16,[4,10,12],p=>({v:p===10?.55:1})),p:'clap'},
  {n:'滚奏收尾',g:R=>S(32,[4,12,20,28,29,30,31],(p,i)=>({v:i>3?.35+.15*(i-3):1})),p:'snare'}],
 hat:[
  {n:'八分细雨',g:R=>B(16,E(8,16),p=>({v:p%4?.5:.9,len:1}))},
  {n:'十六流沙',g:R=>B(16,E(16,16),p=>({v:[.9,.35,.6,.35][p%4],len:1}))},
  {n:'反拍开镲',g:R=>S(16,[2,6,10,14],()=>({v:.8,len:2,open:1}))},
  {n:'陷阱连击',g:R=>{const s=B(16,E(8,16),p=>({v:p%4?.55:.85,len:1}));for(let k=0;k<2;k++){const p=pick(R,[3,5,7,11,13,15]);s[p]={v:.6,len:1,r:pick(R,[2,3])}}return s}},
  {n:'欧几里得沙',g:R=>B(16,E(5+Math.floor(R()*6),16,Math.floor(R()*3)),p=>({v:.45+R()*.4,len:1}))}],
 perc:[
  {n:'沙锤摇摆',g:R=>B(16,E(11,16),p=>({v:p%2?.4:.75})),p:'shaker'},
  {n:'木鱼应答',g:R=>B(16,E(5,16,1+Math.floor(R()*3)),()=>({v:.8,d:Math.floor(R()*3)})),p:'wood'},
  {n:'手鼓对话',g:R=>B(16,E(7,16),()=>({v:.6+R()*.4,d:Math.floor(R()*3)})),p:'conga'},
  {n:'边击暗号',g:R=>S(16,[3,6,11,14].filter(()=>R()<.85)),p:'rim'},
  {n:'铃点漫步',g:R=>B(32,E(5,32,Math.floor(R()*4)),()=>({v:.6,d:Math.floor(R()*4)})),p:'bell'}],
 bass:[
  {n:'低音长线',g:R=>S(16,R()<.5?[0,14]:[0],p=>({v:1,len:p?2:14,d:p?2:0})),p:'sub'},
  {n:'八度跳进',g:R=>B(16,E(8,16),p=>({v:p%4?.7:1,len:1,d:p%4?4:0})),p:'saw'},
  {n:'切分低语',g:R=>S(16,[0,3,6,10,12].filter((p,i)=>i<3||R()<.7),(p,i)=>({v:i?.8:1,len:2,d:[0,0,2,0,4][i]})),p:'square'},
  {n:'行走低音',g:R=>S(16,[0,4,8,12],(p,i)=>({v:.9,len:3,d:[0,1,2,R()<.5?1:3][i]})),p:'fm'},
  {n:'反拍脉冲',g:R=>S(16,[2,6,10,14],()=>({v:.9,len:1,d:0})),p:'saw'},
  {n:'滚动十六',g:R=>B(16,E(16,16),p=>({v:p%4?.55:1,len:1,d:p%8===6&&R()<.6?4:0})),p:'square'}],
 chord:[
  {n:'长音铺底',g:R=>S(16,[0],()=>({v:.9,len:16})),p:'pad'},
  {n:'反拍切音',g:R=>S(16,[2,6,10,14],()=>({v:.8,len:1})),p:'stab'},
  {n:'切分电钢',g:R=>S(16,[0,3,6,10].filter((p,i)=>!i||R()<.8),()=>({v:.85,len:2})),p:'keys'},
  {n:'半程换色',g:R=>S(16,[0,8],p=>({v:p?.7:.9,len:7,inv:p?1:0})),p:'glass'},
  {n:'泵感八分',g:R=>B(16,E(8,16),p=>({v:p%4?.5:.85,len:1})),p:'pad'}],
 arp:[
  {n:'银线十六',g:R=>B(16,E(16,16),p=>({v:p%4?.6:.9})),p:'pluck'},
  {n:'八分阶梯',g:R=>B(16,E(8,16),()=>({v:.8})),p:'bell'},
  {n:'附点回声',g:R=>S(16,[0,3,6,9,12],()=>({v:.85})),p:'pluck'},
  {n:'跳跃欧几',g:R=>B(16,E(9+Math.floor(R()*3),16),()=>({v:.75})),p:'chip'},
  {n:'玻璃雨点',g:R=>B(32,E(13,32,Math.floor(R()*5)),()=>({v:.5+R()*.4})),p:'glass'}],
 lead:[
  {n:'钢琴心事',g:R=>motif(R,.32),p:'piano'},{n:'玻璃钟琴',g:R=>motif(R,.26),p:'bell'},
  {n:'方波旅人',g:R=>motif(R,.4),p:'square'},{n:'长笛薄雾',g:R=>motif(R,.2),p:'flute'},
  {n:'合成号角',g:R=>motif(R,.3),p:'saw'}],
 air:[
  {n:'低频暖流',g:R=>S(32,[0],()=>({v:.8,len:32})),p:'drone'},
  {n:'星屑闪烁',g:R=>{const s=Array(32).fill(null);for(let p=0;p<32;p++)if(R()<.17)s[p]={v:.3+R()*.5,d:Math.floor(R()*5)};s[0]=s[0]||{v:.6,d:2};return s},p:'sparkle'},
  {n:'唱片底噪',g:R=>{const s=Array(16).fill(null);for(let p=0;p<16;p++)if(R()<.55)s[p]={v:.25+R()*.5,r:R()<.3?2:1};return s},p:'crackle'},
  {n:'潮汐涌起',g:R=>S(32,[0],()=>({v:.8,len:31})),p:'swell'},
  {n:'风声穿堂',g:R=>S(32,[0],()=>({v:.8,len:32})),p:'wind'}]
};
// 旋律动机：强拍落和弦音，弱拍随机游走，2 小节呼吸
function motif(R,dens){
 const s=Array(32).fill(null);let rel=pick(R,[0,2,4]);let last=-1;
 for(let p=0;p<32;p++){
  const strong=p%8===0,mid=p%4===0;
  const pr=strong?.85:mid?dens+.25:p%2===0?dens:dens*.35;
  if(p>=28&&p!==28)continue; // 句尾留白
  if(R()<pr){
   rel+=pick(R,[-2,-1,-1,1,1,2,0]);rel=Math.max(-2,Math.min(9,rel));
   if(strong){const c=[0,2,4,7];rel=c.reduce((a,b)=>Math.abs(b-rel)<Math.abs(a-rel)?b:a)}
   s[p]={v:strong?1:.65+R()*.3,rel};if(last>=0)s[last].len=Math.min(6,p-last);last=p;
  }
 }
 if(last>=0)s[last].len=Math.max(4,32-last);return s;
}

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
 jingle:{name:'Jingle Bells',barSteps:8,bars:16,totalSteps:128,events:M([
  [0,2,2,0.92],
  [2,2,2,0.86],
  [4,2,4,0.92],
  [8,2,2,0.92],
  [10,2,2,0.86],
  [12,2,4,0.92],
  [16,2,2,0.92],
  [18,4,2,0.86],
  [20,0,3,0.92],
  [23,1,1,0.86],
  [24,2,8,0.92],
  [32,3,2,0.92],
  [34,3,2,0.86],
  [36,3,3,0.92],
  [39,3,1,0.86],
  [40,3,2,0.92],
  [42,2,2,0.86],
  [44,2,2,0.92],
  [46,2,1,0.86],
  [47,2,1,0.86],
  [48,2,2,0.92],
  [50,1,2,0.86],
  [52,1,2,0.92],
  [54,2,2,0.86],
  [56,1,4,0.92],
  [60,4,4,0.92],
  [64,2,2,0.92],
  [66,2,2,0.86],
  [68,2,4,0.92],
  [72,2,2,0.92],
  [74,2,2,0.86],
  [76,2,4,0.92],
  [80,2,2,0.92],
  [82,4,2,0.86],
  [84,0,3,0.92],
  [87,1,1,0.86],
  [88,2,8,0.92],
  [96,3,2,0.92],
  [98,3,2,0.86],
  [100,3,3,0.92],
  [103,3,1,0.86],
  [104,3,2,0.92],
  [106,2,2,0.86],
  [108,2,2,0.92],
  [110,2,1,0.86],
  [111,2,1,0.86],
  [112,4,2,0.92],
  [114,4,2,0.86],
  [116,3,2,0.92],
  [118,1,2,0.86],
  [120,0,8,0.92]])},
 deck:{name:'Deck the Halls',barSteps:16,bars:15.75,totalSteps:252,events:M([
  [0,4,6,0.92],
  [6,3,2,0.86],
  [8,2,4,0.92],
  [12,1,4,0.92],
  [16,0,4,0.92],
  [20,1,4,0.92],
  [24,2,4,0.92],
  [28,0,4,0.92],
  [32,1,2,0.92],
  [34,2,2,0.86],
  [36,3,2,0.92],
  [38,1,2,0.86],
  [40,2,6,0.92],
  [46,1,2,0.86],
  [48,0,4,0.92],
  [52,-1,4,0.92],
  [56,0,8,0.92],
  [64,4,6,0.92],
  [70,3,2,0.86],
  [72,2,4,0.92],
  [76,1,4,0.92],
  [80,0,4,0.92],
  [84,1,4,0.92],
  [88,2,4,0.92],
  [92,0,4,0.92],
  [96,1,2,0.92],
  [98,2,2,0.86],
  [100,3,2,0.92],
  [102,1,2,0.86],
  [104,2,6,0.92],
  [110,1,2,0.86],
  [112,0,4,0.92],
  [116,-1,4,0.92],
  [120,0,8,0.92],
  [128,1,6,0.92],
  [134,2,2,0.86],
  [136,3,4,0.92],
  [140,1,4,0.92],
  [144,2,6,0.92],
  [150,3,2,0.86],
  [152,4,4,0.92],
  [156,1,4,0.92],
  [160,2,2,0.92],
  [162,3,2,0.86],
  [164,4,4,0.92],
  [168,5,2,0.92],
  [170,6,2,0.86],
  [172,7,4,0.92],
  [176,6,4,0.92],
  [180,5,4,0.92],
  [184,4,8,0.92],
  [192,4,6,0.92],
  [198,3,2,0.86],
  [200,2,4,0.92],
  [204,1,4,0.92],
  [208,0,4,0.92],
  [212,1,4,0.92],
  [216,2,4,0.92],
  [220,0,4,0.92],
  [224,5,4,0.92],
  [228,4,6,0.92],
  [234,3,2,0.86],
  [236,2,4,0.92],
  [240,1,4,0.92],
  [244,0,8,0.92]])},
 silent:{name:'Silent Night',barSteps:12,bars:12,totalSteps:144,events:M([
  [0,4,3,0.92],
  [3,5,1,0.86],
  [4,4,2,0.92],
  [6,2,6,0.86],
  [12,4,3,0.92],
  [15,5,1,0.86],
  [16,4,2,0.92],
  [18,2,6,0.86],
  [24,8,4,0.92],
  [28,8,2,0.92],
  [30,6,6,0.86],
  [36,7,4,0.92],
  [40,7,2,0.92],
  [42,4,6,0.86],
  [48,5,4,0.92],
  [52,5,2,0.92],
  [54,7,3,0.86],
  [57,6,1,0.86],
  [58,5,2,0.86],
  [60,4,3,0.92],
  [63,5,1,0.86],
  [64,4,2,0.92],
  [66,2,6,0.86],
  [72,5,4,0.92],
  [76,5,2,0.92],
  [78,7,3,0.86],
  [81,6,1,0.86],
  [82,5,2,0.86],
  [84,4,3,0.92],
  [87,5,1,0.86],
  [88,4,2,0.92],
  [90,2,6,0.86],
  [96,6,4,0.92],
  [100,6,2,0.92],
  [102,8,3,0.86],
  [105,7,1,0.86],
  [106,6,2,0.86],
  [108,7,6,0.92],
  [114,9,6,0.86],
  [120,7,3,0.92],
  [123,4,1,0.86],
  [124,2,2,0.92],
  [126,4,3,0.86],
  [129,3,1,0.86],
  [130,1,2,0.86],
  [132,0,6,0.92],
  [138,0,4,0.86]])},
 wish:{name:'We Wish You a Merry Christmas',barSteps:12,bars:16,totalSteps:192,events:M([
  [0,4,4,0.92],
  [4,7,4,0.92],
  [8,7,2,0.92],
  [10,8,2,0.86],
  [12,7,2,0.92],
  [14,6,2,0.86],
  [16,5,4,0.92],
  [20,5,4,0.92],
  [24,5,4,0.92],
  [28,8,4,0.92],
  [32,8,2,0.92],
  [34,9,2,0.86],
  [36,8,2,0.92],
  [38,7,2,0.86],
  [40,6,4,0.92],
  [44,4,4,0.92],
  [48,4,4,0.92],
  [52,9,4,0.92],
  [56,9,2,0.92],
  [58,10,2,0.86],
  [60,9,2,0.92],
  [62,8,2,0.86],
  [64,7,4,0.92],
  [68,5,4,0.92],
  [72,4,2,0.92],
  [74,4,2,0.86],
  [76,5,4,0.92],
  [80,8,4,0.92],
  [84,6,4,0.92],
  [88,7,8,0.92],
  [96,4,4,0.92],
  [100,7,4,0.92],
  [104,7,4,0.92],
  [108,7,4,0.92],
  [112,6,8,0.92],
  [120,6,4,0.92],
  [124,7,4,0.92],
  [128,6,4,0.92],
  [132,5,4,0.92],
  [136,4,8,0.92],
  [144,8,4,0.92],
  [148,9,4,0.92],
  [152,8,2,0.92],
  [154,8,2,0.86],
  [156,7,2,0.92],
  [158,7,2,0.86],
  [160,11,4,0.92],
  [164,9,4,0.92],
  [168,4,2,0.92],
  [170,4,2,0.86],
  [172,5,4,0.92],
  [176,8,4,0.92],
  [180,6,4,0.92],
  [184,7,8,0.92]])},
 holy:{name:'O Holy Night',barSteps:16,bars:25.8125,totalSteps:413,events:M([
  [0,2,4,0.92],
  [4,2,3,0.92],
  [7,2,1,0.86],
  [8,4,7,0.92],
  [15,4,1,0.86],
  [16,5,3,0.92],
  [19,5,1,0.86],
  [20,3,3,0.92],
  [23,5,1,0.86],
  [24,7,8,0.92],
  [32,4,3,0.92],
  [35,4,1,0.86],
  [36,2,3,0.92],
  [39,1,1,0.86],
  [40,0,4,0.92],
  [44,2,3,0.92],
  [47,3,1,0.86],
  [48,3,4,0.92],
  [52,3,3,0.92],
  [55,1,1,0.86],
  [56,0,8,0.92],
  [80,2,6,0.92],
  [86,3,1,0.86],
  [87,4,4,0.86],
  [91,4,3,0.86],
  [94,4,4,0.86],
  [98,5,1,0.86],
  [99,3,3,0.86],
  [102,5,1,0.86],
  [103,7,8,0.86],
  [111,4,3,0.86],
  [114,4,1,0.86],
  [115,3,3,0.86],
  [118,2,1,0.86],
  [119,6,4,0.86],
  [123,4,3,0.86],
  [126,5,1,0.86],
  [127,6,4,0.86],
  [131,7,3,0.86],
  [134,6,1,0.86],
  [135,2,8,0.86],
  [150,4,1,0.86],
  [151,4,4,0.86],
  [155,5,4,0.86],
  [159,1,4,0.86],
  [163,4,4,0.86],
  [167,5,3,0.86],
  [170,4,1,0.86],
  [171,7,3,0.86],
  [174,2,1,0.86],
  [175,5,4,0.86],
  [179,4,3,0.86],
  [182,4,1,0.86],
  [183,4,4,0.86],
  [187,5,4,0.86],
  [191,1,4,0.86],
  [195,4,4,0.86],
  [199,5,3,0.86],
  [202,4,1,0.86],
  [203,7,3,0.86],
  [206,2,1,0.86],
  [207,4,6,0.86],
  [215,7,12,0.86],
  [227,6,3,0.86],
  [230,5,1,0.86],
  [231,6,12,0.86],
  [246,6,1,0.86],
  [247,8,11,0.86],
  [258,5,6,0.86],
  [264,5,1,0.92],
  [265,7,8,0.86],
  [273,7,4,0.86],
  [280,7,1,0.92],
  [281,9,8,0.86],
  [289,8,6,0.86],
  [295,4,2,0.86],
  [297,7,12,0.86],
  [309,6,3,0.86],
  [312,5,1,0.92],
  [313,4,11,0.86],
  [324,4,1,0.92],
  [325,5,3,0.86],
  [328,4,1,0.92],
  [329,4,12,0.86],
  [344,7,1,0.92],
  [345,8,12,0.86],
  [357,8,4,0.86],
  [361,9,8,0.86],
  [369,9,12,0.86],
  [381,7,8,0.86],
  [389,6,3,0.86],
  [392,6,1,0.92],
  [393,7,3,0.86],
  [396,8,1,0.92],
  [397,7,12,0.86]])},
 joy:{name:'Joy to the World',barSteps:8,bars:19,totalSteps:152,events:M([
  [0,7,4,0.92],
  [4,6,3,0.92],
  [7,5,1,0.86],
  [8,4,6,0.92],
  [14,3,2,0.86],
  [16,2,4,0.92],
  [20,1,4,0.92],
  [24,0,6,0.92],
  [30,4,2,0.86],
  [32,5,6,0.92],
  [38,5,2,0.86],
  [40,6,6,0.92],
  [46,6,2,0.86],
  [48,7,6,0.92],
  [54,7,2,0.86],
  [56,7,2,0.92],
  [58,6,2,0.86],
  [60,5,2,0.92],
  [62,4,2,0.86],
  [64,4,3,0.92],
  [67,3,1,0.86],
  [68,4,2,0.92],
  [70,7,2,0.86],
  [72,7,2,0.92],
  [74,6,2,0.86],
  [76,5,2,0.92],
  [78,4,2,0.86],
  [80,4,3,0.92],
  [83,3,1,0.86],
  [84,2,2,0.92],
  [86,2,2,0.86],
  [88,2,2,0.92],
  [90,2,2,0.86],
  [92,2,2,0.92],
  [94,2,1,0.86],
  [95,3,1,0.86],
  [96,4,6,0.92],
  [102,3,1,0.86],
  [103,2,1,0.86],
  [104,1,2,0.92],
  [106,1,2,0.86],
  [108,1,2,0.92],
  [110,1,1,0.86],
  [111,2,1,0.86],
  [112,3,6,0.92],
  [118,2,1,0.86],
  [119,1,1,0.86],
  [120,0,2,0.92],
  [122,7,4,0.86],
  [126,5,2,0.86],
  [128,4,3,0.92],
  [131,3,1,0.86],
  [132,2,2,0.92],
  [134,3,2,0.86],
  [136,2,4,0.92],
  [140,1,4,0.92],
  [144,0,8,0.92]])},
 noel:{name:'The First Noel',barSteps:12,bars:24,totalSteps:288,events:M([
  [0,2,2,0.92],
  [2,1,2,0.86],
  [4,0,6,0.92],
  [10,1,2,0.86],
  [12,2,2,0.92],
  [14,3,2,0.86],
  [16,4,8,0.92],
  [24,5,2,0.92],
  [26,6,2,0.86],
  [28,7,4,0.92],
  [32,6,4,0.92],
  [36,5,4,0.92],
  [40,4,8,0.92],
  [48,5,2,0.92],
  [50,6,2,0.86],
  [52,7,4,0.92],
  [56,6,4,0.92],
  [60,5,4,0.92],
  [64,4,4,0.92],
  [68,5,4,0.92],
  [72,6,4,0.92],
  [76,7,4,0.92],
  [80,4,4,0.92],
  [84,3,4,0.92],
  [88,2,8,0.92],
  [96,2,2,0.92],
  [98,1,2,0.86],
  [100,0,6,0.92],
  [106,1,2,0.86],
  [108,2,2,0.92],
  [110,3,2,0.86],
  [112,4,8,0.92],
  [120,5,2,0.92],
  [122,6,2,0.86],
  [124,7,4,0.92],
  [128,6,4,0.92],
  [132,5,4,0.92],
  [136,4,8,0.92],
  [144,5,2,0.92],
  [146,6,2,0.86],
  [148,7,4,0.92],
  [152,6,4,0.92],
  [156,5,4,0.92],
  [160,4,4,0.92],
  [164,5,4,0.92],
  [168,6,4,0.92],
  [172,7,4,0.92],
  [176,4,4,0.92],
  [180,3,4,0.92],
  [184,2,8,0.92],
  [192,2,2,0.92],
  [194,1,2,0.86],
  [196,0,6,0.92],
  [202,1,2,0.86],
  [204,2,2,0.92],
  [206,3,2,0.86],
  [208,4,8,0.92],
  [216,7,2,0.92],
  [218,6,2,0.86],
  [220,5,8,0.92],
  [228,5,4,0.92],
  [232,4,8,0.92],
  [240,4,4,0.92],
  [244,7,4,0.92],
  [248,6,4,0.92],
  [252,5,4,0.92],
  [256,4,4,0.92],
  [260,5,4,0.92],
  [264,6,4,0.92],
  [268,7,4,0.92],
  [272,4,4,0.92],
  [276,3,4,0.92],
  [280,2,8,0.92]])},
 /* 以下四首是「风格匹配」的原创旋律：只取原曲可观察的调 / 速度 / 拍号 /
    律动型 / 配器，旋律重新写，不复制受保护的词曲作品。 */
 last:{name:'Last Christmas 风格（原创旋律）',barSteps:16,bars:8,totalSteps:128,events:M([
  
  [0,4,2,.88],[2,4,2,.80],[4,2,2,.84],[6,4,4,.88],[10,5,2,.80],[12,4,4,.86],
  [16,2,2,.82],[18,1,2,.78],[20,0,4,.84],[24,1,2,.80],[26,2,2,.82],[28,4,4,.88],
  [32,4,2,.88],[34,4,2,.80],[36,5,2,.84],[38,7,4,.90],[42,6,2,.82],[44,5,4,.86],
  [48,4,2,.82],[50,2,2,.78],[52,1,4,.84],[56,2,2,.80],[58,1,2,.80],[60,0,4,.88],
  [64,7,2,.90],[66,7,2,.82],[68,6,2,.84],[70,4,4,.88],[74,5,2,.82],[76,7,4,.90],
  [80,6,2,.84],[82,5,2,.80],[84,4,4,.86],[88,2,2,.80],[90,4,2,.84],[92,5,4,.88],
  [96,7,2,.90],[98,6,2,.82],[100,5,2,.84],[102,4,4,.88],[106,2,2,.80],[108,1,4,.84],
  [112,2,2,.84],[114,1,2,.80],[116,0,4,.88],[120,4,4,.86],[124,0,4,.94]])},
 alliwant:{name:'All I Want 风格（原创旋律）',barSteps:16,bars:8,totalSteps:128,events:M([
  
  [0,0,2,.90],[2,2,2,.82],[4,4,2,.86],[6,2,1,.78],[7,4,1,.80],[8,5,2,.86],[10,4,2,.80],[12,2,4,.88],
  [16,1,2,.80],[18,2,2,.82],[20,4,2,.86],[22,5,2,.84],[24,7,4,.90],[28,5,2,.80],[30,4,2,.82],
  [32,0,2,.90],[34,2,2,.82],[36,4,2,.86],[38,2,1,.78],[39,4,1,.80],[40,5,2,.86],[42,7,2,.88],[44,5,4,.88],
  [48,4,2,.82],[50,2,2,.80],[52,1,2,.78],[54,0,4,.86],[58,1,2,.80],[60,2,4,.88],
  [64,4,2,.88],[66,5,2,.84],[68,7,2,.90],[70,5,1,.80],[71,7,1,.82],[72,8,4,.92],[76,7,2,.84],[78,5,2,.82],
  [80,4,2,.84],[82,5,2,.82],[84,7,4,.90],[88,5,2,.82],[90,4,2,.80],[92,2,4,.86],
  [96,0,2,.88],[98,2,2,.82],[100,4,2,.86],[102,5,2,.84],[104,7,2,.90],[106,5,2,.82],[108,4,2,.80],[110,2,4,.86],
  [112,1,2,.80],[114,2,2,.82],[116,4,2,.86],[118,2,2,.80],[120,1,2,.78],[122,2,2,.82],[124,0,4,.94]])},
 snow:{name:'Let It Snow 风格（原创旋律）',barSteps:16,bars:8,totalSteps:128,events:M([
  
  [0,2,4,.86],[4,4,2,.82],[6,5,2,.84],[8,4,4,.86],[12,2,2,.80],[14,1,2,.78],
  [16,0,6,.86],[22,1,2,.80],[24,2,4,.84],[28,4,4,.88],
  [32,5,4,.86],[36,4,2,.82],[38,2,2,.80],[40,4,4,.86],[44,5,2,.84],[46,7,2,.88],
  [48,5,6,.88],[54,4,2,.82],[56,2,8,.86],
  [64,7,4,.90],[68,6,2,.84],[70,5,2,.84],[72,4,4,.88],[76,2,2,.82],[78,4,2,.84],
  [80,5,6,.88],[86,4,2,.82],[88,2,4,.86],[92,1,4,.80],
  [96,2,4,.84],[100,4,2,.82],[102,5,2,.84],[104,7,4,.90],[108,5,2,.84],[110,4,2,.82],
  [112,2,2,.82],[114,1,2,.80],[116,2,2,.84],[118,4,2,.86],[120,1,4,.80],[124,0,4,.94]])},
 /* 稀疏 R&B 圣诞：留白多、长音、弱起进入 */
 santa:{name:'Santa Tell Me 风格（原创旋律）',barSteps:16,bars:8,totalSteps:128,events:M([
  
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

let UID=1;
function makeLoop(fi,seed,vi){
 if(THEME.on)return deriveLoop(fi,seed,vi,.6,ARR.section,THEME.roleHint,ARR.cycle);
 const R=rng(seed*7919+fi*104729),vars=GEN[FAM[fi].id];
 // Variant selection has its own stream; an explicit variant reconstructs the same content.
 const variantRng=rng(seed*7919+fi*104729);
 vi=vi??Math.floor(variantRng()*vars.length);const v=vars[vi%vars.length];
 const steps=v.g(R);
 return {id:UID++,fi,seed,vi:vi%vars.length,name:v.n,adj:ADJ[seed%ADJ.length],steps,L:steps.length,preset:v.p||FAM[fi].id,
  tags:{family:FAM[fi].id,pattern:v.n,preset:v.p||FAM[fi].id,bars:steps.length/16,
   hitsPerBar:steps.filter(Boolean).length*16/steps.length,
   strikesPerBar:steps.reduce((n,e)=>n+(e?(e.r||1):0),0)*16/steps.length,
   onDownbeat:!!steps[0]},generatorVersion:1,
  tone:R(),dir:pick(R,['up','down','updown','rand']),oct:0,vol:[.9,.7,.5,.55,.8,.55,.5,.55,.6][fi],muted:false,solo:false,flash:new Float32Array(steps.length)};
}

/* ================= 3. 音频引擎 ================= */
const A={ready:false};const T={step:0,ops:new Map(),playing:false,brk:false,pendingBreak:null,build:null,bridgeStart:null,deferredBpm:null,auto:false,lastAutoBar:-1};
let layers=[];
const REV=[0,.12,.04,.2,0,.32,.3,.32,.55],DLY=[0,0,.04,.1,0,.06,.32,.22,.25];
function initAudio(){
 Tone.context.lookAhead=.06;
 A.bus=new Tone.Gain(1);A.duck=new Tone.Gain(1);A.duck.connect(A.bus);A.melBus=new Tone.Gain(1);A.melBus.connect(A.bus);
 A.lp=new Tone.Filter({frequency:20000,type:'lowpass',rolloff:-24,Q:.8});A.hp=new Tone.Filter({frequency:20,type:'highpass',rolloff:-24,Q:.8});
 A.comp=new Tone.Compressor(-18,3);A.master=new Tone.Gain(.85);A.lim=new Tone.Limiter(-1);
 A.bus.chain(A.lp,A.hp,A.comp,A.master,A.lim,Tone.Destination);
 A.rev=new Tone.Reverb({decay:4.8,preDelay:.03,wet:1});A.revSend=new Tone.Gain(1);A.revSend.chain(A.rev,A.lp);
 A.dly=new Tone.PingPongDelay({delayTime:'8n.',feedback:.36,wet:1});A.dlySend=new Tone.Gain(1);A.dlySend.chain(A.dly,A.lp);
 A.revAmt=new Tone.Gain(.9);A.dlyAmt=new Tone.Gain(.8);A.revAmt.connect(A.revSend);A.dlyAmt.connect(A.dlySend);
 A.fft=new Tone.Analyser('fft',64);A.master.connect(A.fft);
 A.rN=new Tone.Noise('pink').start();A.rF=new Tone.Filter({frequency:300,type:'bandpass',Q:3});A.rG=new Tone.Gain(0);A.rN.chain(A.rF,A.rG,A.comp);A.rG.connect(A.revSend);
 A.roll=new Tone.NoiseSynth({envelope:{attack:.001,decay:.1,sustain:0}});A.rollF=new Tone.Filter({frequency:1900,type:'bandpass',Q:1});A.roll.chain(A.rollF,new Tone.Gain(.5),A.comp);
 A.tom=new Tone.MembraneSynth({pitchDecay:.035,octaves:1.7,envelope:{attack:.003,decay:.22,sustain:0,release:.07},volume:-9}).connect(A.bus);
 A.keys=new Tone.FMSynth({harmonicity:2,modulationIndex:2.5,envelope:{attack:.004,decay:.21,sustain:.08,release:.18},volume:-14}).connect(A.bus);
 A.rim=new Tone.Synth({oscillator:{type:'triangle'},envelope:{attack:.001,decay:.046,sustain:0,release:.024},volume:-10}).connect(A.bus);
 A.crash=new Tone.NoiseSynth({envelope:{attack:.002,decay:1.8,sustain:0}});A.crash.chain(new Tone.Filter(5000,'highpass'),new Tone.Gain(.18),A.comp);A.crash.connect(A.revSend);
 Tone.Transport.bpm.value=Number($('bpmOut').value);Tone.Transport.swingSubdivision='16n';Tone.Transport.swing=+$('swingOut').value/100;
 for(const l of layers)if(!l.voice)l.voice=makeVoice(l);
 Tone.Transport.scheduleRepeat(tick,'16n',0);
 A.ready=true;
}
const env=(a,d,s,r)=>({attack:a,decay:d,sustain:s,release:r});
const midi=m=>Tone.Frequency(m,'midi').toFrequency();
function makeVoice(l){
 const f=FAM[l.fi].id,t=l.tone,nodes=[],N=x=>(nodes.push(x),x);
 const pan=N(new Tone.Panner((t-.5)*.6*(f==='kick'||f==='bass'?0:1))),out=N(new Tone.Gain(0));
 pan.connect(out);out.connect(f==='lead'&&THEME.on&&A.melBus?A.melBus:(['chord','arp','air','lead','bass'].includes(f)?A.duck:A.bus));
 if(REV[l.fi])out.connect(N(new Tone.Gain(f==='lead'&&THEME.on?REV[l.fi]*.55:REV[l.fi])).connect(A.revAmt));
 if(DLY[l.fi])out.connect(N(new Tone.Gain(DLY[l.fi])).connect(A.dlyAmt));
 const into=(...chain)=>{chain.forEach(n=>N(n));chain.reduce((a,b)=>(a.connect(b),b)).connect(pan);return chain[0]};
 let syn,play,body,lfo,bell2;const p=l.preset;
 const fm=(dec,h=3.01,mi=12)=>new Tone.FMSynth({harmonicity:h,modulationIndex:mi,envelope:env(.001,dec,0,dec),modulation:{type:'sine'},modulationEnvelope:env(.001,dec*.4,0,.2)});
 const poly=(o,e,vol=-8)=>{const s=new Tone.PolySynth(Tone.Synth,{oscillator:o,envelope:e});s.volume.value=vol;s.maxPolyphony=12;return s};
 if(typeof XV!=='undefined'&&XV[f]&&XV[f][p]){const v=XV[f][p]({f,p,t,l,into,N,fm,poly,env,midi});
  return {out,play:v.play,dispose(at){out.gain.rampTo(0,.016,at);
   try{(v.syns||[]).forEach(s=>s.releaseAll?.(at+.016))}catch(_){}
   setTimeout(()=>nodes.forEach(n=>{try{n.dispose()}catch(_){}}),2500)}}}

 if(f==='kick'){syn=into(new Tone.MembraneSynth({pitchDecay:.03+t*.04,octaves:6,envelope:env(.001,.3+t*.3,0,.05)}));
  play=(e,tm)=>{syn.triggerAttackRelease(midi(24+md().key+(md().key>6?-12:0)+5),'8n',tm,e.v);duckAt(tm,e.v)}}
 else if(f==='snare'){
  syn=new Tone.NoiseSynth({envelope:env(.001,p==='clap'?.14:.17,0,.05)});into(syn,new Tone.Filter({frequency:p==='clap'?1200+t*500:1800+t*1500,type:'bandpass',Q:p==='clap'?1.3:.7}));
  if(p==='snare'){body=into(new Tone.MembraneSynth({pitchDecay:.01,octaves:2,envelope:env(.001,.12,0,.05)}));body.volume.value=-6}
  play=(e,tm)=>{if(p==='clap'){[0,.011,.022].forEach(o=>syn.triggerAttackRelease(.01,tm+o,e.v*.7))}
   syn.triggerAttackRelease(.12,tm+(p==='clap'?.033:0),e.v);body?.triggerAttackRelease(190,'32n',tm,e.v*.8)}}
 else if(f==='hat'){syn=new Tone.NoiseSynth({envelope:env(.001,.04,0,.02)});into(syn,new Tone.Filter({frequency:p==='sleigh'?4600+t*1400:7200+t*2600,type:p==='sleigh'?'bandpass':'highpass',Q:p==='sleigh'?1.4:1}));
  play=(e,tm,c,i,sx)=>{syn.envelope.decay=e.open?.22:.035+t*.03;const r=e.r||1;for(let k=0;k<r;k++)syn.triggerAttackRelease(.02,tm+k*sx/r,e.v*(1-k*.15))}}
 else if(f==='perc'){
  if(p==='shaker'||p==='rim'){syn=new Tone.NoiseSynth({envelope:env(.002,p==='rim'?.025:.05,0,.02)});into(syn,new Tone.Filter({frequency:p==='rim'?2600:6200,type:'bandpass',Q:p==='rim'?7:2}));
   play=(e,tm)=>syn.triggerAttackRelease(.02,tm,e.v)}
  else if(p==='bell'){syn=into(fm(.35));syn.volume.value=-14;play=(e,tm,c)=>syn.triggerAttackRelease(midi(ct(c,e.d,5)),'16n',tm,e.v)}
  else{syn=into(new Tone.MembraneSynth({pitchDecay:p==='wood'?.008:.02,octaves:p==='wood'?1.5:1.2,envelope:env(.001,p==='wood'?.08:.25,0,.05)}));syn.volume.value=-4;
   play=(e,tm,c)=>syn.triggerAttackRelease(midi(ct(c,e.d,p==='wood'?5:3)),'16n',tm,e.v)}}
 else if(f==='bass'){
  if(p==='sub')syn=new Tone.Synth({oscillator:{type:'sine'},envelope:env(.01,.3,.85,.2)});
  else if(p==='fm')syn=new Tone.FMSynth({harmonicity:1,modulationIndex:2.5,envelope:env(.005,.25,.6,.2),modulationEnvelope:env(.005,.2,.2,.2)});
  else syn=new Tone.MonoSynth({oscillator:{type:p==='saw'?'sawtooth':'square'},filter:{Q:3,type:'lowpass',rolloff:-24},envelope:env(.005,.2,.5,.15),filterEnvelope:{attack:.005,decay:.18,sustain:.25,release:.2,baseFrequency:80+t*90,octaves:2.6}});
  syn.volume.value=p==='sub'?-2:-7;into(syn);
  play=(e,tm,c,i,sx)=>{let r=ct(c,0,2);const sh=r>45?-12:0;const m=(e.d===4?r+12:ct(c,e.d,2))+sh+12*l.oct;syn.triggerAttackRelease(midi(m),Math.max(.05,e.len*sx*.92),tm,e.v)}}
 else if(f==='chord'){
  if(p==='keys')syn=new Tone.PolySynth(Tone.FMSynth,{harmonicity:3,modulationIndex:6,envelope:env(.002,1.2,.15,.8),modulationEnvelope:env(.002,.4,0,.3)});
  else if(p==='stab')syn=poly({type:'fatsquare',count:2,spread:14},env(.003,.16,0,.12),-12);
  else if(p==='glass')syn=poly({type:'triangle'},env(.02,.9,.35,1.6),-6);
  else syn=poly({type:'fatsawtooth',count:3,spread:26},env(.28,.4,.7,1.5),-13);
  if(p==='keys')syn.volume.value=-12;
  into(syn,new Tone.Filter({frequency:p==='stab'?2400:p==='pad'?900+t*900:3800,type:'lowpass'}));
  play=(e,tm,c,i,sx)=>{let v=[0,1,2,3].map(k=>{let m=ct(c,k,3)+12*l.oct;while(m<53)m+=12;while(m>=75)m-=12;return m}).sort((a,b)=>a-b);
   if(t>.55)v[v.length-1]=ct(c,4,4);if(e.inv)v=v.slice(1).concat(v[0]+12);syn.triggerAttackRelease(v.map(midi),Math.max(.06,e.len*sx*.95),tm,e.v*.8)}}
 else if(f==='arp'){
  if(p==='bell'){syn=fm(.45);syn.volume.value=-14}
  else syn=new Tone.Synth({oscillator:{type:p==='chip'?'square':p==='glass'?'sine':'triangle'},envelope:env(.002,p==='glass'?.4:.18,0,.2)});
  if(p==='chip')syn.volume.value=-18;else if(p!=='bell')syn.volume.value=-8;
  into(syn,new Tone.Filter({frequency:2600+t*3000,type:'lowpass'}));
  const order=[];let k=0;l.steps.forEach((e,i)=>order[i]=e?k++:0);
  play=(e,tm,c,i,sx)=>{const list=[0,1,2,3,4,5,6,7].map(j=>ct(c,j,4)+12*l.oct),n=list.length;let j=order[i];
   const idx=l.dir==='up'?j%n:l.dir==='down'?n-1-j%n:l.dir==='updown'?[...Array(n).keys(),...[...Array(n-2).keys()].map(x=>n-2-x)][j%(2*n-2)]:(j*5+l.seed)%n;
   syn.triggerAttackRelease(midi(list[idx]),sx*1.5,tm,e.v)}}
 else if(f==='lead'){
  if(p==='carol'){syn=fm(.52,2.01,5);syn.volume.value=-2;bell2=fm(.16,4.01,3);bell2.volume.value=-12;into(bell2)}
  else if(p==='bell'){syn=fm(1.2,3.01,10);syn.volume.value=-12}
  else if(p==='piano')syn=new Tone.Synth({oscillator:{type:'custom',partials:[1,.45,.22,.12,.06,.03]},envelope:env(.004,1.2,.12,1)});
  else if(p==='flute')syn=new Tone.Synth({oscillator:{type:'sine'},envelope:env(.07,.2,.8,.5)});
  else{syn=new Tone.MonoSynth({oscillator:{type:p==='saw'?'fatsawtooth':'square'},portamento:.03,filter:{Q:2,type:'lowpass'},envelope:env(.01,.3,.6,.4),filterEnvelope:{attack:.01,decay:.3,sustain:.4,release:.4,baseFrequency:500,octaves:3}});syn.volume.value=-13}
  if(p==='piano'||p==='flute')syn.volume.value=-6;
  if(p==='flute'||p==='saw'||p==='carol')into(syn,new Tone.Vibrato(5.2,.07));else into(syn);
  play=(e,tm,c,i,sx)=>{let m=(e.tp!==undefined?60+md().key+[0,2,4,5,7,9,11][((e.tp%7)+7)%7]+12*Math.floor(e.tp/7):sn(c.d+e.rel,5))+12*l.oct;while(m>88)m-=12;while(m<60)m+=12;syn.triggerAttackRelease(midi(m),Math.max(.08,(e.len||2)*sx*.9),tm,e.v);if(bell2)bell2.triggerAttackRelease(midi(m+12),.14,tm,e.v*.32)}}
 else{ // air
  if(p==='crackle'){syn=new Tone.NoiseSynth({envelope:env(.001,.004,0,.004)});into(syn,new Tone.Filter(2500,'highpass'));syn.volume.value=-8;
   play=(e,tm,c,i,sx)=>{for(let k=0;k<(e.r||1);k++)syn.triggerAttackRelease(.003,tm+k*sx*.43+Math.random()*.01,e.v)}}
  else if(p==='sparkle'){syn=fm(.9,4.01,6);syn.volume.value=-18;play=(e,tm,c)=>syn.triggerAttackRelease(midi(ct(c,e.d,6)),'8n',tm,e.v)}
  else if(p==='wind'){syn=new Tone.NoiseSynth({noise:{type:'pink'},envelope:env(2.2,.1,1,2.5)});const fl=new Tone.Filter({frequency:900,type:'bandpass',Q:2.5});
   lfo=N(new Tone.LFO(.06+t*.05,300,2600).start());lfo.connect(fl.frequency);into(syn,fl);syn.volume.value=-16;
   play=(e,tm,c,i,sx)=>syn.triggerAttackRelease(e.len*sx*.9,tm,e.v)}
  else{const sw=p==='swell';syn=poly({type:sw?'sine':'fattriangle',count:3,spread:30},env(sw?2.6:1.8,1,.9,2.8),sw?-12:-10);const fl=new Tone.Filter(sw?3000:700,'lowpass');
   lfo=N(new Tone.LFO(.05,400,1400).start());if(!sw)lfo.connect(fl.frequency);into(syn,fl);
   play=(e,tm,c,i,sx)=>{const ns=sw?[sn(0,5),sn(4,5),sn(2,6)]:[sn(0,2),sn(4,2),sn(0,3)];syn.triggerAttackRelease(ns.map(x=>midi(x+12*l.oct)),e.len*sx*.85,tm,e.v)}}
 }
 // Every voice node has already been registered by into() or N().
 return {out,play,dispose(at){out.gain.rampTo(0,.016,at);try{syn.releaseAll?.(at+.016)}catch(_){}setTimeout(()=>nodes.forEach(n=>{try{n.dispose()}catch(_){}}),2500)}};
}
function duckAt(tm,v){const g=A.duck.gain;g.cancelScheduledValues(tm);g.setValueAtTime(1-.55*v,tm);g.setTargetAtTime(1,tm+.03,.09)}
function audible(l){if(l.muted||!l.live)return false;if(layers.some(x=>x.live&&x.solo))return l.solo;if(T.brk&&l.fi<=4)return false;if(T.build&&T.build.cut&&(l.fi===0||l.fi===4))return false;return true}
function applyGains(ramp=.06,at){if(!A.ready)return;for(const l of layers)if(l.voice){const g=audible(l)?l.vol*l.vol*1.1:0;l.voice.out.gain.rampTo(themeGainOf(l,g),ramp,at)}}
// Positions are sixteenths in a two-bar phrase. Replies resolve against the current chord.
const fills=[
 {id:'roll',name:'军鼓滚奏',voice:'noise',hits:[0,4,8,12,16,18,20,22,24,25,26,27,28,29,30,31],doubles:[28,29,30,31],degrees:[],filter:1600,rise:.30,crash:.48,tail:.55,cut:true,
  bridge:[1,2,3,4,6,8,10,14,18,22],reply:[]},
 {id:'tom',name:'通鼓对答',voice:'tom',hits:[0,3,6,10,12,15,16,19,22,24,26,27,30],doubles:[],degrees:[4,2,0,1],filter:680,rise:.12,crash:.23,tail:.26,cut:false,
  bridge:[3,6,10,14,19,22],reply:[[3,2],[6,0],[14,1],[19,0]]},
 {id:'prism',name:'晶片上行',voice:'keys',hits:[0,6,10,14,16,19,22,24,26,28,29,30],doubles:[],degrees:[0,1,2,3,2,3,4],filter:1100,rise:.17,crash:.33,tail:.85,cut:true,
  bridge:[2,6,10,14,18,26],reply:[[0,4],[6,2],[12,1],[18,0]]},
 {id:'skip',name:'切分留白',voice:'rim',hits:[2,5,8,14,18,21,24,25,27],doubles:[14,24],degrees:[2,0,3],filter:920,rise:.09,crash:.14,tail:.16,cut:true,
  bridge:[2,5,7,11,15,21],reply:[[2,2],[5,0],[11,2]]}
];
for(const f of fills)$('fillStyle').add(new Option(f.name,f.id));
let fillBag=[],lastFill=null;
function nextFill(){
 const selected=fills.find(f=>f.id===$('fillStyle').value);
 if(selected){lastFill=selected;fillBag=[];return selected}
 if(!fillBag.length){
  fillBag=fills.slice();
  for(let i=fillBag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[fillBag[i],fillBag[j]]=[fillBag[j],fillBag[i]]}
  if(fillBag[0]===lastFill)[fillBag[0],fillBag[1]]=[fillBag[1],fillBag[0]]
 }
 return lastFill=fillBag.shift()
}
function fillNote(style,time,chord,degree,velocity,duration){
 if(style.voice==='noise'){A.roll.triggerAttackRelease(duration,time,velocity);return}
 const oct=style.voice==='keys'?5:style.voice==='tom'?3:4;
 A[style.voice].triggerAttackRelease(midi(ct(chord,degree,oct)),duration,time,velocity)
}
function playBuild(build,k,time,chord,sx){
 const f=build.fill,progress=(k+1)/32,hp=Math.max(20,UI.padHP);
 A.hp.frequency.rampTo(hp*Math.pow(f.filter/hp,progress),sx*.88,time);
 const gap=f.id==='skip'&&k>=28;
 A.rG.gain.rampTo(gap?0:f.rise*progress,sx*.8,time);
 A.rF.frequency.rampTo(250*Math.pow(28,progress),sx*.88,time);
 const n=f.hits.indexOf(k);if(n<0)return;
 const velocity=.32+.53*progress;
 const deg=f.degrees.length?f.degrees[n%f.degrees.length]:0;
 fillNote(f,time,chord,deg,velocity,Math.min(.09,sx*.65));
 if(f.doubles.includes(k))fillNote(f,time+sx*.5,chord,deg,velocity*.72,sx*.3)
}

/* ---- 节拍循环 ---- */
function tick(time){
 const step=T.step,s16=step%BS,bar=barOf(step),sx=Tone.Time('16n').toSeconds();
 if(s16===0)barStart(time,bar);
 const c=chordAt(bar);
 playLanding(step,time,c,sx);
 for(const l of layers){if(!l.live||!l.voice)continue;const i=((step-l.start)%l.L+l.L)%l.L,e=l.steps[i];
  if(e&&audible(l)){l.voice.play(e,time,c,i,sx);Tone.Draw.schedule(()=>VIS.hit(l,i,e),time)}}
 if(T.build)playBuild(T.build,Math.min(31,Math.floor(((bar-T.build.bar)*BS+s16)*32/(2*BS))),time,c,sx);
 Tone.Draw.schedule(()=>onStep(step,bar,s16,c),time);
 T.step++;
}
function barStart(time,bar){
 const landing=T.build&&bar===T.build.bar+2;
 if(landing){T.bridgeFill=T.build.fill;T.build=null;T.bridgeStart=bar*BS}
 if(T.build&&bar===T.build.bar+1)T.build.cut=T.build.fill.cut;
 if(T.bridgeStart!==null&&bar*BS-T.bridgeStart>=2*BS){
  T.bridgeStart=null;T.bridgeFill=null;
  if(T.deferredBpm!==null){setTempo(T.deferredBpm,time);T.deferredBpm=null}
 }
 const ops=T.ops;T.ops=new Map();for(const op of ops.values())op(time,bar);
 applyGains(landing?.008:.018,time);
 maybeTheme(time,bar);
 if(landing)dropAt(time);
 if(T.auto&&bar>0&&bar%8===0&&bar!==T.lastAutoBar){T.lastAutoBar=bar;Tone.Draw.schedule(autopilot,time)}
 Tone.Draw.schedule(()=>{UI.layers();UI.harmony();if(UI.sel&&UI.sel.live!==UI.insLive)UI.inspect()},time);
}
// Unkeyed edits retain their insertion order. A new edit to the same key supersedes its predecessor.
function queue(fn,key=Symbol()){
 T.ops.delete(key);
 if(T.playing||T.ops.size)T.ops.set(key,fn);
 else fn(Tone.now(),barOf(T.step))
}
function addLayer(l){l.live=false;layers.push(l);if(A.ready)l.voice=makeVoice(l);VIS.addRing(l);
 queue((tm,bar)=>{l.live=true;l.start=bar*BS;if(!T.playing)applyGains(.018,tm)});UI.layers();UI.cards();return l}
function clearSwap(l){
 if(!l.pendingLoop)return;
 l.pendingLoop.voice?.dispose(Tone.now());l.pendingLoop=null;T.ops.delete('swap:'+l.id)
}
function removeLayer(l){
 if(l.leaving)return;
 clearSwap(l);l.leaving=true;
 // "leaving" describes a queued edit. live remains audible until this callback.
 queue(tm=>{l.live=false;layers=layers.filter(x=>x!==l);l.voice?.dispose(tm);VIS.removeRing(l);if(UI.sel===l)UI.select(null)});
 UI.layers();UI.cards()
}
function variate(l){return makeLoop(l.fi,(l.seed+1+Math.floor(Math.random()*99999))%100000,l.vi)}
function replaceLayer(old,next){
 if(!old||old.leaving||!layers.includes(old))return false;
 clearSwap(old);next.id=old.id;
 if(A.ready)next.voice=makeVoice(next);
 old.pendingLoop=next;
 queue((tm,bar)=>{
  const index=layers.indexOf(old);if(index<0)return;
  old.pendingLoop=null;
  Object.assign(next,{vol:old.vol,oct:old.oct,muted:old.muted,solo:old.solo,live:true,start:bar*BS});
  old.live=false;old.voice?.dispose(tm);VIS.removeRing(old);
  layers[index]=next;VIS.addRing(next);
  if(A.ready&&!next.voice)next.voice=makeVoice(next);
  if(!T.playing)applyGains(.018,tm);
  if(UI.sel===old)UI.select(next);
  if(UI.hover===old)UI.hover=next;
  UI.cards();if(!T.playing)UI.layers()
 },'swap:'+old.id);
 UI.layers();return true
}
// All manual replacement entry points use the stable track ID, independent of shelf selection.
function swapTrack(trackId,mode='next'){
 const track=layers.find(l=>l.id===trackId&&!l.leaving);
 if(!track)return false;
 const ref=track.pendingLoop||track,variants=GEN[FAM[ref.fi].id];
 let next;
 if(mode==='variation')next=variate(ref);
 else if(mode==='next')next=makeLoop(ref.fi,ref.seed,(ref.vi+1)%variants.length);
 else if(mode && Number.isInteger(mode.vi)&&mode.vi>=0&&mode.vi<variants.length&&Number.isInteger(mode.seed)&&mode.seed>=0&&mode.seed<100000)
  next=makeLoop(ref.fi,mode.seed,mode.vi);
 else return false;
 replaceLayer(track,next);toast(FAM[track.fi].name+' → '+next.name+(T.playing?' · 下一小节入场':''));
 return true
}
function setTempo(bpm,tm){Tone.Transport.bpm.rampTo(bpm,2,tm);UI.bpm(bpm)}
function setMood(i){
 if(i===H.mood){H.queued=null;T.ops.delete('mood');UI.harmony();return}
 H.queued=i;UI.harmony();
 queue((tm,bar)=>{H.mood=i;H.prog=[...MOODS[i].prog];H.startBar=bar;H.queued=null;
  if(T.build||T.bridgeStart!==null)T.deferredBpm=MOODS[i].bpm;else setTempo(MOODS[i].bpm,tm);
  Tone.Draw.schedule(()=>{VIS.moodShift();UI.harmony()},tm)
 },'mood')
}
function dropAt(tm){
 A.hp.frequency.cancelScheduledValues(tm);A.hp.frequency.setValueAtTime(UI.padHP,tm);
 A.rG.gain.cancelScheduledValues(tm);A.rG.gain.setValueAtTime(0,tm);
 // The actual kick owns the downbeat. A second low boom would mask its attack.
 const fill=T.bridgeFill;
 A.crash.triggerAttackRelease(fill.tail,tm,fill.crash);
 Tone.Draw.schedule(()=>{VIS.drop();$('build').classList.remove('on');guideLanded(fill)},tm)
}
function playLanding(step,time,chord,sx){
 if(T.bridgeStart===null||T.brk)return;
 const k=step-T.bridgeStart,span=2*BS,k32=Math.min(31,Math.floor(k*32/span));
 if(k<0||k>=span)return;
 // First beat locked to the incoming kick; a thinning upper-percussion pickup spans the seam.
 const kick=k===0;
 const fill=T.bridgeFill||fills[0];
 const answer=fill.reply.find(([at])=>at===k32);
 // Tonal replies are transition effects. Leave solos and a silent rhythm section clear.
 if(answer&&!layers.some(l=>l.live&&l.solo)&&layers.some(l=>l.fi<4&&l.vol>0&&audible(l))){
  fillNote(fill,time,chord,answer[1],.50*(1-k/span*1.25),sx*.8)
 }
 const grid=kick||fill.bridge.includes(k32);
 if(!grid)return;
 const tracks=layers.filter(l=>l.voice&&l.vol>0&&audible(l)&&(kick?l.fi===0:l.fi===2||l.fi===1));
 if(!tracks.length)return;
 const index=l=>((step-l.start)%l.L+l.L)%l.L;
 if(tracks.some(l=>l.steps[index(l)]))return;
 const l=tracks.find(t=>t.fi===2)||tracks[0],i=index(l);
 const hit={v:kick?.92:(.55-.018*k),len:1};
 l.voice.play(hit,time,chord,i,sx);Tone.Draw.schedule(()=>VIS.hit(l,i,hit),time)
}
function startBuild(){
 if(T.build||T.ops.has('build')||!T.playing)return;
 const fill=nextFill();
 $('build').classList.add('on');toast(fill.name+' · 下一小节开始推进');
 queue((tm,bar)=>{T.build={bar,cut:false,fill};
  A.hp.frequency.setValueAtTime(UI.padHP,tm);A.rG.gain.setValueAtTime(0,tm);A.rF.frequency.setValueAtTime(250,tm)
 },'build');return fill
}
function toggleBreak(){
 const target=!(T.pendingBreak??T.brk);
 $('brk').classList.toggle('on',target);
 if(target===T.brk){
  T.ops.delete('break');T.pendingBreak=null;toast('已取消待执行的抽离切换');return
 }
 T.pendingBreak=target;
 queue(tm=>{T.brk=target;T.pendingBreak=null;applyGains(.05,tm)},'break');
 toast(target?'抽离节奏 · 只留下旋律与空气':'节奏回归')
}
function autopilot(){
 const count=n=>layers.filter(l=>l.fi===n&&!l.leaving).length,live=layers.filter(l=>!l.leaving),r=Math.random();
 const want=[0,2,4,5,1,6,7,8,3].find(f=>!count(f));
 if((live.length<5||r<.28)&&want!==undefined&&live.length<12){const l=addLayer(makeLoop(want,rnd()));toast('∞ 漫游 · 加入 '+FAM[want].name+'「'+l.name+'」')}
 else if(r<.62&&live.length){const o=pick(Math.random,live);replaceLayer(o,variate(o));toast('∞ 漫游 · '+FAM[o.fi].name+' 换了个变奏')}
 else if(r<.78&&live.length>4){const o=pick(Math.random,live.filter(l=>l.fi));if(o){removeLayer(o);toast('∞ 漫游 · '+FAM[o.fi].name+' 暂时离场')}}
 else if(r<.9){const i=(H.mood+1+Math.floor(Math.random()*(MOODS.length-1)))%MOODS.length;setMood(i);toast('∞ 漫游 · 情绪转入「'+MOODS[i].name+'」')}
 else startBuild();
}
const rnd=()=>Math.floor(Math.random()*100000);

/* ================= 4. 视觉：三维星环 ================= */
const VIS={rings:new Map(),pulse:0,fovKick:0};
const cv=$('stage');let renderer=null,GL=true;
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95}catch(err){GL=false;console.warn('WebGL 不可用，切换 2D 渲染',err)}
const c2=GL?null:Object.assign(document.createElement('canvas'),{id:'stage2'});if(c2)cv.after(c2);
const scene=new THREE.Scene(),BG=new THREE.Color('#05060d');scene.background=BG.clone();scene.fog=new THREE.FogExp2(BG.getHex(),.022);
const camera=new THREE.PerspectiveCamera(42,1,.1,500);camera.position.set(0,innerWidth<=720?10:6.2,14.5);
const controls=new OrbitControls(camera,cv);Object.assign(controls,{enableDamping:true,dampingFactor:.06,autoRotate:true,autoRotateSpeed:.35,enablePan:false,enableZoom:false,maxPolarAngle:1.5,rotateSpeed:.6});
let composer=null,bloom={strength:0,radius:0};
if(GL)rebuildComposer();
function resize(){const w=innerWidth,h=innerHeight;if(GL){renderer.setSize(w,h);composer.setSize(w,h)}else{const d=Math.min(devicePixelRatio,2);c2.width=w*d;c2.height=h*d}camera.aspect=w/h;camera.updateProjectionMatrix();fitView(true)}
// —— 自动取景：星环始终居中在 UI 之间的空白区域，并按最外圈大小自适应距离 ——
const VIEW={ox:0,oy:0,tox:0,toy:0,dist:14.5,tdist:14.5,zoom:1,frame:0};
function fitView(snapNow){
 const W=innerWidth,H=innerHeight,vis=el=>el&&el.getClientRects().length>0&&getComputedStyle(el).display!=='none';
 let top=0;for(const el of document.querySelectorAll('#top>*'))if(vis(el))top=Math.max(top,el.getBoundingClientRect().bottom);
 let bot=H;for(const el of [$('dock'),$('acts'),$('xy')])if(vis(el))bot=Math.min(bot,el.getBoundingClientRect().top);
 const lay=$('layers'),ins=$('insp');lay.style.top=ins.style.top=(top+10)+'px';
 document.documentElement.style.setProperty('--coachTop',(top+12)+'px');
 document.documentElement.style.setProperty('--botH',(H-bot+14)+'px');
 let left=0,right=W;if(vis(lay)&&W>720)left=lay.getBoundingClientRect().right;if(ins.classList.contains('show')&&W>720)right=ins.getBoundingClientRect().left;
 if(right-left<W*.45){left=0;right=W} // 太窄时宁可被面板压一点也不缩成一团
 top+=6;bot-=6;const fw=Math.max(120,right-left),fh=Math.max(120,bot-top),cx=(left+right)/2,cy=(top+bot)/2;
 VIEW.tox=W/2-cx;VIEW.toy=H/2-cy;
 let R=2.6;for(const X of VIS.rings.values())if(!X.dying)R=Math.max(R,X.rt||X.r);R+=.5;
 const tv=Math.tan(THREE.MathUtils.degToRad(42)/2),aspect=W/H;
 const dW=R/(tv*aspect*(fw/W)*.96),dH=R*.74/(tv*(fh/H)*.96);
 VIEW.tdist=Math.max(6,Math.min(48,Math.max(dW,dH)));
 if(snapNow){VIEW.ox=VIEW.tox;VIEW.oy=VIEW.toy;VIEW.dist=VIEW.tdist}
}
function applyView(){
 VIEW.ox+=(VIEW.tox-VIEW.ox)*.08;VIEW.oy+=(VIEW.toy-VIEW.oy)*.08;VIEW.dist+=(VIEW.tdist*VIEW.zoom-VIEW.dist)*.06;
 camera.setViewOffset(innerWidth,innerHeight,VIEW.ox,VIEW.oy,innerWidth,innerHeight);
 camera.position.setLength(VIEW.dist);
}
addEventListener('resize',resize);
// —— 中心：和弦之核 ——
const coreU={t:{value:0},pulse:{value:0},cA:{value:new THREE.Color('#ff8a5c')},cB:{value:new THREE.Color('#ffd2a8')}};
const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1,8),new THREE.ShaderMaterial({uniforms:coreU,
 vertexShader:'uniform float t,pulse;varying vec3 vN,vV;varying float vD;float n3(vec3 p){return sin(p.x*2.1+t*.9)*sin(p.y*2.7+t*1.1)*sin(p.z*2.3+t*.7)+.5*sin(p.x*5.3-t*1.7+p.z*3.1)*sin(p.y*4.9+t*1.3);}void main(){vec3 p=position;float d=n3(p*1.3);vD=d;p+=normal*(d*(.07+pulse*.2)+pulse*.07);vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
 fragmentShader:'uniform vec3 cA,cB;uniform float pulse;varying vec3 vN,vV;varying float vD;void main(){float f=pow(1.-max(dot(vN,vV),0.),2.);vec3 c=mix(cA*.5,cB,f)+cB*vD*.22;c*=.5+pulse*.9+f*1.5;gl_FragColor=vec4(c,1.);}'}));
core.scale.setScalar(.72);scene.add(core);
function glowTex(){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),gr=g.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)}
const GLOW=glowTex();
const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:'#ffb58a',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.3}));halo.scale.setScalar(4.5);scene.add(halo);
// —— 星空 & 唱片尘盘 ——
function points(n,fn,size,op){const g=new THREE.BufferGeometry(),p=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++)fn(i,p,c);g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));
 return new THREE.Points(g,new THREE.PointsMaterial({size,vertexColors:true,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,map:GLOW,alphaTest:.001}))}
const stars=points(2600,(i,p,c)=>{const v=new THREE.Vector3().randomDirection().multiplyScalar(70+Math.random()*120);p.set([v.x,v.y,v.z],i*3);const b=.35+Math.random()*.65;c.set([b*.8,b*.85,b],i*3)},.9,.8);stars.material.fog=false;scene.add(stars);
const disc=points(9000,(i,p,c)=>{const r=1.4+Math.pow(Math.random(),.7)*11,a=Math.random()*Math.PI*2+r*.35;p.set([Math.cos(a)*r,(Math.random()-.5)*.06*r*.2-.02,Math.sin(a)*r],i*3);const w=Math.random();c.set(w<.5?[.9,.62,.45]:[.45,.55,.95],i*3);
 const k=.08+.3*Math.pow(Math.sin(r*6.3)*.5+.5,6);c[i*3]*=k;c[i*3+1]*=k;c[i*3+2]*=k},.09,.9);scene.add(disc);
// —— 粒子池 ——
const PN=3200,pp=new Float32Array(PN*3),pv=new Float32Array(PN*3),pc=new Float32Array(PN*3),ps=new Float32Array(PN),pl=new Float32Array(PN);let pHead=0;
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));pg.setAttribute('aCol',new THREE.BufferAttribute(pc,3));pg.setAttribute('aSize',new THREE.BufferAttribute(ps,1));pg.setAttribute('aLife',new THREE.BufferAttribute(pl,1));
const parts=new THREE.Points(pg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:'attribute vec3 aCol;attribute float aSize,aLife;varying vec3 vC;varying float vL;void main(){vC=aCol;vL=aLife;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*(.3+aLife)*(260./-mv.z);gl_Position=projectionMatrix*mv;}',
 fragmentShader:'varying vec3 vC;varying float vL;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(vC*a*vL*1.5,a*vL);}'}));
parts.frustumCulled=false;scene.add(parts);
function emit(pos,col,n,spd,size=.5,out=null){for(let k=0;k<n;k++){const i=pHead=(pHead+1)%PN,d=new THREE.Vector3().randomDirection().multiplyScalar(spd*(.3+Math.random()));if(out)d.addScaledVector(out,spd*.9);
 pp.set([pos.x,pos.y,pos.z],i*3);pv.set([d.x,d.y,d.z],i*3);pc.set([col.r,col.g,col.b],i*3);ps[i]=size*(.5+Math.random());pl[i]=1}}
// —— 冲击波 ——
const waves=[];const waveGeo=new THREE.RingGeometry(.985,1,160);
function shock(col,strength=1,y=0){const m=new THREE.Mesh(waveGeo,new THREE.MeshBasicMaterial({color:col,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.y=y;m.userData={life:1,s:strength};scene.add(m);waves.push(m)}
// —— 星环 ——
const beadGeo=new THREE.SphereGeometry(1,12,10),cometGeo=new THREE.SphereGeometry(1,16,12),TILT=[[0,0],[.07,-.03],[-.06,.05],[.13,-.1],[-.17,.08],[.27,.15],[-.33,.2],[.4,-.24],[-.5,.33]];
const circ=(()=>{const a=[];for(let i=0;i<=256;i++){const t=i/256*Math.PI*2;a.push(Math.cos(t),0,Math.sin(t))}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));return g})();
VIS.addRing=l=>{
 const col=new THREE.Color(FAM[l.fi].c),grp=new THREE.Group(),[tx,tz]=TILT[l.fi];grp.rotation.set(tx+(l.tone-.5)*.12,l.tone*6.28,tz+(l.tone-.5)*.1);
 const line=new THREE.LineLoop(circ,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
 const beads=new THREE.InstancedMesh(beadGeo,new THREE.MeshBasicMaterial({toneMapped:false}),l.L);beads.frustumCulled=false;
 const comet=new THREE.Mesh(cometGeo,new THREE.MeshBasicMaterial({color:col.clone().multiplyScalar(2.2),toneMapped:false}));comet.scale.setScalar(.075);
 const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,color:col,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.9}));glow.scale.setScalar(.7);comet.add(glow);glow.scale.setScalar(9);
 const TN=60,tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TN*3),3));const tc=new Float32Array(TN*3);for(let i=0;i<TN;i++){const k=Math.pow(1-i/TN,2)*1.6;tc.set([col.r*k,col.g*k,col.b*k],i*3)}tg.setAttribute('color',new THREE.BufferAttribute(tc,3));
 const trail=new THREE.Line(tg,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));trail.frustumCulled=false;
 grp.add(line,beads,comet,trail);scene.add(grp);
 VIS.rings.set(l,{l,grp,line,beads,comet,trail,col,r:.3,app:0,dim:1,wob:0});
};
VIS.removeRing=l=>{const R=VIS.rings.get(l);if(R)R.dying=true};
function layoutRings(){const list=[...VIS.rings.values()].filter(R=>!R.dying).sort((a,b)=>a.l.fi-b.l.fi||a.l.id-b.l.id),gap=Math.min(.62,8/Math.max(1,list.length));list.forEach((R,i)=>R.rt=2.05+i*gap)}
VIS.hit=(l,i,e)=>{const R=VIS.rings.get(l);if(!R)return;l.flash[i]=1;R.wob=Math.min(1,R.wob+.35*e.v);
 const a=i/l.L*Math.PI*2,p=new THREE.Vector3(Math.cos(a)*R.r,0,Math.sin(a)*R.r);R.grp.localToWorld(p);const out=p.clone().normalize();
 const big=l.fi===0;emit(p,R.col,big?26:Math.round(5+e.v*9),big?2.6:1.1,big?.7:.45,big?null:out.multiplyScalar(.6));
 if(big){VIS.pulse=Math.min(1.2,VIS.pulse+.7*e.v);shock(R.col,.28*e.v,0)}else if(l.fi===1)VIS.pulse=Math.min(1.4,VIS.pulse+.25);else if(l.fi===5)VIS.pulse+=.12;
 UI.flashRow(l)};
let chordCol=[new THREE.Color('#ff8a5c'),new THREE.Color('#ffd2a8')],lastChord=null;
VIS.chord=c=>{const h=(md().hue+((c.d%7)+7)%7*.045)%1;chordCol=[new THREE.Color().setHSL(h,.85,c.minor?.36:.46),new THREE.Color().setHSL((h+.06)%1,.95,c.minor?.62:.7)];
 if(lastChord!==c.name){shock(chordCol[1],1.2,.01);emit(new THREE.Vector3(),chordCol[1],60,3.2,.6)}lastChord=c.name};
VIS.moodShift=()=>{shock(new THREE.Color().setHSL(md().hue,.8,.7),2);emit(new THREE.Vector3(),new THREE.Color().setHSL(md().hue,.9,.7),160,5,.7)};
VIS.drop=()=>{const f=$('flash');f.style.transition='none';f.style.opacity=1;requestAnimationFrame(()=>{f.style.transition='opacity 1.2s';f.style.opacity=0});
 VIS.fovKick=1;VIS.pulse=2;shock(new THREE.Color('#fff2e6'),3);shock(chordCol[1],2.2);emit(new THREE.Vector3(),new THREE.Color('#ffe8d6'),420,9,.9);for(const R of VIS.rings.values())R.wob=1};
// —— 拾取：在每一圈的平面里求交 ——
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),plane=new THREE.Plane(),tmpN=new THREE.Vector3(),tmpP=new THREE.Vector3();
VIS.pick=(x,y)=>{ndc.set(x/innerWidth*2-1,-(y/innerHeight)*2+1);ray.setFromCamera(ndc,camera);let best=null,bd=.3;
 for(const R of VIS.rings.values()){if(R.dying)continue;R.grp.updateMatrixWorld();tmpN.set(0,1,0).applyQuaternion(R.grp.quaternion);plane.setFromNormalAndCoplanarPoint(tmpN,R.grp.position);
  if(!ray.ray.intersectPlane(plane,tmpP))continue;const d=Math.abs(tmpP.length()-R.r);if(d<bd){bd=d;best=R.l}}return best};
// —— 2D 兜底渲染：没有 WebGL 时，用同一套场景数据投影到 Canvas2D ——
const v3=new THREE.Vector3(),cc=x=>Math.max(0,Math.min(255,x*255|0)),rgba=(r,g,b,a)=>'rgba('+cc(r)+','+cc(g)+','+cc(b)+','+Math.max(0,Math.min(1,a)).toFixed(3)+')';
function draw2D(){
 const W=innerWidth,H=innerHeight,d=Math.min(devicePixelRatio,2),g=c2.getContext('2d');g.setTransform(d,0,0,d,0,0);
 g.globalCompositeOperation='source-over';g.fillStyle='#'+scene.background.getHexString();g.fillRect(0,0,W,H);
 camera.updateMatrixWorld();scene.updateMatrixWorld();
 const P=(v)=>{v.project(camera);return v.z<1?[(v.x*.5+.5)*W,(-v.y*.5+.5)*H]:null};
 const ppu=H/(2*Math.tan(camera.fov*Math.PI/360)*camera.position.length());
 g.globalCompositeOperation='lighter';
 const sp=stars.geometry.attributes.position.array;g.fillStyle='rgba(210,215,255,.55)';
 for(let i=0;i<sp.length;i+=9){v3.set(sp[i],sp[i+1],sp[i+2]).applyMatrix4(stars.matrixWorld);const q=P(v3);if(q)g.fillRect(q[0],q[1],1.2,1.2)}
 const o=P(v3.set(0,0,0));if(o){const c=coreU.cB.value,a=coreU.cA.value,rr=ppu*(.8+coreU.pulse.value*.25);
  let gr=g.createRadialGradient(o[0],o[1],0,o[0],o[1],rr*4);gr.addColorStop(0,rgba(c.r,c.g,c.b,.35));gr.addColorStop(1,rgba(c.r,c.g,c.b,0));g.fillStyle=gr;g.beginPath();g.arc(o[0],o[1],rr*4,0,7);g.fill();
  gr=g.createRadialGradient(o[0],o[1],0,o[0],o[1],rr);gr.addColorStop(0,rgba(1,1,.95,.95));gr.addColorStop(.6,rgba(c.r,c.g,c.b,.9));gr.addColorStop(1,rgba(a.r,a.g,a.b,.2));g.fillStyle=gr;g.beginPath();g.arc(o[0],o[1],rr,0,7);g.fill()}
 for(const R of VIS.rings.values()){if(!R.cr||R.app<.02)continue;const mw=R.grp.matrixWorld,col=R.col;
  g.strokeStyle=rgba(col.r,col.g,col.b,R.line.material.opacity*1.4);g.lineWidth=1;g.beginPath();
  for(let k=0;k<=72;k++){const a=k/72*Math.PI*2;const q=P(v3.set(Math.cos(a)*R.cr,0,Math.sin(a)*R.cr).applyMatrix4(mw));if(q){k?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])}}g.stroke();
  const im=R.beads.instanceMatrix.array,ic=R.beads.instanceColor?.array;
  for(let i=0;i<R.l.L;i++){const s=im[i*16];const q=P(v3.set(im[i*16+12],im[i*16+13],im[i*16+14]).applyMatrix4(mw));if(!q||!ic)continue;
   const rad=Math.max(.6,s*ppu*1.4);g.fillStyle=rgba(ic[i*3],ic[i*3+1],ic[i*3+2],.95);g.beginPath();g.arc(q[0],q[1],rad,0,7);g.fill()}
  if(R.comet.visible){const q=P(v3.copy(R.comet.position).applyMatrix4(mw));if(q){const gr=g.createRadialGradient(q[0],q[1],0,q[0],q[1],ppu*.45);gr.addColorStop(0,rgba(1,1,1,.95));gr.addColorStop(.25,rgba(col.r,col.g,col.b,.7*R.dim));gr.addColorStop(1,rgba(col.r,col.g,col.b,0));g.fillStyle=gr;g.beginPath();g.arc(q[0],q[1],ppu*.45,0,7);g.fill()}
   const tp=R.trail.geometry.attributes.position.array;g.strokeStyle=rgba(col.r,col.g,col.b,.5*R.dim);g.lineWidth=2;g.beginPath();for(let k=0;k<60;k+=2){const q2=P(v3.set(tp[k*3],tp[k*3+1],tp[k*3+2]).applyMatrix4(mw));if(q2){k?g.lineTo(q2[0],q2[1]):g.moveTo(q2[0],q2[1])}}g.stroke()}
 }
 for(let i=0;i<PN;i++){if(pl[i]<=0)continue;const q=P(v3.set(pp[i*3],pp[i*3+1],pp[i*3+2]));if(!q)continue;g.fillStyle=rgba(pc[i*3],pc[i*3+1],pc[i*3+2],pl[i]*.8);const rad=ps[i]*pl[i]*ppu*.06+.6;g.fillRect(q[0]-rad,q[1]-rad,rad*2,rad*2)}
 for(const w of waves){const s=w.scale.x,c=w.material.color;g.strokeStyle=rgba(c.r,c.g,c.b,w.material.opacity);g.lineWidth=1.2;g.beginPath();for(let k=0;k<=48;k++){const a=k/48*Math.PI*2;const q=P(v3.set(Math.cos(a)*s,w.position.y,Math.sin(a)*s));if(q){k?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])}}g.stroke()}
 g.globalCompositeOperation='source-over';
}
// —— 每帧 ——
const dummy=new THREE.Object3D(),tc2=new THREE.Color(),clock=new THREE.Clock();
function frame(){
 const dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime;
 const pos=T.playing&&A.ready?Tone.Transport.getTicksAtTime(Tone.immediate())/(Tone.Transport.PPQ/4):T.step;
 // 推进期的张力
 let bp=0;if(T.build&&A.ready)bp=Math.max(0,Math.min(1,(pos-T.build.bar*BS)/(2*BS)));
 controls.autoRotateSpeed+=((.35+bp*7)-controls.autoRotateSpeed)*.05;
 VIS.fovKick*=.93;camera.fov=42-bp*9+VIS.fovKick*14;camera.updateProjectionMatrix();
 const BQ=HQ.on?.55:1;bloom.strength=(.68+bp*.8+UI.space*.35)*BQ;bloom.radius=(.42+UI.space*.25)*(HQ.on?.8:1);
 VIS.pulse*=Math.pow(.02,dt);coreU.pulse.value=Math.min(1.6,VIS.pulse+bp*.6);coreU.t.value=t*(1+bp*3);
 coreU.cA.value.lerp(chordCol[0],.04);coreU.cB.value.lerp(chordCol[1],.04);halo.material.color.copy(coreU.cB.value);halo.material.opacity=.2+VIS.pulse*.14;halo.scale.setScalar(4.2+VIS.pulse*1.6+bp*2.5);
 const bgT=new THREE.Color().setHSL(md().hue,innerWidth<=720?.32:.55,(innerWidth<=720?.010:.028)+UI.padLP*.02);scene.background.lerp(bgT,.02);scene.fog.color.copy(scene.background);scene.fog.density=.022+UI.padLP*.03;
 disc.rotation.y=-pos/64*Math.PI*2*.25;stars.rotation.y=t*.004;
 layoutRings();if(VIEW.frame++%10===0)fitView();applyView();
 for(const [l,R] of VIS.rings){
  const aud=audible(l),sel=UI.sel===l||lesson?.id===l.id,hov=UI.hover===l;
  R.app+=((R.dying?0:1)-R.app)*(R.dying?.06:.045);R.r+=((R.rt||R.r)-R.r)*.06;R.dim+=((aud?1:l.live?.22:.45)-R.dim)*.08;R.wob*=.92;
  if(R.dying&&R.app<.01){scene.remove(R.grp);R.beads.dispose();R.trail.geometry.dispose();VIS.rings.delete(l);continue}
  const r=R.r*(.6+.4*R.app),ghost=!l.live&&!R.dying;R.cr=r;
  R.grp.position.y=Math.sin(t*.6+l.id)*.05+R.wob*.05*Math.sin(t*40);
  R.line.scale.setScalar(r);R.line.material.opacity=(ghost?.25+.25*Math.sin(t*8):.16+R.dim*.22+(sel?.5:hov?.3:0))*R.app;
  const vol=.55+l.vol*.6;
  for(let i=0;i<l.L;i++){const e=l.steps[i],a=i/l.L*Math.PI*2;l.flash[i]*=.9;const f=l.flash[i];
   dummy.position.set(Math.cos(a)*r,0,Math.sin(a)*r);dummy.scale.setScalar(((e?.045+.035*e.v:.014)*vol+f*.07)*R.app*(sel?1.25:1));dummy.updateMatrix();R.beads.setMatrixAt(i,dummy.matrix);
   tc2.copy(R.col).multiplyScalar((e?.38+f*2.8:.18)*R.dim*(ghost?.6:1));R.beads.setColorAt(i,tc2)}
  R.beads.instanceMatrix.needsUpdate=true;R.beads.instanceColor.needsUpdate=true;
  const ph=(((pos-(l.start??0))%l.L)+l.L)%l.L/l.L*Math.PI*2;
  R.comet.position.set(Math.cos(ph)*r,0,Math.sin(ph)*r);R.comet.visible=l.live&&T.playing;R.trail.visible=R.comet.visible;R.comet.children[0].material.opacity=.3*R.dim;
  const tp=R.trail.geometry.attributes.position;for(let k=0;k<60;k++){const a=ph-k*.022*(1+bp);tp.setXYZ(k,Math.cos(a)*r,0,Math.sin(a)*r)}tp.needsUpdate=true;R.trail.material.opacity=R.dim*R.app;
 }
 // 粒子
 for(let i=0;i<PN;i++){if(pl[i]<=0)continue;pl[i]-=dt*.75;const j=i*3;pv[j]*=.955;pv[j+1]=pv[j+1]*.955+dt*.25;pv[j+2]*=.955;pp[j]+=pv[j]*dt;pp[j+1]+=pv[j+1]*dt;pp[j+2]+=pv[j+2]*dt;if(pl[i]<0)pl[i]=0}
 pg.attributes.position.needsUpdate=pg.attributes.aLife.needsUpdate=pg.attributes.aCol.needsUpdate=pg.attributes.aSize.needsUpdate=true;
 for(let k=waves.length-1;k>=0;k--){const w=waves[k],u=w.userData;u.life-=dt*.55;const s=1.2+(1-u.life)*(9+u.s*5);w.scale.setScalar(s);w.material.opacity=Math.max(0,u.life)*.45*Math.min(1,u.s);if(u.life<=0){scene.remove(w);w.material.dispose();waves.splice(k,1)}}
 controls.update();if(GL)composer.render();else draw2D();UI.tickFrame();
 requestAnimationFrame(frame);
}

/* ================= 5. 界面与手势 ================= */
const UI={sel:null,hover:null,padHP:20,padLP:0,space:.3,filter:-1,seedBase:rnd(),rows:new Map(),scenes:[null,null,null,null]};
let toastT;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2400)}
const DPR=Math.min(devicePixelRatio,2);
function glyph(cvs,l,{phase=null,big=false}={}){const s=cvs.clientWidth||30;if(cvs.width!==s*DPR){cvs.width=cvs.height=s*DPR}const g=cvs.getContext('2d');g.setTransform(DPR,0,0,DPR,0,0);g.clearRect(0,0,s,s);
 const c=FAM[l.fi].c,R=s*.4,m=s/2;g.strokeStyle=c+'44';g.lineWidth=1;g.beginPath();g.arc(m,m,R,0,7);g.stroke();
 for(let i=0;i<l.L;i++){const e=l.steps[i],a=i/l.L*Math.PI*2-Math.PI/2,f=l.flash?.[i]||0;g.fillStyle=e?c:'#ffffff22';g.globalAlpha=e?.55+.45*e.v+f:1;g.beginPath();g.arc(m+Math.cos(a)*R,m+Math.sin(a)*R,(e?(big?3.2:1.8)*(.7+.5*e.v):big?1.2:.7)+f*(big?3:1.6),0,7);g.fill()}
 g.globalAlpha=1;if(phase!==null){const a=phase*Math.PI*2-Math.PI/2;g.strokeStyle='#fff';g.globalAlpha=.6;g.beginPath();g.moveTo(m,m);g.lineTo(m+Math.cos(a)*R*1.12,m+Math.sin(a)*R*1.12);g.stroke();g.globalAlpha=1}
 if(big){g.fillStyle=c;g.font='600 11px ui-monospace,monospace';g.textAlign='center';g.fillText(l.L/16+' 小节',m,m+4)}}
UI.flashRow=()=>{};
UI.layers=()=>{
 const box=$('layerList');box.replaceChildren();UI.rows.clear();const list=[...layers].sort((a,b)=>a.fi-b.fi||a.id-b.id);$('lcount').textContent=layers.filter(l=>!l.leaving).length;
 if(!list.length){box.innerHTML='<div class="empty">星环还是空的。<br>从下方唱片架拖一张进来，或掷一次 <b>灵感骰子</b>。</div>';return}
 for(const l of list){const r=document.createElement('div');r.className='lrow'+(UI.sel===l?' sel':'')+(l.muted?' muted':'')+(!l.live?' pend':'')+(l.leaving?' leaving':'');r.style.setProperty('--c',FAM[l.fi].c);if(lesson?.id===l.id)r.classList.add('lessonTrack');
  r.innerHTML='<canvas></canvas><div><b></b><small></small></div><div style="display:flex;gap:3px"><button class="mb m" title="静音">M</button><button class="mb s" title="独奏">S</button><button class="mb swap">换一换</button></div>';
  r.querySelector('b').textContent=l.name;r.querySelector('small').textContent=l.pendingLoop?'待换 · '+l.pendingLoop.name:FAM[l.fi].name+' · '+l.adj;
  const [bm,bs,swap]=r.querySelectorAll('.mb');swap.disabled=!!l.leaving;swap.title='更换'+FAM[l.fi].name+' Loop';swap.onclick=e=>{e.stopPropagation();swapTrack(l.id)};bm.classList.toggle('on',l.muted);bs.classList.toggle('on',l.solo);
  bm.onclick=e=>{e.stopPropagation();l.muted=!l.muted;applyGains();UI.layers();UI.inspect()};bs.onclick=e=>{e.stopPropagation();l.solo=!l.solo;applyGains();UI.layers()};
  r.onclick=()=>UI.select(l);box.append(r);UI.rows.set(l,r.querySelector('canvas'))}
};
UI.select=l=>{UI.sel=l;UI.layers();UI.inspect()};
UI.inspect=()=>{const el=$('insp'),l=UI.sel;if(!l||l.leaving){el.classList.remove('show');return}
 const F=FAM[l.fi],mel=l.fi>=4;UI.insLive=l.live;el.style.setProperty('--c',F.c);el.classList.add('show');
 el.innerHTML='<button id="closeInsp" type="button" aria-label="关闭音轨面板">×</button><div class="fam">'+F.en+' · '+F.name+'</div><h3></h3><p></p><canvas id="inspPat"></canvas>'+
 '<label class="sl">音量<input id="iv" type="range" min="0" max="100"></label>'+
 '<div class="row2"><button id="im">'+(l.muted?'取消静音':'静音')+'</button><button id="is">'+(l.solo?'取消独奏':'独奏')+'</button>'+
 '<button id="ivar">变奏 ⟳</button><button id="ityp">换种玩法 ⇄</button>'+(mel?'<button id="idn">八度 ↓</button><button id="iup">八度 ↑</button>':'')+
 '<button id="irm" style="grid-column:1/3;color:#ff9b8a">移出星环</button></div>';
 el.querySelector('h3').textContent=l.adj+' · '+l.name;el.querySelector('p').textContent=(l.live?'正在运行':'等待下一小节入轨')+' · '+l.tags.bars+' 小节 · 每小节 '+l.tags.strikesPerBar+' 次触发 · 种子 #'+l.seed+(l.oct?' · 八度 '+(l.oct>0?'+':'')+l.oct:'');
 $('closeInsp').onclick=()=>UI.select(null);
 const iv=$('iv');iv.value=Math.round(l.vol*100);iv.oninput=()=>{l.vol=iv.value/100;applyGains()};
 $('im').onclick=()=>{l.muted=!l.muted;applyGains();UI.layers();UI.inspect()};$('is').onclick=()=>{l.solo=!l.solo;applyGains();UI.layers();UI.inspect()};
 $('ivar').onclick=()=>swapTrack(l.id,'variation');
 $('ityp').onclick=()=>swapTrack(l.id);
 if(mel){$('idn').onclick=()=>{l.oct=Math.max(-1,l.oct-1);UI.inspect()};$('iup').onclick=()=>{l.oct=Math.min(1,l.oct+1);UI.inspect()}}
 $('irm').onclick=()=>removeLayer(l)};
// —— 唱片架：无限生成 ——
function cardLoops(){if(UI.filter<0)return FAM.map((_,fi)=>makeLoop(fi,(UI.seedBase+fi*97)%100000));
 return Array.from({length:12},(_,i)=>makeLoop(UI.filter,(UI.seedBase+i*131)%100000,i%GEN[FAM[UI.filter].id].length))}
const same=(a,b)=>a.fi===b.fi&&a.seed===b.seed&&a.vi===b.vi;
function shuffleCards(){UI.seedBase=rnd();UI.cards();$('cards').scrollLeft=0}
$('shuffle').onclick=shuffleCards;
UI.cards=()=>{
 const tabs=$('tabs');tabs.replaceChildren();[{name:'全部',c:'#fff'},...FAM].forEach((f,i)=>{const b=document.createElement('button');b.className='tab'+(UI.filter===i-1?' on':'');b.style.setProperty('--c',f.c);b.innerHTML=(i?'<i></i>':'')+f.name;b.onclick=()=>{UI.filter=i-1;UI.cards();$('cards').scrollLeft=0};tabs.append(b)});
 const sp=document.createElement('span');sp.className='sp';const nx=document.createElement('button');nx.className='tab batch';nx.style.color='var(--warm)';nx.textContent='换一批 ↻';nx.onclick=shuffleCards;tabs.append(sp,nx);
 const box=$('cards');box.replaceChildren();
 for(const l of cardLoops()){const b=document.createElement('button');b.className='card';b.style.setProperty('--c',FAM[l.fi].c);b.draggable=true;
  if(layers.some(x=>!x.leaving&&same(x,l)))b.classList.add('in');
  b.innerHTML='<canvas></canvas><div><b></b><small></small></div>';b.querySelector('b').textContent=l.name;b.querySelector('small').textContent=FAM[l.fi].name+' · '+l.adj;
  b.onclick=()=>putIn(l);b.ondragstart=e=>{e.dataTransfer.setData('text/plain',JSON.stringify([l.fi,l.seed,l.vi]));e.dataTransfer.effectAllowed='copy'};
  box.append(b);requestAnimationFrame(()=>glyph(b.querySelector('canvas'),l))}
};
function putIn(l){const ex=layers.find(x=>!x.leaving&&same(x,l));if(ex){UI.select(ex);return}
 const n=addLayer(makeLoop(l.fi,l.seed,l.vi));UI.select(n);toast(T.playing?FAM[l.fi].name+'「'+l.name+'」将在下一小节入轨':'已加入 '+FAM[l.fi].name)}
addEventListener('dragover',e=>{e.preventDefault();$('dropHint').classList.add('show')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('dropHint').classList.remove('show')});
addEventListener('drop',e=>{e.preventDefault();$('dropHint').classList.remove('show');try{const [fi,seed,vi]=JSON.parse(e.dataTransfer.getData('text/plain'));putIn(makeLoop(fi,seed,vi))}catch(_){}});
// —— 和声条 ——
UI.harmony=()=>{if(THEME.on&&THEME.prog.length){H.mood=0;H.queued=null;H.prog=[...THEME.prog];H.startBar=THEME.progBar;}
 const bar=barOf(T.step),last=barOf(Math.max(0,T.playing?T.step-1:T.step)),c=chordAt(last),cur=((last-H.startBar)%H.prog.length+H.prog.length)%H.prog.length;
 const cn=$('chordNow');cn.textContent=c.name;cn.style.color='#'+chordCol[1].getHexString();
 const pr=$('prog');pr.replaceChildren();H.prog.forEach((d,i)=>{const b=document.createElement('button');b.className='slot'+(i===cur?' cur':'');b.textContent=makeChord(d).roman;b.title='点击换和弦 · 右键删除';
  b.onclick=()=>{H.prog[i]=(d+1)%7;UI.harmony()};b.oncontextmenu=e=>{e.preventDefault();if(H.prog.length>2){H.prog.splice(i,1);UI.harmony()}};pr.append(b)});
 if(H.prog.length<8){const a=document.createElement('button');a.className='slot add';a.textContent='+';a.title='追加一个和弦';a.onclick=()=>{H.prog.push((H.prog.at(-1)+3)%7);UI.harmony()};pr.append(a)}
 const ms=$('moods');
 if(!ms.children.length)MOODS.forEach((m,i)=>{const b=document.createElement('button');b.textContent=m.name;b.title=NOTE[m.key]+' '+m.mode+' · '+m.bpm+' BPM';b.onclick=()=>{setMood(i);if(T.playing)toast('下一小节转入「'+m.name+'」')};ms.append(b)});
 Array.from(ms.children).forEach((b,i)=>{b.className='mood'+(i===H.mood?' on':'')+(i===H.queued?' q':'');b.setAttribute('aria-pressed',String(i===H.mood))})};
function onStep(step,bar,s16,c){const bs=$('beats').children;for(let k=0;k<4;k++)bs[k].classList.toggle('on',k===(s16>>2));if(s16===0){VIS.chord(c);UI.harmony();UI.scenes();guideBeat()}}
// —— 旋钮 ——
function knob(id,out,min,max,set,sens){const k=$(id),o=$(out);k.onpointerdown=e=>{k.setPointerCapture(e.pointerId);const y0=e.clientY,v0=+o.value;k.onpointermove=ev=>{const v=Math.round(Math.max(min,Math.min(max,v0+(y0-ev.clientY)*sens)));o.value=v;set(v)}};k.onpointerup=()=>k.onpointermove=null}
$('bpmOut').value=md().bpm;$('swingOut').value=18;
knob('bpmKnob','bpmOut',60,160,v=>{T.deferredBpm=null;if(A.ready)Tone.Transport.bpm.rampTo(v,.1)},.4);
knob('swingKnob','swingOut',0,70,v=>{if(A.ready)Tone.Transport.swing=v/100},.4);
UI.bpm=v=>$('bpmOut').value=v;
// —— XY 表演垫：松手回弹（DJ 式） ——
const pad=$('pad'),puck=$('puck');
function setPad(x,y,ramp=.04){UI.padLP=Math.max(0,-x);UI.space=y;const lp=x<0?20000*Math.pow(180/20000,-x):20000,hp=x>0?20*Math.pow(2600/20,x):20;UI.padHP=hp;
 if(A.ready){A.lp.frequency.rampTo(lp,ramp);if(!T.build)A.hp.frequency.rampTo(hp,ramp);A.revAmt.gain.rampTo(.5+y*2.4,ramp);A.dlyAmt.gain.rampTo(.4+y*2.2,ramp);A.dly.feedback.rampTo(.25+y*.4,ramp)}
 puck.style.left=(x*.5+.5)*100+'%';puck.style.top=(1-y)*100+'%';$('xyv').textContent=Math.abs(x)<.05&&Math.abs(y-.3)<.06?'原声':(x<-.05?'低沉 ':x>.05?'轻薄 ':'')+'空间 '+Math.round(y*100)}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);pad.classList.add('drag');const mv=ev=>{const r=pad.getBoundingClientRect();setPad(Math.max(-1,Math.min(1,(ev.clientX-r.left)/r.width*2-1)),Math.max(0,Math.min(1,1-(ev.clientY-r.top)/r.height)))};mv(e);pad.onpointermove=mv};
pad.onpointerup=pad.onpointercancel=()=>{pad.onpointermove=null;pad.classList.remove('drag');setPad(0,.3,.5)};
// —— 场景 ——
UI.scenes=()=>{const box=$('scenes');[...box.querySelectorAll('.scene')].forEach(b=>b.remove());UI.scenes_.forEach((s,i)=>{const b=document.createElement('button');b.className='scene'+(s?' full':'');b.textContent=i+1;b.title=s?'点击切换（下一小节）· 右键覆盖保存':'点击保存当前编排';
 b.onclick=()=>sceneHit(i,false);b.oncontextmenu=e=>{e.preventDefault();sceneHit(i,true)};box.append(b)})};
UI.scenes_=UI.scenes;UI.scenes_=[null,null,null,null];
function snap(){return{mood:H.mood,prog:[...H.prog],ls:layers.filter(l=>!l.leaving).map(l=>({fi:l.fi,seed:l.seed,vi:l.vi,vol:l.vol,oct:l.oct,muted:l.muted,solo:l.solo}))}}
function sceneHit(i,save){const s=UI.scenes_[i];if(!s||save){UI.scenes_[i]=snap();toast('场景 '+(i+1)+' 已保存');UI.scenes();return}
 [...layers].forEach(l=>{if(!l.leaving)removeLayer(l)});s.ls.forEach(o=>{const l=makeLoop(o.fi,o.seed,o.vi);Object.assign(l,{vol:o.vol,oct:o.oct,muted:o.muted,solo:!!o.solo});addLayer(l)});
 setMood(s.mood);queue((tm,bar)=>{H.prog=[...s.prog];H.startBar=bar},'sceneProg');toast('下一小节切到场景 '+(i+1))}
// —— 画布手势：悬停/点选/滚轮音量/双击静音 ——
const tip=$('tip');let down=null;
cv.addEventListener('pointerdown',e=>down={x:e.clientX,y:e.clientY});
cv.addEventListener('pointermove',e=>{if(e.buttons){tip.style.opacity=0;return}const l=VIS.pick(e.clientX,e.clientY);UI.hover=l;cv.style.cursor=l?'pointer':'grab';
 if(l){tip.innerHTML='<b style="color:'+FAM[l.fi].c+'">'+FAM[l.fi].name+'</b> · '+l.name+'　<span style="color:var(--mute)">滚轮音量 '+Math.round(l.vol*100)+'% · 双击静音</span>';tip.style.left=e.clientX+14+'px';tip.style.top=e.clientY+14+'px';tip.style.opacity=1}else tip.style.opacity=0});
cv.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)UI.select(VIS.pick(e.clientX,e.clientY));down=null});
cv.addEventListener('dblclick',()=>{const l=UI.hover;if(l){l.muted=!l.muted;applyGains();UI.layers();UI.inspect();toast(FAM[l.fi].name+(l.muted?' 静音':' 恢复'))}});
cv.addEventListener('wheel',e=>{const l=UI.hover;e.preventDefault();if(!l){VIEW.zoom=Math.max(.45,Math.min(2.2,VIEW.zoom*Math.exp(e.deltaY*.0012)));return}l.vol=Math.max(0,Math.min(1,l.vol-e.deltaY*.0012));applyGains();if(UI.sel===l)$('iv').value=Math.round(l.vol*100);
 tip.innerHTML='<b style="color:'+FAM[l.fi].c+'">'+FAM[l.fi].name+'</b> 音量 '+Math.round(l.vol*100)+'%'},{passive:false});
// —— 每帧更新小图 ——
UI.tickFrame=()=>{const pos=T.playing&&A.ready?Tone.Transport.getTicksAtTime(Tone.immediate())/(Tone.Transport.PPQ/4):T.step;
 for(const [l,c] of UI.rows)glyph(c,l);const ic=$('inspPat');if(ic&&UI.sel)glyph(ic,UI.sel,{big:true,phase:T.playing?(((pos-(UI.sel.start||0))%UI.sel.L)+UI.sel.L)%UI.sel.L/UI.sel.L:null})};
// —— 走带 ——
let transportBusy=false,transportStarted=false,observedContext=null,audioInitFailed=false;
function syncPlayButton(){
 const active=T.playing&&observedContext?.state==='running';
 $('play').textContent=active?'❚❚':'▶';
 $('play').setAttribute('aria-label',active?'暂停':'播放');
}
function resumeFromGesture(context){
 // Playback routes synthesized music like other media on browsers with Audio Session support.
 try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
 const resumed=context.resume(); // Request activation inside the tap, before any await.
 // Start a one-frame silent source in the same gesture for touch WebViews.
 let pulse,timer;
 if(context.state!=='running'){
  const raw=context.rawContext;
  try{
   pulse=raw.createBufferSource();pulse.buffer=raw.createBuffer(1,1,raw.sampleRate);
   pulse.connect(raw.destination);pulse.start();
  }catch{pulse?.disconnect();pulse=null}
 }
 const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Audio activation timed out')),4500)});
 return Promise.race([resumed,timeout]).finally(()=>{clearTimeout(timer);pulse?.disconnect()});
}
async function togglePlay(){
 if(transportBusy)return;
 if(audioInitFailed){location.reload();return}
 transportBusy=true;
 const intro=$('intro'),go=$('go'),hint=$('audioHint');
 try{
  if(!window.Tone||!(window.AudioContext||window.webkitAudioContext)){
   if(hint)hint.textContent='当前浏览器未提供网页音频，请用系统浏览器打开。';
   return;
  }
  const context=Tone.getContext();
  if(context!==observedContext){observedContext=context;context.on('statechange',syncPlayButton)}
  if(T.playing&&context.state==='running'){
   await context.rawContext.suspend();T.playing=false;
  }else{
   if(go)go.textContent='正在开启声音…';
   await resumeFromGesture(context);
   if(context.state!=='running')throw new Error('Audio context is '+context.state);
   if(!A.ready){
    try{initAudio();applyGains(.01)}catch(error){audioInitFailed=true;throw error}
   }
   if(!transportStarted){Tone.Transport.start('+0.08');transportStarted=true}
   T.playing=true;
   if(intro){intro.remove();toast('试着把下方的唱片拖进星环 ✦')}
  }
 }catch(error){
  console.warn('Loop Room audio',error);
  const message=audioInitFailed?'音频引擎未能启动，点按钮重新载入。':'浏览器尚未开启声音，请再点一次播放。';
  if(hint)hint.textContent=message;else toast(message);
  if(go)go.textContent=audioInitFailed?'重新载入':'▶ 再次开启声音';
 }finally{transportBusy=false;syncPlayButton()}
}
$('play').onclick=togglePlay;
$('go').onclick=togglePlay;
$('build').onclick=()=>T.playing?startBuild():toast('先开始演奏');$('brk').onclick=toggleBreak;
$('auto').onclick=()=>{T.auto=!T.auto;$('auto').classList.toggle('on',T.auto);toast(T.auto?'自动漫游开启 · 每 8 小节星环会自己演化':'自动漫游关闭')};
function dice(){const cnt=FAM.map((_,f)=>layers.filter(l=>l.fi===f&&!l.leaving).length),min=Math.min(...cnt),opts=FAM.map((_,f)=>f).filter(f=>cnt[f]===min),fi=pick(Math.random,opts);
 const l=addLayer(makeLoop(fi,rnd()));UI.select(l);toast('⚄ '+FAM[fi].name+'「'+l.name+'」'+(T.playing?' · 下一小节入轨':''))}
$('dice').onclick=dice;
addEventListener('keydown',e=>{if(['INPUT','SELECT'].includes(e.target.tagName)||(e.target.tagName==='BUTTON'&&e.key===' '))return;const k=e.key.toLowerCase();
 if(k===' '){e.preventDefault();if($('intro'))$('go').click();else togglePlay()}else if(k==='b')$('build').click();else if(k==='k')toggleBreak();else if(k==='r')dice();
 else if('1234'.includes(k)&&k)sceneHit(+k-1,e.shiftKey);else if(UI.sel&&(k==='backspace'||k==='delete'))removeLayer(UI.sel);else if(UI.sel&&k==='m'){UI.sel.muted=!UI.sel.muted;applyGains();UI.layers();UI.inspect()}else if(k==='escape')UI.select(null)});
// The lesson uses the same queued track edits and Build control as free play.
let lesson=null;
function showLesson(stage,title,detail,action){
 lesson.stage=stage;
 $('lessonTitle').textContent=title;$('lessonDetail').textContent=detail;
 $('lessonAction').textContent=action||'等待节拍…';$('lessonAction').disabled=!action;
}
function guideBuildStep(detail='听一段推进，再听低频落回来。'){
 showLesson('build','把音乐推上去',detail,'开始推进')
}
function closeLesson(){
 lesson=null;$('coach').hidden=true;UI.layers()
}
function openLesson(){
 lesson={stage:'start'};$('coach').hidden=false;
 const hat=layers.find(l=>l.fi===2&&!l.leaving&&!l.pendingLoop&&l.vol>0&&audible(l));
 if(!hat){guideBuildStep();return}
 const denser=GEN.hat.map((_,i)=>makeLoop(2,hat.seed,i))
  .filter(l=>l.tags.strikesPerBar>hat.tags.strikesPerBar)
  .sort((a,b)=>b.tags.strikesPerBar-a.tags.strikesPerBar)[0];
 if(!denser){guideBuildStep();return}
 Object.assign(lesson,{id:hat.id,original:hat,edited:denser});
 showLesson('edit','让镲片更密一点','留意高处的沙沙声。底鼓和旋律继续照原样演奏。','加密镲片');
 UI.layers()
}
function lessonAction(){
 if(!lesson)return;
 if(!T.playing||Tone.context.state!=='running'){togglePlay();return}
 const l=layers.find(x=>x.id===lesson.id);
 if(lesson.stage==='edit'||lesson.stage==='undo'){
  const undo=lesson.stage==='undo';
  if(l!==(undo?lesson.edited:lesson.original)||l.pendingLoop||l.leaving){
   guideBuildStep('这条音轨已被改动。保留你的版本，接着试一次推进。');return
  }
  const next=undo?makeLoop(l.fi,lesson.original.seed,lesson.original.vi):lesson.edited;
  lesson.expected=next;
  showLesson(undo?'restoring':'changing',undo?'原来的鼓点即将回来':'新镲片准备好了','听完这一句，下一小节自动接入。',null);
  replaceLayer(l,next);return
 }
 if(lesson.stage==='build'||lesson.stage==='again'){
  const fill=startBuild();
  if(fill){
   showLesson('landing',fill.name,'推进会持续两小节。留意落点前的节奏和落点后的应答。',null)
  }else toast('当前推进结束后可以再试');
 }
}
function guideBeat(){
 if(!lesson||!['restoring','changing'].includes(lesson.stage))return;
 const l=layers.find(x=>x.id===lesson.id);
 if(l?.pendingLoop===lesson.expected)return;
 if(l!==lesson.expected){guideBuildStep('保留你刚才的改动，接着听一次推进。');return}
 if(lesson.stage==='changing')showLesson('undo','听到镲片变密了吗？','发光的镲片轨现在演奏「'+l.name+'」。还原后听听两者的差别。','还原镲片');
 else guideBuildStep('镲片已还原。试着把整段音乐推向一个落点。')
}
function guideLanded(fill){
 if(lesson?.stage==='landing')showLesson('again',fill.name+'已落地','让尾句走完，或继续推进。轮换模式会换一种编排。','再来一次')
}
$('lessonAction').onclick=lessonAction;
$('leaveLesson').onclick=closeLesson;
$('replayLesson').onclick=()=>{if(!$('intro'))openLesson()};
$('learn').onclick=async()=>{
 if(transportBusy)return;
 await togglePlay();
 if(T.playing&&!$('intro'))openLesson()
};

// —— 开场编排 ——
[[0,1],[1,1],[2,0],[4,0],[5,2],[8,2]].forEach(([fi,vi],k)=>addLayer(makeLoop(fi,1000+k*17,vi)));
UI.scenes_[0]=snap();
UI.scenes_[1]={mood:1,prog:[...MOODS[1].prog],ls:[[0,0],[1,0],[2,2],[4,4],[5,0],[6,0],[7,1],[8,1]].map(([fi,vi],k)=>({fi,seed:2000+k*23,vi,vol:makeLoop(fi,1,vi).vol,oct:0,muted:false}))};
UI.layers();UI.cards();UI.harmony();UI.scenes();VIS.chord(chordAt(0));layoutRings();for(const R of VIS.rings.values())R.r=R.rt;resize();frame();if(!GL)setTimeout(()=>toast('当前环境不支持 WebGL，已切换为 2D 简化渲染'),1200);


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
})();
