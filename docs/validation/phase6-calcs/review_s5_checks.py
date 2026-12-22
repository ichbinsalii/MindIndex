"""Independent recomputation of the figures in review S5 (reviews/S5-review.md) from the committed session 5 records.
No simulation. Usage: python3 review_s5_checks.py
"""
import contextlib
import io
import math

import numpy as np

import s5_common as s

with contextlib.redirect_stdout(io.StringIO()):
    import gate_design_v03 as g
b5, _ = s.load('check5')
b6, _ = s.load('check6')
b8, _ = s.load('check8')
b9, _ = s.load('check9')
NULL = ['C02', 'C04', 'C06', 'C08']
EFF = [f'C{i}' for i in range(17, 25)]
HP = ['C18', 'C20', 'C22', 'C24']
P5 = {c: s.path_arrays(b5, c) for c in NULL}
P6 = {c: s.path_arrays(b6, c) for c in EFF}


def events(arr, c, start, eff, minrows=0):
    """Per dataset: any wrong, any display, any wrong on effect domains, any display on effect domains, counts, correct by domain."""
    n, est, se, _ = arr
    sig = (np.abs(est) > s.crit_array(n, s.phi_tail2(c))[:, :, None] * se) & (n >= minrows)[:, :, None]
    sig = sig[:, start:]
    e = est[:, start:]
    wrong = sig.copy()
    if eff:
        for d in s.EFFECT:
            wrong[:, :, d] = sig[:, :, d] & (e[:, :, d] < 0)
    ed = list(s.EFFECT)
    right = (sig & ~wrong)[:, :, ed].any(1) if eff else np.zeros((len(n), 2), bool)
    return wrong.any((1, 2)), sig.any((1, 2)), wrong[:, :, ed].any((1, 2)), sig[:, :, ed].any((1, 2)), wrong.sum((1, 2)), sig.sum((1, 2)), right


POL = {'Original (120, 2.948)': (2.948, 0, 0), 'A (180, 2.948)': (2.948, 2, 0), 'A, 60 rows': (2.948, 2, 60), 'B (120, 3.10), 60 rows': (3.10, 0, 60), 'B, no minimum': (3.10, 0, 0)}

print('\n1. Section 2: C04 and the boundary')
x = int(events(P5['C04'], 2.948, 0, False)[0].sum())
print(f'   C04 {x}/2000, bounds {s.cp_lower(x, 2000, .05):.4f}, {s.cp_upper(x, 2000, .05):.4f}')
print(f'   c = 2.991: {int(events(P5["C04"], 2.991, 0, False)[0].sum())}/2000;  A: {int(events(P5["C04"], 2.948, 2, False)[0].sum())}/2000;  A with 60 rows: {int(events(P5["C04"], 2.948, 2, False, 60)[0].sum())}/2000')
few = sum(int((P5[c][0][:, 0] < 60).sum()) for c in NULL)
print(f'   datasets with fewer than 60 rows: {few} of 8000 at look 120, {sum(int((P5[c][0][:, 2] < 60).sum()) for c in NULL)} at look 180')
t5 = int((np.abs(P5['C04'][1][:, 0] / P5['C04'][2][:, 0]) > s.crit_array(P5['C04'][0], s.ADJ)[:, :1]).sum())
r = [b['C04'][2] for b in b8]
t8 = sum(int((np.abs(np.array(q[2:]).reshape(4, 8)[:, 0] / np.array(q[2:]).reshape(4, 8)[:, 1]) > s.crit(s.ADJ, q[0] - 7)).sum()) for q in r)
print(f'   C04 tail at look 120, Checks 5 + 8: {t5} + {t8} = {t5 + t8} of 14,400 = {(t5 + t8) / 14400:.5f}')


def cdf(k, n, p):
    return s.betainc(n - k, k + 1, 1 - p) if k < n else 1.0


ok = [v for v in range(400) if s.cp_upper(v, 3000, .05) < .075 and s.cp_lower(v, 3000, .05) <= .06]
print('   3,000 per cell, P(cell passes) at 0.05 / 0.06 / 0.075: ' + ' / '.join(f'{cdf(max(ok), 3000, p):.4f}' for p in (.05, .06, .075)) + f'; four cells at 0.06: {cdf(max(ok), 3000, .06) ** 4:.3f}')
for N in (2000, 3000):
    lim = min(v for v in range(N) if s.cp_lower(v, N, .05 / 4) > .06)
    print(f'   G4F-cell failure screen, {N} per cell: P(flag) at 0.075 = {1 - cdf(lim - 1, N, .075):.3f}')

print('\n2. Section 4.1: eight mixed Check 6 cells, equal weight per dataset')
for nm, (c, st, mr) in POL.items():
    ev = [events(P6[k], c, st, True, mr) for k in EFF]
    F, D, Fe, De, fw, fd = (np.concatenate([e[i] for e in ev]) for i in range(6))
    R = np.concatenate([e[6] for e in ev]).mean()
    up = float(g.up(np.array(D.sum() - F.sum()), np.array(F.sum())))
    lo = float(g.lo(np.array(D.sum() - F.sum()), np.array(F.sum())))
    print(f'   {nm:24s} correct per effect domain {R:.4f};  any display {D.sum()}, with a wrong one {F.sum()} = {F.sum() / D.sum():.4f};  effect domains only {Fe.sum()}/{De.sum()} = {Fe.sum() / De.sum():.4f};  statements {fw.sum()}/{fd.sum()} = {fw.sum() / fd.sum():.4f};  '
          f'G5-all at 0.05/0.10: {"FAIL" if lo >= g.T else "PASS" if up >= g.T else "INCONCLUSIVE"}')

print('\n3. Section 4.3: null shares, high-persistence cells only (null C02/C04/C06/C08, mixed C18/C20/C22/C24)')
for nm in ('Original (120, 2.948)', 'A (180, 2.948)', 'B (120, 3.10), 60 rows'):
    c, st, mr = POL[nm]
    nf = np.mean([events(P5[k], c, st, False, mr)[0].mean() for k in NULL])
    mF = np.mean([events(P6[k], c, st, True, mr)[0].mean() for k in HP])
    mD = np.mean([events(P6[k], c, st, True, mr)[1].mean() for k in HP])
    print(f'   {nm:24s} ' + ';  '.join(f'null domains {sh}: {(w * nf + (1 - w) * mF) / (w * nf + (1 - w) * mD):.4f}' for sh, w in ((.5, 0), (.75, .5), (.9, .8))))

print('\n4. Section 7: constants')


def expit(v):
    return 1 / (1 + math.exp(-v))


z = np.linspace(-9, 9, 20001)
w = np.exp(-z * z / 2)
w /= w.sum()
lo_, hi_ = -5.0, 5.0
for _ in range(80):
    m = (lo_ + hi_) / 2
    lo_, hi_ = (m, hi_) if (w / (1 + np.exp(-(m - z)))).sum() < .3 else (lo_, m)
print(f'   early-saving intercept, slope 1, share 0.30: {lo_:.8f};  t(19) cut-off for 792 targets at 0.01: {s.crit(0.01 / 792, 19):.5f}')

print('\n5. Section 8: randomized design at day 120, daily no video')
N = len(b9)
for cid in ('E0.2-dailyzero', 'E0.4-dailyzero'):
    d = np.array([b[cid][1] for b in b9], float)[:, 4:].reshape(N, 4, 4)[:, 0]
    G, O = d[:, 3] <= .05, d[:, 1] <= .05
    print(f'   {cid}: GLS {(G & (d[:, 2] < 0)).mean():.3f}, OLS {(O & (d[:, 0] < 0)).mean():.3f}; GLS significant and OLS not {int((G & ~O).sum())}/600, the reverse {int((O & ~G).sum())}/600')
n = 1
while g.mix(np.log1p(g.LAM_U * g.U * 3 / 28) * n) < g.T:
    n += 1
print(f'\n6. Statement-level metric with M = 28 (candidate A), three statements each: {n} error-free datasets (M = 36: 421)')
