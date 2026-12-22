"""G5 as a pair of betting tests, and the mixture metric with dataset-level counts (protocol v0.3 section 8.3; review S4 3.4).
Fixed weights a_i in (0, 1] and independent datasets. F_i, D_i: false and all displays of dataset i, divided by their
largest possible number M (M = 1 for G5, where F and D are indicators).

Upper test, H0: R >= u.  E_U = mean over lambda of prod_i (1 - lambda a_i (F_i - u D_i)),  0 <= lambda <= 1/(1-u).
Lower test, H0: R <= a.  E_L = mean over lambda of prod_i (1 + lambda a_i (F_i - a D_i)),  0 <= lambda <= 1/a.
Under H0, sum a_i E(F_i - r D_i) has the sign that makes the mean of every product <= 1 (independence, then AM-GM). A fixed
average over lambda keeps that, so rejecting at E >= 20 has error <= 0.05 (Markov). If the datasets arrive in balanced blocks
(one dataset of every cell per block, same weights in every block), each block's factor has mean <= 1, so the test may also be
stopped at any block end (Ville). It may not be stopped inside a block.

Zones: PASS if E_U >= 20 and E_L < 20; FAIL if E_L >= 20; otherwise INCONCLUSIVE.
Usage: python3 gate_design_v03.py     (fixed seed)
"""
import math

import numpy as np

import s5_common as s

rng = np.random.default_rng(20261222)
U, A = 0.10, 0.05
# Fixed lambda grids: the growth-optimal lambda for Bernoulli errors at these true shares (chosen before any use).
P_UP = (0.0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06)
P_LO = (0.08, 0.10, 0.125, 0.15, 0.20, 0.30, 0.50)
LAM_U = np.array([(U - p) / (U * (1 - U)) for p in P_UP])
LAM_L = np.array([(p - A) / (A * (1 - A)) for p in P_LO])
UNI = np.linspace(0.05, 1.0, 20) / (1 - U)
assert LAM_U.max() <= 1 / (1 - U) + 1e-12 and LAM_L.max() <= 1 / A


def mix(logs):
    mx = logs.max(-1, keepdims=True)
    return (mx + np.log(np.exp(logs - mx).mean(-1, keepdims=True)))[..., 0]


def log_e(ok, bad, lam, r, sign, w=1.0):
    """ok, bad: numbers of datasets with a correct-only display and with a false display (M = 1), one weight."""
    g_ok = np.log1p(sign * lam * w * (0 - r))
    g_bad = np.log(np.maximum(1 + sign * lam * w * (1 - r), 1e-300))
    return mix(np.multiply.outer(ok, g_ok) + np.multiply.outer(bad, g_bad))


up = lambda ok, bad, lam=LAM_U: log_e(ok, bad, lam, U, -1)
lo = lambda ok, bad: log_e(ok, bad, LAM_L, A, +1)
T = math.log(20)

print('A. Decision limits: datasets with a display n, allowed number with a false display')
print('   n      PASS up to (new grid)   PASS up to (v0.2 uniform grid)   PASS up to (Clopper-Pearson, descriptive)   FAIL from')
for n in (30, 42, 50, 75, 100, 150, 200, 300, 500, 1000):
    x = np.arange(0, n + 1)
    e, eu, el = up(n - x, x), up(n - x, x, UNI), lo(n - x, x)
    a, b = x[e >= T], x[eu >= T]
    cp = [k for k in x[: int(n * U) + 1] if s.cp_upper(int(k), n, .05) < U]
    f = x[el >= T]
    show = lambda v: str(v.max()) if len(v) else 'none'
    print(f'   {n:5d}  {show(a):>12s}            {show(b):>12s}                     {str(max(cp)) if cp else "none":>12s}                            {f.min() if len(f) else "none"}')
n0 = {nm: next(n for n in range(1, 400) if up(np.array(n), np.array(0), g) >= T) for nm, g in (('new grid', LAM_U), ('uniform grid', UNI))}
print(f'   fewest displays for a PASS without any false display: {n0}')

print('\nB. Operating characteristics by exact binomial sums given n displays (homogeneous error share p)')
print('   n     ' + ''.join(f'p={p:<18}' for p in (0.01, 0.03, 0.05, 0.075, 0.10, 0.15)))
for n in (100, 160, 300, 500, 1000):
    x = np.arange(0, n + 1)
    ps = (up(n - x, x) >= T) & (lo(n - x, x) < T)
    fl = lo(n - x, x) >= T
    row = []
    for p in (0.01, 0.03, 0.05, 0.075, 0.10, 0.15):
        lp = np.array([math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1) + k * math.log(p) + (n - k) * math.log1p(-p) for k in x])
        w = np.exp(lp)
        row.append(f'{w[ps].sum():.3f}/{w[fl].sum():.3f}      ')
    print(f'   {n:<5d} ' + ''.join(f'{r:<20s}' for r in row) + '(PASS/FAIL)')

print('\nC. False-decision checks at the boundary with heterogeneous cells (equal weights, 200 datasets per cell, 40,000 simulations)')
for name, d, p in (('16 cells, d 0.15, p equal', [0.15] * 16, [1.0] * 16), ('8 cells d 0.30 p 0; 8 cells d 0.05', [0.30] * 8 + [0.05] * 8, [0.0] * 8 + [1.0] * 8), ('15 cells d 0.10 p 0; 1 cell d 0.40', [0.10] * 15 + [0.40], [0.0] * 15 + [1.0])):
    d, p = np.array(d), np.array(p)
    for r, tst, nm in ((U, 'U', 'PASS at R = u'), (A, 'L', 'FAIL at R = a')):
        q = p * r * d.sum() / (d * p).sum()
        if q.max() > 1:
            continue
        n = rng.binomial(200, d, size=(40000, len(d)))
        x = rng.binomial(n, q).sum(1)
        n = n.sum(1)
        e = up(n - x, x) if tst == 'U' else lo(n - x, x)
        print(f'   {name:42s} {nm}: {np.mean(e >= T):.4f} (limit 0.05)')

print('\nD. Mixture metric (wrong statements / all statements), dataset as the unit, counts divided by M')
print('   A dataset with D statements, all correct, multiplies the upper e-value by at most 1 + (D/M) u/(1-u). Error-free datasets with')
print('   displays needed for a PASS:')
for M, lab in ((36, 'all four domains x nine looks'), (18, 'two domains x nine looks'), (4, 'four domains at one look'), (1, 'indicator')):
    out = []
    for D in (1, 3, 9):
        if D > M:
            continue
        n = 1
        while mix(np.log1p(LAM_U * U * D / M) * n) < T:
            n += 1
        out.append(f'{D} statements each: {n}')
    print(f'   M = {M:2d} ({lab}): ' + '; '.join(out))
print('   So the metric over the whole sequence cannot be gated at pilot size. It can at one look (M = 4), or per dataset (G5).')
