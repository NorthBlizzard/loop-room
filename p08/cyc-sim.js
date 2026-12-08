/* 32 小节周期模拟：用真实 FAM/GEN/rng 加载 theme-core.js，
   逐小节跑 flowStep，打印相位 / 形态 / 能量 / 变体。 */
const fs = require('fs'), vm = require('vm'), path = require('path');
const orig = fs.readFileSync(path.join(__dirname, 'app-original.js'), 'utf8').split('\n');
const deps = orig.slice(33, 115).join('\n') + '\nlet UID=1;\n';
const core = fs.readFileSync(path.join(__dirname, 'theme-core.js'), 'utf8');
const sandbox = { Math, JSON, Set, Map, Float32Array, Array, Object, Number, String,
  Boolean, Symbol, console, module: { exports: {} } };
vm.createContext(sandbox);
vm.runInContext(deps + '\n' + core, sandbox, { timeout: 5000 });
const X = sandbox.module.exports;
const { FLOW, flowStep, flowReset, cyclePlan, THEMES, ARR, THEME, setBS } = X;

console.log('=== 每首的周期规划 ===');
for (const id of Object.keys(THEMES)) {
  const p = cyclePlan(THEMES[id]);
  console.log(`${id.padEnd(8)} 小节 ${String(p.bars).padStart(2)}  遍数 ${p.reps}  旋律段 ${String(p.themeBars).padStart(2)}  drop ${p.dropBars}  推进段 ${String(p.buildBars).padStart(2)}  周期 ${p.cyc}`);
}

console.log('\n=== jingle：3 个周期的相位 / 形态 / 能量 / 变体 ===');
setBS(THEMES.jingle.barSteps || 16);
THEME.theme = 'jingle';
flowReset(0);
const rows = [];
for (let b = 0; b < 96; b++) {
  const d = flowStep(b);
  d.win = `${ARR.statementFrom}..${ARR.statementFrom + ARR.statementLen - 1}`;
  rows.push(d);
}
for (const r of rows.slice(0, 72)) {
  console.log(`bar ${String(r.bar).padStart(3)} pos ${String(r.pos).padStart(2)} ${r.phase.padEnd(5)} ` +
    `rep ${r.rep} tb ${String(r.tb).padStart(2)} form ${r.form.padEnd(5)} E ${r.E.toFixed(3)} ` +
    `sing ${r.singing ? 'Y' : 'n'} win ${r.win} ` +
    `var ${r.variant ? r.variant.label : '-'}`);
}
