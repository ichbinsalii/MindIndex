"""Phase 6 session 2: operating characteristics of three-zone Monte Carlo gates (review S1, item 1).

For a rate-type property (test size, family-wise or false-discovery rate, interval non-coverage, a wrong-assertion
rate) a gate is defined by
  p0  nominal or target rate,
  a   tolerance: the largest true rate still acceptable (p0 <= a),
  u   unacceptable: the smallest true rate that must not pass (u > a),
  g   error level of each one-sided exact decision.
With x events in R independent replicates and exact one-sided Clopper-Pearson bounds L, U at level 1 - g:
  U < u  <=>  P(X <= x | R, u) < g        ("not unacceptable", controls P(pass | p >= u) <= g)
  L > a  <=>  P(X >= x | R, a) < g        ("above tolerance",  controls P(fail | p <= a) <= g)
Outcomes: PASS (U < u and L <= a), MARGINAL (U < u and L > a), FAIL (U >= u and L > a), INCONCLUSIVE otherwise.
Exact binomial arithmetic, no simulation, no seeds. Usage: python3 -I gate_design.py
"""
import math

import numpy as np


def log_pmf(R, p):
    k = np.arange(R + 1)
    lg = np.array([math.lgamma(R + 1) - math.lgamma(i + 1) - math.lgamma(R - i + 1) for i in k])
    if p <= 0:
        out = np.full(R + 1, -np.inf)
        out[0] = 0.0
        return out
    if p >= 1:
        out = np.full(R + 1, -np.inf)
        out[-1] = 0.0
        return out
    return lg + k * math.log(p) + (R - k) * math.log1p(-p)


def cdf(R, p):
    return np.cumsum(np.exp(log_pmf(R, p)))


def thresholds(R, a, u, g):
    """x_pass: largest x with P(X <= x | u) < g (PASS side); x_fail: smallest x with P(X >= x | a) < g."""
    Fu = cdf(R, u)
    ok = np.nonzero(Fu < g)[0]
    x_pass = int(ok[-1]) if ok.size else -1
    Fa = cdf(R, a)
    sf = 1 - np.concatenate(([0.0], Fa[:-1]))  # P(X >= x | a) for x = 0..R
    bad = np.nonzero(sf < g)[0]
    x_fail = int(bad[0]) if bad.size else R + 1
    return x_pass, x_fail


def oc(R, p, x_pass, x_fail):
    F = cdf(R, p)
    pass_side = F[x_pass] if x_pass >= 0 else 0.0  # U < u
    fail_side = 1 - (F[x_fail - 1] if x_fail >= 1 else 0.0) if x_fail <= R else 0.0  # L > a
    # PASS = U<u and L<=a: x <= x_pass and x < x_fail
    lo = min(x_pass, x_fail - 1)
    p_pass = F[lo] if lo >= 0 else 0.0
    p_marg = max(0.0, pass_side - p_pass)
    p_fail = fail_side - p_marg if x_fail <= x_pass else fail_side
    p_fail = max(0.0, p_fail)
    return p_pass, p_marg, p_fail, max(0.0, 1 - p_pass - p_marg - p_fail)


def min_R(p0, a, u, g, target, start=50, stop=40000, step=10, hold=10):
    """Smallest R on the grid with P(PASS | p0) >= target there and at the next `hold` grid points."""
    run = 0
    first = None
    for R in range(start, stop + 1, step):
        xp, xf = thresholds(R, a, u, g)
        if oc(R, p0, xp, xf)[0] >= target:
            run += 1
            first = R if first is None else first
            if run > hold:
                return first
        else:
            run, first = 0, None
    return None


GATES = [
    ('size, alpha 0.05', 0.05, 0.06, 0.075),
    ('size, alpha 0.10', 0.10, 0.11, 0.15),
    ('FWER/FDR, q 0.10 (complete null)', 0.10, 0.11, 0.15),
    ('non-coverage, 95% interval', 0.05, 0.06, 0.075),
    ('example wrong-assertion rate (owner to set u)', 0.01, 0.02, 0.05),
]


def main():
    print('=' * 108)
    print('A. Smallest R with P(PASS | p0) >= target, one-sided exact decisions at g = 0.05 (and g = 0.01)')
    print('=' * 108)
    print(f'{"gate":46s} {"p0":>5s} {"a":>5s} {"u":>5s}   R(0.80,g.05) R(0.90,g.05) R(0.90,g.01)')
    mins = {}
    for name, p0, a, u in GATES:
        r8 = min_R(p0, a, u, 0.05, 0.80)
        r9 = min_R(p0, a, u, 0.05, 0.90)
        r9s = min_R(p0, a, u, 0.01, 0.90)
        mins[name] = r9
        print(f'{name:46s} {p0:5.3f} {a:5.3f} {u:5.3f}   {r8!s:>12s} {r9!s:>12s} {r9s!s:>12s}')
    print('Requiring P(PASS) >= 0.8 at a true rate equal to the boundary is impossible by construction')
    print('(P(PASS | p = u) <= g). The requirement is placed at p0 < u.')

    print()
    print('=' * 108)
    print('B. Operating characteristics at the R found in A (target 0.90, g = 0.05)')
    print('=' * 108)
    for name, p0, a, u in GATES:
        R = mins[name]
        xp, xf = thresholds(R, a, u, 0.05)
        print(f'{name} (R = {R}; PASS needs x <= {xp}, FAIL needs x >= {xf})')
        print(f'   {"true rate":>10s} {"PASS":>8s} {"MARGINAL":>9s} {"FAIL":>8s} {"INCONCL.":>9s}')
        for p in sorted({p0, a, (a + u) / 2, u, 1.25 * u, 2 * u}):
            pp, pm, pf, pi = oc(R, p, xp, xf)
            print(f'   {p:10.4f} {pp:8.4f} {pm:9.4f} {pf:8.4f} {pi:9.4f}')

    print()
    print('=' * 108)
    print('C. Many cells: pooled primary gate plus a per-cell screen (FAIL only, Bonferroni g/K)')
    print('=' * 108)
    print('Screen: a cell FAILs if P(X >= x | R, a) < 0.05/K. A calibrated method (all cells at p0 <= a)')
    print('fails some cell with probability <= 0.05 (Bonferroni). Power to flag a bad cell is shown below.')
    print(f'{"gate":20s} {"K":>3s} {"R/cell":>7s}  P(any false FAIL | all p0)  P(FAIL cell | u)  P(FAIL cell | 1.5u)  P(FAIL cell | 2u)')
    for name, p0, a, u in (GATES[0], GATES[2]):
        for K in (12, 24, 48):
            for R in (200, 400, 1000, 2000):
                _, xf = thresholds(R, a, u, 0.05 / K)
                pf0 = 1 - cdf(R, p0)[xf - 1] if xf <= R else 0.0
                anyf = 1 - (1 - pf0) ** K
                pw = [1 - cdf(R, min(0.999, m * u))[xf - 1] if xf <= R else 0.0 for m in (1, 1.5, 2)]
                print(f'{name[:20]:20s} {K:3d} {R:7d}  {anyf:25.4f}  {pw[0]:16.4f} {pw[1]:19.4f} {pw[2]:18.4f}')
    print('Pooled gate: with K cells of R replicates sharing the same target, the pooled count has K*R')
    print('replicates; the R needed in A then applies to K*R. Pooling assumes a common true rate and can hide')
    print('one bad cell; the per-cell screen exists for that.')

    print()
    print('=' * 108)
    print('D. The Phase 3.1 rule for comparison (two-sided Wilson 95%, T = 0.065, R = 200): see')
    print('   identification_checks.out section B (P(pass | 0.05) = 0.124).')
    print('=' * 108)


if __name__ == '__main__':
    main()
