"""Budget for protocol v0.3 from measured PROCESS CPU (process.cpuUsage, start-up included) of the session 5 runs.
Usage: python3 budget_v03.py
"""
import glob
import gzip
import json
from pathlib import Path

import s5_common as s

RUN = s.ROOT / 'validation-runs/phase6/s5'
SIZE = {'check5': 4 * 2000, 'check6': 8 * 1000, 'check7': 2 * 20000, 'check8': 4 * 1600, 'check9': 19 * 600}
per = {}
print('A. Measured process CPU')
for c, n in SIZE.items():
    ms = 0
    for f in glob.glob(str(RUN / f'{c}-p6dev-shard*.jsonl.gz')):
        e = json.loads(gzip.open(f, 'rt').read().strip().split('\n')[-1])
        ms += e['cpuMs']
    per[c] = ms / n
    print(f'   {c}: {ms / 60000:5.1f} CPU-min for {n} datasets, {ms / n:.0f} ms per dataset')
p = (per['check5'] * SIZE['check5'] + per['check6'] * SIZE['check6']) / (SIZE['check5'] + SIZE['check6']) / 1000
b1 = 0.13
print(f'\nB. P3R for nine looks and four domains: {p:.3f} s per dataset (v0.2: 4.38 s of elapsed time). B1: {b1} s (session 3, elapsed time, not re-measured)')
h = lambda n, t: n * t / 3600
print('\nC. Stages. None of them is authorised')
print(f'   Target run v0.3: 13 new cells x 4,000 datasets, at the v0.2 rate                  {51.7 * 52000 / 144000 / 60:5.2f} CPU-h (elapsed-time rate)')
print(f'   Check 10, boundary on fresh seeds: 4 null cells x 3,000                           {h(12000, p):5.2f}')
cells = 44 + 1 + 4 + 8
print(f'   Passive pilot, v0.2 sizes (3,660 datasets), P3R + B1                              {h(3660, p + b1):5.2f}  (v0.2 estimate 4.6)')
print(f'   Passive pilot, {cells} cells x 1,000, P3R only / + B1                                 {h(cells * 1000, p):5.2f} / {h(cells * 1000, p + b1):5.2f}')
print(f'   Confirmation, v0.2 sizes (12,200 datasets), P3R + B1                              {h(12200, p + b1):5.2f}  (v0.2 estimate 15.4)')
print(f'   Confirmation, {cells} cells x 2,000, P3R + B1                                        {h(cells * 2000, p + b1):5.2f}')
q = per['check9'] / 1000
print(f'   A-4 grid, 24 configurations x 2,000, two horizons, 999 redraws                    {h(48000, q):5.2f}  (v0.1 estimate 6.9)')
print('\nD. Precision that these sizes buy: family rule PASS if the upper bound is below 0.075 and the lower bound at most 0.06 (one-sided 0.05)')
import math


def cdf(k, n, r):
    return sum(math.exp(math.lgamma(n + 1) - math.lgamma(i + 1) - math.lgamma(n - i + 1) + i * math.log(r) + (n - i) * math.log1p(-r)) for i in range(k + 1))


for n in (120, 400, 1000, 2000, 3000):
    ok = [x for x in range(int(.12 * n) + 2) if s.cp_upper(x, n, .05) < .075 and s.cp_lower(x, n, .05) <= .06]
    if not ok:
        print(f'   {n} datasets in one cell: no count gives a PASS')
        continue
    m = max(ok)
    print(f'   {n} datasets in one cell: PASS up to {m}; P(PASS) at a true 0.045 / 0.05 / 0.055 / 0.06 / 0.075: ' + ' / '.join(f'{cdf(m, n, r):.2f}' for r in (.045, .05, .055, .06, .075)))
