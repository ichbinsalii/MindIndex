"""Phase 4 stage 4: exact feasibility arithmetic (no simulation, no randomness).

Part A: finite-history sensitivity bounds (worst-case, deterministic).
Part B: randomized within-person experiment designs:
  - smallest attainable randomization p-value per design (exact counting);
  - expected randomization variance of the difference-in-means estimator under an
    illustrative AR(1) + linear-practice model, in closed form;
  - normal-approximation minimum detectable effect (MDE) at alpha 0.05 two-sided, power 0.80.

All "true" parameters (phi, practice slope) are ILLUSTRATIVE ASSUMPTIONS, not measured
MindIndex properties. Outcome units are standard deviations of the daily outcome noise (sigma = 1).

Run:  python3 docs/validation/phase4-calcs/feasibility.py > docs/validation/phase4-calcs/feasibility.out
"""
from math import comb, sqrt
from statistics import NormalDist

Z_A = NormalDist().inv_cdf(0.975)
Z_B = NormalDist().inv_cdf(0.80)


# ---------------------------------------------------------------- Part A
def kendall_robust_threshold(n: int, k: int) -> int:
    """|S| must exceed this for the sign of Kendall's S to survive ANY change of k entries.
    Changing k entries can alter at most k(n-k) + k(k-1)/2 pairs, each by at most 2 in S."""
    return 2 * (k * (n - k) + k * (k - 1) // 2)


def part_a():
    print("== Part A: Kendall direction robustness (worst case, exact) ==")
    print("n  k  |S| threshold  tau threshold")
    for n in (14, 21, 30, 60, 90):
        pairs = n * (n - 1) // 2
        for k in (1, 2, 3, 5):
            if k >= n:
                continue
            th = kendall_robust_threshold(n, k)
            tau = th / pairs
            print(f"{n:3d} {k:2d} {th:6d}        {tau:6.3f}{'  (impossible: >1)' if tau >= 1 else ''}")
    print()
    print("Mean/median difference with every outcome correctable by at most eps:")
    print("  the sign of D survives iff |D| > 2*eps (each group shifts by at most eps).")
    print()


# ---------------------------------------------------------------- Part B helpers
def ar1_cov(n: int, phi: float):
    return [[phi ** abs(i - j) for j in range(n)] for i in range(n)]


def block_means_cov(n_days: int, L: int, w: int, phi: float):
    """Covariance of block means (washout w days dropped at the start of each block)."""
    S = ar1_cov(n_days, phi)
    B = n_days // L
    idx = [[b * L + d for d in range(w, L)] for b in range(B)]
    C = [[0.0] * B for _ in range(B)]
    for a in range(B):
        for b in range(B):
            s = sum(S[i][j] for i in idx[a] for j in idx[b])
            C[a][b] = s / (len(idx[a]) * len(idx[b]))
    means_t = [sum(ix) / len(ix) for ix in idx]  # mean day index per block (for the trend)
    return C, means_t


def var_complete(n_days, L, w, phi, beta):
    """Complete randomization of B = n_days/L blocks, half to each arm.
    E_e[ Var_rand(D) ] = (1/nA + 1/nB) * E[S^2], S^2 = sum (m_b - mbar)^2 / (B-1)."""
    C, t = block_means_cov(n_days, L, w, phi)
    B = len(C)
    tr = sum(C[i][i] for i in range(B)) - sum(C[i][j] for i in range(B) for j in range(B)) / B
    tbar = sum(t) / B
    trend = beta ** 2 * sum((x - tbar) ** 2 for x in t)
    s2 = (tr + trend) / (B - 1)
    nA = nB = B // 2
    return (1 / nA + 1 / nB) * s2, 2 / comb(B, B // 2)


def var_paired(n_days, L, w, phi, beta):
    """P = n_days/(2L) adjacent block pairs, random order within each pair.
    D = (1/P) sum s_p d_p, d_p = mean(block1) - mean(block2);  E_s[D^2] = (1/P^2) sum d_p^2."""
    C, t = block_means_cov(n_days, L, w, phi)
    B = len(C)
    P = B // 2
    tot = 0.0
    for p in range(P):
        a, b = 2 * p, 2 * p + 1
        vd = C[a][a] + C[b][b] - 2 * C[a][b]
        td = beta * (t[a] - t[b])
        tot += vd + td ** 2
    return tot / P ** 2, 2 / 2 ** P


def mde(v):
    return (Z_A + Z_B) * sqrt(v)


def part_b():
    print("== Part B: randomized within-person designs (exact counting; closed-form variance) ==")
    print("min_p = smallest two-sided randomization p-value attainable by the design.")
    print("MDE = normal-approximation minimum detectable effect, alpha .05 two-sided, power .80,")
    print("in SD units of daily outcome noise. phi = AR(1) lag-1 (illustrative); beta = practice")
    print("slope in SD/day (illustrative). 'n/a' = test cannot reach p < .05 at all.")
    print()
    designs = []
    for N in (28, 42, 56, 84):
        designs.append((N, "daily complete", 1, 0, var_complete))
        for L, w in ((7, 1), (7, 2), (4, 1)):
            if N % L == 0 and (N // L) % 2 == 0:
                designs.append((N, f"{L}-day blocks complete, washout {w}", L, w, var_complete))
            if N % (2 * L) == 0:
                designs.append((N, f"{L}-day blocks paired, washout {w}", L, w, var_paired))
    print(f"{'days':>4}  {'design':38s} {'min_p':>8}  "
          + "  ".join(f"MDE phi={phi},b={beta}" for phi in (0.0, 0.3, 0.6) for beta in (0.0, 0.01)))
    for N, name, L, w, f in designs:
        cells = []
        minp = None
        for phi in (0.0, 0.3, 0.6):
            for beta in (0.0, 0.01):
                v, mp = f(N, L, w, phi, beta)
                minp = mp
                cells.append(f"{mde(v):17.2f}" if mp < 0.05 else f"{'n/a':>17s}")
        print(f"{N:4d}  {name:38s} {minp:8.4f}  " + "  ".join(cells))
    print()
    print("Current product: experiments of 7/14/21/28 days, before vs during, >= 5 days per")
    print("period, no randomization (core/experiments/index.ts:13; analytics.ts:260).")


if __name__ == "__main__":
    part_a()
    part_b()
