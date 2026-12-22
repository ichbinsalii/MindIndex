"""
Reference-value generator for src/core/statistics (docs/TESTING.md, "Reference oracle").

Computes expected outputs with independent, widely used implementations (statsmodels, SciPy,
NumPy) and writes them to tests/fixtures/oracle/statistics.json. The Jest test
tests/unit/statistics/oracle.test.ts compares our TypeScript functions against that file, so CI
needs no Python. Re-run only when a case is added or a library is upgraded:

    python3 -m venv .venv-oracle && .venv-oracle/bin/pip install -r scripts/oracle/requirements.txt
    .venv-oracle/bin/python -I scripts/oracle/generate_fixtures.py

Output is deterministic for a given requirements.txt (fixed NumPy seeds, sorted JSON keys).
Dev-only: nothing here ships in the app, and no user data is involved (all inputs are simulated).
"""

from __future__ import annotations

import json
import math
import pathlib
import sys

import numpy as np
import scipy
import statsmodels
import statsmodels.api as sm
from scipy import stats
from statsmodels.stats import sandwich_covariance as sw
from statsmodels.stats.multitest import multipletests

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "tests" / "fixtures" / "oracle" / "statistics.json"


def ar1(rng: np.random.Generator, n: int, phi: float) -> np.ndarray:
    x = np.empty(n)
    x[0] = rng.standard_normal() / math.sqrt(max(1e-12, 1 - phi * phi))
    for i in range(1, n):
        x[i] = phi * x[i - 1] + rng.standard_normal()
    return x


def calendar(rng: np.random.Generator, span: int, missing: float) -> np.ndarray:
    """Day numbers 0..span-1 with a fraction missing; first and last day always kept."""
    days = np.arange(span)
    if missing <= 0:
        return days
    keep = rng.random(span) >= missing
    keep[0] = keep[-1] = True
    return days[keep]


def floats(a) -> list[float]:
    return [float(v) for v in a]


# --------------------------------------------------------------------------------------------
# Calendar HAC slope (src/core/statistics/dependent.ts calendarHacSlope).
# Missing days are padded with u = v = 0. Those rows add nothing to Σu², Σuv or the scores
# s_i = u_i e_i, so statsmodels' consecutive-index lags equal calendar distances exactly.
# Our weight k(d / L) = 1 − d / L for d < L maps to nlags = ceil(L) − 1 and custom weights, which
# for integer L are statsmodels' own Bartlett weights with maxlags = L − 1.
# --------------------------------------------------------------------------------------------
def hac_cases() -> list[dict]:
    cases = []
    specs = [
        # (seed, span, phi_u, phi_v, beta, missing, bandwidth)
        (101, 30, 0.0, 0.0, 0.0, 0.0, 1.0),
        (102, 30, 0.6, 0.6, 0.3, 0.0, 3.0),
        (103, 60, 0.6, 0.6, 0.0, 0.0, 5.0),
        (104, 60, 0.3, 0.6, 0.5, 0.25, 5.0),
        (105, 90, 0.6, 0.6, 0.2, 0.25, 7.0),
        (106, 120, 0.9, 0.9, 0.0, 0.0, 12.0),
        (107, 120, 0.6, 0.0, 0.4, 0.4, 9.0),
        (108, 60, 0.6, 0.6, 0.1, 0.0, 4.5),
        (109, 90, 0.3, 0.3, 0.0, 0.3, 2.5),
        (110, 45, 0.6, 0.6, -0.3, 0.2, 0.8),
        (111, 200, 0.6, 0.6, 0.05, 0.15, 15.0),
    ]
    for seed, span, pu, pv, beta, missing, bw in specs:
        rng = np.random.default_rng(seed)
        t = calendar(rng, span, missing)
        n = len(t)
        u = ar1(rng, n, pu)
        v = beta * u + ar1(rng, n, pv)
        u = u - u.mean()
        v = v - v.mean()

        U = np.zeros(span)
        Vv = np.zeros(span)
        U[t] = u
        Vv[t] = v
        res = sm.OLS(Vv, U[:, None]).fit()
        nlags = max(0, math.ceil(bw) - 1)

        def weights(nl: int, bw=bw) -> np.ndarray:
            return np.array([1.0 - j / bw for j in range(nl + 1)])

        cov = sw.cov_hac(res, nlags=nlags, weights_func=weights, use_correction=False)
        se = float(math.sqrt(cov[0, 0]))
        b = float(res.params[0])
        if abs(bw - round(bw)) < 1e-12 and bw >= 1:
            # Cross-check the custom-weight path against statsmodels' built-in HAC fit.
            alt = sm.OLS(Vv, U[:, None]).fit(
                cov_type="HAC", cov_kwds={"maxlags": int(round(bw)) - 1, "use_correction": False}
            )
            assert abs(float(alt.bse[0]) - se) <= 1e-12 * se, (seed, alt.bse[0], se)
        cases.append(
            {
                "name": f"seed{seed}_n{n}_span{span}_L{bw}",
                "u": floats(u),
                "v": floats(v),
                "t": [int(d) for d in t],
                "bandwidthDays": bw,
                "expected": {"beta": b, "se": se, "t": b / se, "n": n},
            }
        )
    return cases


# --------------------------------------------------------------------------------------------
# Ranks, correlation and their p-values.
# --------------------------------------------------------------------------------------------
def tied(rng: np.random.Generator, n: int, levels: int) -> np.ndarray:
    return rng.integers(0, levels, n).astype(float)


def correlation_cases() -> list[dict]:
    cases = []
    specs = [(201, 10, None), (202, 25, 4), (203, 50, None), (204, 80, 7), (205, 12, 3), (206, 200, 10)]
    for seed, n, levels in specs:
        rng = np.random.default_rng(seed)
        x = tied(rng, n, levels) if levels else rng.standard_normal(n)
        y = 0.4 * x + (tied(rng, n, levels) if levels else rng.standard_normal(n))
        r = stats.pearsonr(x, y)
        rho = stats.spearmanr(x, y)
        ranks_x = stats.rankdata(x, method="average")
        z = ranks_x - ranks_x.mean()
        z = z / math.sqrt(float(np.mean(z * z)))
        cases.append(
            {
                "name": f"seed{seed}_n{n}_ties{levels or 0}",
                "x": floats(x),
                "y": floats(y),
                "expected": {
                    "ranksX": floats(ranks_x),
                    "standardizedRanksX": floats(z),
                    "pearson": float(r.statistic),
                    "spearman": float(rho.statistic),
                    # t test with n − 2 df (SciPy's pearsonr p is the same exact null).
                    "pearsonP": float(r.pvalue),
                    "spearmanApproxP": float(
                        2 * stats.t.sf(abs(rho.statistic) * math.sqrt((n - 2) / (1 - rho.statistic**2)), n - 2)
                    ),
                },
            }
        )
    # Pairs with a non-finite member are dropped before correlating.
    rng = np.random.default_rng(207)
    x = rng.standard_normal(30)
    y = 0.5 * x + rng.standard_normal(30)
    drop = [3, 11, 17]
    xs = np.delete(x, drop)
    ys = np.delete(y, drop)
    xn = x.tolist()
    yn = y.tolist()
    xn[3] = None
    yn[11] = None
    xn[17] = None
    cases.append(
        {
            "name": "seed207_nonfinite_pairs_dropped",
            "x": xn,
            "y": yn,
            "expected": {
                "pearson": float(stats.pearsonr(xs, ys).statistic),
                "spearman": float(stats.spearmanr(xs, ys).statistic),
            },
        }
    )
    return cases


# --------------------------------------------------------------------------------------------
# Distributions.
# --------------------------------------------------------------------------------------------
def distribution_cases() -> dict:
    xs = [-37.5, -30.0, -20.0, -10.0, -8.0, -5.0, -3.0, -1.96, -1.0, -0.5, -1e-8, 0.0, 0.3, 1.0, 1.645,
          2.5, 5.0, 7.5, 9.0]
    ps = [1e-300, 1e-100, 1e-20, 1e-10, 1e-6, 0.001, 0.025, 0.1, 0.3, 0.5, 0.7, 0.9, 0.975, 0.999,
          1 - 1e-10]
    t_cases = []
    for t in [-12.0, -4.0, -2.1, -1.0, -0.2, 0.0, 0.7, 1.96, 3.5, 8.0, 40.0]:
        for df in [1.0, 2.0, 3.0, 5.0, 10.0, 28.0, 58.0, 118.0, 1000.0, 2.5]:
            t_cases.append(
                {
                    "t": t,
                    "df": df,
                    "cdf": float(stats.t.cdf(t, df)),
                    "twoSidedP": float(min(1.0, 2 * stats.t.sf(abs(t), df))),
                }
            )
    return {
        "normCdf": [{"x": x, "p": float(stats.norm.cdf(x))} for x in xs],
        "invNormCdf": [{"p": p, "x": float(stats.norm.ppf(p))} for p in ps],
        "studentT": t_cases,
    }


# --------------------------------------------------------------------------------------------
# Multiple comparisons.
# --------------------------------------------------------------------------------------------
def fdr_cases() -> list[dict]:
    cases = []
    lists = [
        [0.01, 0.04, 0.03, 0.2, 0.5],
        [0.001, 0.001, 0.02, 0.02, 0.02, 0.6, 0.9, 1.0],
        [0.0, 0.05, 0.05, 1.0],
        [0.3],
    ]
    rng = np.random.default_rng(301)
    lists.append(floats(np.concatenate([rng.uniform(0, 0.01, 10), rng.uniform(0, 1, 40)])))
    rng = np.random.default_rng(302)
    lists.append(floats(rng.beta(0.3, 1.0, 120)))
    for i, p in enumerate(lists):
        cases.append(
            {
                "name": f"list{i}_m{len(p)}",
                "p": p,
                "bh": floats(multipletests(p, method="fdr_bh")[1]),
                "by": floats(multipletests(p, method="fdr_by")[1]),
            }
        )
    return cases


# --------------------------------------------------------------------------------------------
# Descriptive statistics, rank test, robust slope.
# --------------------------------------------------------------------------------------------
def descriptive_cases() -> list[dict]:
    cases = []
    specs = [(401, 7, None), (402, 20, 5), (403, 101, None), (404, 2, None), (405, 1, None)]
    probs = [0.0, 0.025, 0.1, 0.25, 0.5, 0.75, 0.9, 0.975, 1.0]
    for seed, n, levels in specs:
        rng = np.random.default_rng(seed)
        x = tied(rng, n, levels) if levels else rng.lognormal(6.0, 0.4, n)
        entry = {
            "name": f"seed{seed}_n{n}",
            "x": floats(x),
            "quantiles": [{"p": p, "q": float(np.quantile(x, p, method="linear"))} for p in probs],
            "median": float(np.median(x)),
            "mad": float(stats.median_abs_deviation(x, scale=1.0)),
            "iqr": float(stats.iqr(x, rng=(25, 75), interpolation="linear")),
            "percentile95": floats(np.quantile(x, [0.025, 0.975], method="linear")),
        }
        if n >= 2:
            entry["sampleSd"] = float(np.std(x, ddof=1))
        cases.append(entry)
    return cases


def mann_whitney_cases() -> list[dict]:
    cases = []
    specs = [(501, 8, 9, None, 0.0), (502, 20, 15, 4, 0.5), (503, 40, 60, None, -0.3), (504, 6, 6, 2, 0.0),
             (505, 3, 3, None, 2.0)]
    for seed, n1, n2, levels, shift in specs:
        rng = np.random.default_rng(seed)
        a = (tied(rng, n1, levels) if levels else rng.standard_normal(n1)) + shift
        b = tied(rng, n2, levels) if levels else rng.standard_normal(n2)
        r = stats.mannwhitneyu(a, b, alternative="two-sided", method="asymptotic", use_continuity=True)
        u1 = float(r.statistic)  # SciPy ≥ 1.7 reports U for the first sample.
        cases.append(
            {
                "name": f"seed{seed}_{n1}v{n2}_ties{levels or 0}",
                "a": floats(a),
                "b": floats(b),
                "expected": {"u": u1, "p": float(r.pvalue), "rankBiserial": 2 * u1 / (n1 * n2) - 1},
            }
        )
    return cases


def theil_sen_cases() -> list[dict]:
    cases = []
    for seed, n in [(601, 5), (602, 14), (603, 40)]:
        rng = np.random.default_rng(seed)
        y = 0.8 * np.arange(n) + rng.standard_t(2, n) * 3
        cases.append({"name": f"seed{seed}_n{n}", "y": floats(y),
                      "slope": float(stats.theilslopes(y, np.arange(n)).slope)})
    return cases


def dprime_cases() -> list[dict]:
    out = []
    for h, m, fa, cr in [(20, 0, 0, 20), (15, 5, 3, 17), (0, 10, 10, 0), (7, 3, 7, 3), (40, 2, 1, 57)]:
        hr = (h + 0.5) / (h + m + 1)
        fr = (fa + 0.5) / (fa + cr + 1)
        out.append({"counts": [h, m, fa, cr], "dPrime": float(stats.norm.ppf(hr) - stats.norm.ppf(fr))})
    return out


def main() -> int:
    data = {
        "_meta": {
            "generator": "scripts/oracle/generate_fixtures.py",
            "python": sys.version.split()[0],
            "numpy": np.__version__,
            "scipy": scipy.__version__,
            "statsmodels": statsmodels.__version__,
        },
        "hac": hac_cases(),
        "correlation": correlation_cases(),
        "distributions": distribution_cases(),
        "fdr": fdr_cases(),
        "descriptive": descriptive_cases(),
        "mannWhitney": mann_whitney_cases(),
        "theilSen": theil_sen_cases(),
        "dPrime": dprime_cases(),
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, sort_keys=True, indent=1, allow_nan=False)
    OUT.write_text(text + "\n", encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({len(text)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
