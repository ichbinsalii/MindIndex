"""Aggregate the Phase 6 session 3 H-2 check against docs/phase6/EXPLORATORY_S3_PLAN.md (Check 1).
Record: [ok, W p, beta, hc3Se, critical95, phi, modelSe, p HC3 t(n-2), p model t(n-2)]."""
import json, glob, math, statistics, sys
from math import comb

def wilson(x, n, z=1.959963984540054):
    p = x / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return c - h, c + h

def binom_tail_ge(x, n, p):
    return sum(comb(n, k) * p**k * (1 - p)**(n - k) for k in range(x, n + 1))

def mcnemar_exact(b, c):
    n = b + c
    if n == 0:
        return 1.0
    k = min(b, c)
    tail = sum(comb(n, i) for i in range(0, k + 1)) / 2**n
    return min(1.0, 2 * tail)

recs = []
ms = []
for f in sorted(glob.glob(sys.argv[1] + '/h2-p6dev-shard*of2.jsonl')):
    for line in open(f):
        o = json.loads(line)
        recs.append(o['record'])
        ms.append(o['ms'])
ok = [r for r in recs if r[0] == 1]
n = len(ok)
print(f'records {len(recs)}, ok {n}, refused {len(recs) - n}')
rej = lambda r, i: r[i] is not None and r[i] < 0.05
W = sum(rej(r, 1) for r in ok)
H = sum(rej(r, 7) for r in ok)
M = sum(rej(r, 8) for r in ok)
both = sum(rej(r, 1) and rej(r, 7) for r in ok)
w_only = sum(rej(r, 1) and not rej(r, 7) for r in ok)
h_only = sum(rej(r, 7) and not rej(r, 1) for r in ok)
for name, x in [('W bootstrap', W), ('HC3 t(n-2)', H), ('GLS model t(n-2)', M)]:
    lo, hi = wilson(x, n)
    print(f'{name:18s} {x:4d}/{n} = {x/n:.4f}  Wilson95 [{lo:.4f}, {hi:.4f}]  P(X>={x}|0.05) = {binom_tail_ge(x, n, 0.05):.4f}')
lo, hi = wilson(W, n)
verdict = 'excess confirmed' if lo > 0.065 else ('excess not confirmed' if hi < 0.065 else 'unresolved')
print(f'Primary rule (W, threshold 0.065): {verdict}')
print(f'W/HC3 pairs: both {both}, W only {w_only}, HC3 only {h_only}; exact McNemar p = {mcnemar_exact(w_only, h_only):.4f} (attribution read only if confirmed)')
phis = [r[5] for r in ok]
crit = [r[4] for r in ok if r[4] is not None]
print(f'phi-hat: mean {statistics.mean(phis):.4f}, median {statistics.median(phis):.4f} (rψ = 0.40 at r 0.5, ψ 0.8)')
print(f'W critical95: median {statistics.median(crit):.4f}, mean {statistics.mean(crit):.4f}')
ratio = [r[6] / r[3] for r in ok if r[3] and r[6]]
print(f'model SE / HC3 SE: median {statistics.median(ratio):.4f}')
print(f'ms per dataset: mean {statistics.mean(ms):.0f}, total CPU-min {sum(ms)/60000:.1f}')
