"""Does the strict '<' rejection convention (repo) vs textbook '<=' change any W:M1 verdict?
Checks per-unit conditional null rejection at alpha 0.05/0.10 (Wilson rule, m>=100) and BH family
verdicts, for every cell of the Phase 3.1 pilot at minimum 30. Independent of repository code."""
import json, sys, glob, math
from collections import defaultdict
root = sys.argv[1]
DOMS = ['reaction','attention','working_memory','processing_speed']
rows = json.load(open(root + '/docs/validation/p3v2-pilot-rows.json'))['perMin']['30']['units']
recs = defaultdict(list)
for f in sorted(glob.glob(root + '/validation-runs/p3v2/pilot/pilot-shard*of4.jsonl')):
    for line in open(f):
        j = json.loads(line); recs[j['id'].rsplit('|',1)[0]].append(j)
def wilson(x, n, z=1.959963984540054):
    p = x/n; d = 1+z*z/n; c = (p+z*z/(2*n))/d; h = z*math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d; return c-h, c+h
def verdict(x, n, T):
    if n < 100: return 'insufficient'
    L, U = wilson(x, n); return 'fail' if L > T else ('pass' if U <= T else 'inconclusive')
def key(c): return f"{c['scenario']}|d{c['days']}|phi{c['phi']}|{c['missing']}"
changes = 0; checked = 0; pgrid = 0; ptot = 0
for u in rows:
    if u['unit'] != 'W:M1:model_complete' or u['condRej05'] is None: continue
    cell = key(u['cell']); d = u['domain']
    ps = [j['record']['tests']['W:M1:model_complete'][d] for j in recs[cell]]
    ps = [r[8] for r in ps if r[0] == 0 and r[1] >= 30 and r[8] is not None]
    for a, T in ((0.05, 0.065), (0.10, 0.12)):
        lt = sum(p < a for p in ps); le = sum(p <= a + 1e-12 for p in ps)
        v1, v2 = verdict(lt, len(ps), T), verdict(le, len(ps), T); checked += 1
        if v1 != v2: changes += 1; print('CHANGE', cell, d, a, lt, le, len(ps), v1, '->', v2)
    pgrid += sum(abs(p - 0.05) < 1e-9 or abs(p - 0.10) < 1e-9 for p in ps); ptot += len(ps)
print('verdicts checked', checked, 'changed', changes, '| share of p exactly 0.05 or 0.10:', round(pgrid/ptot, 4))
