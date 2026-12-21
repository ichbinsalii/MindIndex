"""Independent recomputation of the Phase 3.1 S5 result from the raw pilot records
(validation-runs/p3v2/pilot/pilot-shard*of4.jsonl, code c133304). Own BH/BY implementation; does not
import repository code. Both rejection conventions are reported: textbook (p <= alpha, BH p_(k) <= kq/m)
and the repository aggregator's strict form (p < alpha, BH adjusted p < q). Bootstrap p-values lie on a
1/(B_ok + 1) grid, so exact ties at 0.05 and 0.10 occur. Usage: python3 -I recompute_s5.py <repo root>"""
import json, sys, glob, math
from collections import defaultdict
root = sys.argv[1]
DOMS = ['reaction','attention','working_memory','processing_speed']
recs = defaultdict(list)
for f in sorted(glob.glob(root + '/validation-runs/p3v2/pilot/pilot-shard*of4.jsonl')):
    for line in open(f):
        j = json.loads(line)
        cell = j['id'].rsplit('|', 1)[0]
        recs[cell].append(j)

STRICT = False
def bh_reject(ps, q):
    m = len(ps); order = sorted(range(m), key=lambda i: ps[i]); k = 0
    for r, i in enumerate(order, 1):
        if (ps[i] < q * r / m - 1e-12) if STRICT else (ps[i] <= q * r / m + 1e-12): k = r
    rej = set(order[:k]); return [i in rej for i in range(m)]
def by_reject(ps, q):
    m = len(ps); c = sum(1/i for i in range(1, m+1)); return bh_reject(ps, q / c)
def wilson(x, n, z=1.959963984540054):
    p = x/n; d = 1 + z*z/n; c = (p + z*z/(2*n))/d; h = z*math.sqrt(p*(1-p)/n + z*z/(4*n*n))/d
    return (c-h, c+h)

def family(cell, unit='W:M1:model_complete', minobs=30, q=0.10, rule=bh_reject):
    anyrej = 0; per = [0]*4; tested = [0]*4; R = 0
    for j in recs[cell]:
        t = j['record']['tests'].get(unit)
        if t is None: continue
        R += 1; ps = []
        for d_i, d in enumerate(DOMS):
            r = t[d]
            ok = r[0] == 0 and r[1] >= minobs and r[8] is not None
            p = r[8] if ok else 1.0
            if ok:
                tested[d_i] += 1
                if (p < 0.05 - 1e-12) if STRICT else (p <= 0.05 + 1e-12): per[d_i] += 1
            ps.append(p)
        rj = rule(ps, q)
        if any(rj): anyrej += 1
    return R, anyrej, per, tested

for STRICT in (False, True):
    print('#### convention:', 'strict (repository aggregator)' if STRICT else 'textbook (<=)')
    cell = 'P-null|d365|phi0.3|mcar'
    R, x, per, tested = family(cell)
    print('S5 cell', cell, 'R', R, 'BH any-rejection', x, round(x/R, 4), 'Wilson', tuple(round(v,3) for v in wilson(x,R)))
    print('  per-domain cond. rejection a=0.05', [round(p/t,3) for p,t in zip(per,tested)])
    R, x, _, _ = family(cell, rule=by_reject); print('  BY any-rejection', x, round(x/R,4))
    for u in ['C2:M1:model_complete', 'OLS:M1:model_complete']:
        R, x, _, _ = family(cell, unit=u); print('  ', u, 'BH', x, round(x/R,4))
    # pooled complete nulls (P-null cells, all four domains null)
    tot = 0; totx = 0; cells = [c for c in recs if c.startswith('P-null|')]
    for c in sorted(cells):
        R, x, _, _ = family(c); tot += R; totx += x
        print('  ', c, R, x, round(x/R,3), 'fail' if wilson(x,R)[0] > 0.10 else '')
    print('pooled P-null (excl c6) BH FDR', totx, tot, round(totx/tot,4))
