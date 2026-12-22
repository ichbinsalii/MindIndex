"""Planning projection for protocol v0.2, not a result: precision of the theta_E3 (OLS) interval over the core grid (Check 4c)
and the probability of a correct directional statement, at look 360 alone and at least once by a given look (review S3 item 5).
Model: normal statistics with independent increments, information 1/SE^2 at each look (median oracle SE, Check 4c), theta
constant over looks, common two-sided constants of boundary_v02.out. 400,000 paths, fixed seed.
Usage: python3 path_usefulness_v02.py
"""
import glob
import json
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
rng = np.random.default_rng(20261222)
man = {c['id']: c['cell'] for c in json.loads((ROOT / 'docs/phase6/target-manifest-v0.2.json').read_text())['cells']}
se = defaultdict(list)
for f in glob.glob(str(ROOT / 'validation-runs/phase6/s4/oracle4c-p6dev-shard*.jsonl')):
    for x in open(f):
        r = json.loads(x)
        for look, n, s in r['record']:
            se[(r['id'].split('|')[1], look)].append(s)
fit = defaultdict(list)
for f in glob.glob(str(ROOT / 'validation-runs/phase6/s4/remedy4[ab]-p6dev-shard*.jsonl')):
    for x in open(f):
        r = json.loads(x)
        for o in r['record']:
            if o[7]:
                fit[(r['id'].split('|')[1], o[0])].append(o[9])
cells = ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'D01']
print('A. Median oracle SE of the OLS coefficient (units: SD per 30 minutes)')
print('   cell  r    psi  rho_x   look 60   120     180     240     360    fitted P3R at 360 (Check 4)')
for c in cells:
    x = man[c]
    m = [np.median(se[(c, L)]) if len(se[(c, L)]) >= 50 else np.nan for L in (60, 120, 180, 240, 360)]
    fv = f"{np.median(fit[(c, 360)]):.3f}" if (c, 360) in fit else '-'
    print(f"   {c}   {x['reliability']:<4} {x['psi']:<4} {x['rhoX']:<5}  " + '  '.join(f'{v:6.3f}' for v in m) + f'    {fv}')

B = 400_000
looks_all = np.arange(60, 361, 30)
Z = rng.standard_normal((B, len(looks_all)))


def paths(cell, theta, first, c):
    looks = looks_all[looks_all >= first]
    info = np.maximum.accumulate(np.array([1 / np.median(se[(cell, L)]) ** 2 for L in looks]))
    inc = np.diff(np.concatenate([[0], info]))
    s = np.cumsum(Z[:, :len(looks)] * np.sqrt(inc) + theta * inc, axis=1)
    up = s / np.sqrt(info) > c
    return up[:, -1].mean(), up.any(1).mean(), up[:, looks <= 180].any(1).mean()


print('\nB. P(correct directional statement): at look 360 alone | at least once by 360 | at least once by 180.  D = 4, E = 1, looks 120-360, c = 2.948')
print('   cell  r    psi  rho_x  theta 0.08             0.16                  0.30                  0.50')
for c in cells:
    x = man[c]
    print(f"   {c}   {x['reliability']:<4} {x['psi']:<4} {x['rhoX']:<5}  " + '   '.join('{:.2f} | {:.2f} | {:.2f}'.format(*paths(c, th, 120, 2.948)) for th in (0.08, 0.16, 0.30, 0.50)))
print('\nC. First analysed look 60 (c 3.032) against 120 (c 2.948), and E = 3 (c 3.297): shown at least once by look 360, theta 0.16 / 0.30')
for c in cells:
    a, b, d = [[paths(c, th, f, k)[1] for th in (0.16, 0.30)] for f, k in ((60, 3.032), (120, 2.948), (120, 3.297))]
    print(f'   {c}: first look 60 {a[0]:.3f} / {a[1]:.3f};  first look 120 {b[0]:.3f} / {b[1]:.3f};  first look 120, E = 3 {d[0]:.3f} / {d[1]:.3f}')
print('\nD. theta_E3 with an 80% chance of a correct statement at least once by look 360 (D = 4, E = 1, looks 120-360), and equivalence')
for c in cells:
    lo, hi = 0.0, 2.0
    for _ in range(14):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if paths(c, mid, 120, 2.948)[1] < 0.8 else (lo, mid)
    s = np.median(se[(c, 360)])
    print(f'   {c}: theta {hi:.2f};  c x SE at look 360 = {2.948 * s:.3f} (equivalence needs < 0.10, i.e. about {360 * (2.948 * s / 0.10) ** 2 / 365:.0f} years of data if SE falls as 1/sqrt(rows))')
