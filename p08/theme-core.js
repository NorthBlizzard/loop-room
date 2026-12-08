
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

if(typeof module!=="undefined")module.exports={THEMES,M,themeGenes,continuePhrase,deriveLoop,THEME,ARR,rolePresence,ROLE_OF,ROLE_LABEL,ROLES,DEF_SEC,XP,KITS,kitOf,XV,FULL_STEPS,inStatement,clamp01,harmonizeTheme,clashStats,HSCALE,hpc,hDegs,FLOW,FLOW_LABEL,CYCLE,DROP_BARS,cyclePlan,flowPos,flowRng,flowStep,flowReset,flowSec,flowPresence,pickVariant,thickenVariant,normalizeTheme,setThemeShape,THEME_BEATS,leadPresetOf,LEAD_ALT,BS,barOf,setBS,baseSteps,themeSteps};
