"""Phase 4 audit: deterministic psychometric arithmetic for the four MindIndex tasks.

Exact arithmetic and exact enumeration over binomial distributions only. No random numbers and
no simulation. The task parameters are copied from origin/main @ 49d6ddf:
  src/core/assessment-engine/tasks/*.ts
  src/core/scoring-engine/session-metrics.ts
  src/core/scoring-engine/task-scoring.ts
  src/core/statistics/inference.ts (dPrime, log-linear correction)
"True" rates used below are ILLUSTRATIVE ASSUMPTIONS, not measured MindIndex properties.
Run: python3 psychometrics.py
"""
import math
from statistics import NormalDist

N = NormalDist()
inv = N.inv_cdf


def dprime(h, m, fa, cr):
    """Log-linear corrected d' exactly as src/core/statistics/inference.ts::dPrime."""
    s, n = h + m, fa + cr
    return inv((h + 0.5) / (s + 1)) - inv((fa + 0.5) / (n + 1))


def binom_pmf(n, k, p):
    return math.comb(n, k) * p ** k * (1 - p) ** (n - k)


MODES = {
    "attention daily (go 48, no-go 12)": (48, 12),
    "attention full (go 96, no-go 24)": (96, 24),
    "n-back daily (targets 8, non-targets 18)": (8, 18),
    "n-back full (targets 15, non-targets 35)": (15, 35),
}
FLOOR = 0.15  # task-scoring.ts minScale for both d' tasks

print("1. d' ceiling and step size (log-linear correction)")
for name, (s, n) in MODES.items():
    top = dprime(s, 0, 0, n)
    one_miss = dprime(s - 1, 1, 0, n)
    one_fa = dprime(s, 0, 1, n - 1)
    vals = {round(dprime(h, s - h, f, n - f), 9) for h in range(s + 1) for f in range(n + 1)}
    print(f"  {name}: max d' {top:.3f}; one miss -> {one_miss:.3f} (step {top - one_miss:.3f}); "
          f"one false alarm -> {one_fa:.3f} (step {top - one_fa:.3f}); distinct attainable values {len(vals)}")
    print(f"     if the reference is mostly perfect sessions (MAD 0 -> scale floor {FLOOR}): "
          f"z after one miss {-(top - one_miss) / FLOOR:.2f}, after one false alarm {-(top - one_fa) / FLOOR:.2f} "
          f"(clamped to -4 in scores.ts)")
print("  Daily vs full ceiling differ, and both modes enter the same baseline series (buildAnalytics.ts:105).")
for task, (d, f) in (("attention", ("attention daily (go 48, no-go 12)", "attention full (go 96, no-go 24)")),
                     ("n-back", ("n-back daily (targets 8, non-targets 18)", "n-back full (targets 15, non-targets 35)"))):
    td = dprime(MODES[d][0], 0, 0, MODES[d][1]); tf = dprime(MODES[f][0], 0, 0, MODES[f][1])
    print(f"  {task}: perfect full session minus perfect daily session = {tf - td:.3f} d' "
          f"= {(tf - td) / FLOOR:.1f} floor-scale units")

print()
print("2. Exact binomial sampling distribution of d' for one session (illustrative true rates)")
for name, (s, n) in MODES.items():
    for H, F in ((0.97, 0.10), (0.90, 0.20)):
        mean = var = 0.0
        p_top = 0.0
        for h in range(s + 1):
            ph = binom_pmf(s, h, H)
            for fa in range(n + 1):
                p = ph * binom_pmf(n, fa, F)
                v = dprime(h, s - h, fa, n - fa)
                mean += p * v; var += p * v * v
                if h == s and fa == 0: p_top += p
        var -= mean * mean
        print(f"  {name}, true hit {H}, true FA {F}: E[d'] {mean:.3f}, SD from trial sampling alone {math.sqrt(var):.3f}, "
              f"P(perfect session) {p_top:.3f}")

print()
print("3. Symbol match: chance responding (two-button, p = 0.5)")
print("   Validity rule: error rate > 0.5 is invalid (session-metrics.ts:31, :185); score = correct / time limit.")
for nresp in (60, 90, 120):
    p_valid = sum(binom_pmf(nresp, k, 0.5) for k in range(0, nresp // 2 + 1))  # errors <= n/2
    print(f"  {nresp} random responses: P(passes the error-rate rule) = {p_valid:.3f}; expected correct = {nresp / 2:.0f}")
for tap_ms in (250, 350, 500):
    per_trial = tap_ms + 150  # interTrialMs 150
    n45 = 45000 // per_trial
    print(f"  random tapping every {tap_ms} ms in the 45 s daily block: ~{n45} responses, "
          f"~{n45 / 2:.0f} correct -> correct_per_min ~{n45 / 2 / 0.75:.0f}")

print()
print("4. Reaction time: sampling error of the session median (asymptotic)")
print("  SE(median) ~= 1 / (2 f(m) sqrt(n)); f(m) = RT density at the median (revision 1 correction).")
print("  The Gaussian special case 1.2533 * sigma / sqrt(n) does NOT apply to skewed RT distributions.")
for n in (15, 20, 30):
    print(f"  n = {n}: SE relative to n = 30 is sqrt(30/{n}) = {math.sqrt(30 / n):.3f} (distribution-free, asymptotic)")
print("  f(m) and sigma_w must be measured in MindIndex; no external value is imported.")

print()
print("5. Expected daily battery duration from the task configuration (illustrative response time 450 ms)")
rt = 0.45
reaction = (3 + 15) * (2.5 + rt)                     # uniform 1-4 s foreperiod, mean 2.5 s
attention = (8 + 60) * 0.7 + (6 + 48) * rt + (2 + 12) * 0.8   # ITI mean 0.7 s; go ends at response; no-go waits 0.8 s
nback = (12 + 26) * 0.5 + (8 + 18) * 2.0 + (4 + 8) * 0.7  # ISI; non-targets wait the 2 s window; targets end at response (~0.7 s)
symbol = 6 * (0.15 + 1.5) + 45                        # practice at an assumed 1.5 s, then the fixed 45 s
total = reaction + attention + nback + symbol
print(f"  reaction {reaction:.0f} s, attention {attention:.0f} s, n-back {nback:.0f} s, symbol {symbol:.0f} s; "
      f"total task time ~{total / 60:.1f} min before instructions, pre-checks and practice feedback")
