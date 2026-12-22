"""Independent recomputation of the figures in review S7 (reviews/S7-review.md), and the worst case behind its counterexample D1.
Exact probabilities and recorded data only; no seed, no simulation. Usage: python3 review_s7_checks.py
"""
import contextlib
import io
import math

import numpy as np

import estimators_s7 as es

with contextlib.redirect_stdout(io.StringIO()):
    import certification_s7 as ce
a = ce.a


def crit(n, level):
    """Smallest |sum of n fair signs| that is significant in the exact two-sided test."""
    lg = [math.lgamma(k + 1) for k in range(n + 1)]
    p = np.exp(np.array([lg[n] - lg[k] - lg[n - k] - n * math.log(2) for k in range(n + 1)]))
    tail = 2 * np.cumsum(p)  # P(|S| >= n - 2k)
    k = np.flatnonzero(tail <= level)
    return n - 2 * k[-1] if len(k) else n + 1


def signs(n):
    lg = [math.lgamma(k + 1) for k in range(n + 1)]
    return np.arange(-n, n + 1, 2), np.exp(np.array([lg[n] - lg[k] - lg[n - k] - n * math.log(2) for k in range(n + 1)]))


print('D1. The reviewer\'s process: residual size 1; after half of the days 0 if the imbalance is significant then, else 1')
print('   n      level 0.05   level 0.01')
for n in (120, 240, 1000, 4000):
    row = []
    for lv in (.05, .01):
        m = n // 2
        s, p = signs(m)
        early = np.abs(s) >= crit(m, lv)
        tot = p[early].sum()
        c = crit(n, lv)
        cum = np.concatenate([[0], np.cumsum(p)])
        for si, pi in zip(s[~early], p[~early]):
            # P(|si + S2| >= c)
            tot += pi * (p[s + si >= c].sum() + p[s + si <= -c].sum())
        row.append(tot)
    print(f'   {n:<5d}  {row[0]:.5f}      {row[1]:.5f}')

print('   The worst case of the same idea: the residual becomes 0 as soon as the imbalance is significant (first check after 10 days)')
print('   n      level 0.05   level 0.01')
for n in (120, 240, 1000, 4000):
    row = []
    for lv in (.05, .01):
        pr = np.zeros(2 * n + 3)
        pr[n + 1] = 1
        hit = 0.0
        idx = np.arange(-n - 1, n + 2)
        for k in range(1, n + 1):
            nx = np.zeros_like(pr)
            nx[1:] += .5 * pr[:-1]
            nx[:-1] += .5 * pr[1:]
            pr = nx
            if k >= 10:
                c = crit(k, lv)
                q = np.abs(idx) >= c
                hit += pr[q].sum()
                pr[q] = 0
        row.append(hit)
    print(f'   {n:<5d}  {row[0]:.4f}       {row[1]:.4f}')

print('\n   A test that stays valid for every such process: E = (exp(l S - l^2 V / 2) + exp(-l S - l^2 V / 2)) / 2 with S = sum h_t r_t,')
print('   V = sum (h_t r_t)^2, reject if E >= 1/level (needs only that each h_t r_t is symmetric given the past). Threshold for |S| / sqrt(V):')
for lv in (.05, .01):
    f = lambda x: (math.exp(x * z - x * x / 2) + math.exp(-x * z - x * x / 2)) / 2
    best = None
    for x in np.arange(1.5, 4.5, .001):
        lo, hi = 0, 8
        for _ in range(60):
            z = (lo + hi) / 2
            lo, hi = (lo, z) if f(x) >= 1 / lv else (z, hi)
        best = min(best or (9, 0), (hi, x))
    zn = {.05: 1.959964, .01: 2.575829}[lv]
    print(f'   level {lv}: {best[0]:.3f} (l sqrt(V) = {best[1]:.2f}) instead of {zn:.3f}; effect for 80% power larger by the factor {(best[0] + .8416) / (zn + .8416):.2f}')

print('\n4.4. Certified w* of FWD, level 0.01, beta 0.40, by null configuration')
f = lambda c, k=5, lv=.01: (lambda s: (s, s))(a.D[c][:, 1, 0, k + 1] <= lv)
d = a.D['E0.4-dailyzero'][:, 1, 0]
S = d[:, 6] <= .01
asc = [(S & (d[:, 5] > 0), S)]
for lab, cs in (('Z-daily30', ['Z-daily30']), ('Z-daily60-mnar', ['Z-daily60-mnar']), ('both', ['Z-daily30', 'Z-daily60-mnar'])):
    r = ce.bound([f(c) for c in cs], asc)
    print(f'   {lab:15s} f0 {r[1]:.4f}, certified up to {r[5]}, refuted from {r[6]}')

print('\n5.2. Equivalent k with psi estimated and with psi known (r 0.5, psi 0.8, two sessions a day)')
with contextlib.redirect_stdout(io.StringIO()):
    import measurement_design_s7 as md
for P, T in ((30, 7), (20, 10), (10, 20)):
    I = md.info(md.seq(T), np.full(T, 2), .5, .8, 0, .5)
    g = md.grads(.5, 0, .5)['q']
    v = [md.se(I, g, fr) / P ** .5 for fr in (md.NOC, [0, 3])]
    print(f'   {P} x {T}: SE {v[0]:.4f}, k {(.75 / v[0]) ** 2:.2f};  psi known: SE {v[1]:.4f}, k {(.75 / v[1]) ** 2:.2f}')

print('\n7.2, 7.3. Check 12 rules, 1,500 datasets, exact')
from math import comb


def cdf(k, n, p):
    return math.fsum(math.exp(math.lgamma(n + 1) - math.lgamma(i + 1) - math.lgamma(n - i + 1) + i * math.log(p) + (n - i) * math.log(1 - p)) for i in range(k + 1))


for p, lim in ((.05, .075), (.01, .02)):
    k = max(x for x in range(200) if cdf(x, 1500, lim) <= .05)
    bal = 0.0
    for n in range(0, 200):
        pn = math.exp(math.lgamma(1501) - math.lgamma(n + 1) - math.lgamma(1501 - n) + n * math.log(p) + (1500 - n) * math.log(1 - p))
        ok = 1.0 if n == 0 else sum(comb(n, i) for i in range(n + 1) if max(i, n - i) <= .6 * n + 1e-9) / 2 ** n
        bal += pn * ok
    q = cdf(k, 1500, p)
    print(f'   level {p}: passes up to {k} rejections, chance {q:.5f} if calibrated, four cells {q ** 4:.4f}; balance rule met with chance {bal:.4f}')
