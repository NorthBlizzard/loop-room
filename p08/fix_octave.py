#!/usr/bin/env python3
"""修 themes_v2.json 的八度偏移。

ly2theme.py 的 \\relative 解析里 shift 会累加，把 deg 推到 5~8 个八度以上。
这里只做八度归一化，不改 deg mod 7 —— 旋律形状原样保留。

折叠量的选法（不是随便减 7 的倍数）：
  引擎的 _leadPitch 是  m = 60 + key + 音阶半音[tp%7] + 12*floor(tp/7)，
  末尾有 while(m>88)m-=12 / while(m<60)m+=12 的硬折回。
  deg 一旦超出安全范围，旋律轮廓会被折坏（最高音被折到低八度）。
  所以对每首枚举 shift = 7*k，只保留「折后全部 MIDI 落在 60~88」的 k，
  再从可行解里选音域中心最接近 70 的（主奏音色在中音区最好听）。
"""
import json
import sys
import os

KEY_PC = {'c': 0, 'd': 2, 'f': 5, 'g': 7}
SCALE = [0, 2, 4, 5, 7, 9, 11]
MIDI_LO, MIDI_HI = 60, 88


def midi_of(tp, key):
    return 60 + key + SCALE[((tp % 7) + 7) % 7] + 12 * (tp // 7)


def pick_shift(degs, key):
    lo, hi = min(degs), max(degs)
    cands = []
    for k in range(-2, 14):
        s = 7 * k
        nlo, nhi = lo - s, hi - s
        ms = [midi_of(t, key) for t in range(nlo, nhi + 1)]
        if min(ms) < MIDI_LO or max(ms) > MIDI_HI:
            continue
        center = (min(ms) + max(ms)) / 2
        cands.append((abs(center - 70), s, nlo, nhi, min(ms), max(ms)))
    if not cands:
        raise SystemExit(f'无可行八度折叠（跨度 {hi - lo} 半音超过一个八度安全区）')
    cands.sort()
    return cands[0]


def main(src, dst):
    d = json.load(open(src))
    out = {}
    report = []
    for k, v in d.items():
        key = KEY_PC[v['key']]
        degs = [e[1] for e in v['events']]
        _, s, nlo, nhi, mlo, mhi = pick_shift(degs, key)
        ev = [[e[0], e[1] - s, e[2], e[3]] for e in v['events']]
        out[k] = dict(v)
        out[k]['events'] = ev
        out[k]['octShift'] = s
        # 越界检查：延音尾巴跨过 totalSteps 会让旋律在循环点被截断
        over = [e for e in ev if e[0] + e[2] > v['totalSteps']]
        out[k]['tailOverflow'] = len(over)
        report.append((k, v['key'], s, nlo, nhi, mlo, mhi,
                       v['barSteps'], v['bars'], v['totalSteps'], len(ev), len(over)))

    json.dump(out, open(dst, 'w'), ensure_ascii=False)

    print(f'{"曲目":8s} key shift   deg 范围   midi 范围  barSteps  bars  steps  音数  尾越界')
    for r in report:
        print(f'{r[0]:8s} {r[1]:3s} {r[2]:5d}  {r[3]:3d}~{r[4]:<3d}  {r[5]:3d}~{r[6]:<3d}  '
              f'{r[7]:7d} {r[8]:6.1f} {r[9]:6d} {r[10]:5d} {r[11]:7d}')
    print(f'\n输出: {dst}')


if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    main(os.path.join(here, '..', 'p07', 'themes_v2.json'),
         os.path.join(here, 'themes_v2_fixed.json'))
