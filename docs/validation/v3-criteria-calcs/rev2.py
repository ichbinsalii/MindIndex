"""Revision 2 calculations for the protocol-v3 criteria draft (after independent review round 1).

Deterministic: exact binomial arithmetic and numerical integration only. No random numbers,
no simulation. Python 3 + numpy. Run from this folder: python3 rev2.py
"""
import math
import numpy as np
from math import erf, sqrt

NMAX = 8000
LF = np.concatenate([[0.0], np.cumsum(np.log(np.arange(1, NMAX + 1)))])
Phi = lambda z: 0.5 * (1 + erf(z / sqrt(2)))


def pmf(n, p):
    k = np.arange(n + 1)
    if p <= 0:
        out = np.zeros(n + 1); out[0] = 1; return out
    if p >= 1:
        out = np.zeros(n + 1); out[-1] = 1; return out
    lp = LF[n] - LF[k] - LF[n - k] + k * math.log(p) + (n - k) * math.log1p(-p)
    return np.exp(lp)


def harm_pass_c(n, tmax, a=0.05):
    """PASS for a harm rate (H0: theta >= tmax) when X <= c."""
    cdf = np.cumsum(pmf(n, tmax)); ok = np.where(cdf <= a)[0]
    return int(ok[-1]) if len(ok) else -1


def harm_pass_power(n, tmax, t1, a=0.05):
    c = harm_pass_c(n, tmax, a)
    return 0.0 if c < 0 else float(np.cumsum(pmf(n, t1))[c])


def harm_fail_k(n, tmax, a):
    """FAIL for a harm rate (H0: theta <= tmax) when X >= k."""
    sf = np.cumsum(pmf(n, tmax)[::-1])[::-1]; ok = np.where(sf <= a)[0]
    return int(ok[0]) if len(ok) else None


def p_ge(n, p, k):
    return float(pmf(n, p)[k:].sum()) if k is not None else 0.0


def floor_pass_k(n, floor, a=0.05):
    """PASS for a benefit rate (H0: theta <= floor) when X >= k."""
    sf = np.cumsum(pmf(n, floor)[::-1])[::-1]; ok = np.where(sf <= a)[0]
    return int(ok[0])


def zq(p):
    lo, hi = 0.0, 12.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if 1 - Phi(mid) > p: lo = mid
        else: hi = mid
    return (lo + hi) / 2


print("=" * 78)
print("1. Fixed accepted counts m* (conditional endpoints) = assessability pass thresholds")
print("=" * 78)
R_P, R_CRIT, R_OTH, R_DIST = 240, 400, 150, 400
k_none = floor_pass_k(R_P, 0.90)
k_mcar = floor_pass_k(R_P, 0.50)
k_crit = floor_pass_k(R_CRIT, 0.70)
k_oth = floor_pass_k(R_OTH, 0.70)
print(f"Tier P R={R_P}: floor 0.90 -> pass if accepted >= {k_none}; floor 0.50 -> >= {k_mcar}")
print(f"Tier R critical R={R_CRIT}: floor 0.70 -> >= {k_crit}; other R={R_OTH}: floor 0.70 -> >= {k_oth}")
for nm, R, fl, k in (("P none", R_P, 0.90, k_none), ("P MCAR", R_P, 0.50, k_mcar),
                     ("R crit", R_CRIT, 0.70, k_crit), ("R other", R_OTH, 0.70, k_oth)):
    trues = {"P none": (0.95, 0.98, 1.0), "P MCAR": (0.60, 0.70, 1.0),
             "R crit": (0.80, 0.90, 1.0), "R other": (0.80, 0.90, 1.0)}[nm]
    print(f"  {nm}: P(assessability PASS) at true a = " +
          ", ".join(f"{t}: {p_ge(R, t, k):.3f}" for t in trues))
N_P_COND = 5 * k_none + 4 * k_mcar
N_R_COND = 3 * k_crit + 7 * k_oth
print(f"Pooled conditional N: Tier P = 5*{k_none} + 4*{k_mcar} = {N_P_COND}; "
      f"Tier R = 3*{k_crit} + 7*{k_oth} = {N_R_COND}")

print()
print("=" * 78)
print("2. Pass-test power at the revised denominators (alpha_pass = 0.05)")
print("=" * 78)
N_P_ALL = 9 * R_P            # unconditional Tier P units (one primary null domain each)
N_NULLFAM = 4 * R_P          # complete-null family trajectories
N_MIXED = 5 * R_P            # mixed family trajectories
rows = [
    ("G1 cond. null rejection", N_P_COND, 0.065, (0.05, 0.055)),
    ("G2 uncond. false alarm H1", N_P_ALL, 0.065, (0.05, 0.055)),
    ("G3 cond. non-coverage", N_P_COND, 0.07, (0.05, 0.055)),
    ("G4 traj. complete-null FWER (limit 0.10 kept)", N_NULLFAM, 0.10, (0.075, 0.06)),
    ("G4' alt: limit 0.13, q 0.10", N_NULLFAM, 0.13, (0.10,)),
    ("G5 traj. mixed FDR, Bernoulli-ized (limit 0.10)", N_MIXED, 0.10, (0.075, 0.0375)),
    ("G7 power floor 0.80 (miss rate <= 0.20)", N_MIXED, 0.20, (0.15, 0.10)),
    ("G11 H1_traj per null domain", N_P_ALL, 0.065, (0.04, 0.05)),
    ("G12 wrong-sign display", N_MIXED, 0.01, (0.001, 0.003)),
    ("G8a Tier R pooled cond. rejection", N_R_COND, 0.10, (0.05, 0.07)),
    ("G8b Tier R pooled cond. non-coverage", N_R_COND, 0.15, (0.05, 0.08)),
    ("G9 critical cell cond. rejection (per cell)", k_crit, 0.10, (0.05, 0.07)),
    ("G9 critical cell cond. non-coverage", k_crit, 0.15, (0.05, 0.08, 0.10)),
    ("G10 contamination pooled spurious display", 4 * 150 + 250, 0.10, (0.03, 0.05)),
    ("G10 contamination pooled H2", 850, 0.15, (0.08, 0.10)),
    ("G10 contamination pooled H3 (looks >= 180)", 850, 0.10, (0.04, 0.06)),
    ("G13 distributed contamination spurious (cell)", R_DIST, 0.10, (0.03, 0.05)),
    ("G13 distributed contamination H2 (cell)", R_DIST, 0.15, (0.08, 0.10)),
]
for nm, n, lim, trues in rows:
    print(f"{nm}: N={n}, limit {lim}: power " + ", ".join(
        f"true {t}: {harm_pass_power(n, lim, t):.3f}" for t in trues))

print()
print("=" * 78)
print("3. Exact count of fail and veto tests, and Bonferroni level")
print("=" * 78)
per_look = {
    "Tier P pooled (G1, G2, G3)": 3,
    "Tier P per-cell vetoes (9 cells x cond. rejection, cond. non-coverage, H2)": 27,
    "Tier R pooled (rejection, non-coverage)": 2,
    "Tier R per-cell vetoes (10 cells x cond. rejection, cond. non-coverage, H2)": 30,
    "Contamination pooled (spurious, H2, H3)": 3,
    "Contamination per-cell vetoes (4 cells x spurious, H2)": 8,
}
n_look = sum(per_look.values())
looks_total = 2 * n_look  # looks 180 and 365
per_plan = {
    "pooled display (G4 FWER, G5 FDR, G11 H1_traj, G12 wrong sign)": 4,
    "per-cell display vetoes: Tier P complete-null FWER (4 cells)": 4,
    "per-cell display vetoes: Tier P mixed FDR (5 cells)": 5,
    "per-cell display vetoes: Tier R family FWER (10 cells)": 10,
}
n_plan = sum(per_plan.values())
K = looks_total + 2 * n_plan
for k_, v in per_look.items(): print(f"  per look: {k_}: {v}")
print(f"  per look total {n_look}; x 2 looks (180, 365) = {looks_total}")
for k_, v in per_plan.items(): print(f"  per display plan: {k_}: {v}")
print(f"  per plan total {n_plan}; x 2 plans (P365, P180) = {2 * n_plan}")
a_fail = 0.05 / K
print(f"K_fail = {K}; alpha_fail = 0.05/{K} = {a_fail:.3e}")

print()
print("=" * 78)
print("4. Fail thresholds and vetoes at alpha_fail")
print("=" * 78)
fails = [
    ("G1 pooled cond. rejection", N_P_COND, 0.065, (0.08, 0.09, 0.10)),
    ("G3 pooled cond. non-coverage", N_P_COND, 0.07, (0.09, 0.10, 0.12)),
    ("G4 traj. FWER pooled", N_NULLFAM, 0.10, (0.15, 0.18)),
    ("G8a Tier R pooled rejection", N_R_COND, 0.10, (0.13, 0.15)),
    ("veto: Tier P cell cond. rejection (m*=" + str(k_mcar) + ")", k_mcar, 0.10, (0.20, 0.25)),
    ("veto: Tier P cell cond. rejection (m*=" + str(k_none) + ")", k_none, 0.10, (0.20, 0.25)),
    ("veto: critical cell cond. rejection", k_crit, 0.10, (0.16, 0.20)),
    ("veto: other Tier R cell cond. rejection", k_oth, 0.10, (0.20, 0.25)),
    ("veto: other Tier R cell non-coverage", k_oth, 0.15, (0.30, 0.35)),
    ("veto: contamination cell spurious (R=150)", 150, 0.10, (0.20, 0.25)),
    ("veto: distributed contamination H2 (R=400)", 400, 0.15, (0.25, 0.30, 0.57)),
    ("veto: Tier P complete-null cell FWER (R=240)", R_P, 0.10, (0.20, 0.25)),
    ("veto: Tier R cell family FWER (R=150)", 150, 0.10, (0.20, 0.25)),
]
for nm, n, lim, bads in fails:
    k = harm_fail_k(n, lim, a_fail)
    nominal = 0.05 if lim <= 0.10 else 0.05
    print(f"{nm}: N={n}, limit {lim}: FAIL if X >= {k} (rate {k / n:.3f}); "
          f"P(FAIL | at limit) = {p_ge(n, lim, k):.1e}; power " +
          ", ".join(f"{b}: {p_ge(n, b, k):.2f}" for b in bads))

print()
print("=" * 78)
print("5. Display plans: alpha spending across looks, Bonferroni-combined with BH")
print("=" * 78)
LOOKS = {"P365": [365], "P180": [180, 365], "P90": [90, 180, 365]}


def spend(plan, q, kind):
    t = np.array(LOOKS[plan]) / 365.0
    if kind == "OBF":
        cum = [2 - 2 * Phi(zq(q / 2) / sqrt(ti)) for ti in t]
    else:
        cum = [q * math.log(1 + (math.e - 1) * ti) for ti in t]
    inc = [cum[0]] + [cum[i] - cum[i - 1] for i in range(1, len(cum))]
    return inc


def crossing_prob(looks, crit, h=0.02):
    nmax = looks[-1]; L = min(max(crit) * sqrt(nmax) + 8 * sqrt(nmax), 12 * sqrt(nmax))
    x = np.arange(-L, L + h / 2, h)
    n0 = looks[0]; dens = np.exp(-x * x / (2 * n0)) / sqrt(2 * math.pi * n0)
    cross = 0.0

    def absorb(d, n, c):
        inside = np.abs(x) <= c * sqrt(n); lost = d[~inside].sum() * h
        d = d.copy(); d[~inside] = 0; return d, lost
    dens, lost = absorb(dens, n0, crit[0]); cross += lost
    for k in range(1, len(looks)):
        dn = looks[k] - looks[k - 1]; s = sqrt(dn)
        m = int(math.ceil(8 * s / h)); kx = np.arange(-m, m + 1) * h
        ker = np.exp(-kx * kx / (2 * dn)) / sqrt(2 * math.pi * dn) * h
        dens = np.convolve(dens, ker, mode="same")
        dens, lost = absorb(dens, looks[k], crit[k]); cross += lost
    return cross


KW = {"none, phi 0.3": 1.03, "none, phi 0.6": 0.88, "MCAR, phi 0.3": 1.44, "MCAR, phi 0.6": 1.20}
for q in (0.075, 0.10):
    for kind in ("OBF", "Pocock"):
        for plan, lk in LOOKS.items():
            inc = spend(plan, q, kind)
            # per-domain any-look display bound: BH rejects domain j at look l only if p_j <= q_l
            crit = [zq(qi / 2) for qi in inc]
            h1 = crossing_prob(lk, crit) if len(lk) > 1 else 2 * (1 - Phi(crit[0]))
            res = f"q={q} {kind:6s} {plan}: per-look BH level " + ", ".join(
                f"{l}d {qi:.4f}" for l, qi in zip(lk, inc))
            res += f"; per-domain any-look display bound (Brownian) {h1:.4f}; complete-null traj FWER <= {sum(inc):.3f}"
            print(res)
            # display power of a delta_design domain at each look: BH threshold between q_l/4 and q_l/2
            for d in (0.30, 0.20):
                pw_lo, pw_hi = [], []
                for l, qi in zip(lk, inc):
                    zlo, zhi = zq(qi / 8), zq(qi / 4)   # two-sided q_l/4 and q_l/2
                    lo = [Phi(d / (kk / sqrt(l)) - zlo) for kk in KW.values()]
                    hi = [Phi(d / (kk / sqrt(l)) - zhi) for kk in KW.values()]
                    pw_lo.append(lo); pw_hi.append(hi)
                txt = []
                for i, l in enumerate(lk):
                    txt.append(f"{l}d [" + " ".join(f"{a:.2f}-{b:.2f}" for a, b in zip(pw_lo[i], pw_hi[i])) +
                               f"] mean {np.mean(pw_lo[i]):.3f}-{np.mean(pw_hi[i]):.3f}")
                print(f"    delta {d} display power (none.3 none.6 MCAR.3 MCAR.6): " + "; ".join(txt))

print()
print("Repeated confidence intervals (per domain, alpha 0.05 spent over looks 180 and 365):")
for kind in ("OBF", "Pocock"):
    inc = spend("P180", 0.05, kind)
    cum = np.cumsum(inc)
    crits = []
    for k in range(2):
        lo, hi = 0.5, 8.0
        for _ in range(60):
            mid = (lo + hi) / 2
            p = crossing_prob([180, 365][:k + 1], crits + [mid]) if k else 2 * (1 - Phi(mid))
            if p > cum[k]: lo = mid
            else: hi = mid
        crits.append((lo + hi) / 2)
    print(f"  {kind}: cumulative spend {[round(float(c), 4) for c in cum]}; two-sided z {[round(c, 3) for c in crits]}; "
          f"per-look interval level {[round(1 - 2 * (1 - Phi(c)), 4) for c in crits]}")
print("  Simultaneous non-coverage of two plain 95% intervals at 180 and 365 (Brownian):",
      round(crossing_prob([180, 365], [zq(0.025)] * 2), 4))

print()
print("Single-look reference (fixed alpha 0.05, no BH), equal-weight mean of 4 conditions at 180 d:")
c = zq(0.025)
v = [Phi(0.30 / (kk / sqrt(180)) - c) for kk in KW.values()]
print("  per condition", [round(x, 3) for x in v], "mean", round(float(np.mean(v)), 3))
ob = 2.793
v = [Phi(0.30 / (kk / sqrt(180)) - ob) for kk in KW.values()]
print("  with OBF 3-look boundary 2.793: per condition", [round(x, 3) for x in v], "mean", round(float(np.mean(v)), 3))

print()
print("=" * 78)
print("6. Monte Carlo p-value resolution at the per-look BH thresholds")
print("=" * 78)
for q in (0.075,):
    for kind in ("OBF", "Pocock"):
        for plan in ("P180", "P90"):
            inc = spend(plan, q, kind)
            for l, qi in zip(LOOKS[plan], inc):
                t1 = qi / 4
                print(f"q={q} {kind} {plan} look {l}: smallest BH threshold q_l/4 = {t1:.5f}; "
                      f"B+1 >= {math.ceil(1 / t1)} to resolve it at all; B+1 >= {math.ceil(10 / t1)} for 10 exceedances")

print()
print("=" * 78)
print("6b. G7 adequacy pass at 180 d (P180, N = 1,200 mixed units), and data-quality strata option")
print("=" * 78)
for t in (0.80, 0.82, 0.85, 0.87, 0.90):
    print(f"  pooled G7 at true power {t}: P(PASS) = {harm_pass_power(N_MIXED, 0.20, 1 - t):.3f}")
for nm, n in (("complete-data stratum (3 mixed cells)", 3 * R_P), ("MCAR stratum (2 mixed cells)", 2 * R_P)):
    for a in (0.05, 0.025):
        print(f"  {nm}, N={n}, alpha {a}: " + ", ".join(
            f"true {t}: {harm_pass_power(n, 0.20, 1 - t, a):.3f}" for t in (0.85, 0.90, 0.95)))

print()
print("=" * 78)
print("6c. Indicative product of main pass probabilities, plan P365, W-like acceptance (a ~ 1)")
print("=" * 78)
parts = {
    "G1 (true 0.05)": harm_pass_power(N_P_COND, 0.065, 0.05),
    "G2 (true 0.05)": harm_pass_power(N_P_ALL, 0.065, 0.05),
    "G3 (true non-coverage 0.05)": harm_pass_power(N_P_COND, 0.07, 0.05),
    "G4 (true FWER 0.075)": harm_pass_power(N_NULLFAM, 0.10, 0.075),
    "G5 (true FDR 0.0375)": harm_pass_power(N_MIXED, 0.10, 0.0375),
    "G9 x3 cells (true rejection 0.05)": harm_pass_power(k_crit, 0.10, 0.05) ** 3,
}
prod = 1.0
for k_, v in parts.items():
    prod *= v; print(f"  {k_}: {v:.3f}")
print(f"  product (independence; other gates ~1 at these truths): {prod:.3f}")
print(f"  without G2 (G2 nearly implied by G1 when a ~ 1): {prod / parts['G2 (true 0.05)']:.3f}")

print()
print("=" * 78)
print("7. Compute")
print("=" * 78)
cells = {"Tier P": (9, R_P), "Tier R critical": (3, R_CRIT), "Tier R other": (7, R_OTH),
         "Contamination (3 cells)": (3, 150), "Distributed contamination": (1, R_DIST)}
T = sum(a * b for a, b in cells.values())
for k_, (a, b) in cells.items(): print(f"  {k_}: {a} x {b} = {a * b}")
print(f"  total trajectories {T}")
med = {90: 5.30, 180: 7.6, 365: 13.39}
p90_ratio = 36.4 / (5.30 + 7.6 + 13.39)
for plans, lk in (("P365+P180 (looks 180, 365)", (180, 365)), ("P365+P180+P90 (looks 90, 180, 365)", (90, 180, 365))):
    s_med = sum(med[l] for l in lk); s_c = s_med * 1.10; s_p = s_med * p90_ratio
    print(f"  {plans}: median {s_med:.2f} s, central (+10%) {s_c:.1f} s, pessimistic (p90 ratio) {s_p:.1f} s per trajectory;"
          f" central {T * s_c / 3600:.1f} CPU-h, pessimistic {T * s_p / 3600:.1f} CPU-h")

print()
print("=" * 78)
print("8. Accepted trajectories per cell to veto true rejection 0.16 against 0.10 (alpha_fail)")
print("=" * 78)
for n in range(540, 621, 10):
    k = harm_fail_k(n, 0.10, a_fail)
    print(f"  N={n}: FAIL if X >= {k}; power at 0.16 = {p_ge(n, 0.16, k):.3f}")
