"""Post hoc look at Check 11 (after its results were read; not part of its rules). Usage: python3 posthoc_s6.py"""
import contextlib
import io

import numpy as np

import s5_common as s

with contextlib.redirect_stdout(io.StringIO()):
    import aggregate_s6_check11 as a

print('A. Rule 2 with more digits (primary domain, carryover 0.5, day 120)')
c, h = 'E0.4-dailyzero-carry50', 1
r, e = a.ratio(a.D[c][:, h, 0, 5], a.target(c, h))
print(f'   FWD / target {r:.5f}, SE {e:.5f}, 95% interval [{r - 1.96 * e:.5f}, {r + 1.96 * e:.5f}]')
print('   Both effect domains together (dataset as the unit):')
for c in ('E0.4-dailyzero-carry50', 'E0.4-dailyzero'):
    for hh, L in enumerate(a.H):
        t = a.target(c, hh)
        out = []
        for nm, x in (('OLS', a.D[c][:, hh][:, [0, 2], 0]), ('FWD', a.D[c][:, hh][:, [0, 2], 5]), ('GLS', a.OLD[c][:, hh][:, [0, 2], 2])):
            r, e = a.ratio(x.mean(1), t)
            out.append(f'{nm} {r:.3f} [{r - 1.96 * e:.3f}, {r + 1.96 * e:.3f}]')
        print(f'   {c:24s} day {L:3d}: ' + ';  '.join(out))

print('\nB. Paired difference FWD - OLS as a share of the target, both effect domains, all effect configurations without carryover')
for hh, L in enumerate(a.H):
    num, den = 0, 0
    for c in a.IDS:
        if a.beta(c) and 'carry' not in c:
            num = num + (a.D[c][:, hh][:, [0, 2], 5] - a.D[c][:, hh][:, [0, 2], 0]).mean(1)
            den = den + a.target(c, hh)
    r, e = a.ratio(num, den)
    print(f'   day {L}: {r:+.4f} [{r - 1.96 * e:+.4f}, {r + 1.96 * e:+.4f}]')

print('\nC. The G5-all ratio for the three estimators at day 120, one primary domain; w = share of people without any effect')
U = .1
for c in ('E0.2-dailyzero', 'E0.4-dailyzero', 'E0.2-daily30', 'E0.4-daily30'):
    for nm, x in (('OLS', a.D[c][:, 1, 0, :2]), ('FWD', a.D[c][:, 1, 0, 5:7]), ('GLS', a.OLD[c][:, 1, 0, 2:4])):
        out = []
        for lv in (.05, .01):
            sig = x[:, 1] <= lv
            F, P = (sig & (x[:, 0] > 0)).mean(), (sig & (x[:, 0] < 0)).mean()
            out.append(f'level {lv}: power {P:.3f}, wrong sign {F:.4f}, ' + ', '.join(f'w {w}: {(w * lv + (1 - w) * F) / (w * lv + (1 - w) * (P + F)):.3f}' for w in (.25, .5, .8)))
        print(f'   {c:15s} {nm}  ' + ';  '.join(out))
