/* 运行时验证：每首曲子开启主题模式后，各声部 preset 是否真的各不相同 */
const fs = require('fs'), vm = require('vm'), path = require('path');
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
      if (name === 'querySelectorAll' || name === 'getElementsByTagName' || name === 'getElementsByClassName')
        return [stub('el0'), stub('el1'), stub('el2')];
      return stub('call');
    },
    construct() { return stub('new'); },
    has() { return true; }
  });
  cache.set(name, proxy); return proxy;
}
const windowObj = { LR3: stub('LR3') };
const sandbox = {
  window: windowObj, document: stub('document'), navigator: stub('navigator'), Tone: stub('Tone'),
  console, Math, JSON, Date, Map, Set, Promise, Symbol, Float32Array, Array, Object, Number, String, Boolean,
  addEventListener() {}, removeEventListener() {}, requestAnimationFrame() { return 0; },
  setTimeout() { return 0; }, clearTimeout() {}, performance: { now: () => 0 },
  innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2,
  matchMedia() { return { matches: false, addListener() {}, addEventListener() {} }; },
  getComputedStyle() { return stub('computedStyle'); }, location: { reload() {} },
  AudioContext: function () { return stub('audioContext'); },
  webkitAudioContext: function () { return stub('audioContext'); },
  Option: function (t, v) { return { text: t, value: v, title: '' }; },
  Image: function () { return stub('image'); }, Audio: function () { return stub('audio'); },
  CustomEvent: function () { return stub('event'); }, Event: function () { return stub('event'); },
  DOMParser: function () { return stub('domparser'); }
};
sandbox.globalThis = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox, { timeout: 8000 });
const api = windowObj.LR_THEME_API;
api.setMode(true);

const rows = [];
for (const id of api.state().themes) {
  api.setTheme(id);
  const s = api.state();
  const t = s.themeTrack;
  const others = s.otherTracks.map(o => `${o.role}:${o.p}`).sort().join(' ');
  rows.push({ id, name: s.name, bpm: null, lead: t ? t.preset : '-', others,
             sig: [t ? t.preset : '-', others].join('|') });
}
console.log('=== 每首的声部 preset ===');
for (const r of rows) console.log(`${r.id.padEnd(9)} 主奏 ${String(r.lead).padEnd(9)} | ${r.others}`);
const uniq = new Set(rows.map(r => r.sig));
console.log(`\n不同的配器组合数：${uniq.size} / ${rows.length}`);
const dup = rows.filter((r, i) => rows.findIndex(x => x.sig === r.sig) !== i).map(r => r.id);
console.log('重复的曲目：', dup.length ? dup.join(',') : '无');

/* 推进段低能量时，每个声部是否还在出声（早先 counter / rhythm 会被整轨静音） */
const core = require('./theme-core.js');
const fs2 = require('fs'), vm2 = require('vm');
const orig = fs2.readFileSync(path.join(__dirname, 'app-original.js'), 'utf8').split('\n');
const deps = orig.slice(33, 115).join('\n') + '\nlet UID=1;\n';
const sb = { Math, JSON, Set, Map, Float32Array, Array, Object, Number, String, Boolean, Symbol,
  console, module: { exports: {} } };
vm2.createContext(sb);
vm2.runInContext(deps + '\n' + fs2.readFileSync(path.join(__dirname, 'theme-core.js'), 'utf8'), sb, { timeout: 5000 });
const X = sb.module.exports;
console.log('\n=== 推进段最低能量（E=.20）时各声部的音符数（2 小节 loop）===');
for (const id of ['jingle', 'silent', 'noel', 'holy']) {
  const th = X.THEMES[id];
  X.setBS(th.barSteps || 16);
  X.THEME.theme = id;
  X.THEME.bars = Math.round(th.bars); X.THEME.totalSteps = th.totalSteps;
  X.THEME.genes = X.themeGenes(th);
  X.THEME.prog = X.harmonizeTheme(th, X.BS);
  X.flowReset(0);
  const sec = { id: 'build', label: '推进', len: 32, enter: [],
    presence: X.flowPresence(.2, 'none') };
  const famOf = { kick: 0, snare: 1, hat: 2, perc: 3, bass: 4, chord: 5, arp: 6, lead: 7, air: 8 };
  const out = [];
  for (const [f, fi] of Object.entries(famOf)) {
    const role = X.ROLE_OF[f] || 'rhythm';
    const d = X.deriveLoop(fi, 1234, 0, .6, sec, role, 0);
    const n = d.steps.filter(Boolean).length;
    out.push(`${f}(${X.kitOf(id)[f]}):${n}`);
  }
  console.log(`${id.padEnd(7)} ${out.join('  ')}`);
}
