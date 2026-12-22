"""POST HOC analyses of the session 5 records, part 2. Exploratory: no verdict changes.
E. First look x constant: false statements and correct statements on the Check 5 and 6 data (in-sample selection).
F. Randomized design: does the GLS coefficient estimate the same quantity as OLS? Paired differences.
G. Passive and randomized engine in the same simulated world (r 0.8, psi 0.8, rho_x 0.9, beta 0.20).
H. Measured usefulness of the passive engine against the reviewer's provisional U1 (50% by day 360).
Usage: python3 posthoc_s5b.py
"""
import numpy as np

import s5_common as s

b5, _ = s.load('check5')
b6, _ = s.load('check6')
b9, _ = s.load('check9')
NULL = ['C02', 'C04', 'C06', 'C08']
EFF = [f'C{i}' for i in range(17, 25)]
P5 = {c: s.path_arrays(b5, c) for c in NULL}
P6 = {c: s.path_arrays(b6, c) for c in EFF}


def sig(arr, c, start):
    n, est, se, _ = arr
    a = s.crit_array(n, s.phi_tail2(c))[:, :, None]
    return (np.abs(est) > a * se)[:, start:], est[:, start:]


def useful(c, start):
    out = []
    for cid in EFF:
        k, e = sig(P6[cid], c, start)
        out.append((k & (e > 0))[:, :, list(s.EFFECT)].any(1).mean())
    return np.array(out)


print('\nE. First look x constant (t-mapped). Worst null cell and pooled any-false rate per dataset; correct statement by 360 (mean of eight cells)')
base = useful(s.C_NORMAL, 0).mean()
print('   first look   c      worst cell        pooled over four cells          correct by 360 (relative to 120, 2.948)')
for start in (0, 1, 2, 4):
    for c in (2.80, 2.85, 2.90, 2.948, 3.00, 3.05, 3.10, 3.15):
        x = np.array([sig(P5[cid], c, start)[0].any((1, 2)).sum() for cid in NULL])
        t = int(x.sum())
        w = int(x.max())
        u = useful(c, start).mean()
        zone = 'all four cells within limits' if all(s.cp_upper(int(v), 2000, .05) < .075 and s.cp_lower(int(v), 2000, .05) <= .06 for v in x) else ''
        print(f'   {s.LOOKS[start]}        {c:.3f}  {NULL[int(x.argmax())]} {w / 2000:.4f}   {t / 8000:.4f} [{s.cp_lower(t, 8000, .05):.4f}, {s.cp_upper(t, 8000, .05):.4f}]   {u:.4f} ({u / base:.2f})  {zone}')

print('\nF. Randomized design: GLS minus OLS assignment coefficient, reaction domain, paired; and each against the target -beta x achieved/30')
N = len(b9)
for cid in b9[0]:
    if cid[0] != 'E':
        continue
    beta = float(cid[1:4])
    row = []
    for h, L in enumerate((60, 120)):
        v = np.array([b[cid][h] for b in b9], float)
        d = v[:, 4:].reshape(N, 4, 4)
        t = -beta * v[:, 1].mean() / 30
        o, g = d[:, 0, 0], d[:, 0, 2]
        q = g - o
        se = lambda x: x.std(ddof=1) / N ** .5
        row.append(f'day {L}: GLS - OLS {q.mean():+.3f} ({se(q):.3f}); OLS/target {o.mean() / t:.2f} ({se(o) / abs(t):.2f}), GLS/target {g.mean() / t:.2f} ({se(g) / abs(t):.2f})')
    print(f'   {cid:26s} ' + ' | '.join(row))

print('\nG. Same simulated world: r 0.8, psi 0.8, rho_x 0.9, beta 0.20 (0.20 SD per 30 minutes)')
u = useful(s.C_NORMAL, 0)
print(f'   Passive, C24, one domain, correct statement: by day 360 {u[-1]:.3f}; family error 0.05 over four domains and nine looks')
for cid in ('E0.2-daily30', 'E0.2-dailyzero'):
    v = np.array([b[cid][1] for b in b9], float)
    d = v[:, 4:].reshape(N, 4, 4)
    bonf = ((d[:, 0, 3] <= 0.0125) & (d[:, 0, 2] < 0)).mean()
    one = ((d[:, 0, 3] <= 0.05) & (d[:, 0, 2] < 0)).mean()
    print(f'   Randomized, {cid}, day 120, correct sign: one pre-specified domain at 0.05 {one:.3f}; the same domain at 0.05/4 {bonf:.3f} ({(bonf * (1 - bonf) / N) ** .5:.3f})')

print('\nH. Passive engine, correct directional statement by day 360 in one effect domain, beta 0.20 (theta_E3 0.16-0.17); provisional U1 0.50')
for cid in EFF:
    k, e = sig(P6[cid], s.C_NORMAL, 0)
    x = (k & (e > 0))[:, :, list(s.EFFECT)].any(1)
    p, q = s.ratio_se(x.sum(1).astype(float), np.full(len(x), 2.0))
    print(f'   {cid}: {p:.3f} ({q:.3f})   upper 95% bound {p + 1.645 * q:.3f}')
