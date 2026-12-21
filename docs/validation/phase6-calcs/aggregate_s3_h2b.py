"""Aggregate Check 1b of docs/phase6/EXPLORATORY_S3_PLAN.md (H-2 follow-up, analytic tests only).
Record: [ok, beta, hc3Se, modelSe, phi, p HC3 t(n-2), p model t(n-2)]."""
import json, glob, math, statistics, sys

def wilson(x, n, z=1.959963984540054):
    p = x / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return c - h, c + h

recs, ms = [], []
for f in sorted(glob.glob(sys.argv[1] + '/h2b-p6dev-shard*of2.jsonl')):
    for line in open(f):
        o = json.loads(line)
        recs.append(o['record']); ms.append(o['ms'])
ok = [r for r in recs if r[0] == 1]
n = len(ok)
print(f'records {len(recs)}, ok {n}')
H = sum(r[5] < 0.05 for r in ok)
M = sum(r[6] < 0.05 for r in ok)
for name, x in [('HC3 t(n-2)', H), ('GLS model t(n-2)', M)]:
    lo, hi = wilson(x, n)
    print(f'{name:18s} {x:5d}/{n} = {x/n:.4f}  Wilson95 [{lo:.4f}, {hi:.4f}]')
lo, hi = wilson(H, n)
verdict = 'material excess confirmed' if lo > 0.065 else ('material excess excluded' if hi < 0.065 else 'unresolved')
print(f'Primary rule (HC3, threshold 0.065): {verdict}')
print(f'Secondary: lower bound > 0.05? {lo > 0.05}')
p1, n1, p2, n2 = H / n, n, 0.0535, 4000
z = (p1 - p2) / math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2)
print(f'Difference from NumPy 0.0535 (n 4000): {p1 - p2:+.4f}, z = {z:.2f}')
print(f'phi-hat mean {statistics.mean(r[4] for r in ok):.4f}; model/HC3 SE median {statistics.median(r[3]/r[2] for r in ok):.4f}')
print(f'ms per dataset mean {statistics.mean(ms):.1f}; total CPU-min {sum(ms)/60000:.1f}')
