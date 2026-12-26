"""
Repeatability of one task score: how far apart are two scores of a person who has not changed?

Research tooling. It never touches the app, its scores or its baselines, and it holds no data.
Definitions follow the Phase 6 drafts 07 (measurement analysis) and 10 (first data protocol).
Synthetic results show that this code works. They say nothing about the tasks.

    python analyze.py scores.csv          one task, variant and device per person, one row per session
    python analyze.py --self-check        known answers, including cases that must be refused

Columns: person, day (integer), session (1 or 2 within the day), number (sessions done so far,
from 1), score; optional half_a, half_b (the score from odd and from even trials).

Model for the shares:  score = person + practice * log(1 + number) + S + C + e
  S  daily state that carries over to the next day (AR(1), correlation psi)
  C  shared by the sessions of one day, gone the next day; a setting OR a one-day state
  e  error of one session
Person means, practice slopes and the total variance are each person's own; the shares and psi are
common. Shares are fitted by restricted likelihood on a grid of 0.05, finer near 1. People are the independent
units: every interval comes from resampling whole people.
"""

from __future__ import annotations

import argparse
import json
import math
import os

# Many small matrices: threads inside the linear algebra library only slow them down.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

import numpy as np  # noqa: E402
import pandas as pd

LAGS = (1, 7, 30)
MIN_PEOPLE = 10
MIN_PAIRS_PER_PERSON = 3
MIN_DAYS = 14
BOOT = 500
# S and C count as told apart only if the interval for C / (S + C) is no wider than this.
MAX_SPLIT_WIDTH = 0.5
CHI2_1 = 3.841
# Largest day part (S + C) the grid holds. A best fit there says only "this much or more".
EDGE = 0.99
# Half a grid step: the truth can lie between two grid points, so intervals reach this much further.
HALF_SHARE, HALF_PSI = 0.025, 0.05


# ---------------------------------------------------------------- shares of S, C and e


def make_grid(with_c: bool) -> np.ndarray:
    steps = np.arange(0, 20) / 20
    # At psi = 0 S and C are the same thing. Those points must stay: while they fit the data, every
    # split does, and the split is refused.
    psis = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.95]
    cs = steps if with_c else [0.0]
    pairs = [(s, c) for s in steps for c in cs if s + c <= 0.9501]
    # Finer near the edge: with a very small session error the coarse grid would miss the truth.
    pairs += [(total - c, c) for total in (0.975, EDGE) for c in cs if c < total]
    return np.array([(s, p, c) for p in psis for s, c in pairs])


def reml(days: np.ndarray, number: np.ndarray, Y: np.ndarray, grid: np.ndarray) -> np.ndarray:
    """Restricted log likelihood, people (columns of Y, same design) x grid points."""
    n = len(days)
    lag = np.abs(np.subtract.outer(days, days)).astype(float)
    same = (lag == 0).astype(float)
    X = np.column_stack([np.ones(n), np.log1p(number)])
    out = np.empty((Y.shape[1], len(grid)))
    for a in range(0, len(grid), 200):
        g = grid[a : a + 200]
        s, psi, c = (g[:, k][:, None, None] for k in range(3))
        V = s * psi**lag + c * same + (1 - s - c) * np.eye(n)
        Vi = np.linalg.inv(V)
        XVi = X.T @ Vi
        A = XVi @ X
        P = Vi - np.swapaxes(XVi, 1, 2) @ np.linalg.solve(A, XVi)
        Q = np.sum((P @ Y) * Y, axis=1)  # grid x people
        ld = np.linalg.slogdet(V)[1] + np.linalg.slogdet(A)[1]
        out[:, a : a + 200] = -0.5 * ((n - 2) * np.log(Q) + ld[:, None]).T
    return out


def people_likelihood(df: pd.DataFrame, grid: np.ndarray) -> np.ndarray:
    designs: dict[tuple, list] = {}
    for _, p in df.groupby("person", sort=True):
        p = p.sort_values(["day", "session"])
        designs.setdefault((tuple(p.day), tuple(p.number)), []).append(p.score.to_numpy(float))
    return np.vstack(
        [reml(np.array(d), np.array(k), np.column_stack(ys), grid) for (d, k), ys in designs.items()]
    )


def shares(LL: np.ndarray, grid: np.ndarray, with_c: bool, rng: np.random.Generator) -> dict:
    total = LL.sum(0)
    best = int(total.argmax())
    P = len(LL)
    W = rng.multinomial(P, np.full(P, 1 / P), BOOT)
    boot = (W @ LL).argmax(1)
    s, psi, c = grid.T

    if (s + c)[best] >= EDGE - 1e-9:
        why = f"not shown: the session error is {1 - EDGE:.0%} of the variance or less, at the edge of the grid"
        return dict.fromkeys(["persistent_share", "carry_over_psi", "same_day_icc", "split_of_day_part"], why)

    def interval(v: np.ndarray, use=None, half: float = 0.0) -> list[float]:
        """Union of the person bootstrap and the profile likelihood, which shows flat ridges."""
        b, ok = v[boot], total >= total[best] - CHI2_1 / 2
        if use is not None:
            b, ok = b[use[boot]], ok & use
        lo = [np.quantile(b, 0.025)] if len(b) else []
        hi = [np.quantile(b, 0.975)] if len(b) else []
        if not ok.any():
            return [0.0, 1.0]
        low, high = min([v[ok].min(), *lo]), max([v[ok].max(), *hi])
        return [float(low if low <= 0 else max(low - half, 0.0)), float(min(high + half, 1.0))]

    persists = interval(s)[0] > 0
    out = {"persistent_share": {"estimate": float(s[best]), "ci95": interval(s, half=HALF_SHARE)}}
    out["carry_over_psi"] = (
        {"estimate": float(psi[best]), "ci95": interval(psi, half=HALF_PSI)}
        if persists
        else "not shown: no daily state that carries over could be told from zero"
    )
    if not with_c:
        out["same_day_icc"] = "not shown: needs two sessions on some days"
        out["split_of_day_part"] = "not shown: needs two sessions on some days"
        return out
    out["same_day_icc"] = {"estimate": float((s + c)[best]), "ci95": interval(s + c, half=HALF_SHARE)}
    day = s + c > 0
    frac = np.divide(c, s + c, out=np.zeros_like(c), where=day)
    # Half a step in both parts, S up and C down or the reverse, moves the ratio by this much.
    fi = interval(frac, day, half=HALF_SHARE / max((s + c)[best], HALF_SHARE))
    if interval(s + c)[0] <= 0 or fi[1] - fi[0] > MAX_SPLIT_WIDTH:
        out["split_of_day_part"] = (
            "not identified: these data cannot tell a state that carries over from a deviation of "
            "one day. Use the interval of persistent_share, not its estimate; same_day_icc is an "
            "upper limit for it"
        )
    else:
        out["split_of_day_part"] = {"one_day_part": float(frac[best]), "ci95": fi}
    return out


# ---------------------------------------------------------------- quantities in score units


def boot_people(values, fn, rng: np.random.Generator) -> dict:
    """fn(per-person values) with an interval from resampling people. One row or one array each."""
    P = len(values)
    pick = (lambda i: values[i]) if isinstance(values, np.ndarray) else (lambda i: [values[k] for k in i])
    b = [fn(pick(rng.integers(0, P, P))) for _ in range(BOOT)]
    return {"estimate": float(fn(values)), "ci95": [float(q) for q in np.quantile(b, [0.025, 0.975])]}


def error_parts(pair: pd.DataFrame) -> tuple[float, float, float, float]:
    """Practice also moves the second session against the first, less and less over time. Projects
    that step (slope * change in log(1 + number)) out of one person's differences d and out of a
    constant 1. Returns 1'1, 1'd and d'd after the projection, and the degrees of freedom."""
    d, x = pair.d.to_numpy(float), pair.x.to_numpy(float)
    one = np.ones(len(d))
    d, one = (v - x * (x @ v) / (x @ x) for v in (d, one))
    return one @ one, one @ d, d @ d, len(d) - 1


def session_error(df: pd.DataFrame, rng: np.random.Generator) -> dict | str:
    w = df.pivot(index=["person", "day"], columns="session", values="score")
    if 2 not in w:
        return "not shown: needs two sessions on some days"
    k = np.log1p(df.pivot(index=["person", "day"], columns="session", values="number"))
    pairs = pd.DataFrame({"d": w[2] - w[1], "x": k[2] - k[1]}).dropna()
    per = [g for _, g in pairs.groupby(level="person") if len(g) >= MIN_PAIRS_PER_PERSON]
    if len(per) < MIN_PEOPLE:
        return f"not shown: needs {MIN_PEOPLE} people with {MIN_PAIRS_PER_PERSON} double days each"
    m = np.array([[x.d.mean(), *error_parts(x)] for x in per])
    shift = lambda v: float(np.mean(v, axis=0)[0])

    def sem(v) -> float:
        _, A, B, C, df = v.T
        # Common shift from first to second, estimated together with each person's practice slope.
        a = B.sum() / A.sum() if A.sum() > 1e-9 else 0.0
        # Average of the people's error variances.
        return math.sqrt(max(np.mean((C - 2 * a * B + a * a * A) / df), 0.0) / 2)

    common = shift(m)
    q95 = lambda v: float(np.quantile(np.abs(np.concatenate(v) - common), 0.95))
    s = boot_people(m, sem, rng)
    return {
        "people": len(per),
        "pairs": int(sum(map(len, per))),
        "second_minus_first": boot_people(m, shift, rng),
        "sem": s,
        "mdc95": {k: (np.array(v) * 1.96 * math.sqrt(2)).tolist() for k, v in s.items()},
        "observed_95pct_difference": boot_people([g.d.to_numpy() for g in per], q95, rng),
        "note": "sem and mdc95 are without practice (log curve per person); the other two include it",
    }


def after_practice(number, y: np.ndarray, log: bool) -> np.ndarray:
    X = np.column_stack([np.ones(len(y)), np.log1p(number)]) if log else np.ones((len(y), 1))
    return y - X @ np.linalg.lstsq(X, y, rcond=None)[0]


def daily_scores(first: pd.DataFrame, rng: np.random.Generator) -> dict:
    out: dict = {}
    for name, log in (("no_practice_curve", False), ("log_practice_curve", True)):
        var = []
        for _, p in first.groupby("person"):
            r = after_practice(p.number, p.score.to_numpy(float), log)
            var.append(np.array([r @ r / (len(p) - 1 - log)]))
        sd = np.sqrt(np.concatenate(var))
        out[f"sd_{name}"] = {
            **boot_people(var, lambda v: math.sqrt(np.mean(np.concatenate(v))), rng),
            "people_10_50_90": [float(q) for q in np.quantile(sd, [0.1, 0.5, 0.9])],
        }
    for lag in LAGS:
        per = []
        for _, p in first.groupby("person"):
            y = p.set_index("day").score
            d = (y - y.rename(lambda t: t + lag)).dropna().to_numpy()
            if len(d):
                per.append(np.abs(d))
        out[f"range_95pct_{lag}_days_apart"] = (
            boot_people(per, lambda v: float(np.quantile(np.concatenate(v), 0.95)), rng)
            if len(per) >= MIN_PEOPLE
            else "not shown: too few pairs"
        )
    out["note"] = "the ranges use the scores as they are, so they include practice"
    return out


def trial_sampling(first: pd.DataFrame, error: dict | str, rng: np.random.Generator) -> dict | str:
    if not {"half_a", "half_b"} <= set(first) or first[["half_a", "half_b"]].isna().any().any():
        return "not shown: needs half_a and half_b"
    # Whatever a session shares, practice included, cancels in the difference of its halves. Exact if
    # the score is the average of the halves, approximate for medians and d'.
    var = np.array([[np.var(p.half_a - p.half_b, ddof=1) / 4] for _, p in first.groupby("person")])
    out = {"sd": boot_people(var, lambda v: math.sqrt(np.mean(v)), rng)}
    if isinstance(error, dict):
        sem = error["sem"]["estimate"]
        out["part_of_session_error"] = (
            out["sd"]["estimate"] ** 2 / sem**2 if sem > 0 else "not shown: the two sessions of a day always agree"
        )
    out["use"] = "the most that longer sessions could remove"
    return out


def between_people(df: pd.DataFrame) -> dict | str:
    """Side information only: it says how stably people are ranked, not what one day means."""
    w = df.pivot(index=["person", "day"], columns="session", values="score")
    if 2 not in w:
        return "not shown: needs two sessions on some days"
    one = w.dropna().groupby(level="person").first()  # one pair per person: independent rows
    if len(one) < MIN_PEOPLE:
        return "not shown: too few people"
    import pingouin as pg

    long = one.reset_index().melt("person", var_name="session", value_name="score")
    with np.errstate(all="ignore"):  # two sessions that always agree: infinite F, ICC 1
        r = pg.intraclass_corr(long, targets="person", raters="session", ratings="score")
    return {"icc_a1": float(r.set_index("Type").loc["ICC(A,1)", "ICC"]), "people": len(one),
            "use": "ranking of people only; never for one person's days"}


# ---------------------------------------------------------------- whole analysis


def check_input(df: pd.DataFrame) -> pd.DataFrame:
    need = ["person", "day", "session", "number", "score"]
    if missing := [c for c in need if c not in df]:
        raise SystemExit(f"missing columns: {', '.join(missing)}")
    if df[need].isna().any().any() or not np.isfinite(df[need[1:]].to_numpy(float)).all():
        raise SystemExit("empty or non-finite values: leave a missing session out, never fill it in")
    if df.duplicated(["person", "day", "session"]).any() or not set(df.session) <= {1, 2}:
        raise SystemExit("one row per person, day and session (1 or 2)")
    if not (df.day == df.day.round()).all() or (df.number < 1).any():
        raise SystemExit("day must be an integer and number must start at 1")
    if (df.groupby(["person", "day"]).session.min() != 1).any():
        raise SystemExit("a second session needs a first one on the same day")
    return df


def analyze(df: pd.DataFrame, seed: int = 1) -> dict:
    df = check_input(df)
    rng = np.random.default_rng(seed)
    days = df[df.session == 1].groupby("person").size()
    kept = days[days >= MIN_DAYS].index
    out = {"people": int(len(kept)), "people_left_out_under_14_days": int(len(days) - len(kept)),
           "days": int(days[kept].sum())}
    if len(kept) < MIN_PEOPLE:
        return {**out, "result": f"not shown: needs {MIN_PEOPLE} people with {MIN_DAYS} days each"}
    df = df[df.person.isin(kept)]
    if (df.groupby("person").score.nunique() < 4).any():
        return {**out, "result": "not shown: at least one person's score hardly ever changes (floor or ceiling)"}
    first = df[df.session == 1]
    error = session_error(df, rng)
    with_c = isinstance(error, dict)
    grid = make_grid(with_c)
    return {
        **out,
        "session_error": error,
        "daily_scores": daily_scores(first, rng),
        "variance_shares": shares(people_likelihood(df, grid), grid, with_c, rng),
        "trial_sampling_error": trial_sampling(first, error, rng),
        "between_people": between_people(df),
        "not_answered": "validity, causes, and the smallest change that matters",
    }


# ---------------------------------------------------------------- synthetic data and self-check


def simulate(rng, people=30, days=60, S=0.4, C=0.0, psi=0.8, every=5, sd=10.0, spread=0.0,
             practice=-8.0, missing=0.0, trial_share=0.2) -> pd.DataFrame:
    """Known truth. e = 1 - S - C of the variance; trial_share of the total is trial sampling."""
    if every and every < 3:
        raise ValueError("every must be 0 or at least 3: the second session falls on day 2 of each cycle")
    rows = []
    for i in range(people):
        k = sd * math.exp(rng.normal(0, spread) - spread**2)  # mean variance stays sd**2
        mean, slope = rng.normal(300, 30), practice * rng.uniform(0.5, 1.5)
        state, number = rng.normal(), 0
        for t in range(days):
            state = psi * state + math.sqrt(1 - psi**2) * rng.normal()
            shared = rng.normal()
            if missing and rng.random() < missing:
                continue
            for j in range(2 if every and t % every == 2 else 1):
                number += 1
                base = (mean + slope * math.log1p(number) + k * (math.sqrt(S) * state + math.sqrt(C) * shared
                        + math.sqrt(1 - S - C - trial_share) * rng.normal()))
                h = base + k * math.sqrt(2 * trial_share) * rng.normal(size=2)
                rows.append((f"p{i:03d}", t, j + 1, number, h.mean(), h[0], h[1]))
    return pd.DataFrame(rows, columns=["person", "day", "session", "number", "score", "half_a", "half_b"])


CASES = {  # S, C, psi -> must the split be refused?
    "state carries over, no one-day part": (0.5, 0.0, 0.8, False),
    "S = C, state carries over": (0.25, 0.25, 0.8, False),
    "S = C, psi 0 (the same thing)": (0.25, 0.25, 0.0, True),
    "no day part at all": (0.0, 0.0, 0.5, True),
}
STUDIES = 60


def check_case(name: str) -> list[tuple[str, bool, str]]:
    """Many synthetic studies of 30 people x 60 days with a second session every fifth day."""
    S, C, psi, refuse = CASES[name]
    rng = np.random.default_rng([7, int(100 * S), int(100 * C), int(100 * psi)])
    grid, t, R = make_grid(True), 10 * math.sqrt(1 - S - C), STUDIES
    studies = [simulate(rng, S=S, C=C, psi=psi) for _ in range(R)]
    # The same days for everybody: all studies share one design and one set of inversions.
    LL = people_likelihood(pd.concat([d.assign(person=f"{r:03d}" + d.person) for r, d in enumerate(studies)]), grid)
    sems, iccs, covered_sem, covered_icc, refused, wrong = [], [], 0, 0, 0, 0
    for r, df in enumerate(studies):
        sem = session_error(df, rng)["sem"]
        sems.append(sem["estimate"] / t)
        covered_sem += sem["ci95"][0] <= t <= sem["ci95"][1]
        v = shares(LL[30 * r : 30 * (r + 1)], grid, True, rng)
        icc = v["same_day_icc"]  # at the grid edge this is a refusal; none of the CASES is there
        iccs.append(icc["estimate"])
        covered_icc += icc["ci95"][0] - 1e-9 <= S + C <= icc["ci95"][1] + 1e-9
        split = v["split_of_day_part"]
        if isinstance(split, str):
            refused += 1
        elif S + C == 0 or not split["ci95"][0] - 1e-9 <= C / (S + C) <= split["ci95"][1] + 1e-9:
            wrong += 1
    bias = 0.06 if S + C == 0 else 0.04  # a share cannot be estimated below 0
    return [
        (f"{name}: SEM", covered_sem / R >= 0.85 and abs(np.mean(sems) - 1) < 0.03,
         f"covered {covered_sem}/{R}, mean ratio {np.mean(sems):.3f}"),
        (f"{name}: same-day ICC", covered_icc / R >= 0.88 and abs(np.mean(iccs) - S - C) < bias,
         f"covered {covered_icc}/{R}, mean {np.mean(iccs):.3f} for {S + C:.2f}"),
        (f"{name}: split", refused / R >= 0.95 if refuse else wrong / R <= 0.1,
         f"refused {refused}/{R}, given and wrong {wrong}/{R - refused}"),
    ]


def self_check() -> int:
    from concurrent.futures import ProcessPoolExecutor

    bad: list[str] = []

    def ok(name: str, cond: bool, detail: str = "") -> None:
        print(f"{'ok  ' if cond else 'FAIL'} {name}  {detail}", flush=True)
        if not cond:
            bad.append(name)

    with ProcessPoolExecutor(4) as pool:
        for rows in pool.map(check_case, CASES):
            for row in rows:
                ok(*row)
    return finish(ok, bad)


def finish(ok, bad: list[str]) -> int:
    rng = np.random.default_rng(11)
    a = analyze(simulate(rng, every=0))
    ok("one session a day: error and ICC refused",
       isinstance(a["session_error"], str) and isinstance(a["variance_shares"]["same_day_icc"], str))
    ok("8 people: refused", "not shown" in analyze(simulate(rng, people=8)).get("result", ""))
    flat = simulate(rng)
    flat["score"] = 50.0
    ok("score at the ceiling: refused", "not shown" in analyze(flat).get("result", ""))
    a = analyze(simulate(rng, people=40, spread=0.35, missing=0.25, trial_share=0.3))
    lo, hi = a["session_error"]["sem"]["ci95"]
    ok("people differ, 25% of days missing: SEM", lo <= 10 * math.sqrt(0.6) <= hi, f"[{lo:.2f}, {hi:.2f}] for 7.75")
    lo, hi = a["trial_sampling_error"]["sd"]["ci95"]
    ok("the same: trial sampling SD", lo <= 10 * math.sqrt(0.3) <= hi, f"[{lo:.2f}, {hi:.2f}] for 5.48")
    # Three errors Codex found in PR #18.
    e = session_error(simulate(rng, S=0.0, practice=-80.0, sd=0.1), rng)["sem"]
    ok("steep practice, tiny error: SEM", e["ci95"][0] <= 0.1 <= e["ci95"][1],
       f"[{e['ci95'][0]:.3f}, {e['ci95'][1]:.3f}] for 0.1")
    for share in (0.93, 0.96, 0.98, 0.999):
        v = analyze(simulate(rng, people=40, S=share, every=3, trial_share=0.0005))["variance_shares"]
        got = [v["same_day_icc"], v["carry_over_psi"]]
        inside = [isinstance(g, dict) and g["ci95"][0] <= t <= g["ci95"][1] for g, t in zip(got, (share, 0.8))]
        ok(f"day part {share}: covered or refused", all(inside) or (share >= 0.98 and "edge of the grid" in got[0]),
           str([g["ci95"] if isinstance(g, dict) else "refused" for g in got]))
    # A fourth: the ratio of two grid values is on a grid too, and its interval could have no width.
    fine, hits, narrow = make_grid(True), 0, 1.0
    for seed in range(12):
        r = np.random.default_rng(seed)
        df = simulate(r, people=400, S=0.675, C=0.225, every=3, trial_share=0.01)
        v = shares(people_likelihood(df, fine), fine, True, np.random.default_rng(seed))["split_of_day_part"]
        if isinstance(v, str):
            continue
        hits += v["ci95"][0] <= 0.25 <= v["ci95"][1]
        narrow = min(narrow, v["ci95"][1] - v["ci95"][0])
    ok("split between grid points: covered, never without width", hits >= 11 and narrow > 0,
       f"{hits} of 12, narrowest {narrow:.3f}")
    same = simulate(rng)
    same["score"] = same.groupby(["person", "day"]).score.transform("first")
    same["half_a"] = same["half_b"] = same.score
    ok("both sessions agree exactly: no crash",
       isinstance(analyze(same)["trial_sampling_error"]["part_of_session_error"], str))
    print("\nself-check " + (f"FAILED: {len(bad)}" if bad else "passed"))
    return 1 if bad else 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Repeatability of one task score")
    ap.add_argument("csv", nargs="?")
    ap.add_argument("--self-check", action="store_true")
    a = ap.parse_args()
    if a.self_check:
        return self_check()
    if not a.csv:
        ap.error("give a CSV file or --self-check")
    print(json.dumps(analyze(pd.read_csv(a.csv)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
