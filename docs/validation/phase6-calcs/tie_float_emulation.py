"""Emulates the repository's BH/BY adjusted p-values in IEEE double arithmetic with the same operation
order as src/core/statistics/inference.ts (benjaminiHochberg, benjaminiYekutieli) and the aggregator's
strict rule `adjusted < q` (tests/helpers/p3v2Aggregate.ts). Purpose: show that, with bootstrap
p-values on a 1/500 grid, whether an exact tie counts as a discovery depends on floating-point rounding.
Usage: python3 -I tie_float_emulation.py <repo root>"""
import json, sys, glob
from collections import defaultdict
root = sys.argv[1]
DOMS = ['reaction', 'attention', 'working_memory', 'processing_speed']
def bh_adj(ps):                       # same order of operations as inference.ts
    m = len(ps); order = sorted(range(m), key=lambda i: (ps[i], i)); q = [1.0] * m; running = 1.0
    for k in range(m - 1, -1, -1):
        i = order[k]; adj = (ps[i] * m) / (k + 1); running = min(running, adj); q[i] = min(1.0, running)
    return q
harmonic = 0.0
for i in range(1, 5): harmonic += 1 / i
def by_adj(ps): return [min(1.0, q * harmonic) for q in bh_adj(ps)]
recs = defaultdict(list)
for f in sorted(glob.glob(root + '/validation-runs/p3v2/pilot/pilot-shard*of4.jsonl')):
    for line in open(f):
        j = json.loads(line); recs[j['id'].rsplit('|', 1)[0]].append(j)
cell = 'P-null|d365|phi0.3|mcar'
for name, fn in (('BH', bh_adj), ('BY', by_adj)):
    anyrej = 0; ties = 0
    for j in recs[cell]:
        t = j['record']['tests']['W:M1:model_complete']
        ps = [t[d][8] if (t[d][0] == 0 and t[d][1] >= 30 and t[d][8] is not None) else 1.0 for d in DOMS]
        adj = fn(ps)
        if any(a < 0.10 for a in adj): anyrej += 1
        ties += sum(abs(a - 0.10) < 1e-9 for a in adj)
    print(f'{cell} W:M1 {name}: replications with a discovery (adjusted < 0.10, IEEE doubles) = {anyrej}/200;'
          f' adjusted values within 1e-9 of 0.10: {ties}')
print('Examples of BY ties on the 1/500 grid (p, k): adjusted value as computed, and whether it is < 0.10')
for p, k in ((0.012, 1), (0.024, 2), (0.036, 3), (0.048, 4)):
    a = min(1.0, (p * 4) / k * harmonic)
    print(f'  p = {p}, rank {k}: {a!r} -> {a < 0.10}')
