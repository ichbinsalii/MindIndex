"""Post hoc checks on Check 4 (after its results; the pre-written verdict is not changed by them).
A. How often a perfectly calibrated method would fail rule K1/K2 at the sizes used (the rule has no allowance for Monte Carlo error).
B. P3, P3R and P7-REML-t non-coverage at the design null pooled over the five cells, by look.
C. |t| beyond the t-mapped boundary (same nominal tail as c = 3.032 on the normal).
Usage: python3 k1_rule_check_s4.py
"""
import glob
import json
import math
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
rng = np.random.default_rng(20261222)


def tail2(x, df):
    k = math.exp(math.lgamma((df + 1) / 2) - math.lgamma(df / 2)) / math.sqrt(df * math.pi)
    n, a, b = 4000, x, x + 60
    h = (b - a) / n
    f = lambda u: k * (1 + u * u / df) ** (-(df + 1) / 2)
    return 2 * h / 3 * (f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n)))


cache = {}


def crit(a, df):
    if (a, df) not in cache:
        lo, hi = 0.0, 30.0
        for _ in range(40):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if tail2(mid, df) > a else (lo, mid)
        cache[(a, df)] = (lo + hi) / 2
    return cache[(a, df)]


BETA0 = {'C04', 'D01'}
data = defaultdict(list)  # (cid, look, method) -> per-dataset (sum miss, sum tail, n)
for f in glob.glob(str(ROOT / 'validation-runs/phase6/s4/remedy4[ab]-p6dev-shard*.jsonl')):
    for x in open(f):
        r = json.loads(x)
        cid = r['id'].split('|')[1]
        acc = defaultdict(lambda: [0, 0, 0])
        for o in r['record']:
            look, d, n, k = o[:4]
            if not o[7] or not (cid in BETA0 or d in (1, 3)):
                continue
            for m, e, s in (('P3', o[5], o[6]), ('P3R', o[8], o[9]), ('P7-REML-t', o[13], o[14])):
                t = abs(e / s)
                a = acc[(look, m)]
                a[0] += t > crit(0.05, n - k)
                a[1] += t > crit(0.00243, n - k)
                a[2] += 1
        for (look, m), v in acc.items():
            data[(cid, look, m)].append(v)

print('A. Probability that a calibrated method (true non-coverage 0.05) exceeds the K1 limit in one cell x look, from the measured')
print('   cluster SE of the P3R estimate, and in at least one of the 20 cell x look comparisons (independence assumed: an approximation)')
no = 1.0
for (cid, look, m), v in sorted(data.items()):
    if m != 'P3R':
        continue
    v = np.array(v, float)
    p = v[:, 0].sum() / v[:, 2].sum()
    deff = np.var(v[:, 0] - p * v[:, 2]) * len(v) / v[:, 2].sum() / max(p * (1 - p), 1e-9)
    se = math.sqrt(0.05 * 0.95 * max(deff, 1) / v[:, 2].sum())
    lim = 0.080 if look == 60 else 0.065
    q = 0.5 * math.erfc((lim - 0.05) / se / math.sqrt(2))
    no *= 1 - q
    print(f'   {cid} look {look:>3}: observed {p:.3f}, SE at 0.05 {se:.4f}, P(exceed {lim}) = {q:.2f}')
print(f'   P(at least one exceedance | calibrated) = {1 - no:.2f}')

print('\nB. Design-null non-coverage pooled over C04, D01, C24, R01, D02 [95% cluster bootstrap over datasets]')
print('   look   P3                     P3R                    P7-REML-t')
tail = {}
for look in (60, 120, 240, 360):
    out = []
    for m in ('P3', 'P3R', 'P7-REML-t'):
        v = np.array([x for (c, L, mm), xs in data.items() if L == look and mm == m for x in xs], float)
        b = v[rng.integers(0, len(v), (2000, len(v)))].sum(1)
        q = np.quantile(b[:, 0] / b[:, 2], [0.025, 0.975])
        out.append(f'{v[:, 0].sum() / v[:, 2].sum():.3f} [{q[0]:.3f}, {q[1]:.3f}]')
        tail[(look, m)] = (int(v[:, 1].sum()), int(v[:, 2].sum()))
    print(f'   {look:>4}   ' + '   '.join(out))

print('\nC. Share beyond the t-mapped boundary (nominal 0.0024 per look)')
for look in (60, 120, 240, 360):
    print(f'   look {look:>3}: ' + '; '.join(f'{m} {tail[(look, m)][0]}/{tail[(look, m)][1]} = {tail[(look, m)][0] / tail[(look, m)][1]:.4f}' for m in ('P3', 'P3R', 'P7-REML-t')))
