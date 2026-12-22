"""Check 8: reference distribution of P3R in small samples (EXPLORATORY_S5_PLAN.md section 5). Written before any result
was read. T0 = t(n-k); T1 = Satterthwaite-type df, t(n-k) where undefined; T2 = integrated over (psi, q).
Usage: python3 aggregate_s5_check8.py [p6dev|p6smoke]
"""
import sys

import numpy as np

import s5_common as s

stage = sys.argv[1] if len(sys.argv) > 1 else 'p6dev'
CELLS = ['C02', 'C04', 'C06', 'C08']
LOOKS = [60, 90, 120, 180, 360]
blocks, _ = s.load('check8', stage)
z05 = s.z_of(0.05)
R = {}
for c in CELLS:
    for l, L in enumerate(LOOKS):
        rows = [b[c][l] for b in blocks]
        good = [r for r in rows if len(r) > 2]
        n = np.array([r[0] for r in good])
        orc = np.array([r[1] for r in good])
        v = np.array([r[2:] for r in good]).reshape(len(good), 4, 8)
        est, se, flat, sat, i05, iad = v[..., 0], v[..., 1], v[..., 4], v[..., 5], v[..., 6], v[..., 7]
        df = (n - 7)[:, None] * np.ones((1, 4))
        dfs = np.where(sat > 0, sat, df)
        c0 = {a: np.array([s.crit(a, int(x)) for x in df[:, 0]])[:, None] for a in (.05, s.ADJ)}
        c1 = {a: np.vectorize(lambda x: s.crit(a, max(1.0, round(float(x), 1))))(dfs) for a in (.05, s.ADJ)}
        R[c, L] = dict(N=len(rows), n=n, est=est, se=se, orc=orc[:, None], flat=flat, sat=sat, df=df,
                       crit={'T0': c0, 'T1': c1, 'T2': {.05: i05, s.ADJ: iad}})


def rate(cells, L, m, a):
    num, den = [], []
    for c in cells:
        r = R[c, L]
        t = np.abs(r['est'] / r['se']) if m != 'oracle' else np.abs(r['est'] / r['orc'])
        cr = r['crit'][m][a] if m != 'oracle' else (1.959964 if a == .05 else s.C_NORMAL)
        x = t > cr
        num.append(x.sum(1))
        den.append(np.full(len(x), 4.0))
    return s.ratio_se(np.concatenate(num), np.concatenate(den))


for a, name in ((.05, 'unadjusted 95% interval, nominal 0.05'), (s.ADJ, f'adjusted boundary, nominal {s.ADJ:.5f}')):
    print(f'\n1. Non-coverage, {name} (cluster SE)')
    for L in LOOKS:
        print(f'   look {L} pooled: ' + '  '.join(f'{m} {rate(CELLS, L, m, a)[0]:.5f} ({rate(CELLS, L, m, a)[1]:.5f})' for m in ('oracle', 'T0', 'T1', 'T2')))
        if L in (60, 120, 360):
            for c in CELLS:
                print(f'        {c}: ' + '  '.join(f'{m} {rate([c], L, m, a)[0]:.5f}' for m in ('oracle', 'T0', 'T1', 'T2')))

print('\n2. The variance estimate against the oracle variance (same design): mean and median ratio, effective df from the spread 2 mean^2 / var')
for L in LOOKS:
    for c in CELLS:
        r = R[c, L]
        q = (r['se'] / r['orc']) ** 2
        und = (r['sat'] == 0).mean()
        ms = np.median(r['sat'][r['sat'] > 0]) if (r['sat'] > 0).any() else float('nan')
        print(f"   look {L} {c}: refused {1 - len(q) / r['N']:.3f}, median n-k {np.median(r['df']):.0f}; mean ratio {q.mean():.3f}, median {np.median(q):.3f}, moment df {2 * q.mean() ** 2 / q.var():.0f}; Satterthwaite undefined {und:.3f}, median {ms:.0f}; flatQ {r['flat'].mean():.3f}")

print('\n3. Median critical value relative to T0 (interval width inflation)')
for L in LOOKS:
    for a in (.05, s.ADJ):
        print(f'   look {L}, tail {a:.4f}: ' + '  '.join(f"{c} T1 {np.median(R[c, L]['crit']['T1'][a] / R[c, L]['crit']['T0'][a]):.3f} T2 {np.median(R[c, L]['crit']['T2'][a] / R[c, L]['crit']['T0'][a]):.3f}" for c in CELLS))

print('\n4. RULE (written before the run)')
p0, e0 = rate(CELLS, 120, 'T0', s.ADJ)
need = p0 - z05 * e0 > s.ADJ
print(f'   T0 at look 120, adjusted tail {p0:.5f} ({e0:.5f}): correction {"needed" if need else "not shown to be needed"}')
for m in ('T0', 'T1', 'T2'):
    p, e = rate(CELLS, 120, m, s.ADJ)
    q, f = rate(CELLS, 120, m, .05)
    w = max(np.median(R[c, L]['crit'][m][a] / R[c, L]['crit']['T0'][a]) for c in CELLS for L in (180, 360) for a in (.05, s.ADJ))
    ok = p + z05 * e < 1.5 * s.ADJ and 0.04 <= q <= 0.06 and w <= 1.05
    print(f'   {m}: tail upper bound {p + z05 * e:.5f} (limit {1.5 * s.ADJ:.5f}), unadjusted {q:.4f} (0.04 to 0.06), largest median width ratio at looks 180 and 360 {w:.3f} (limit 1.05) -> {"meets the rule" if ok else "does not meet the rule"}')
