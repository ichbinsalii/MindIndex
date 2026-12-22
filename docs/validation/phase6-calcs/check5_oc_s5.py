"""Operating characteristics of the Check 5 rule (EXPLORATORY_S5_PLAN.md section 2), written before the run.
Marginal: one comparison at N datasets. Joint: 24 comparisons (12 domain x look, 12 cell x look) of one simulated table, i.e. a
2 x 2 x 2-type dependence model: latent normals with correlation between looks (0.7 / 0.45 / 0.65 for 120-240, 120-360,
240-360) and between domains (0.05), thresholded at the true rate. The dependence values are assumptions; the joint numbers
are planning figures. Usage: python3 check5_oc_s5.py [datasets per cell]
"""
import math
import sys

import numpy as np

import s5_common as s

R = int(sys.argv[1]) if len(sys.argv) > 1 else 2000
CELLS = 4
N = CELLS * R
z05, zsim = s.z_of(0.05), s.z_of(0.05 / 24)


def limits(n):
    """Largest count with U < u and L <= a (PASS), smallest count with simultaneous L > a (FAIL)."""
    lo = max(x for x in range(int(0.04 * n), int(0.09 * n)) if s.cp_upper(x, n, 0.05) < s.U and s.cp_lower(x, n, 0.05) <= s.A)
    hi = min(x for x in range(int(0.05 * n), int(0.12 * n)) if s.cp_lower(x, n, 0.05 / 24) > s.A)
    return lo, hi


def binom_cdf(x, n, p):
    return 1 - s.betainc(x + 1, n - x, p)


lo, hi = limits(N)
print(f'{R} datasets per cell, N = {N} per domain x look comparison: PASS up to {lo} ({lo / N:.4f}), FAIL from {hi} ({hi / N:.4f})')
print('A. One domain x look comparison (exact binomial)')
print('   true rate   P(PASS)   P(FAIL)')
for p in (0.05, 0.055, 0.06, 0.065, 0.07, 0.075, 0.08):
    print(f'   {p:.3f}       {binom_cdf(lo, N, p):.4f}    {1 - binom_cdf(hi - 1, N, p):.4f}')

print('B. Whole check (all 24 comparisons), 1,000 simulated tables per row')
rng = np.random.default_rng(20261222)
CL = np.linalg.cholesky(np.array([[1, 0.7, 0.45], [0.7, 1, 0.65], [0.45, 0.65, 1]]))


def table(rates):
    """rates: true rate per cell. Two-sided events from latent normals with shared look and domain correlation."""
    ok, fail = True, False
    doms = np.zeros((4, 3))
    for p in rates:
        c = _z(p)
        com = rng.standard_normal((R, 1, 3)) @ CL.T
        own = rng.standard_normal((R, 4, 3)) @ CL.T
        x = np.abs(math.sqrt(0.05) * com + math.sqrt(0.95) * own) > c
        doms += x.sum(0)
        m = x.mean(1)
        q = m.mean(0)
        se = m.std(0, ddof=1) / math.sqrt(R)
        ok &= bool(np.all((q + z05 * se < s.U) & (q - z05 * se <= s.A)))
        fail |= bool(np.any(q - zsim * se > s.A))
    ok &= bool(np.all(doms <= lo))
    fail |= bool(np.any(doms >= hi))
    return ok and not fail, fail


_zc = {}


def _z(p):
    if p not in _zc:
        a, b = 0.0, 6.0
        for _ in range(60):
            mid = (a + b) / 2
            a, b = (mid, b) if s.phi_tail2(mid) > p else (a, mid)
        _zc[p] = (a + b) / 2
    return _zc[p]


print('   true rate in the four cells        P(overall PASS)   P(overall FAIL)   P(INCONCLUSIVE)')
for rates in ([0.05] * 4, [0.053] * 4, [0.055] * 4, [0.058] * 4, [0.06] * 4, [0.065] * 4, [0.075] * 4, [0.05, 0.05, 0.05, 0.06], [0.05, 0.05, 0.05, 0.07], [0.05, 0.05, 0.05, 0.08]):
    r = np.array([table(rates) for _ in range(1000)], float).mean(0)
    print(f"   {str(rates):34s} {r[0]:.3f}             {r[1]:.3f}             {1 - r[0] - r[1]:.3f}")
print('C. Expected counts for the secondary questions')
print(f'   adjusted tail {s.ADJ:.5f}: {4 * N * s.ADJ:.0f} exceedances expected per look over {4 * N} analyses')
print(f'   family rate 0.05 in one cell: SE {math.sqrt(0.0475 / R):.4f}; one-sided bounds +-{z05 * math.sqrt(0.0475 / R):.4f}')
