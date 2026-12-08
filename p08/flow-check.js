/* 纯逻辑断言：加载 theme-core.js（真实 FAM/GEN/rng/E），
   验证「主旋律 → drop → 推进」周期编排成立：
   谱面归一化、周期规划、相位、能量、窗口（不掐头去尾）、变体、
   手动动作、跳小节重锚、换曲归零、deriveLoop 的各种变体、和声与配器。 */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const orig = fs.readFileSync(path.join(__dirname, 'app-original.js'), 'utf8').split('\n');
const deps = orig.slice(33, 115).join('\n') + '\nlet UID=1;\n';
const core = fs.readFileSync(path.join(__dirname, 'theme-core.js'), 'utf8');

const sandbox = {
  Math, JSON, Set, Map, Float32Array, Array, Object, Number, String, Boolean, Symbol,
  console, module: { exports: {} }
};
vm.createContext(sandbox);
vm.runInContext(deps + '\n' + core, sandbox, { timeout: 5000 });
const X = sandbox.module.exports;
const { THEMES, deriveLoop, THEME, ARR, FLOW, FLOW_LABEL, CYCLE, DROP_BARS,
        cyclePlan, flowPos, flowStep, flowReset, flowSec, flowPresence,
        leadPresetOf, LEAD_ALT, KITS, kitOf,
        harmonizeTheme, clashStats, BS,
        barOf, baseSteps, themeSteps, normalizeTheme, setThemeShape, THEME_BEATS } = X;

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  OK   ' + name + (extra ? '  → ' + extra : '')); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  → ' + extra : '')); }
};
const section = t => console.log('\n--- ' + t + ' ---');

/* 切到指定曲目并归零，返回每小节的决策（顺带记下当时的窗口） */
function run(id, bars, seed) {
  THEME.theme = id;
  setThemeShape(THEMES[id]);
  flowReset(0, seed);
  const out = [];
  for (let b = 0; b < bars; b++) {
    const d = flowStep(b);
    d.winFrom = ARR.statementFrom;
    d.winLen = ARR.statementLen;
    out.push(d);
  }
  return out;
}

/* ================= 1. 谱面归一化：窗口 ≡ 旋律层 ================= */
section('1. 谱面归一化：整小节、偶数小节、窗口步数 ≡ 旋律层长度');
{
  const ids = Object.keys(THEMES);
  ok('11 首曲子', ids.length === 11, ids.join(','));
  let allInt = true, allEven = true, noOverflow = true, stepsMatch = true;
  const rows = [];
  for (const id of ids) {
    const raw = THEMES[id], n = normalizeTheme(raw);
    const span = Math.max(...raw.events.map(e => e.s + e.len));
    if (!Number.isInteger(n.bars)) allInt = false;
    if (n.bars % 2) allEven = false;
    if (span > n.totalSteps) noOverflow = false;
    if (n.bars * n.barSteps !== n.totalSteps) stepsMatch = false;
    rows.push(`${id} ${n.bars}小节×${n.barSteps}步=${n.totalSteps}`);
  }
  ok('小节数都是整数', allInt);
  ok('小节数都是偶数（2 小节一循环的伴奏永远对齐）', allEven);
  ok('没有任何音符超出补齐后的总步数（不掐尾）', noOverflow);
  ok('小节数 × 每小节步数 = 总步数（窗口与旋律层等长）', stepsMatch, rows.join(' | '));
  ok('deck / holy / joy 这类非整偶数小节谱面被补齐',
     normalizeTheme(THEMES.deck).bars === 16 && normalizeTheme(THEMES.holy).bars === 26
     && normalizeTheme(THEMES.joy).bars === 20,
     `deck ${normalizeTheme(THEMES.deck).bars} / holy ${normalizeTheme(THEMES.holy).bars} / joy ${normalizeTheme(THEMES.joy).bars}`);
  ok('每首都有拍号对应的拍数表', Object.keys(THEME_BEATS).length === 11);
}

/* ================= 2. 周期规划 ================= */
section('2. 周期规划：主旋律 → drop → 推进，周期 ≥ 32，推进 ≥ 8');
{
  let allOk = true, minBuild = 99, repsOk = true, sumOk = true;
  const rows = [];
  for (const id of Object.keys(THEMES)) {
    const p = cyclePlan(THEMES[id]);
    rows.push(`${id} ${p.bars}×${p.reps}+${p.dropBars}+${p.buildBars}=${p.cyc}`);
    if (p.cyc < CYCLE) allOk = false;
    if (p.themeBars + p.dropBars + p.buildBars !== p.cyc) sumOk = false;
    minBuild = Math.min(minBuild, p.buildBars);
    if (p.reps !== (p.bars <= 12 ? 2 : 1)) repsOk = false;
  }
  ok('周期都不短于 32 小节', allOk);
  ok('旋律段 + drop + 推进 = 周期', sumOk);
  ok('推进段 ≥ 8 小节', minBuild >= 8, '最短 ' + minBuild);
  ok('≤12 小节唱两遍，否则一遍', repsOk);
  ok('drop 固定 4 小节', DROP_BARS === 4);
  console.log('       ' + rows.join('\n       '));
}

/* ================= 3. 周期相位 ================= */
section('3. 周期相位：第一部分直接给主旋律，然后 drop，再推进');
{
  const r = run('jingle', 64);
  const p = cyclePlan(THEMES.jingle);
  ok('第 1 小节就是主旋律（pos=0）', r[0].phase === 'theme' && r[0].form === 'full' && r[0].pos === 0);
  ok('旋律段占前 ' + p.themeBars + ' 小节',
     r.slice(0, p.themeBars).every(d => d.phase === 'theme' && d.form === 'full'));
  ok('接着是 drop ' + p.dropBars + ' 小节',
     r.slice(p.themeBars, p.themeBars + p.dropBars).every(d => d.phase === 'drop' && d.form === 'drop'));
  ok('最后是推进 ' + p.buildBars + ' 小节',
     r.slice(p.themeBars + p.dropBars, p.cyc).every(d => d.phase === 'build' && d.form === 'none'));
  ok('tb 从 0 走到 ' + (p.bars - 1), r.slice(0, p.bars).every((d, i) => d.tb === i));
  ok('第二个周期从主旋律重新开始', r[p.cyc].phase === 'theme' && r[p.cyc].cycle === 1);
  ok('CORE 里没有 SECTIONS 段落表', !/const SECTIONS=\[\{id:'build'/.test(core));
}

/* ================= 4. 短曲两遍 ================= */
section('4. 短曲唱两遍：第 2 遍 tb 归零、窗口不重立');
{
  const s = run('silent', 40);
  const p = cyclePlan(THEMES.silent);
  ok('silent 唱两遍', p.reps === 2 && p.themeBars === 24);
  ok('第 1 遍 rep=0、第 2 遍 rep=1',
     s.slice(0, 12).every(d => d.rep === 0) && s.slice(12, 24).every(d => d.rep === 1));
  ok('第 2 遍的 tb 重新从 0 开始', s[12].tb === 0 && s[11].tb === 11);
  ok('旋律段整段 24 小节', s.slice(0, 24).every(d => d.phase === 'theme'));
  ok('第 2 遍不重立窗口（起点仍是 bar 0）',
     s.slice(0, 24).every(d => d.winFrom === 0 && d.winLen === 24));
  ok('第 2 遍配器推一点（变体标签带「第2遍」）',
     /第2遍/.test(s[12].variant.label), s[12].variant.label);
}

/* ================= 5. 能量 ================= */
section('5. 能量：旋律段高位拱形、drop 最高、推进段线性爬升');
{
  const r = run('jingle', 32);
  const p = cyclePlan(THEMES.jingle);
  const themeE = r.slice(0, p.themeBars).map(d => d.E);
  const dropE = r.slice(p.themeBars, p.themeBars + p.dropBars).map(d => d.E);
  const buildE = r.slice(p.themeBars + p.dropBars, p.cyc).map(d => d.E);
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  ok('旋律段能量保持高位（最低 > .6）', Math.min(...themeE) > .6, Math.min(...themeE).toFixed(3));
  ok('drop 能量 ≥ 旋律段均值', Math.max(...dropE) >= avg(themeE),
     `${Math.max(...dropE).toFixed(3)} vs ${avg(themeE).toFixed(3)}`);
  const bmin = Math.min(...buildE);
  ok('推进段先塌下来再爬升（最低 < .5，末 > 最低 + .3）',
     bmin < .5 && buildE[buildE.length - 1] > bmin + .3,
     `${buildE[0].toFixed(3)} → 最低 ${bmin.toFixed(3)} → 末 ${buildE[buildE.length - 1].toFixed(3)}`);
  ok('相邻小节能量变化 ≤ .34（升 +.17 / 降 −.30 + 抖动）',
     r.every((d, i) => i === 0 || Math.abs(d.E - r[i - 1].E) <= .34));
  const dp = flowPresence(.9, 'drop');
  ok('flowPresence 在 drop 全开',
     dp.continuation === 1 && dp.counter === 1 && dp.rhythm === 1 && dp.harmony === 1);
  ok('推进段主题轨只出稀疏碎片',
     flowPresence(.3, 'none').theme > 0 && flowPresence(.3, 'none').theme < .4,
     String(flowPresence(.3, 'none').theme));
  ok('旋律段主题轨密度由窗口锁决定（不在 flowPresence 里给）',
     flowPresence(.9, 'full').theme === 0);
}

/* ================= 6. 窗口：完整、不重立、不掐头去尾 ================= */
section('6. 旋律窗口：整段完整、幂等、不重立、唱完即关');
{
  const r = run('jingle', 96);
  const p = cyclePlan(THEMES.jingle);
  ok('旋律段窗口从 bar 0 起、长度 = 旋律段',
     r[0].winFrom === 0 && r[0].winLen === p.themeBars, `${r[0].winFrom} / ${r[0].winLen}`);
  ok('旋律段每小节 singing=true', r.slice(0, p.themeBars).every(d => d.singing === true));
  ok('drop 与推进段没有窗口',
     r.slice(p.themeBars, p.cyc).every(d => d.winFrom === -1 && d.winLen === 0 && !d.singing));
  ok('窗口内每小节窗口不变（不会被重立）',
     r.slice(0, p.themeBars).every(d => d.winFrom === 0 && d.winLen === p.themeBars));
  ok('窗口唱完即关闭（bar ' + p.themeBars + '）', r[p.themeBars].winFrom === -1);
  ok('下一周期窗口重新从 bar ' + p.cyc + ' 起',
     r[p.cyc].winFrom === p.cyc && r[p.cyc].winLen === p.themeBars);
  ok('窗口步数 ≡ 旋律层长度',
     (p.themeBars / p.reps) * THEMES.jingle.barSteps === normalizeTheme(THEMES.jingle).totalSteps);
}

/* ================= 7. 跳小节：强制从小节线开始 ================= */
section('7. 跳小节 / 中途进入窗口：永远从第一个音唱起');
{
  /* A. 窗口还没立起来就落在半途（刚开启 / 切后台回来）：重锚到本小节 */
  THEME.theme = 'jingle';
  setThemeShape(THEMES.jingle);
  flowReset(0);
  const d = flowStep(5);
  ok('中途进入窗口 → 重锚到本小节，从第 1 个音唱',
     ARR.statementFrom === 5 && d.tb === 0 && d.rep === 0 && d.phase === 'theme',
     `from=${ARR.statementFrom} tb=${d.tb}`);
  ok('重锚后窗口仍是完整长度', ARR.statementLen === FLOW.themeBars);

  /* B. 窗口已经在唱，再跳小节：不重锚，旋律靠图层按 L 取模续上 */
  THEME.theme = 'jingle';
  setThemeShape(THEMES.jingle);
  flowReset(0);
  for (let b = 0; b < 5; b++) flowStep(b);
  FLOW.bar = -1;
  const d2 = flowStep(10);
  ok('窗口内跳小节不重锚（起点仍是 bar 0）',
     ARR.statementFrom === 0 && d2.tb === 10, `from=${ARR.statementFrom} tb=${d2.tb}`);
  ok('跳过的这一小节仍在窗口内', d2.singing === true);
}

/* ================= 8. 手动动作 ================= */
section('8. 手动动作：sing / drop / next / build，唱的时候绝不掐断');
{
  THEME.theme = 'jingle';
  setThemeShape(THEMES.jingle);
  flowReset(0);
  const p = cyclePlan(THEMES.jingle);
  for (let b = 0; b < p.themeBars + p.dropBars + 3; b++) flowStep(b);   // 推进段第 4 小节
  ARR.originBar = 30;                          // 等价于 flowAction('sing', 30)
  FLOW.bar = -1;
  const d = flowStep(30);
  ok('sing：本小节就是旋律段第 1 小节', d.phase === 'theme' && d.tb === 0 && d.form === 'full',
     `${d.phase} tb=${d.tb}`);
  ok('sing：窗口从本小节起、长度完整',
     ARR.statementFrom === 30 && ARR.statementLen === FLOW.themeBars);

  FLOW.pendingNext = true;
  const during = flowStep(31);
  ok('唱的时候挂起 next：窗口不动、旋律继续',
     during.singing && ARR.statementFrom === 30 && FLOW.pendingNext === true);
  for (let b = 32; b < 30 + FLOW.themeBars; b++) flowStep(b);
  const after = flowStep(30 + FLOW.themeBars);
  ok('窗口结束后 next 生效：pos 归零、周期号 +1',
     after.pos === 0 && after.cycle === 1 && after.phase === 'theme',
     `pos=${after.pos} cycle=${after.cycle} ${after.phase}`);
  ok('next 生效后挂起标记清空', FLOW.pendingNext === false);

  const b1 = 30 + FLOW.themeBars + 1;
  const { cycle } = flowPos(b1);
  ARR.originBar = b1 - (FLOW.themeBars + FLOW.dropBars);   // 等价于 flowAction('build', b1)
  FLOW.bar = -1;
  const back = flowStep(b1);
  ok('build：落在推进段第 1 小节且周期号不变',
     back.phase === 'build' && back.pos === FLOW.themeBars + FLOW.dropBars && back.cycle === cycle,
     `${back.phase} pos=${back.pos} cycle=${back.cycle}`);

  ARR.originBar = b1 - FLOW.themeBars;                     // 等价于 flowAction('drop', b1)
  FLOW.bar = -1;
  const dr = flowStep(b1);
  ok('drop：落在落点第 1 小节', dr.phase === 'drop' && dr.form === 'drop', dr.phase);
}

/* ================= 9. 换曲归零 ================= */
section('9. 换曲归零：直接唱主旋律');
{
  const r = run('jingle', 20);
  ok('归零后第 1 小节就是主旋律', r[0].phase === 'theme' && r[0].pos === 0 && r[0].form === 'full');
  ok('归零后周期号为 0', r[0].cycle === 0);
  ok('归零后周期规划跟着曲目走',
     FLOW.buildBars === cyclePlan(THEMES.jingle).buildBars && FLOW.dropBars === DROP_BARS);
  const s = run('silent', 5);
  ok('换曲后窗口从 bar 0 起、长度 = 新曲旋律段',
     s[0].winFrom === 0 && s[0].winLen === cyclePlan(THEMES.silent).themeBars);
}

/* ================= 10. 完整一遍：一个音符都不丢 ================= */
section('10. 完整一遍：一个音符都不丢、不变奏');
{
  THEME.theme = 'jingle';
  setThemeShape(THEMES.jingle);
  THEME.fullStatement = true; THEME.fullSteps = themeSteps();
  const full = deriveLoop(7, 3000, 0, 1, flowSec(0), 'theme', 0);
  const src = THEMES.jingle.events;
  ok('主题轨长度 = 谱面总步数', full.L === themeSteps(), `${full.L} / ${themeSteps()}`);
  ok('音符数 = 谱面音符数', full.steps.filter(Boolean).length === src.length,
     `${full.steps.filter(Boolean).length} / ${src.length}`);
  ok('每个音都带固定主音音级 tp', full.steps.filter(Boolean).every(s => s.tp !== undefined));
  ok('音高与原谱逐音相同',
     JSON.stringify(full.steps.filter(Boolean).map(s => s.tp)) === JSON.stringify(src.map(e => e.deg)),
     JSON.stringify(full.steps.filter(Boolean).slice(0, 6).map(s => s.tp)));
  ok('标注为「完整一遍」', full.themeVariation === '完整一遍', full.themeVariation);
  const thin = deriveLoop(7, 3000, 0, .2, flowSec(0), 'theme', 0);
  ok('浓度降到 .2 也不丢音', thin.steps.filter(Boolean).length === src.length);
  THEME.fullStatement = false; THEME.fullSteps = themeSteps();
  const frag = deriveLoop(7, 3000, 0, .6, flowSec(0), 'theme', 0);
  ok('窗口外主题轨 = 2 小节碎片', frag.L === baseSteps() && frag.themeVariation === '主题碎片',
     `${frag.L} / ${frag.themeVariation}`);
  ok('碎片比完整一遍少得多', frag.steps.filter(Boolean).length < src.length / 2);
}

/* ================= 11. 变体落地 ================= */
section('11. 变体落地：卡农 / 尾巴加花 / 对位加厚 / 换主奏');
{
  THEME.theme = 'jingle';
  setThemeShape(THEMES.jingle);
  THEME.fullStatement = true; THEME.fullSteps = themeSteps(); THEME.canon = true;
  const canon = deriveLoop(6, 3000, 0, 1, flowSec(0), 'continuation', 0);
  ok('卡农轨长度 = 谱面总步数', canon.L === themeSteps(), String(canon.L));
  ok('卡农标注', canon.themeVariation === '卡农·延后2小节', canon.themeVariation);
  const src = THEMES.jingle.events, delay = baseSteps();
  ok('卡农音符数 = 主题去掉最后 2 小节',
     canon.steps.filter(Boolean).length === src.filter(e => e.s + delay < themeSteps()).length);
  THEME.canon = false;

  THEME.stmtTail = true;
  THEME.barHint = ARR.statementFrom + ARR.statementLen - 1;
  const tail = deriveLoop(6, 3000, 0, 1, flowSec(0), 'continuation', 0);
  ok('尾巴加花只在窗口最后一小节生效', tail.themeVariation === '尾巴加花', tail.themeVariation);
  THEME.stmtTail = false;

  const thinC = deriveLoop(3, 3000, 0, .3, flowSec(0), 'counter', 0);
  THEME.stmtThicken = true;
  const thickC = deriveLoop(3, 3000, 0, .3, flowSec(0), 'counter', 0);
  ok('对位加厚后音符更多',
     thickC.steps.filter(Boolean).length >= thinC.steps.filter(Boolean).length,
     `${thinC.steps.filter(Boolean).length} → ${thickC.steps.filter(Boolean).length}`);
  THEME.stmtThicken = false;
  THEME.fullStatement = false; THEME.fullSteps = themeSteps();

  ok('leadPresetOf 有同气质备选', Object.keys(LEAD_ALT).length >= 8, Object.keys(LEAD_ALT).join(','));
  ok('换主奏只改 lead 音色', leadPresetOf('arp') === kitOf('jingle').arp);
}

/* ================= 12. 和声由旋律推出 ================= */
section('12. 和声由旋律推出，每小节一个和弦，与旋律窗口同相位');
{
  let lenOk = true, rangeOk = true;
  for (const id of Object.keys(THEMES)) {
    THEME.theme = id;
    setThemeShape(THEMES[id]);
    if (THEME.prog.length !== THEME.bars) lenOk = false;
    if (THEME.prog.some(d => d < 0 || d > 6)) rangeOk = false;
  }
  ok('11 首的进行长度都 = 谱面小节数，且和弦都在 0..6', lenOk && rangeOk);
  let auto = 0, hard = 0;
  for (const id of Object.keys(THEMES)) {
    const n = normalizeTheme(THEMES[id]);
    auto += clashStats(n, harmonizeTheme(n, n.barSteps)).clash;
    hard += clashStats(n, [0, 3, 4, 0]).clash;
  }
  ok('自动和声的小二度冲突 ≤ 硬写的 1/3', auto <= hard / 3, `自动 ${auto} / 硬写 ${hard}`);
}

/* ================= 13. 每首曲子一套专属配器 ================= */
section('13. 每首曲子一套专属配器');
{
  ok('KITS 覆盖 11 首', Object.keys(KITS).length === 11);
  ok('主奏音色不止一种',
     new Set(Object.values(KITS).map(k => k.lead)).size >= 8,
     [...new Set(Object.values(KITS).map(k => k.lead))].join(','));
  ok('速度按曲目走（不是写死一个值）',
     new Set(Object.values(KITS).map(k => k.bpm)).size >= 6,
     [...new Set(Object.values(KITS).map(k => k.bpm))].join(','));
  ok('kitOf 兜底到 jingle', kitOf('不存在') === KITS.jingle);
}

/* ================= 14. 决策返回的字段够外部用 ================= */
section('14. 决策返回的字段够外部用');
{
  const r = run('jingle', 40);
  const d = r[20];
  ok('flowStep 返回相位',
     ['pos', 'cycle', 'phase', 'rep', 'tb', 'inTheme', 'inDrop'].every(k => k in d),
     JSON.stringify({ pos: d.pos, cycle: d.cycle, phase: d.phase }));
  ok('flowStep 返回能量与窗口', typeof d.E === 'number' && 'singing' in d);
  ok('flowSec 带密度与形态',
     d.sec && d.sec.presence && ['theme', 'drop', 'build'].includes(d.sec.id), d.sec && d.sec.id);
  ok('FLOW_LABEL 有三种形态',
     FLOW_LABEL.none && FLOW_LABEL.full && FLOW_LABEL.drop, JSON.stringify(FLOW_LABEL));
  ok('FLOW.hist 记录相位', FLOW.hist.length > 0);
}

console.log(`\n结果: ${pass} 通过 / ${fail} 失败`);
if (fail) process.exitCode = 1;
