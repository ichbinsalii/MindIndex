"""Check 9: randomized-design feasibility benchmark (EXPLORATORY_S5_PLAN.md section 6, A4_DESIGN_SPEC_v0.1.md). Synthetic
data only. Written before any result was read. Usage: python3 aggregate_s5_check9.py [p6dev|p6smoke]
"""
import sys

import numpy as np

import s5_common as s

stage = sys.argv[1] if len(sys.argv) > 1 else 'p6dev'
blocks, _ = s.load('check9', stage)
IDS = list(blocks[0].keys())
H = [60, 120]
z05 = s.z_of(0.05)
N = len(blocks)


def rec(cid, h):
    v = np.array([b[cid][h] for b in blocks], float)
    return v[:, :4], v[:, 4:].reshape(N, 4, 4)


def beta_of(cid):
    return float(cid[1:4]) if cid[0] == 'E' else 0.0


print('\n1. Size of the randomization test at 0.05 (sharp null in all four domains; null domains of the effect configurations)')
for cid in IDS:
    out = []
    for h, L in enumerate(H):
        _, d = rec(cid, h)
        doms = range(4) if beta_of(cid) == 0 else (1, 3)
        for k, m in ((1, 'OLS'), (3, 'GLS')):
            rej = d[:, doms, k] <= 0.05
            p, e = s.ratio_se(rej.sum(1), np.full(N, len(list(doms))))
            out.append(f"day {L} {m} {p:.3f} ({e:.3f}){' ABOVE 0.05' if p - z05 * e > 0.05 else ''}")
    print(f'   {cid:26s} ' + '; '.join(out))

print('\n2. Power for one pre-specified primary domain (reaction), two-sided 0.05, correct sign; Holm over four domains; assignment effect')
print('   configuration               day | achieved min (true) | recorded first stage: min, median F, share F<10 | ITT target = -beta x achieved/30 | mean OLS ITT, SD | mean GLS ITT, SD | power OLS / GLS | GLS Holm-4')
for cid in IDS:
    b = beta_of(cid)
    if b == 0:
        continue
    for h, L in enumerate(H):
        a, d = rec(cid, h)
        ach = a[:, 1].mean()
        target = -b * ach / 30
        o, g = d[:, 0, 0], d[:, 0, 2]
        po = ((d[:, 0, 1] <= .05) & (o < 0)).mean()
        pg = ((d[:, 0, 3] <= .05) & (g < 0)).mean()
        ps = np.sort(d[:, :, 3], 1)
        order = np.argsort(d[:, :, 3], 1)
        holm = np.zeros(N, bool)
        for i in range(N):
            for j in range(4):
                if ps[i, j] > 0.05 / (4 - j):
                    break
                if order[i, j] == 0:
                    holm[i] = g[i] < 0
        print(f'   {cid:26s} {L:4d} | {ach:5.1f} | {a[:, 2].mean():6.1f}, {np.median(a[:, 3]):6.1f}, {(a[:, 3] < 10).mean():.2f} | {target:+.3f} | {o.mean():+.3f} ({o.std(ddof=1) / N ** .5:.3f}), {o.std(ddof=1):.3f} | {g.mean():+.3f} ({g.std(ddof=1) / N ** .5:.3f}), {g.std(ddof=1):.3f} | {po:.3f} / {pg:.3f} | {holm.mean():.3f}')

print('\n3. Exposure-effect ratio (R2 idea): GLS ITT / recorded first stage x 30, median and quartiles; share with |ratio| > 5 beta')
for cid in IDS:
    b = beta_of(cid)
    if b == 0:
        continue
    a, d = rec(cid, 1)
    r = d[:, 0, 2] / a[:, 2] * 30
    print(f'   {cid:26s} beta {b}: median {np.median(r):+.3f} [{np.quantile(r, .25):+.3f}, {np.quantile(r, .75):+.3f}]  wild {(np.abs(r) > 5 * b).mean():.3f}')

print('\n4. RULE (written before the run): planning reference = power 0.80 for the primary domain by day 120, GLS')
for cid in IDS:
    if beta_of(cid):
        _, d = rec(cid, 1)
        p = ((d[:, 0, 3] <= .05) & (d[:, 0, 2] < 0)).mean()
        e = (p * (1 - p) / N) ** .5
        print(f"   {cid:26s} {p:.3f} [{p - z05 * e:.3f}, {p + z05 * e:.3f}] {'reaches 0.80' if p - z05 * e >= .8 else 'below 0.80' if p + z05 * e < .8 else 'undecided'}")
