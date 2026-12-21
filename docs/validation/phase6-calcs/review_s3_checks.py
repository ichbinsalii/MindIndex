"""Checks of the numerical statements in review S3 (exact binomial and t tails; no random numbers except section B).
Usage: python3 review_s3_checks.py
"""
import math
import numpy as np
from statistics import NormalDist

nd = NormalDist()


def binom_cdf(k, n, p):
    if k < 0:
        return 0.0
    if k >= n:
        return 1.0
    lp = [math.lgamma(n + 1) - math.lgamma(i + 1) - math.lgamma(n - i + 1) + i * math.log(p) + (n - i) * math.log1p(-p) for i in range(k + 1)]
    m = max(lp)
    return min(1.0, math.exp(m) * sum(math.exp(v - m) for v in lp))


def cp_upper(x, n, g):
    """One-sided exact upper bound at level 1 - g: largest p with P(X <= x | p) >= g."""
    lo, hi = x / n, 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if binom_cdf(x, n, mid) > g:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def cp_lower(x, n, g):
    if x == 0:
        return 0.0
    lo, hi = 0.0, x / n
    for _ in range(200):
        mid = (lo + hi) / 2
        if 1 - binom_cdf(x - 1, n, mid) < g:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


print('A. H-2 post hoc union bound (review S3): p_W <= p_HC3 + P(W rejects and HC3 does not)')
u1 = cp_upper(1068, 20000, 0.025)
u2 = cp_upper(1, 1000, 0.025)
print(f'   one-sided 97.5% exact upper bounds: HC3 1068/20000 -> {u1:.5f}; W-only 1/1000 -> {u2:.5f}; sum {u1 + u2:.5f}')
print('   Bonferroni over the two bounds gives joint coverage >= 95%; the two samples are different seed sets of the same condition.')

print('\nB. Unadjusted repeated testing at 1.96, path-wise error (Brownian reference, exact recursion, h = 0.01)')


def crossing_prob(c, info, h=0.01):
    t = np.asarray(info, float)
    inc = np.diff(np.concatenate([[0.0], t]))
    s = f = w = None
    for k, (tk, dk) in enumerate(zip(t, inc)):
        b = c * np.sqrt(tk)
        grid = np.arange(-b, b + h / 2, h)
        if k == 0:
            dens = np.exp(-grid ** 2 / (2 * dk)) / np.sqrt(2 * np.pi * dk)
        else:
            kern = np.exp(-(grid[:, None] - s[None, :]) ** 2 / (2 * dk)) / np.sqrt(2 * np.pi * dk)
            dens = kern @ (f * w)
        w = np.full(grid.size, h)
        w[0] = w[-1] = h / 2
        s, f = grid, dens
    return 1 - float(np.sum(f * w))


equal12 = [k / 12 for k in range(1, 13)]
rows = [0.57 * (L - 1) for L in range(30, 361, 30)]
used = [r for r in rows if r >= 30]
row11 = [r / used[-1] for r in used]
print(f'   12 equal looks: {crossing_prob(1.96, equal12):.3f}; 11 row-based analysed looks: {crossing_prob(1.96, row11):.3f}')

print('\nC. Per-cell screen at R = 400 (exact lower bound at level 0.05/K exceeds a = 0.06): flag probability at p = u = 0.075')
for K in (12, 16, 24):
    g = 0.05 / K
    x = next(x for x in range(401) if cp_lower(x, 400, g) > 0.06)
    print(f'   K = {K}: flagged iff x >= {x}; P(flag | p = 0.075) = {1 - binom_cdf(x - 1, 400, 0.075):.3f}')


def t_sf(t, df):
    """Two-sided tail of Student t by numerical integration of the density (Simpson)."""
    c = math.exp(math.lgamma((df + 1) / 2) - math.lgamma(df / 2)) / math.sqrt(df * math.pi)
    f = lambda x: c * (1 + x * x / df) ** (-(df + 1) / 2)
    a, b, n = 0.0, t, 20000
    h = (b - a) / n
    s = f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n))
    return 1 - 2 * s * h / 3


def t_quantile_two_sided(alpha, df):
    lo, hi = 0.0, 20.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if t_sf(mid, df) > alpha:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


print('\nD. Target sign rule |theta_hat| >= c * MCSE with MCSE from 20 batch means (t, 19 df)')
print(f'   c = 3: two-sided tail under t(19) {t_sf(3.0, 19):.4f}; under the normal {2 * (1 - nd.cdf(3)):.4f}')
for a in (0.0027, 0.001):
    print(f'   c giving two-sided {a} under t(19): {t_quantile_two_sided(a, 19):.3f}')
