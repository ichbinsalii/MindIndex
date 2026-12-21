"""G5 and family-endpoint design for protocol v0.2 (review S3, items 2-4).
A. Heterogeneous cells: false-pass probability of the v0.1 pooled Clopper-Pearson rule for the fixed-weight ratio
   R = sum_k w_k f_k / sum_k w_k d_k  (f_k = P(false display), d_k = P(display) per dataset in cell k).
B. The e-value test of H0: R >= u that replaces it, its false-pass probability in the same cases, and its minimum N.
C. Power of both rules in homogeneous and heterogeneous designs.
D. The Bonferroni union of cellwise bounds, for comparison.
Usage: python3 gate_design_v02.py     (fixed seed; Monte Carlo sizes printed)

Test (derivation in protocol v0.2, 8.2). One dataset i of cell k has V = 1 (false display), 0 (display, all correct),
u (no display). H0 is sum_i a_i E(V_i - u) >= 0 with fixed weights a_i = w_k / R_k (scaled to max 1). For fixed lambda
in [0, 1/(1-u)], E = prod_i (1 + lambda a_i (u - V_i)) has mean prod(1 + lambda a_i (u - EV_i)) <= (1 + mean)^n <= 1
(independence, then AM-GM), so rejecting at E >= 20 has error <= 0.05 (Markov). A fixed uniform mixture over a lambda
grid is again an e-value. A dataset without a display contributes the factor 1.
"""
import math
import numpy as np

rng = np.random.default_rng(20261222)
U, A, G = 0.10, 0.05, 0.05
GRID = np.linspace(0.05, 1.0, 20)  # fractions of the largest admissible lambda


def log_e_upper(correct, false, weights, u=U):
    """log e-value against H0: R >= u. correct/false: (..., K) counts; weights: per-dataset weight of each cell, max 1."""
    lam = GRID / (1 - u)
    g_ok = np.log1p(lam[:, None] * weights * u)
    g_bad = np.log(np.maximum(1 - lam[:, None] * weights * (1 - u), 1e-300))
    s = np.tensordot(correct, g_ok, axes=([-1], [1])) + np.tensordot(false, g_bad, axes=([-1], [1]))
    mx = s.max(-1, keepdims=True)
    return (mx + np.log(np.exp(s - mx).mean(-1, keepdims=True)))[..., 0]


def cp_threshold(nmax, u, g):
    """For n = 0..nmax: largest x with P(Bin(n, u) <= x) <= g (upper bound below u), or -1."""
    out = np.full(nmax + 1, -1)
    lf = np.array([math.lgamma(i + 1) for i in range(nmax + 1)])
    for n in range(1, nmax + 1):
        k = np.arange(0, min(n, int(n * u) + 2) + 1)
        c = np.cumsum(np.exp(lf[n] - lf[k] - lf[n - k] + k * math.log(u) + (n - k) * math.log1p(-u)))
        ok = np.nonzero(c <= g)[0]
        out[n] = ok[-1] if len(ok) else -1
    return out


CP = cp_threshold(3300, U, G)


def simulate(d, p, R, sims):
    """d: display probability, p: P(false | display), R: datasets, per cell. Returns correct and false counts."""
    n = rng.binomial(R, d, size=(sims, len(d)))
    x = rng.binomial(n, p)
    return n - x, x


def rates(d, p, R, sims=40000):
    d, p, R = map(np.asarray, (d, p, R))
    ok, bad = simulate(d, p, R, sims)
    w = np.ones(len(d))  # equal weight per dataset: equal R, equal cell weights
    n, x = (ok + bad).sum(1), bad.sum(1)
    cp = np.mean(x <= CP[n])
    e = np.mean(log_e_upper(ok, bad, w) >= math.log(1 / G))
    return cp, e, float((d * p).sum() / d.sum()), n.mean()


print(f'A/B. False-pass probability at R exactly u = {U} (must be <= {G}); equal cell weights, 40,000 simulations (SE <= 0.0011 at 0.05)')
print('   design                                                       R      mean displays  v0.1 pooled CP   e-value')
cases = [
    ('homogeneous: 16 cells, d 0.15, p 0.10', [0.15] * 16, [0.10] * 16, [200] * 16),
    ('8 cells d 0.30 p 0; 8 cells d 0.05 p 0.70', [0.30] * 8 + [0.05] * 8, [0.0] * 8 + [0.70] * 8, [200] * 16),
    ('15 cells d 0.10 p 0; 1 cell d 0.20 p 0.85', [0.10] * 15 + [0.20], [0.0] * 15 + [0.85], [200] * 16),
    ('8 cells d 0.02 p 1; 8 cells d 0.18 p 0', [0.02] * 8 + [0.18] * 8, [1.0] * 8 + [0.0] * 8, [200] * 16),
    ('4 cells d 0.90 p 0; 4 cells d 0.10 p 1', [0.90] * 4 + [0.10] * 4, [0.0] * 4 + [1.0] * 4, [200] * 8),
]
for name, d, p, R in cases:
    cp, e, r, n = rates(d, p, R)
    print(f'   {name:<58} {r:.3f}  {n:>8.0f}       {cp:.4f}          {e:.4f}')
print('   The i.i.d. argument of v0.1 is wrong across heterogeneous cells, but the pooled rule did not exceed 0.05 in these cases.')
print('   Reason (equal weights): with W = V - u, Var(sum W) = u(1-u) sum d_k - sum (f_k - u d_k)^2 when sum f_k = u sum d_k,')
print('   so heterogeneity can only lower the variance below the binomial value. Check on case 2:')
_d, _p = np.array([0.30] * 8 + [0.05] * 8), np.array([0.0] * 8 + [0.70] * 8)
_ok, _bad = simulate(_d, _p, np.full(16, 200), 200000)
_w = (_bad * (1 - U) - _ok * U).sum(1)
_f = _d * _p
print(f'      simulated variance {_w.var():.2f}; identity {200 * (U * (1 - U) * _d.sum() - ((_f - U * _d) ** 2).sum()):.2f}; binomial value {200 * U * (1 - U) * _d.sum():.2f}')

print('\n   Search for a counterexample: 400 random designs with R = 0.10 exactly (2-16 cells, 20-200 datasets per cell), 4,000 simulations each,')
print('   then the 10 largest again with 200,000 new simulations')
found = []
while len(found) < 400:
    K, R = int(rng.integers(2, 17)), int(rng.integers(20, 201))
    d = rng.beta(0.5, rng.choice([0.5, 2, 6]), K)
    p = rng.beta(0.3, 1.5, K)
    r = (d * p).sum() / d.sum()
    if r <= U:
        continue
    p = p * U / r
    found.append((*rates(d, p, [R] * K, 4000)[:2], d, p, R))
top = sorted(found, key=lambda t: -t[0])[:10]
again = [rates(d, p, [R] * len(d), 200000) for *_, d, p, R in top]
print(f'      pooled CP: largest first-pass {top[0][0]:.4f}; re-evaluated top 10: max {max(a[0] for a in again):.4f} (SE 0.0005)')
print(f'      e-value:   largest first-pass {max(t[1] for t in found):.4f}')

print('\n   Unequal weights (mixture metric): 8 null-type cells (weight 1, d 0.02, p 1) and 8 effect cells (weight 0.111, d 1, p p2), R = 200, ratio 0.10 exactly')
wt = np.array([1.0] * 8 + [1 / 9] * 8)
d, p = np.array([0.02] * 8 + [1.0] * 8), np.array([1.0] * 8 + [0.0] * 8)
target = U * (wt * d).sum() - (wt * d * p)[:8].sum()
p[8:] = max(0.0, target / (wt[8:] * d[8:]).sum())
r = (wt * d * p).sum() / (wt * d).sum()
if r > U:
    d[:8] *= 0.111 * U / (1 - U) / 0.02 if p[8] == 0 else 1
    r = (wt * d * p).sum() / (wt * d).sum()
ok, bad = simulate(d, p, np.full(16, 200), 100000)
print(f'      ratio {r:.3f}: e-value false-pass {np.mean(log_e_upper(ok, bad, wt) >= math.log(20)):.4f}; unweighted pooled CP is not defined for this weighting')

n0 = next(n for n in range(1, 500) if log_e_upper(np.array([[n]]), np.array([[0]]), np.ones(1))[0] >= math.log(20))
print(f'\n   Minimum displays for a PASS with zero false displays: e-value {n0}; Clopper-Pearson {next(n for n in range(1, 99) if CP[n] >= 0)}')

print('\nC. P(upper bound < u) when the true ratio is acceptable (16 effect cells x 200 datasets)')
print('   d      p = P(false | display)   mean displays   pooled CP   e-value')
for d in (0.05, 0.10, 0.15, 0.30, 0.50):
    for p in (0.01, 0.03, 0.05):
        cp, e, r, n = rates([d] * 16, [p] * 16, [200] * 16, 10000)
        print(f'   {d:<5}  {p:<22}  {n:>8.0f}        {cp:.3f}       {e:.3f}')

print('\nD. Union of cellwise one-sided Clopper-Pearson upper bounds at 0.05/16, equal weights: best case, zero false displays')
for d in (0.05, 0.15, 0.30, 0.50, 0.90):
    n = int(200 * d)
    print(f'   {n:>3} displays per cell: every cell bound = {1 - (G / 16) ** (1 / n):.3f}; the weighted average has the same bound')
print(f'   A PASS (< {U}) needs at least {math.ceil(math.log(G / 16) / math.log(1 - U))} displays in every cell with zero errors.')
