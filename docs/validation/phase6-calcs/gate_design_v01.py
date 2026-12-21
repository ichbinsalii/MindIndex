"""Phase 6 protocol v0.1 gate and multiplicity calculations (review S2 items 1, 2 and 4).

Exact binomial / Poisson-binomial arithmetic and seeded Monte Carlo (NumPy). Run:
    python3 docs/validation/phase6-calcs/gate_design_v01.py > docs/validation/phase6-calcs/gate_design_v01.out

A. Pooling heterogeneous cells: the pooled count of independent datasets with cell-specific rates is
   Poisson-binomial. Exact P(PASS), P(FAIL) of the three-zone rule versus the binomial at the mean rate,
   and what a pooled PASS does and does not guarantee (one bad cell).
B. Correlated analyses within a dataset (four domains): pooling them as if independent breaks the exact
   guarantee; the dataset-level indicator keeps it.
C. Monthly looks: Pocock-type constant boundary for 12 looks (equal and row-based information), the
   path-wise error of unadjusted repeated 0.05 tests, and Bonferroni across domains x exposures.
D. Few displayed statements (G5): the rule gives INCONCLUSIVE, never PASS, below a computable count.
"""
import math
import numpy as np

G = 0.05  # one-sided level of each exact bound


# ---------------------------------------------------------------- exact bounds and the three-zone rule
def log_binom_pmf(k, n, p):
    if p <= 0:
        return 0.0 if k == 0 else -math.inf
    if p >= 1:
        return 0.0 if k == n else -math.inf
    return math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1) + k * math.log(p) + (n - k) * math.log1p(-p)


def binom_cdf(k, n, p):
    if k < 0:
        return 0.0
    if k >= n:
        return 1.0
    return min(1.0, sum(math.exp(log_binom_pmf(i, n, p)) for i in range(0, k + 1)))


def cp_upper(x, n, g=G):
    """One-sided exact upper bound U: P(X <= x | U) = g."""
    if x >= n:
        return 1.0
    lo, hi = x / n, 1.0
    for _ in range(80):
        mid = (lo + hi) / 2
        if binom_cdf(x, n, mid) > g:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def cp_lower(x, n, g=G):
    """One-sided exact lower bound L: P(X >= x | L) = g."""
    if x <= 0:
        return 0.0
    lo, hi = 0.0, x / n
    for _ in range(80):
        mid = (lo + hi) / 2
        if 1 - binom_cdf(x - 1, n, mid) < g:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def binom_cdf_vector(n, p):
    lp = np.array([log_binom_pmf(k, n, p) for k in range(n + 1)])
    return np.cumsum(np.exp(lp - lp.max())) * math.exp(lp.max())


def zones(n, a, u, g=G):
    """PASS = {x <= min(xU, xL)}, FAIL = {x > max(xU, xL)} with
    xU = max{x : P(X <= x | u) < g}  (U(x) < u)  and  xL = max{x : P(X >= x | a) >= g}  (L(x) <= a).
    Both conditions are monotone in x, so the zones are a prefix and a suffix."""
    cu = binom_cdf_vector(n, u)
    ca = binom_cdf_vector(n, a)
    xs_u = [x for x in range(n + 1) if cu[x] < g]
    xU = max(xs_u) if xs_u else -1
    # P(X >= x | a) = 1 - cdf(x - 1)
    xs_l = [x for x in range(n + 1) if (1.0 if x == 0 else 1 - ca[x - 1]) >= g]
    xL = max(xs_l) if xs_l else -1
    m = min(xU, xL)
    pass_set = list(range(0, m + 1)) if m >= 0 else []
    fail_set = list(range(max(xU, xL) + 1, n + 1))
    return pass_set, fail_set


def poisson_binomial_pmf(ps):
    pmf = np.zeros(len(ps) + 1)
    pmf[0] = 1.0
    for p in ps:
        pmf[1:] = pmf[1:] * (1 - p) + pmf[:-1] * p
        pmf[0] *= 1 - p
    return pmf


def prob_of(pmf, xs):
    return float(sum(pmf[x] for x in xs if x < len(pmf)))


print('=' * 100)
print('A. Pooling heterogeneous cells (G1-type rule: p0 0.05, a 0.06, u 0.075, one-sided exact bounds at 0.05)')
print('=' * 100)
K, R_CELL = 12, 400
n = K * R_CELL
pass_set, fail_set = zones(n, 0.06, 0.075)
print(f'pooled n = {n} ({K} cells x {R_CELL}); PASS iff x <= {max(pass_set)}; FAIL iff x >= {min(fail_set)}')
scenarios = [
    ('homogeneous 0.05', [0.05] * K),
    ('heterogeneous, mean 0.05 (6 x 0.03, 6 x 0.07)', [0.03] * 6 + [0.07] * 6),
    ('homogeneous 0.075 (= u)', [0.075] * K),
    ('heterogeneous, mean 0.075 (6 x 0.05, 6 x 0.10)', [0.05] * 6 + [0.10] * 6),
    ('one bad cell: 11 x 0.05, 1 x 0.15 (mean 0.0583)', [0.05] * 11 + [0.15]),
    ('one bad cell: 11 x 0.05, 1 x 0.30 (mean 0.0708)', [0.05] * 11 + [0.30]),
]
print(f'{"scenario":52s} {"mean":>7s} {"P(PASS) PB":>11s} {"P(PASS) bin":>11s} {"P(FAIL) PB":>11s} {"P(FAIL) bin":>11s}')
for name, cells in scenarios:
    ps = [p for p in cells for _ in range(R_CELL)]
    pmf = poisson_binomial_pmf(ps)
    pbar = float(np.mean(ps))
    bpmf = np.array([math.exp(log_binom_pmf(x, n, pbar)) for x in range(n + 1)])
    print(f'{name:52s} {pbar:7.4f} {prob_of(pmf, pass_set):11.4f} {prob_of(bpmf, pass_set):11.4f} {prob_of(pmf, fail_set):11.4f} {prob_of(bpmf, fail_set):11.4f}')
print('Reading: with independent datasets the pooled count is Poisson-binomial. Its tails beyond the mean are')
print('no heavier than those of the binomial with the same mean (Hoeffding 1956, Theorem 4; checked numerically')
print('above), so the exact rule keeps P(PASS | mean >= u) <= 0.05 for the AVERAGE rate. It guarantees nothing')
print('about a single cell: one cell at 0.15 or even 0.30 passes the pooled gate with high probability.')

# Per-cell screen at level 0.05/K: lower bound L_c > a flags the cell.
print()
print(f'Per-cell screen (R = {R_CELL} per cell, Bonferroni level 0.05/{K}): probability that the bad cell is flagged')
ca = binom_cdf_vector(R_CELL, 0.06)
# L(x) > a  <=>  P(X >= x | a) < g/K
xmin = min(x for x in range(1, R_CELL + 1) if 1 - ca[x - 1] < G / K)
for bad in (0.10, 0.1125, 0.15, 0.30):
    flag = 1 - binom_cdf(xmin - 1, R_CELL, bad)
    print(f'  bad-cell rate {bad:.4f}: flagged iff x >= {xmin}/{R_CELL}; P(flag) = {flag:.3f}')
false_flag_any = 1 - (binom_cdf(xmin - 1, R_CELL, 0.05)) ** K
print(f'  P(any of {K} calibrated cells (0.05) falsely flagged) = {false_flag_any:.4f}')

print()
print('=' * 100)
print('B. Four correlated analyses per dataset (domains), marginal rate p, Gaussian-copula latent correlation rho')
print('=' * 100)
rng = np.random.default_rng(20261221)
N_DATA = 860
REPS = 4000
pass_set_4, _ = zones(4 * N_DATA, 0.06, 0.075)
pass_set_1, _ = zones(N_DATA, 0.06, 0.075)
thr = None
from statistics import NormalDist
nd = NormalDist()
print(f'{"rho":>5s} {"p":>6s} {"pooled 4n as independent: P(PASS)":>36s} {"one domain (n): P(PASS)":>25s}')
for rho in (0.0, 0.3, 0.6):
    for p in (0.05, 0.075):
        thr = nd.inv_cdf(1 - p)
        cov = np.full((4, 4), rho) + (1 - rho) * np.eye(4)
        Lc = np.linalg.cholesky(cov)
        pass4 = 0
        pass1 = 0
        for _ in range(REPS):
            z = rng.standard_normal((N_DATA, 4)) @ Lc.T
            ind = z > thr
            if int(ind.sum()) in pass_set_4:
                pass4 += 1
            if int(ind[:, 0].sum()) in pass_set_1:
                pass1 += 1
        print(f'{rho:5.1f} {p:6.3f} {pass4 / REPS:36.4f} {pass1 / REPS:25.4f}')
print(f'MC SE of a probability near 0.05 with {REPS} replicates: {math.sqrt(0.05 * 0.95 / REPS):.4f}')
print('Reading: at p = u (0.075) the guarantee P(PASS) <= 0.05 holds per domain for every rho, and for the')
print('pooled count only when rho = 0. Correlated domains (or repeated looks on one dataset) must not be counted')
print('as independent replicates: gates are per domain, or on a dataset-level indicator.')

print()
print('=' * 100)
print('C. Monthly looks: constant (Pocock-type) boundary for 12 looks, two-sided')
print('=' * 100)
PATHS = 400_000


def boundary(info, alpha, paths=PATHS, seed=1):
    """Constant c with P(max_k |Z_k| >= c) = alpha for Z_k = S(t_k)/sqrt(t_k), Brownian S, info fractions t_k."""
    r = np.random.default_rng(seed)
    t = np.asarray(info, float)
    inc = np.diff(np.concatenate([[0.0], t]))
    S = np.cumsum(r.standard_normal((paths, len(t))) * np.sqrt(inc), axis=1)
    Zmax = np.max(np.abs(S / np.sqrt(t)), axis=1)
    c = float(np.quantile(Zmax, 1 - alpha))
    return c, Zmax


equal = [k / 12 for k in range(1, 13)]
# Row-based information for a 365-day series with MCAR missingness and m1 conditioning: rows ~ 0.57 x (L - 1);
# looks with fewer than 30 rows are not analysed (L = 30 and L = 60 give about 17 and 34 rows).
rows = [0.57 * (L - 1) for L in range(30, 361, 30)]
rows_used = [r for r in rows if r >= 30]
row_info = [r / rows_used[-1] for r in rows_used]
for label, info in (('equal increments, 12 looks', equal), (f'row-based, {len(row_info)} analysed looks (MCAR, m1)', row_info)):
    for alpha in (0.05, 0.10):
        c, Zmax = boundary(info, alpha)
        nominal = 2 * (1 - nd.cdf(c))
        unadj = float(np.mean(Zmax >= nd.inv_cdf(1 - alpha / 2)))
        print(f'{label:48s} alpha {alpha:.2f}: c = {c:.3f} (nominal per-look two-sided {nominal:.4f}); '
              f'unadjusted repeated tests at z {nd.inv_cdf(1 - alpha / 2):.3f} give path-wise error {unadj:.3f}')
bonf12 = nd.inv_cdf(1 - 0.05 / 24)
print(f'Bonferroni over 12 looks at 0.05 two-sided: z = {bonf12:.3f}')
print()
print('Domains x exposures (D = 4, E = 1 in the simulation): Bonferroni split of the user-level alpha 0.05')
for D, E in ((4, 1), (4, 3)):
    a_h = 0.05 / (D * E)
    c, _ = boundary(row_info, a_h, seed=2)
    print(f'  D = {D}, E = {E}: alpha per hypothesis path {a_h:.4f}; Pocock-type constant over the analysed looks c = {c:.3f}')
print(f'MC: {PATHS} Brownian paths per boundary; MC SE of a 0.05 tail probability {math.sqrt(0.05 * 0.95 / PATHS):.5f}')

print()
print('=' * 100)
print('D. Few displayed statements: when can the three-zone rule PASS at all? (one-sided exact bounds at 0.05)')
print('=' * 100)
for name, a, u, p0 in (('G4 U-WA', 0.02, 0.05, 0.01), ('G5 C-WA', 0.05, 0.10, 0.02)):
    nmin = math.ceil(math.log(G) / math.log(1 - u))
    print(f'{name}: a {a}, u {u}. PASS needs U < u, impossible below N = {nmin} statements even with 0 errors.')
    for N in (10, 20, 30, 50, 100, 200, 400):
        ps, fs = zones(N, a, u)
        p_pass = sum(math.exp(log_binom_pmf(x, N, p0)) for x in ps)
        print(f'    N = {N:4d}: P(PASS | p = {p0}) = {p_pass:.3f}; P(INCONCLUSIVE or worse) = {1 - p_pass:.3f}')
print('Reading: a cell with few displayed statements is INCONCLUSIVE under the rule itself; v0.1 counts it as not')
print('passing (review item 4) instead of skipping it.')
