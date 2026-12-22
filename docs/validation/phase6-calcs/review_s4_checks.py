"""Checks of factual claims in review S4 against the committed records and the generator's formulas (no new simulation).
Usage: python3 review_s4_checks.py
"""
import glob
import json
import math
from collections import Counter, defaultdict
from pathlib import Path
from statistics import NormalDist

ROOT = Path(__file__).resolve().parents[3]
nd = NormalDist()


def ttail2(x, df):
    k = math.exp(math.lgamma((df + 1) / 2) - math.lgamma(df / 2)) / math.sqrt(df * math.pi)
    f = lambda u: k * (1 + u * u / df) ** (-(df + 1) / 2)
    n, a, b = 4000, x, x + 60
    h = (b - a) / n
    return 2 * h / 3 * (f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n)))


cache = {}


def tcrit(a, df):
    if (a, df) not in cache:
        lo, hi = 0.0, 30.0
        for _ in range(45):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if ttail2(m, df) > a else (lo, m)
        cache[(a, df)] = (lo + hi) / 2
    return cache[(a, df)]


truth = json.loads((ROOT / 'docs/validation/phase6-targets-v0.2/truth-v0.2.json').read_text())['cells']
DOM = ['reaction', 'attention', 'working_memory', 'processing_speed']
rows = []
for f in glob.glob(str(ROOT / 'validation-runs/phase6/s4/remedy4[ab]-p6dev-shard*.jsonl')):
    for x in open(f):
        r = json.loads(x)
        chk, cid, rep = r['id'].split('|')
        for o in r['record']:
            rows.append((chk, cid, int(rep), *o[:13]))
C = 2.948
a120 = 2 * (1 - nd.cdf(C))
print(f'A. Boundary c = {C}: two-sided nominal tail per look {a120:.5f} (review: 0.00320); c = 3.032: {2 * (1 - nd.cdf(3.032)):.5f}')
isnull = lambda cid, d: cid in ('C04', 'D01') or d in (1, 3)
ex, n = Counter(), Counter()
for chk, cid, rep, look, d, nn, k, _, _, _, ok, est, se, psi, q, flat in rows:
    if ok and isnull(cid, d):
        n[look] += 1
        ex[look] += abs(est / se) > tcrit(a120, nn - k)
print('   P3R exceedances at the design null (review: 11/1976, 2/1976, 4/1976): ' + '; '.join(f'look {L}: {ex[L]}/{n[L]}' for L in (120, 240, 360)))
print('\nB. Any false displayed statement over looks 120, 240, 360, dataset as the unit (review: C04 6/3, D01 2/2, C24 1/1, D02 1/1, R01 6/4)')
fam = defaultdict(lambda: [False, False])
for chk, cid, rep, look, d, nn, k, _, _, _, ok, est, se, psi, q, flat in rows:
    key = (cid, rep)
    fam[key]
    if look < 120 or not ok:
        continue
    c = tcrit(a120, nn - k)
    lo, hi = est - c * se, est + c * se
    tr = truth[cid][f'm1|{look}|{DOM[d]}']
    false = False
    if -0.10 < lo and hi < 0.10:
        false = tr['equivalence'] != 'inside'
    elif lo > 0 or hi < 0:
        sign = 'pos' if lo > 0 else 'neg'
        false = not str(tr['sign']).startswith(sign)
    if false:
        fam[key][0] = True
        if not flat:
            fam[key][1] = True
for cid in ('C04', 'D01', 'C24', 'D02', 'R01'):
    v = [x for (c, _), x in fam.items() if c == cid]
    print(f'   {cid}: {len(v)} datasets; any false {sum(x[0] for x in v)}; with flatQ refusal {sum(x[1] for x in v)}')
print('\nC. flatQ at look 120, design null (review: 4a 23/265 and 37/891, 264 of 265 flags from C04; 4b 11/59 and 36/761)')
for chk in ('remedy4a', 'remedy4b'):
    g = {0: [0, 0], 1: [0, 0]}
    who = Counter()
    for c2, cid, rep, look, d, nn, k, _, _, _, ok, est, se, psi, q, flat in rows:
        if c2 == chk and look == 120 and ok and isnull(cid, d):
            g[flat][0] += abs(est / se) > tcrit(0.05, nn - k)
            g[flat][1] += 1
            who[cid] += flat
    print(f'   {chk}: flagged {g[1][0]}/{g[1][1]}, not flagged {g[0][0]}/{g[0][1]}; flags by cell {dict(who)}')
within = [0, 0, 0, 0]
for c2, cid, rep, look, d, nn, k, _, _, _, ok, est, se, psi, q, flat in rows:
    if cid == 'C04' and look == 120 and ok:
        m = abs(est / se) > tcrit(0.05, nn - k)
        within[0 if flat else 2] += m
        within[1 if flat else 3] += 1
print(f'   Within C04 alone: flagged {within[0]}/{within[1]} = {within[0] / within[1]:.3f}, not flagged {within[2]}/{within[3]} = {within[2] / within[3]:.3f}')
print('\nD. Joint pass of 12 independent comparisons (review: 0.689, 0.160, 0.0036)')


def bcdf(k, n, p):
    return sum(math.exp(math.lgamma(n + 1) - math.lgamma(i + 1) - math.lgamma(n - i + 1) + i * math.log(p) + (n - i) * math.log1p(-p)) for i in range(k + 1))


for p in (0.05, 0.055, 0.06, 0.075):
    m = bcdf(74, 1200, p)
    print(f'   true {p}: one {m:.5f}, all twelve {m ** 12:.4f}')
print('\nE. Achieved exposure reduction with a floor at 0 (review: 24.78 and 39.76 minutes)')


def mean_floor(shift):
    """E max(0, 45 + 30 (0.5 (w - 2/7) + nu) - shift), nu ~ N(0, 1), w = 1 on 2/7 of days."""
    t = 0.0
    for w, pw in ((1, 2 / 7), (0, 5 / 7)):
        mu = 45 + 15 * (w - 2 / 7) - shift
        t += pw * (mu * nd.cdf(mu / 30) + 30 * nd.pdf(mu / 30))
    return t


m0 = mean_floor(0)
print(f'   mean exposure without assignment {m0:.2f} min')
for s in (30, 60, 120, 1000):
    print(f'   assigned {s:>4} min: achieved {m0 - mean_floor(s):.2f} min')
print('\nF. Equivalence display with probability 0.80 at theta 0, single look (review: about 11 to 38 years)')
for name, se in (('C05', 0.0804), ('C04', 0.1458)):
    need = 0.10 / (C + nd.inv_cdf(0.9))
    print(f'   {name}: SE at look 360 {se}; needed {need:.4f}; {360 / 365 * (se / need) ** 2:.1f} years')
