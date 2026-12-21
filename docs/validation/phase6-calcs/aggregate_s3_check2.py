"""Aggregate Check 2 of docs/phase6/EXPLORATORY_S3_PLAN.md: 2a cost benchmark (smoke seeds, cost only) and
2b P7 Wald versus profile intervals (development seeds, exploratory). Usage:
    python3 aggregate_s3_check2.py validation-runs/phase6/s3 > aggregate_s3_check2.out
"""
import glob
import json
import math
import statistics as st
import sys
from collections import defaultdict
from math import comb

D = sys.argv[1]
DOMAINS = ['reaction', 'attention', 'working_memory', 'processing_speed']


def load(pattern):
    out = []
    for f in sorted(glob.glob(f'{D}/{pattern}')):
        for line in open(f):
            if line.strip():
                out.append(json.loads(line))
    return out


def q(xs, p):
    xs = sorted(xs)
    if not xs:
        return float('nan')
    k = (len(xs) - 1) * p
    lo, hi = math.floor(k), math.ceil(k)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


# ------------------------------------------------------------------------------------------------ 2a
bench = load('bench-p6smoke-shard*of2.jsonl')
print('=' * 100)
print(f'2a. Cost benchmark: {len(bench)} datasets (smoke seeds; cost only). Load: 4 single-threaded jobs on 4 cores.')
print('=' * 100)
METHODS = [('P2 (B=499)', 3), ('P3 fine', 4), ('P3 coarse', 5), ('P7 fine', 6), ('P7 coarse', 7), ('B1', 8), ('R1 (999)', 9)]
by_cell = defaultdict(list)
for o in bench:
    by_cell[o['record']['cell']].append(o)
per_dataset = {}
for cell, recs in by_cell.items():
    print(f'\n{cell}: {len(recs)} datasets; simulate {st.mean(r["record"]["simMs"] for r in recs):.1f} ms; job wall time mean {st.mean(r["ms"] for r in recs)/1000:.1f} s')
    totals = {m: [] for m, _ in METHODS}
    for r in recs:
        A = r['record']['analyses']
        for m, i in METHODS:
            totals[m].append(sum(a[i] for a in A))
    per_dataset[cell] = {m: st.mean(v) / 1000 for m, v in totals.items()}
    print('  per dataset (12 looks x 4 domains), seconds: ' + ', '.join(f'{m} {st.mean(v)/1000:.2f}' for m, v in totals.items()))
    print(f'  {"look":>5s} {"rows med":>8s} ' + ' '.join(f'{m:>11s}' for m, _ in METHODS) + '   (median ms per analysis)')
    for look in range(30, 361, 30):
        A = [a for r in recs for a in r['record']['analyses'] if a[0] == look]
        rows = q([a[2] for a in A], 0.5)
        print(f'  {look:5d} {rows:8.0f} ' + ' '.join(f'{q([a[i] for a in A], 0.5):11.1f}' for _, i in METHODS))

# Rows: v0 versus m1 under MCAR (same datasets: B-mcar-v0 and B-mcar-m1 use the same cell but different seeds).
print('\nComplete-case rows at look 360 (median over datasets and domains):')
for cell, recs in by_cell.items():
    A = [a for r in recs for a in r['record']['analyses'] if a[0] == 360]
    print(f'  {cell}: {q([a[2] for a in A], 0.5):.0f} of 359 possible')

# Coarse versus fine agreement.
print('\nCoarse versus fine psi grid (rule: max logLik shortfall < 0.01, max |dtheta|/SE < 0.01 for P7, max |SE ratio - 1| < 0.01 for P3):')
short, dth, ser, nboth = [], [], [], 0
for r in bench:
    for a in r['record']['analyses']:
        p3f, p3c, p7f, p7c = a[11], a[12], a[13], a[14]
        if p7f[0] == 1 and p7c[0] == 1:
            nboth += 1
            short.append(p7f[8] - p7c[8])
            dth.append(abs(p7f[1] - p7c[1]) / p7f[2])
        if p3f[0] == 1 and p3c[0] == 1:
            ser.append(abs(p3c[2] / p3f[2] - 1))
print(f'  P7 analyses with both fits: {nboth}; logLik shortfall of coarse (fine - coarse): max {max(short):.2e}, '
      f'99th pct {q(short, 0.99):.2e}, share > 0.01: {sum(s > 0.01 for s in short)/len(short):.4f}')
print(f'  P7 |dtheta|/SE: max {max(dth):.2e}, 99th pct {q(dth, 0.99):.2e}')
print(f'  P3 |SE ratio - 1|: max {max(ser):.2e}, 99th pct {q(ser, 0.99):.2e} ({len(ser)} analyses)')
ok_rule = max(short) < 0.01 and max(dth) < 0.01 and max(ser) < 0.01
print(f'  Grid rule: {"coarse grid meets the rule" if ok_rule else "coarse grid does NOT meet the rule; fine grid stays"}')

# Refusals per method.
print('\nRefusals (share of analyses with at least 30 rows):')
for name, i in (('P2', 10), ('P3 coarse', 12), ('P7 coarse', 14)):
    A = [a for r in bench for a in r['record']['analyses'] if a[2] >= 30]
    print(f'  {name}: {sum(a[i][0] == 0 for a in A)}/{len(A)}')

# SE by look (for usefulness projections), B-mcar-m1.
print('\nMedian SE by look (B-mcar-m1 and B-mcar-v0; effect beta = 0.3 per 30 min, effect domains and others pooled):')
for cell in ('B-mcar-m1', 'B-mcar-v0', 'B-none-m1'):
    recs = by_cell.get(cell, [])
    line = []
    for look in (90, 120, 180, 240, 300, 360):
        A = [a for r in recs for a in r['record']['analyses'] if a[0] == look]
        line.append(f'{look}: P2 {q([a[10][2] for a in A if a[10][0]==1], 0.5):.3f} / P7 {q([a[14][2] for a in A if a[14][0]==1], 0.5):.3f}')
    print(f'  {cell}: ' + '; '.join(line))

# Targets.
tb = load('tbench-p6smoke-shard0of1.jsonl')
if not tb:
    print('  (no target-benchmark records in this directory)')
print('\nTargets (pooled moments, 20 batches):')
for o in tb:
    r = o['record']
    per = r['ms'] / r['datasets']
    T = r['targets']
    mcse360 = [t[3] for t in T if t[0] == 360]
    mcse90 = [t[3] for t in T if t[0] == 90]
    th360 = [(DOMAINS[t[1]], round(t[2], 4), round(t[3], 4)) for t in T if t[0] == 360]
    M_needed = max(r['datasets'] * (max(t[3] for t in T if t[0] >= 60) / 0.005) ** 2, 0)
    print(f'  {r["cell"]}: {r["datasets"]} datasets in {r["ms"]/1000:.1f} s ({per:.1f} ms per dataset, all looks and domains); '
          f'MCSE look 90 max {max(mcse90):.4f}, look 360 max {max(mcse360):.4f}; '
          f'datasets for MCSE <= 0.005 at every look >= 60: about {M_needed:,.0f}')
    print(f'    look-360 targets (domain, theta, MCSE): {th360}')

# ------------------------------------------------------------------------------------------------ budget
print('\n' + '=' * 100)
print('Budget model (measured per-dataset costs above; assumptions labelled)')
print('=' * 100)
c = per_dataset.get('B-mcar-m1') or next(iter(per_dataset.values()))
c_none = per_dataset.get('B-none-m1', c)
for label, cc in (('MCAR (core default)', c), ('no missingness (upper bound)', c_none)):
    core = cc['P2 (B=499)'] + cc['P3 coarse'] + cc['P7 coarse'] + cc['B1']
    core_fine = cc['P2 (B=499)'] + cc['P3 fine'] + cc['P7 fine'] + cc['B1']
    print(f'{label}: P2 + P3 + P7 + B1 per dataset, all 12 looks x 4 domains: coarse grid {core:.1f} s, fine grid {core_fine:.1f} s; '
          f'P8 (theta_dyn) assumed = P2: +{cc["P2 (B=499)"]:.1f} s')
# W: measured in session 2 / Phase 3.1 records: primary unit, four domains, T = 365: 3.8-4.05 s per look.
W3 = 3 * 4.0
print(f'W at three looks (assumption from session 2 records, about 4 s per look at T = 365, less at early looks): <= {W3:.0f} s per dataset')

# ------------------------------------------------------------------------------------------------ 2a post hoc
# Not planned before the run (descriptive only; 16 null-domain estimates per cell x look, 8 datasets x 2 domains,
# correlated within a dataset): model SE against the empirical spread of the point estimate.
print()
print('Post hoc, descriptive (not in the plan): median SE, median 95% half-width and the empirical SD of the estimates')
print('in the null domains (attention, processing_speed; 16 per cell x look, too few to judge calibration)')
benchrecs = [o['record'] for o in bench]
for cell in ('B-mcar-v0', 'B-mcar-m1', 'B-none-m1'):
    R = [r for r in benchrecs if r['cell'] == cell]
    for look in (180, 360):
        A = [a for r in R for a in r['analyses'] if a[0] == look]
        parts = []
        for name, i in (('P2', 10), ('P3 fine', 11), ('P7 fine', 13)):
            ok = [a[i] for a in A if a[i][0] == 1]
            null_est = [a[i][1] for a in A if a[i][0] == 1 and a[1] in (1, 3)]
            parts.append(f'{name}: SE {st.median(e[2] for e in ok):.3f}, half-width {st.median((e[5] - e[4]) / 2 for e in ok):.3f}, SD {st.stdev(null_est):.3f}')
        print(f'  {cell} look {look}: ' + '; '.join(parts))

# ------------------------------------------------------------------------------------------------ 2b
wvp = load('wvp-p6dev-shard*of2.jsonl')
print('\n' + '=' * 100)
print(f'2b. P7 Wald versus profile 95% intervals at the design null theta_E3 = 0: {len(wvp)} datasets (development seeds; exploratory)')
print('=' * 100)


def mcnemar(b, c):
    n = b + c
    if n == 0:
        return 1.0
    k = min(b, c)
    return min(1.0, 2 * sum(comb(n, i) for i in range(k + 1)) / 2 ** n)


if not wvp:
    print('no 2b records in this directory')
    sys.exit(0)
cells = defaultdict(list)
for o in wvp:
    cells[o['id'].split('|')[1]].append(o['record'])
decisions = []
print(f'{"cell":16s} {"look":>4s} {"N":>4s} {"rows":>5s} {"Wald non-cov (SE)":>18s} {"profile non-cov (SE)":>21s} {"W only":>6s} {"P only":>6s} {"McNemar p":>9s} {"width P/W":>9s} {"prof fail":>9s} {"q=1 share":>9s} {"ms med":>7s}')
for cell in sorted(cells):
    for look in (120, 360):
        cw, cp, wonly, ponly, widths, fails, qb, msl, rows = [], [], 0, 0, [], 0, 0, [], []
        total = 0
        for rec in cells[cell]:
            E = [e for e in rec if e[0] == look and e[3] == 1]
            if not E:
                continue
            nw = npf = 0
            for e in E:
                total += 1
                rows.append(e[2])
                w_miss = not (e[6] <= 0 <= e[7])
                pok = e[10] == 1
                if not pok:
                    fails += 1
                p_miss = (not (e[8] <= 0 <= e[9])) if pok else w_miss
                nw += w_miss
                npf += p_miss
                wonly += w_miss and not p_miss
                ponly += p_miss and not w_miss
                if pok:
                    widths.append((e[9] - e[8]) / (e[7] - e[6]))
                qb += e[12] >= 0.999
                msl.append(e[13])
            cw.append(nw / len(E))
            cp.append(npf / len(E))
        N = len(cw)
        rw, rp = st.mean(cw), st.mean(cp)
        sw, sp = st.stdev(cw) / math.sqrt(N), st.stdev(cp) / math.sqrt(N)
        pm = mcnemar(wonly, ponly)
        print(f'{cell:16s} {look:4d} {N:4d} {q(rows, 0.5):5.0f} {rw:10.4f} ({sw:.4f}) {rp:13.4f} ({sp:.4f}) {wonly:6d} {ponly:6d} {pm:9.4f} {st.mean(widths):9.4f} {fails:9d} {qb/total:9.3f} {q(msl, 0.5):7.0f}')
        decisions.append((cell, look, rw, rp, pm))
print('Profile non-coverage uses the Wald decision where the profile interval failed (counted in "prof fail").')
print('SE: per-dataset share over the 4 correlated domains, dataset as the replicate unit.')
small = all(abs(rw - rp) < 0.01 for _, _, rw, rp, _ in decisions)
better = [(c, l) for c, l, rw, rp, pm in decisions if abs(rw - 0.05) - abs(rp - 0.05) >= 0.02 and pm < 0.05]
if small:
    verdict = 'Wald kept as the development interval (|Wald - profile| < 0.01 in every cell x look)'
elif better:
    verdict = f'profile interval becomes a required P7 sensitivity analysis (closer to 0.05 by >= 0.02 with McNemar p < 0.05 in {better})'
else:
    verdict = 'unresolved: both intervals go into the pilot'
print(f'Reading rule: {verdict}')
