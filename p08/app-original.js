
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
let UID=1;
function makeLoop(fi,seed,vi){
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
 A.bus=new Tone.Gain(1);A.duck=new Tone.Gain(1);A.duck.connect(A.bus);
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
 pan.connect(out);out.connect(['chord','arp','air','lead','bass'].includes(f)?A.duck:A.bus);
 if(REV[l.fi])out.connect(N(new Tone.Gain(REV[l.fi])).connect(A.revAmt));
 if(DLY[l.fi])out.connect(N(new Tone.Gain(DLY[l.fi])).connect(A.dlyAmt));
 const into=(...chain)=>{chain.forEach(n=>N(n));chain.reduce((a,b)=>(a.connect(b),b)).connect(pan);return chain[0]};
 let syn,play,body,lfo;const p=l.preset;
 const fm=(dec,h=3.01,mi=12)=>new Tone.FMSynth({harmonicity:h,modulationIndex:mi,envelope:env(.001,dec,0,dec),modulation:{type:'sine'},modulationEnvelope:env(.001,dec*.4,0,.2)});
 const poly=(o,e,vol=-8)=>{const s=new Tone.PolySynth(Tone.Synth,{oscillator:o,envelope:e});s.volume.value=vol;s.maxPolyphony=12;return s};
 if(f==='kick'){syn=into(new Tone.MembraneSynth({pitchDecay:.03+t*.04,octaves:6,envelope:env(.001,.3+t*.3,0,.05)}));
  play=(e,tm)=>{syn.triggerAttackRelease(midi(24+md().key+(md().key>6?-12:0)+5),'8n',tm,e.v);duckAt(tm,e.v)}}
 else if(f==='snare'){
  syn=new Tone.NoiseSynth({envelope:env(.001,p==='clap'?.14:.17,0,.05)});into(syn,new Tone.Filter({frequency:p==='clap'?1200+t*500:1800+t*1500,type:'bandpass',Q:p==='clap'?1.3:.7}));
  if(p==='snare'){body=into(new Tone.MembraneSynth({pitchDecay:.01,octaves:2,envelope:env(.001,.12,0,.05)}));body.volume.value=-6}
  play=(e,tm)=>{if(p==='clap'){[0,.011,.022].forEach(o=>syn.triggerAttackRelease(.01,tm+o,e.v*.7))}
   syn.triggerAttackRelease(.12,tm+(p==='clap'?.033:0),e.v);body?.triggerAttackRelease(190,'32n',tm,e.v*.8)}}
 else if(f==='hat'){syn=new Tone.NoiseSynth({envelope:env(.001,.04,0,.02)});into(syn,new Tone.Filter({frequency:7200+t*2600,type:'highpass'}));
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
  if(p==='bell'){syn=fm(1.2,3.01,10);syn.volume.value=-12}
  else if(p==='piano')syn=new Tone.Synth({oscillator:{type:'custom',partials:[1,.45,.22,.12,.06,.03]},envelope:env(.004,1.2,.12,1)});
  else if(p==='flute')syn=new Tone.Synth({oscillator:{type:'sine'},envelope:env(.07,.2,.8,.5)});
  else{syn=new Tone.MonoSynth({oscillator:{type:p==='saw'?'fatsawtooth':'square'},portamento:.03,filter:{Q:2,type:'lowpass'},envelope:env(.01,.3,.6,.4),filterEnvelope:{attack:.01,decay:.3,sustain:.4,release:.4,baseFrequency:500,octaves:3}});syn.volume.value=-13}
  if(p==='piano'||p==='flute')syn.volume.value=-6;
  if(p==='flute'||p==='saw')into(syn,new Tone.Vibrato(5.2,.07));else into(syn);
  play=(e,tm,c,i,sx)=>{let m=sn(c.d+e.rel,5)+12*l.oct;while(m>88)m-=12;while(m<60)m+=12;syn.triggerAttackRelease(midi(m),Math.max(.08,(e.len||2)*sx*.9),tm,e.v)}}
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
function applyGains(ramp=.06,at){if(!A.ready)return;for(const l of layers)if(l.voice){const g=audible(l)?l.vol*l.vol*1.1:0;l.voice.out.gain.rampTo(g,ramp,at)}}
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
 const step=T.step,s16=step%16,bar=step>>4,sx=Tone.Time('16n').toSeconds();
 if(s16===0)barStart(time,bar);
 const c=chordAt(bar);
 playLanding(step,time,c,sx);
 for(const l of layers){if(!l.live||!l.voice)continue;const i=((step-l.start)%l.L+l.L)%l.L,e=l.steps[i];
  if(e&&audible(l)){l.voice.play(e,time,c,i,sx);Tone.Draw.schedule(()=>VIS.hit(l,i,e),time)}}
 if(T.build)playBuild(T.build,(bar-T.build.bar)*16+s16,time,c,sx);
 Tone.Draw.schedule(()=>onStep(step,bar,s16,c),time);
 T.step++;
}
function barStart(time,bar){
 const landing=T.build&&bar===T.build.bar+2;
 if(landing){T.bridgeFill=T.build.fill;T.build=null;T.bridgeStart=bar*16}
 if(T.build&&bar===T.build.bar+1)T.build.cut=T.build.fill.cut;
 if(T.bridgeStart!==null&&bar*16-T.bridgeStart>=32){
  T.bridgeStart=null;T.bridgeFill=null;
  if(T.deferredBpm!==null){setTempo(T.deferredBpm,time);T.deferredBpm=null}
 }
 const ops=T.ops;T.ops=new Map();for(const op of ops.values())op(time,bar);
 applyGains(landing?.008:.018,time);
 if(landing)dropAt(time);
 if(T.auto&&bar>0&&bar%8===0&&bar!==T.lastAutoBar){T.lastAutoBar=bar;Tone.Draw.schedule(autopilot,time)}
 Tone.Draw.schedule(()=>{UI.layers();UI.harmony();if(UI.sel&&UI.sel.live!==UI.insLive)UI.inspect()},time);
}
// Unkeyed edits retain their insertion order. A new edit to the same key supersedes its predecessor.
function queue(fn,key=Symbol()){
 T.ops.delete(key);
 if(T.playing||T.ops.size)T.ops.set(key,fn);
 else fn(Tone.now(),T.step>>4)
}
function addLayer(l){l.live=false;layers.push(l);if(A.ready)l.voice=makeVoice(l);VIS.addRing(l);
 queue((tm,bar)=>{l.live=true;l.start=bar*16;if(!T.playing)applyGains(.018,tm)});UI.layers();UI.cards();return l}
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
  Object.assign(next,{vol:old.vol,oct:old.oct,muted:old.muted,solo:old.solo,live:true,start:bar*16});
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
 const k=step-T.bridgeStart;
 if(k<0||k>=32)return;
 // First beat locked to the incoming kick; a thinning upper-percussion pickup spans the seam.
 const kick=k===0;
 const fill=T.bridgeFill||fills[0];
 const answer=fill.reply.find(([at])=>at===k);
 // Tonal replies are transition effects. Leave solos and a silent rhythm section clear.
 if(answer&&!layers.some(l=>l.live&&l.solo)&&layers.some(l=>l.fi<4&&l.vol>0&&audible(l))){
  fillNote(fill,time,chord,answer[1],.50*(1-k/40),sx*.8)
 }
 const grid=kick||fill.bridge.includes(k);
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
if(GL){composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.7,.45,.16);composer.addPass(bloom);composer.addPass(new OutputPass())}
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
const core=new THREE.Mesh(new THREE.IcosahedronGeometry(1,48),new THREE.ShaderMaterial({uniforms:coreU,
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
 let bp=0;if(T.build&&A.ready)bp=Math.max(0,Math.min(1,(pos-T.build.bar*16)/32));
 controls.autoRotateSpeed+=((.35+bp*7)-controls.autoRotateSpeed)*.05;
 VIS.fovKick*=.93;camera.fov=42-bp*9+VIS.fovKick*14;camera.updateProjectionMatrix();
 bloom.strength=.68+bp*.8+UI.space*.35;bloom.radius=.42+UI.space*.25;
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
UI.harmony=()=>{const bar=T.step>>4,c=chordAt(Math.max(0,(T.playing?T.step-1:T.step)>>4)),cur=((Math.max(0,(T.playing?T.step-1:T.step)>>4)-H.startBar)%H.prog.length+H.prog.length)%H.prog.length;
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

})();
