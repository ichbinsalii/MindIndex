"""Aggregate of Check 4 (docs/phase6/EXPLORATORY_S4_PLAN.md): P3, P3R, P7-ML, P7-REML-t and the ML profile subset.
Written before the results were read. Uncertainty: cluster bootstrap over datasets (2,000 resamples, fixed seed).
Usage: python3 aggregate_s4_remedy.py <4a|4b>
"""
import glob
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
CHECK = sys.argv[1]
assert CHECK in ('4a', '4b')
DOM = ['reaction', 'attention', 'working_memory', 'processing_speed']
EFFECT = (0, 2)
manifest = json.loads((ROOT / 'docs/phase6/target-manifest-v0.2.json').read_text())
CELL = {c['id']: c['cell'] for c in manifest['cells']}
truth_file = ROOT / 'docs/validation/phase6-targets-v0.2/truth-v0.2.json'
truth = json.loads(truth_file.read_text()) if truth_file.exists() else None
files = sorted(glob.glob(str(ROOT / f'validation-runs/phase6/s4/remedy{CHECK}-p6dev-shard*.jsonl')))
recs = [json.loads(x) for f in files for x in open(f) if x.strip()]
assert recs and all(r['stage'] == 'p6dev' for r in recs)
print(f"Check {CHECK}: {len(recs)} datasets, code commit(s) {sorted({r['commit'] for r in recs})}, {sum(r['ms'] for r in recs) / 60000:.1f} CPU-min")
RNG = np.random.default_rng(20261222)


def t_cdf(t, df):
    c = math.exp(math.lgamma((df + 1) / 2) - math.lgamma(df / 2)) / math.sqrt(df * math.pi)
    n = 2000
    h = t / n
    f = lambda x: c * (1 + x * x / df) ** (-(df + 1) / 2)
    return 0.5 + (f(0) + f(t) + sum((4 if i % 2 else 2) * f(i * h) for i in range(1, n))) * h / 3


_q = {}


def tq(df, p=0.975):
    if (df, p) not in _q:
        lo, hi = 0.0, 20.0
        for _ in range(50):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if t_cdf(mid, df) < p else (lo, mid)
        _q[(df, p)] = (lo + hi) / 2
    return _q[(df, p)]


rows = []
for r in recs:
    _, cid, rep = r['id'].split('|')
    for o in r['record']:
        (look, d, n, k, ok3, e3, s3, okr, er, sr, psi_r, q_r, flat_r, gls, glsse, ok7, e7, s7, _, psi7, q7, flat7, plo, phi, pok, ms3, msr, ms7, msp) = o
        null = d not in EFFECT or CELL[cid]['beta'] == 0
        if null:
            th, status = 0.0, 'null'
        else:
            e = truth['cells'][cid][f'm1|{look}|{DOM[d]}'] if truth else None
            th, status = (e['theta'], e['sign']) if e else (math.nan, 'none')
        df = n - k
        meth = {
            'P3': (ok3, e3, s3, tq(df) if df > 0 else 0),
            'P3R': (okr, er, sr, tq(df) if df > 0 else 0),
            'P7-ML': (ok7, e7, s7, 1.959964),
            'P7-REML-t': (okr if gls is not None else 0, gls, glsse, tq(df) if df > 0 else 0),
        }
        rows.append(dict(cid=cid, rep=int(rep), look=look, d=d, n=n, null=null, th=th, status=status, meth=meth, flat=flat_r, flat7=flat7, q=q_r, q7=q7,
                         prof=(plo, phi, pok), ms=(ms3, msr, ms7, msp)))


def clustered(items, value):
    """Mean of value over analyses with a 95% cluster-bootstrap interval over datasets."""
    g = defaultdict(list)
    for it in items:
        v = value(it)
        if v is not None:
            g[(it['cid'], it['rep'])].append(v)
    if not g:
        return None
    s = np.array([sum(v) for v in g.values()], float)
    n = np.array([len(v) for v in g.values()], float)
    idx = RNG.integers(0, len(s), (2000, len(s)))
    b = s[idx].sum(1) / n[idx].sum(1)
    return s.sum() / n.sum(), np.quantile(b, 0.025), np.quantile(b, 0.975), int(n.sum())


def miss(m, c=None):
    def f(it):
        ok, e, s, q = it['meth'][m]
        if not ok or s is None or not math.isfinite(it['th']):
            return None
        return float(abs(e - it['th']) > (c or q) * s)
    return f


def fmt(x):
    return '      -             ' if x is None else f'{x[0]:.3f} [{x[1]:.3f}, {x[2]:.3f}]'


METHODS = ['P3', 'P3R', 'P7-ML', 'P7-REML-t']
cids = sorted({r['cid'] for r in rows})
LOOKS = sorted({r['look'] for r in rows})
k1 = {}
print('\nA. Design-null targets: non-coverage of 0 by the 95% interval, pooled over design-null domains [95% cluster bootstrap]')
for cid in cids:
    print(f"   {cid} {CELL[cid]}")
    print('     look  n(analyses)  mean rows  ' + '  '.join(f'{m:<21}' for m in METHODS))
    for L in LOOKS:
        it = [r for r in rows if r['cid'] == cid and r['look'] == L and r['null']]
        res = [clustered(it, miss(m)) for m in METHODS]
        for m, x in zip(METHODS, res):
            k1[(cid, m, L)] = x[0] if x else math.nan
        print(f"     {L:>4}  {len(it):>11}  {np.mean([r['n'] for r in it]):>9.0f}  " + '  '.join(fmt(x) for x in res))
print('   K1 (<= 0.065 at looks >= 120, <= 0.080 at look 60):')
for m in METHODS:
    f = [(cid, L, round(float(k1[(cid, m, L)]), 3)) for cid in cids for L in LOOKS if not k1[(cid, m, L)] <= (0.080 if L == 60 else 0.065)]
    print(f"     {m:<10} {'PASS' if not f else 'FAIL ' + str(f)}")

print('\nB. Tail at the design null, pooled over cells: share |t| > c (imprecise; nominal two-sided normal 0.0112 at 2.535, 0.0024 at 3.03)')
for c in (2.535, 3.03):
    for L in LOOKS:
        it = [r for r in rows if r['look'] == L and r['null']]
        print(f'     c {c} look {L:>3}: ' + '  '.join(f"{m} {clustered(it, miss(m, c))[0]:.4f}" for m in METHODS))

print('\nC. Mean 95% interval width at design-null domains (all intervals at their own reference), ratio to P3')
for cid in cids:
    for L in LOOKS:
        it = [r for r in rows if r['cid'] == cid and r['look'] == L and r['null']]
        w = {m: np.mean([2 * r['meth'][m][3] * r['meth'][m][2] for r in it if r['meth'][m][0]]) for m in METHODS}
        print(f'     {cid} look {L:>3}: ' + '  '.join(f"{m} {w[m]:.3f} ({w[m] / w['P3']:.2f})" for m in METHODS))

if any(not r['null'] for r in rows):
    print('\nD. Non-null targets (decided sign only): P3/P3R non-coverage and bias against theta_E3; P7 rows show the estimand mismatch, not bias')
    k2 = defaultdict(list)
    for cid in cids:
        for L in LOOKS:
            nn = [r for r in rows if r['cid'] == cid and r['look'] == L and not r['null']]
            if not nn:
                continue
            it = [r for r in nn if r['status'] in ('pos', 'neg')]
            und = len(nn) - len(it)
            if not it:
                print(f'     {cid} look {L:>3}: all {und} analyses on indeterminate targets')
                continue
            print(f"     {cid} look {L:>3}: theta {np.mean([r['th'] for r in it]):+.4f}, analyses {len(it)} (left out, indeterminate {und})")
            for m in METHODS:
                diff = clustered(it, lambda r, m=m: r['meth'][m][1] - r['th'] if r['meth'][m][0] else None)
                ms = np.mean([r['meth'][m][2] for r in it if r['meth'][m][0]])
                nc = clustered(it, miss(m))
                tag = 'bias    ' if m in ('P3', 'P3R') else 'mismatch'
                print(f"        {m:<10} non-coverage {fmt(nc)}  {tag} {diff[0]:+.4f} [{diff[1]:+.4f}, {diff[2]:+.4f}]  mean SE {ms:.4f}  |{tag.strip()}|/SE {abs(diff[0]) / ms:.2f}"
                      f"  mean estimate / beta {np.mean([r['meth'][m][1] for r in it if r['meth'][m][0]]) / CELL[cid]['beta']:.3f}")
                if m in ('P3', 'P3R') and L >= 120 and (nc[0] > 0.065 or abs(diff[0]) > 0.1 * ms):
                    k2[m].append((cid, L, round(float(nc[0]), 3), round(float(abs(diff[0]) / ms), 2)))
    for m in ('P3', 'P3R'):
        print(f"   K2 {m}: {'PASS' if not k2[m] else 'FAIL (cell, look, non-coverage, |bias|/SE) ' + str(k2[m])}")

print('\nE. Flags and refusals')
for cid in cids:
    for L in LOOKS:
        it = [r for r in rows if r['cid'] == cid and r['look'] == L]
        ref = {m: 1 - np.mean([r['meth'][m][0] for r in it]) for m in METHODS}
        print(f"     {cid} look {L:>3}: refused " + ' '.join(f'{m} {ref[m]:.3f}' for m in ('P3', 'P3R', 'P7-ML'))
              + f"; flatQ REML {np.mean([r['flat'] for r in it]):.2f}, ML {np.mean([r['flat7'] for r in it]):.2f}; q at 1 (>= 0.999): REML "
              f"{np.mean([(r['q'] or 0) >= 0.999 for r in it]):.2f}, ML {np.mean([(r['q7'] or 0) >= 0.999 for r in it]):.2f}")
print('   Non-coverage at design null given the REML flatQ flag, pooled over cells:')
for m in ('P3', 'P3R', 'P7-REML-t'):
    for L in LOOKS:
        a = [r for r in rows if r['look'] == L and r['null'] and r['flat']]
        b = [r for r in rows if r['look'] == L and r['null'] and not r['flat']]
        print(f'     {m:<10} look {L:>3}: flat (n {len(a):>4}) {fmt(clustered(a, miss(m)))}; not flat (n {len(b):>4}) {fmt(clustered(b, miss(m)))}')

p = [r for r in rows if r['prof'][2] is not None]
if p:
    print('\nF. ML profile subset, paired on the same analyses (design null)')
    for cid in cids:
        for L in LOOKS:
            it = [r for r in p if r['cid'] == cid and r['look'] == L]
            good = [r for r in it if r['prof'][2] == 1 and None not in r['prof'][:2]]
            if not good:
                continue
            pc = clustered(good, lambda r: float(not (r['prof'][0] <= 0 <= r['prof'][1])))
            print(f"     {cid} look {L:>3} (n {len(good)}, failed {len(it) - len(good)}): profile {fmt(pc)}; " + '; '.join(f'{m} {fmt(clustered(good, miss(m)))}' for m in ('P7-ML', 'P7-REML-t', 'P3R'))
                  + f"; mean width profile {np.mean([r['prof'][1] - r['prof'][0] for r in good]):.3f}, P7-ML {np.mean([2 * 1.959964 * r['meth']['P7-ML'][2] for r in good]):.3f}")

print('\nG. Runtime per fit (ms, mean): P3 | P3R (also gives P7-REML-t) | P7-ML | P7-ML with fine-grid profile')
for L in LOOKS:
    it = [r for r in rows if r['look'] == L]
    pr = [r['ms'][3] for r in it if r['prof'][2] is not None]
    print(f"     look {L:>3}: {np.mean([r['ms'][0] for r in it]):7.1f} | {np.mean([r['ms'][1] for r in it]):7.1f} | {np.mean([r['ms'][2] for r in it]):7.1f} | "
          + (f"{np.mean(pr):7.1f} ({np.mean(pr) / np.mean([r['ms'][2] for r in it if r['prof'][2] is not None]):.1f} x P7-ML)" if pr else '-'))
