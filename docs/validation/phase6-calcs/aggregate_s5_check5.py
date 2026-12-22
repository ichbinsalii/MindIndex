"""Check 5: P3R calibration at the design null (EXPLORATORY_S5_PLAN.md section 2). Written before any result was read.
Usage: python3 aggregate_s5_check5.py [p6dev|p6smoke]
"""
import math
import sys

import numpy as np

import s5_common as s

stage = sys.argv[1] if len(sys.argv) > 1 else 'p6dev'
CELLS = ['C02', 'C04', 'C06', 'C08']
MAIN = [120, 240, 360]
blocks, ends = s.load('check5', stage)
PLANNED = ends[0]['plannedBlocks']
N = len(blocks)
z05, zsim = s.z_of(0.05), s.z_of(0.05 / 24)
data = {}
for c in CELLS:
    n, est, se, flat = s.path_arrays(blocks, c)
    ok = ~np.isnan(est[:, :, 0])
    t = np.abs(est / se)
    c95, cadj = s.crit_array(n, 0.05)[:, :, None], s.crit_array(n, s.ADJ)[:, :, None]
    data[c] = dict(n=n, est=est, se=se, flat=flat, ok=ok, miss=np.where(ok[:, :, None], t > c95, np.nan), adj=np.where(ok[:, :, None], t > cadj, np.nan), cadj=cadj)
li = {L: i for i, L in enumerate(s.LOOKS)}

print('\n0. Eligibility and refusals (a dataset x look is refused for all domains at once: rows or leverage)')
elig = {}
for c in CELLS:
    d = data[c]
    elig[c] = d['ok'].mean(0)
    print(f"   {c}: median rows {[int(np.median(d['n'][:, li[L]])) for L in MAIN]}, refused share per look {[round(float(1 - v), 4) for v in elig[c]]}")
enough = {(c, L): data[c]['ok'][:, li[L]].sum() >= 0.8 * PLANNED for c in CELLS for L in MAIN}

print('\n1. PRIMARY: unadjusted 95% interval, non-coverage of 0. Zones: PASS U<0.075 and L<=0.06; FAIL simultaneous L>0.06')


def zone(p, L05, U05, Lsim, good):
    if not good:
        return 'INCONCLUSIVE (too few eligible)'
    return 'FAIL' if Lsim > s.A else 'PASS' if U05 < s.U and L05 <= s.A else 'INCONCLUSIVE'


def primary(idx=None, show=False):
    zones = []
    for L in MAIN:
        for d in range(4):
            x = n = 0
            for c in CELLS:
                m = data[c]['miss'][:, li[L], d] if idx is None else data[c]['miss'][idx, li[L], d]
                m = m[~np.isnan(m)]
                x, n = x + int(m.sum()), n + len(m)
            if show:
                L05, U05, Ls = s.cp_lower(x, n, .05), s.cp_upper(x, n, .05), s.cp_lower(x, n, .05 / 24)
            else:  # bootstrap: normal bounds, fast
                p = x / n
                e = math.sqrt(p * (1 - p) / n)
                L05, U05, Ls = p - z05 * e, p + z05 * e, p - zsim * e
            zones.append(zone(x / n, L05, U05, Ls, all(enough[(c, L)] for c in CELLS)))
            if show:
                print(f'   look {L} {s.DOM[d]:17s} {x:4d}/{n}  {x / n:.4f}  [{L05:.4f}, {U05:.4f}]  {zones[-1]}')
    for c in CELLS:
        for L in MAIN:
            m = data[c]['miss'][:, li[L], :] if idx is None else data[c]['miss'][idx, li[L], :]
            keep = ~np.isnan(m[:, 0])
            p, e = s.ratio_se(m[keep].sum(1), np.full(keep.sum(), 4.0))
            zones.append(zone(p, p - z05 * e, p + z05 * e, p - zsim * e, enough[(c, L)]))
            if show:
                print(f'   {c} look {L} (four domains, dataset clusters)  {p:.4f}  [{p - z05 * e:.4f}, {p + z05 * e:.4f}]  {zones[-1]}')
    return 'FAIL' if 'FAIL' in zones else 'PASS' if all(v == 'PASS' for v in zones) else 'INCONCLUSIVE'


verdict = primary(show=True)
print(f'   OVERALL: {verdict}')
rng = np.random.default_rng(20261222)
B = 500
vs = [primary(rng.integers(0, N, N)) for _ in range(B)]
print(f'   Resampling complete datasets ({B} times, same index in every cell): share of overall verdicts ' + ', '.join(f'{v} {vs.count(v) / B:.3f}' for v in ('PASS', 'INCONCLUSIVE', 'FAIL')))

print('\n2. SECONDARY: adjusted tail (two-sided nominal %.5f), all nine looks, cluster 90%% intervals' % s.ADJ)
for L in s.LOOKS:
    num = np.zeros(0)
    den = np.zeros(0)
    per = []
    for c in CELLS:
        a = data[c]['adj'][:, li[L], :]
        k = ~np.isnan(a[:, 0])
        num, den = np.append(num, a[k].sum(1)), np.append(den, np.full(k.sum(), 4.0))
        per.append(a[k].mean())
    p, e = s.ratio_se(num, den)
    z9 = s.z_of(0.05 / 9)
    tag = 'ELEVATED (simultaneous over looks)' if p - z9 * e > s.ADJ else 'elevated at 5% only' if p - z05 * e > s.ADJ else 'not elevated'
    print(f"   look {L}: {int(num.sum())}/{int(den.sum())} = {p:.5f} [{p - z05 * e:.5f}, {p + z05 * e:.5f}]  ratio to nominal {p / s.ADJ:.2f}  {tag};  by cell " + ' '.join(f'{c} {v:.5f}' for c, v in zip(CELLS, per)))

print('\n3. SECONDARY: false statements over the nine scheduled looks, no flatQ refusal (design null: any directional statement is false)')
fam_all = []
for c in CELLS:
    f = np.nan_to_num(data[c]['adj'], nan=0.0)
    path = f.any(1)
    fam = path.any(1)
    fam_all.append(fam)
    p, e = s.ratio_se(fam, np.ones(N))
    x = int(fam.sum())
    pp, pe = s.ratio_se(path.sum(1), np.full(N, 4.0))
    lo, up = s.cp_lower(x, N, .05), s.cp_upper(x, N, .05)
    print(f"   {c}: any false statement in the dataset {x}/{N} = {p:.4f} [{lo:.4f}, {up:.4f}] {'PASS' if up < s.U and lo <= s.A else 'FAIL' if lo > s.A else 'INCONCLUSIVE'} (G4F limits);  per path {pp:.4f} [{pp - z05 * pe:.4f}, {pp + z05 * pe:.4f}] (nominal 0.0125)")
x = int(sum(f.sum() for f in fam_all))
print(f'   pooled: {x}/{4 * N} = {x / (4 * N):.4f} [{s.cp_lower(x, 4 * N, .05):.4f}, {s.cp_upper(x, 4 * N, .05):.4f}]')
eq = sum(int((np.abs(data[c]['est']) + data[c]['cadj'] * data[c]['se'] < s.SESOI).sum()) for c in CELLS)
print(f'   equivalence statements shown at any look (true here): {eq}')

print('\n4. flatQ share per look (of fitted analyses) and median SE')
for c in CELLS:
    d = data[c]
    print(f"   {c}: flatQ {[round(float(np.nanmean(d['flat'][:, i, :])), 3) for i in range(9)]}  median SE at 120/240/360 {[round(float(np.nanmedian(d['se'][:, li[L], :])), 3) for L in MAIN]}  sd of estimates {[round(float(np.nanstd(d['est'][:, li[L], :])), 3) for L in MAIN]}")
