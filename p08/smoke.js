/* P0.7 冒烟测试：stub 浏览器 / Tone.js / Three.js，
   验证完整 IIFE 能加载，且「完整一遍」「固定音高」「换曲」「极简 UI 接口」都真的能跑。
   全部通过公开的 LR_THEME_API 状态快照断言，不直接触碰 IIFE 内部变量。 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const code = fs.readFileSync(path.join(__dirname, 'app-p08.js'), 'utf8');
const cache = new Map();
function stub(name) {
  if (cache.has(name)) return cache.get(name);
  const target = function () {};
  const proxy = new Proxy(target, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 1;
      if (k === 'then') return undefined;
      if (k === 'toString') return () => '';
      if (k === 'value' || k === 'length' || k === 'width' || k === 'height' || k === 'sampleRate') return 1;
      if (k === 'classList' || k === 'style' || k === 'children' || k === 'dataset') return stub(String(k));
      return stub(String(k));
    },
    set() { return true; },
    apply() {
      if (name === 'querySelectorAll' || name === 'getElementsByTagName' || name === 'getElementsByClassName') {
        return [stub('el0'), stub('el1'), stub('el2')];
      }
      return stub('call');
    },
    construct() { return stub('new'); },
    has() { return true; }
  });
  cache.set(name, proxy);
  return proxy;
}

const windowObj = { LR3: stub('LR3') };
const sandbox = {
  window: windowObj,
  document: stub('document'),
  navigator: stub('navigator'),
  Tone: stub('Tone'),
  console,
  Math, JSON, Date, Map, Set, Promise, Symbol, Float32Array, Array, Object, Number, String, Boolean,
  addEventListener() {}, removeEventListener() {},
  requestAnimationFrame() { return 0; },
  setTimeout() { return 0; }, clearTimeout() {},
  performance: { now: () => 0 },
  innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2,
  matchMedia() { return { matches: false, addListener() {}, addEventListener() {} }; },
  getComputedStyle() { return stub('computedStyle'); },
  location: { reload() {} },
  AudioContext: function AudioContext() { return stub('audioContext'); },
  webkitAudioContext: function webkitAudioContext() { return stub('audioContext'); },
  Option: function Option(text, value) { return { text, value, title: '' }; },
  Image: function Image() { return stub('image'); },
  Audio: function Audio() { return stub('audio'); },
  CustomEvent: function CustomEvent() { return stub('event'); },
  Event: function Event() { return stub('event'); },
  DOMParser: function DOMParser() { return stub('domparser'); }
};
sandbox.globalThis = sandbox;
sandbox.self = sandbox;

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  OK   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  ' + extra : '')); }
};

try {
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'app-p08.js', timeout: 8000 });
  ok('模块加载无异常（完整 IIFE 执行完毕）', true);
  for (const k of ['LR_STYLE_HOOK', 'LR_THEME_API', 'LR_THEME_DECIDE']) {
    ok(`window.${k} 已暴露`, k in windowObj);
  }
  const api = windowObj.LR_THEME_API;
  let s = api.state();
  ok('初始为自由模式', s.on === false);
  ok('初始不在完整陈述态', s.playingFull === false);
  ok('初始无主题轨（未劫持 layers）', s.themeTrack === null);
  ok('初始暴露 11 首旋律', s.themes.length === 11, JSON.stringify(s.themes));
  ok('包含用户点名的 4 首', ['jingle', 'last', 'alliwant', 'santa'].every(i => s.themes.includes(i)));
  ok('三首现代曲目的名称标明是原创旋律',
     ['last', 'alliwant', 'santa', 'snow'].every(i => /原创旋律/.test(
        require('./theme-core.js').THEMES[i].name)));
  ok('编排上下文存在且是 32 小节周期模式', api.context().arrangement.mode === 'cycle'
     && api.context().arrangement.cycle === 32);
  ok('上下文暴露相位与能量', typeof api.context().arrangement.energy === 'number'
     && typeof api.context().arrangement.pos === 'number'
     && typeof api.context().arrangement.phase === 'string');
  ok('上下文暴露四个相位动作', JSON.stringify(api.context().arrangement.actions)
     === JSON.stringify(['sing', 'drop', 'next', 'build']));
  ok('上下文不再暴露固定段落表', api.context().arrangement.sections === undefined);
  ok('上下文带旋律名，无版权标注字段',
     typeof api.context().theme.name === 'string' && api.context().theme.publicDomain === undefined);

  // 未播放时 queue 会立刻执行回调，所以 setMode 在这里同步生效
  api.setMode(true);
  s = api.state();
  ok('切到圣诞主题模式成功', s.on === true);
  ok('第一部分直接给主旋律', s.phase === 'theme' && s.pos === 0 && s.form === 'full',
     `${s.phase} / ${s.pos} / ${s.form}`);
  ok('开启即在唱完整旋律', s.playingFull === true && s.fullFrom === s.bar,
     `${s.playingFull} / ${s.fullFrom} / ${s.bar}`);
  ok('周期规划：旋律 + drop + 推进 = 周期',
     s.cyc >= 32 && s.themeBars + s.dropBars + s.buildBars === s.cyc,
     `${s.themeBars} + ${s.dropBars} + ${s.buildBars} = ${s.cyc}`);
  ok('推进段 ≥ 8 小节', s.buildBars >= 8, String(s.buildBars));
  ok('状态行给出形态名', typeof s.label === 'string' && s.label.length > 0, s.label);

  const t0 = s.themeTrack;
  ok('存在主题轨状态快照', !!t0);
  ok('旋律段主题轨是完整一遍', !!t0 && t0.L === s.totalSteps,
     t0 ? `${t0.L} / ${s.totalSteps}` : 'null');
  ok('其余派生轨是 2 小节短循环', s.otherTracks.length > 0
     && s.otherTracks.every(o => o.L === 2 * s.barSteps),
     `${s.barSteps} 步/小节 → ${2 * s.barSteps}`);
  ok('其余轨全部使用 Jingle Bells 套件的音色',
     s.otherTracks.every(o => ['kick', 'clap', 'sleigh', 'saw', 'glass', 'sparkle', 'glock', 'tinkle'].includes(o.p)),
     JSON.stringify(s.otherTracks.map(o => o.p)));

  const themeProg = JSON.stringify(s.prog);
  ok('进入时和声由旋律自动推出（每小节一个和弦）',
     Array.isArray(s.prog) && s.prog.length === s.bars, `${s.prog.length} / ${s.bars}`);
  ok('和声不再是硬写 I-IV-V-I', themeProg !== JSON.stringify([0, 3, 4, 0]), themeProg);
  ok('H.prog 与旋律推出的和声一致', JSON.stringify(s.harmony) === themeProg,
     JSON.stringify(s.harmony));
  ok('主题模式锁定大调并暂停自动漫游', s.mood === 0 && s.auto === false,
     `mood=${s.mood} auto=${s.auto}`);
  ok('切换后原有 layer 未被增删', s.layers >= 6, String(s.layers));

  // ---- 旋律段：完整一遍 ----
  const bar0 = s.bar;
  ok('窗口从旋律段第 1 小节起、长度 = 旋律段',
     s.fullFrom === bar0 && s.fullLen === s.themeBars, `${s.fullFrom} / ${s.fullLen}`);
  ok('第 1 个周期是原样', s.variant === '原样', String(s.variant));
  ok('主题轨长度 = 谱面总步数', !!t0 && t0.L === s.totalSteps, t0 ? `${t0.L} / ${s.totalSteps}` : 'null');
  ok('主题轨解析出 51 个音符（Jingle Bells 权威谱）', !!t0 && t0.notes === 51,
     t0 ? String(t0.notes) : 'null');
  ok('51 个音全部带固定主音音级 tp',
     !!t0 && t0.tps.length === 51 && t0.tps.every(x => Number.isInteger(x)),
     t0 ? JSON.stringify(t0.tps.slice(0, 8)) : 'null');
  ok('开头 6 个音都是 mi（Jingle / Jingle）',
     !!t0 && JSON.stringify(t0.tps.slice(0, 6)) === JSON.stringify([2, 2, 2, 2, 2, 2]));
  ok('「jingle all the way」= E G C D E',
     !!t0 && JSON.stringify(t0.tps.slice(6, 11)) === JSON.stringify([2, 4, 0, 1, 2]));
  ok('结尾落在主音上', !!t0 && t0.tps[t0.tps.length - 1] === 0,
     t0 ? String(t0.tps[t0.tps.length - 1]) : 'null');
  ok('主奏音色为钢片琴 carol', !!t0 && t0.preset === 'carol', t0 ? t0.preset : 'null');
  ok('主题轨处于激活状态', !!t0 && t0.active === true);
  ok('相位 start 对齐到窗口第一小节', !!t0 && t0.start === s.fullFrom * s.barSteps,
     t0 ? `${t0.start} / ${s.fullFrom * s.barSteps}` : 'null');
  ok('和弦相位与旋律第一小节对齐', s.progBar === s.fullFrom, `${s.progBar} / ${s.fullFrom}`);

  // ---- 主旋律电平必须明显高于伴奏 ----
  const gv = api.gainView();
  const thG = gv.find(x => x.role === 'theme');
  const otherG = gv.filter(x => x.role !== 'theme' && x.active);
  ok('增益快照可读取', Array.isArray(gv) && gv.length >= 6, String(gv.length));
  ok('主题轨使用钢片琴音色', !!thG && thG.preset === 'carol', thG ? thG.preset : 'null');
  ok('主旋律输出增益 > 1.0', !!thG && thG.out > 1.0, thG ? thG.out.toFixed(3) : 'null');
  ok('主旋律至少是伴奏的 2 倍',
     !!thG && otherG.length > 0 && thG.out > Math.max(...otherG.map(x => x.out)) * 2,
     thG ? `${thG.out.toFixed(3)} vs ${Math.max(...otherG.map(x => x.out)).toFixed(3)}` : 'null');
  ok('伴奏在完整一遍时确实退让（≤ 基准 × .63）',
     otherG.every(x => x.out <= x.base * .63),
     JSON.stringify(otherG.map(x => +(x.out / x.base).toFixed(2))));
  const g0 = thG ? thG.out : 0;
  api.requestStyle('主旋律响一点');
  const g1 = api.gainView().find(x => x.role === 'theme').out;
  ok('风格框可再抬高主旋律', g1 > g0 * 1.1, `${g0.toFixed(3)} → ${g1.toFixed(3)}`);
  api.requestStyle('主旋律太响');
  const g2 = api.gainView().find(x => x.role === 'theme').out;
  ok('风格框可把主旋律压回来', g2 < g0, `${g1.toFixed(3)} → ${g2.toFixed(3)}`);
  api.setThemeGain(.85);

  // ---- 窗口内推进：主题轨一字不改 ----
  const sig0 = t0.sig, start0 = t0.start;
  const mid = api.debugAdvance(bar0 + 3);
  ok('窗口内经过 3 小节后主题 steps 一字未改', !!mid && mid.sig === sig0);
  ok('窗口内相位不重置、长度不变',
     !!mid && mid.start === start0 && mid.L === s.totalSteps);
  const last = api.debugAdvance(bar0 + s.themeBars - 1);
  ok('窗口最后一小节仍是完整一遍',
     !!last && last.L === s.totalSteps && last.sig === sig0 && last.start === start0,
     last ? `${last.L} / start ${last.start}` : 'null');

  // ---- 窗口结束后必须退出，进入 drop ----
  const after = api.debugAdvance(bar0 + s.themeBars);
  ok('窗口唱完即离开', api.state().playingFull === false);
  ok('离开窗口后主题轨退回 2 小节碎片', !!after && after.L === 2 * s.barSteps,
     after ? `${after.L} / ${2 * s.barSteps}` : 'null');
  ok('唱完进入 drop（落点）',
     api.state().phase === 'drop' && api.state().form === 'drop',
     `${api.state().phase} / ${api.state().pos}`);
  ok('唱完一遍 sings = 1', api.state().sings === 1, String(api.state().sings));

  // ---- drop 之后是推进，推进衔接下一段主旋律 ----
  const inBuild = api.debugAdvance(bar0 + s.themeBars + s.dropBars);
  ok('drop 之后进入推进段',
     api.state().phase === 'build' && api.state().pos === s.themeBars + s.dropBars,
     `${api.state().phase} / ${api.state().pos}`);
  ok('推进段主题轨只有稀疏碎片', !!inBuild && inBuild.L === 2 * s.barSteps);

  // ---- 第 2 个周期换一套变体 ----
  const t2 = api.debugAdvance(bar0 + s.cyc);
  ok('第 2 个周期换一套变体（非原样）',
     !!api.state().variant && api.state().variant !== '原样', String(api.state().variant));
  ok('第 2 个周期的窗口同样完整',
     !!t2 && t2.L === s.totalSteps && api.state().playingFull === true,
     t2 ? `${t2.L} / ${api.state().playingFull}` : 'null');
  ok('第 2 个周期的窗口不掐断（长度 = 旋律段）',
     api.state().fullLen === s.themeBars, String(api.state().fullLen));
  ok('第 2 个周期从主旋律第 1 小节起（不掐头）',
     api.state().fullFrom === bar0 + s.cyc && api.state().barInPass === 0,
     `${api.state().fullFrom} / ${api.state().barInPass}`);

  // ---- 能量真的在起伏 ----
  const Es = api.state().hist.map(h => h.E);
  ok('能量在 0..1 内', Es.every(e => e >= 0 && e <= 1));
  ok('能量有起伏（跨度 > .3）', Math.max(...Es) - Math.min(...Es) > .3,
     `${Math.min(...Es).toFixed(2)} ~ ${Math.max(...Es).toFixed(2)}`);
  let maxJump = 0;
  for (let i = 1; i < Es.length; i++) maxJump = Math.max(maxJump, Math.abs(Es[i] - Es[i - 1]));
  ok('单小节能量跳变有上限（升 +.17 / 降 −.30 + 抖动）', maxJump <= .34, maxJump.toFixed(4));

  // ---- 四个相位动作 ----
  /* 相位动作必须在窗口外点：窗口内点 next / build 只会挂起（不掐断旋律）。 */
  const toPos = (pos) => {
    const q = api.state();
    const delta = ((pos - q.pos) % q.cyc + q.cyc) % q.cyc;
    return api.debugAdvance(q.bar + delta) && api.state().bar;
  };
  toPos(s.themeBars + s.dropBars);                       // 推进段第 1 小节
  ok('推到推进段第 1 小节',
     api.state().phase === 'build' && api.state().pos === s.themeBars + s.dropBars,
     `${api.state().phase} / ${api.state().pos}`);
  api.act('sing');
  s = api.state();
  ok('「唱一遍」从主旋律第 1 个音开始',
     s.phase === 'theme' && s.form === 'full' && s.playingFull === true && s.pos === 0,
     `${s.phase} / ${s.pos}`);
  const startSing = s.themeTrack.start;
  api.act('sing');
  ok('窗口内再点「唱一遍」不会重立窗口（不掐断）',
     api.state().themeTrack.L === s.totalSteps && api.state().themeTrack.start === startSing,
     `${api.state().themeTrack.start} vs ${startSing}`);
  api.act('next');
  ok('窗口内点「换一轮」只挂起、不掐断旋律',
     api.state().playingFull === true && api.state().pendingNext === true
     && api.state().themeTrack.start === startSing,
     `${api.state().playingFull} / ${api.state().pendingNext}`);
  api.debugAdvance(s.fullFrom + s.themeBars);
  ok('唱完后「换一轮」生效：pos 归零、周期号 +1、直接唱新变体',
     api.state().pos === 0 && api.state().pendingNext === false
     && api.state().phase === 'theme' && api.state().cycle === s.cycle + 1,
     `${api.state().pos} / ${api.state().phase} / ${api.state().cycle}`);
  toPos(s.themeBars + s.dropBars);
  api.act('build');
  ok('「重推进」回到推进段起点',
     api.state().phase === 'build' && api.state().pos === s.themeBars + s.dropBars,
     `${api.state().phase} / ${api.state().pos}`);
  api.act('drop');
  ok('「落点」跳到 drop 第 1 小节',
     api.state().phase === 'drop' && api.state().pos === s.themeBars,
     `${api.state().phase} / ${api.state().pos}`);

  // ---- 换曲归零 ----
  api.setTheme('silent');
  s = api.state();
  ok('可切换到 Silent Night', s.theme === 'silent', s.theme);
  ok('换曲后直接从主旋律开始',
     s.phase === 'theme' && s.pos === 0 && s.playingFull === true,
     `${s.phase} / ${s.pos} / ${s.playingFull}`);
  ok('换曲后周期规划跟着变（12 小节 ×2 + 4 drop + 8 推进）',
     s.bars === 12 && s.reps === 2 && s.dropBars === 4 && s.buildBars === 8 && s.themeBars === 24,
     `${s.bars}×${s.reps} + ${s.dropBars} + ${s.buildBars} → ${s.cyc}`);
  ok('换曲后套件跟着换（Silent Night 主奏是钢片琴 celesta）',
     s.themeTrack.preset === 'celesta', s.themeTrack.preset);
  ok('换曲后和声随新旋律改变', JSON.stringify(s.harmony) !== themeProg,
     JSON.stringify(s.harmony));
  ok('换曲后主题轨音符数随之改变（Silent Night 权威谱 47 音）',
     s.themeTrack.notes === 47, String(s.themeTrack.notes));
  ok('Silent Night 窗口长度 = 12 × 2 = 24', s.fullLen === 24, String(s.fullLen));
  const sBar = s.bar;
  const st2 = api.debugAdvance(sBar + 12);
  ok('第 2 遍不重立窗口（窗口起点不变，主题轨按第 2 遍重铺）',
     api.state().fullFrom === sBar && api.state().playingFull === true
     && !!st2 && st2.L === s.totalSteps && st2.start === (sBar + 12) * s.barSteps,
     `窗口 ${api.state().fullFrom} / 轨 ${st2 ? st2.start : 'null'} / 期望 ${(sBar + 12) * s.barSteps}`);
  ok('第 2 遍配器推一点（变体带「第2遍」）',
     /^第2遍/.test(api.state().variant || ''), String(api.state().variant));
  const lock = api.debugLock(true);
  ok('外部篡改 mood / prog / 相位会被锁纠正',
     lock.mood === 0 && lock.queued === null
     && JSON.stringify(lock.prog) === JSON.stringify(api.state().harmony)
     && lock.startBar === api.state().progBar,
     JSON.stringify(lock));
  api.debugAdvance(sBar + s.themeBars);
  ok('Silent Night 窗口唱完即退出',
     api.state().playingFull === false && api.state().phase === 'drop',
     `${api.state().playingFull} / ${api.state().phase}`);
  api.nextTheme();
  s = api.state();
  ok('可换下一首旋律', s.theme === 'wish', s.theme);
  ok('从任意状态换曲都会回到周期原点并直接唱',
     s.phase === 'theme' && s.pos === 0 && s.playingFull === true,
     `${s.phase} / ${s.pos}`);
  api.setTheme('alliwant');
  ok('可切到 All I Want 风格', api.state().theme === 'alliwant');
  api.setTheme('last');
  ok('可切到 Last Christmas 风格', api.state().theme === 'last');
  api.setTheme('jingle');
  ok('可切回 Jingle Bells', api.state().theme === 'jingle');
  api.requestStyle('换个旋律');
  ok('风格框「换个旋律」同样归零到周期原点',
     api.state().phase === 'theme' && api.state().pos === 0,
     `${api.state().phase} / ${api.state().pos}`);

  // ---- 风格框映射到相位动作 ----
  api.requestStyle('唱一遍');
  ok('风格框「唱一遍」= 立刻唱',
     api.state().form === 'full' && api.state().playingFull === true, api.state().form);
  toPos(api.state().themeBars + api.state().dropBars);
  const cyc0 = api.state().cycle;
  api.requestStyle('换一轮');
  ok('风格框「换一轮」= 新周期、周期号 +1',
     api.state().phase === 'theme' && api.state().pos === 0
     && api.state().cycle === cyc0 + 1,
     `${api.state().phase} / ${api.state().cycle} vs ${cyc0}`);
  toPos(api.state().themeBars + api.state().dropBars);
  api.requestStyle('推进');
  ok('风格框「推进」= 回到推进段起点',
     api.state().phase === 'build'
     && api.state().pos === api.state().themeBars + api.state().dropBars,
     `${api.state().phase} / ${api.state().pos}`);

  // ---- 旧接口兼容 ----
  api.setSection('theme');
  ok('旧接口 setSection("theme") 等价于唱一遍',
     api.state().form === 'full' && api.state().playingFull === true);
  toPos(api.state().themeBars + api.state().dropBars);
  api.setSection('drop');
  ok('旧接口 setSection("drop") 等价于跳到落点', api.state().phase === 'drop');
  api.setSection('breakdown');
  ok('旧接口 setSection("breakdown") 等价于回到推进', api.state().phase === 'build');

  api.setThemeGain(.95);
  ok('主旋律突出程度可调', Math.abs(api.state().themeGain - .95) < 1e-6);
  api.setHQ(true);
  ok('高清模式可开启', api.state().hq === true);
  api.setHQ(false);
  ok('高清模式可关闭', api.state().hq === false);
  api.applyStyle({ themeGain: .8 });
  ok('风格指令可改增益', Math.abs(api.state().themeGain - .8) < 1e-6);
  api.surge();
  ok('T 键立即唱一遍',
     api.state().form === 'full' && api.state().playingFull === true
     && api.state().themeTrack.L === api.state().totalSteps);

  // ---- 回到自由模式 ----
  api.setMode(false);
  s = api.state();
  ok('可回到自由模式', s.on === false);
  ok('回自由模式后主题轨已释放', s.themeTrack === null);
  ok('回自由模式后所有 layer 恢复自由循环',
     s.freeLayersOK === true, JSON.stringify(s.otherTracks.slice(0, 2)));
  ok('回自由模式后和声已还原', JSON.stringify(s.prog) !== themeProg,
     JSON.stringify(s.prog));
  ok('回自由模式后不再处于完整一遍', s.playingFull === false);
} catch (e) {
  fail++;
  console.log('  FAIL 运行异常: ' + e.name + ': ' + e.message);
  console.log(String(e.stack).split('\n').slice(0, 8).join('\n'));
}

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
if (fail) process.exitCode = 1;
