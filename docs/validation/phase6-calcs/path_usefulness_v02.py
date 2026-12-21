"""Planning projection for protocol v0.2: probability of having shown a correct directional statement at any analysed look
up to day L, next to the single-look probability (review S3, item 5). Not a result.
Model: Brownian path with drift, information proportional to rows (0.57 per day under MCAR, m1), SE at look 360 = median P3R
SE measured in Check 4 (development seeds), theta constant over looks. Monte Carlo, 400,000 paths, fixed seed.
Usage: python3 path_usefulness_v02.py
"""
import glob
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
rng = np.random.default_rng(20261222)
days = np.arange(60, 361, 30)
info = (0.57 * (days - 1)) / (0.57 * 359)
B = 400_000
inc = rng.standard_normal((B, len(info))) * np.sqrt(np.diff(np.concatenate([[0], info])))
W = np.cumsum(inc, axis=1)

se = {}
for f in glob.glob(str(ROOT / 'validation-runs/phase6/s4/remedy4*-p6dev-shard*.jsonl')):
    for x in open(f):
        r = json.loads(x)
        cid = r['id'].split('|')[1]
        for o in r['record']:
            if o[7]:
                se.setdefault((cid, o[0]), []).append((o[6], o[9]))
print('Median SE of P3 and P3R from Check 4 (development seeds)')
med = {}
for (cid, look), v in sorted(se.items()):
    a = np.array(v, float)
    med[(cid, look)] = np.median(a, axis=0)
    print(f'   {cid} look {look:>3}: P3 {med[(cid, look)][0]:.3f}, P3R {med[(cid, look)][1]:.3f}')

name = {'C04': 'r 0.5', 'C24': 'r 0.8', 'D01': 'r 1 (boundary diagnostic)'}
print('\nP(correct directional statement): at look 360 alone | shown at least once by look 360 | shown at least once by look 180')
for cid in ('C04', 'C24', 'D01'):
    if (cid, 360) not in med:
        continue
    s = med[(cid, 360)][1]
    for lab, c in (('D = 4, E = 1, c 3.03', 3.032), ('D = 4, E = 3, c 3.37', 3.373)):
        out = []
        for th in (0.08, 0.10, 0.16, 0.20, 0.30):
            z = (W + (th / s) * info) / np.sqrt(info)
            up = z > c
            out.append(f'{th:.2f}: {up[:, -1].mean():.2f} | {up.any(1).mean():.2f} | {up[:, days <= 180].any(1).mean():.2f}')
        print(f'   {name[cid]:<26} SE {s:.3f}  {lab}:  ' + ';  '.join(out))
print('\nEquivalence with the common interval (theta = 0): needs c x SE < 0.10')
for cid in ('C04', 'C24', 'D01'):
    if (cid, 360) in med:
        s = med[(cid, 360)][1]
        c = 3.032
        p = max(0.0, math.erf((0.10 / s - c) / math.sqrt(2))) if 0.10 / s > c else 0.0
        print(f'   {name[cid]:<26} c x SE = {c * s:.3f}; P(equivalence shown at look 360 | theta = 0) = {p:.3f}; days needed for c x SE = 0.10 '
              f'(SE scaled as 1/sqrt(rows)): {360 * (c * s / 0.10) ** 2:.0f}')
