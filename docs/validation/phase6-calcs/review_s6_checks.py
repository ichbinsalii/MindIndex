"""Independent recomputation of the figures in review S6 (reviews/S6-review.md). Recorded data and closed forms only; no
simulation. Usage: python3 review_s6_checks.py
"""
import contextlib
import io
import math

import numpy as np

import estimators_s7 as es
import s5_common as s

with contextlib.redirect_stdout(io.StringIO()):
    import aggregate_s6_check11 as a
    import joint_requirements_v04 as j
r, g = j.r, j.r.g

print('D2. T 120, r 0.8, psi 0.8, carryover 0.5: same draws as a4_estimators_s6.py (its random stream replayed up to this row)')
rng = np.random.default_rng(20261223)
for T in (60, 120):
    for rr in (.5, .8, .9):
        for psi in (.3, .8):
            rows = []
            for _ in range(250):
                d = np.flatnonzero(rng.random(T) >= .25)
                d = d[d >= 2]
                x = rng.integers(0, 2, T).astype(float)
                if (T, rr, psi) == (120, .8, .8):
                    K = es.cov(d, rr, psi)
                    e = es.Design(d, K).rows(x[d - 1])
                    m = (x[d - 1] - .5) + .5 * (x[d - 2] - .5)
                    rows.append([v for nm in es.NAMES for v in (e[nm] @ K @ e[nm], e[nm] @ (m if nm != 'pred' else m))])
            if rows:
                o = np.array(rows)
                for i, nm in enumerate(es.NAMES):
                    print(f'   {nm:5s} SD {o[:, 2 * i].mean() ** .5:.5f}, multiple of the lag-1 effect {o[:, 2 * i + 1].mean():.5f} (MCSE {o[:, 2 * i + 1].std(ddof=1) / 250 ** .5:.5f})')
        if T == 120 and rr == .8:
            break

print('\nM1. Carryover rule of Check 11 with the normal and the Student multiplier')
c = 'E0.4-dailyzero-carry50'
q, e = a.ratio(a.D[c][:, 1, 0, 5], a.target(c, 1))
t = s.crit(.05, 599)
print(f'   ratio {q:.8f}, SE {e:.8f}; lower limit {q - 1.96 * e:.8f} (1.96), {q - t * e:.8f} (t {t:.4f})')

print('\nM3. Coverage in the primary domain only, 20 configuration x day combinations')
for nm, k in a.M:
    cs = {(c, L): np.mean((a.D[c][:, h, 0, k + 2] <= a.target(c, h)) & (a.target(c, h) <= a.D[c][:, h, 0, k + 3])) for c in a.IDS for h, L in enumerate(a.H)}
    lo, hi = min(cs, key=cs.get), max(cs, key=cs.get)
    v = np.array(list(cs.values()))
    print(f'   {nm}: min {cs[lo]:.4f} {lo}, max {cs[hi]:.4f} {hi}; mean {v.mean():.4f}; SD between combinations {v.std(ddof=1):.4f} (binomial SD {(.05 * .95 / a.N) ** .5:.4f})')
    # chance of a minimum at or below the observed one among 20 independent exact 95% intervals
    x = round(cs[lo] * a.N)
    p = 1 - s.betainc(x + 1, a.N - x, .95) if x < a.N else 1.0
    print(f'       chance that the smallest of 20 independent values is at most {cs[lo]:.4f} if every interval covers exactly 0.95: {1 - (1 - p) ** 20:.3f}')
    odd = [(c, L, d, a.D[c][i, h, d, k + 1], a.D[c][i, h, d, k + 2], a.D[c][i, h, d, k + 3]) for c in a.IDS for h, L in enumerate(a.H) for d in range(4)
           for i in np.flatnonzero((a.D[c][:, h, d, k + 1] <= .05) != ((a.D[c][:, h, d, k + 2] > 0) | (a.D[c][:, h, d, k + 3] < 0)))]
    print(f'       significance and stored zero exclusion differ in {len(odd)}: ' + '; '.join(f'p {o[3]}, limits {o[4]:.4f}, {o[5]:.4f}' for o in odd))

print('\n4.2, 5.2. w* = (uD - F) / (uD - F + (1 - u) f0); standard error of R(0.5) by strata (delta method)')
for cc in (2.948, 3.1, 4.0, 4.5):
    n0 = [r.events(r.P5[k], cc, 2, False) for k in r.NULL]
    ev = [r.events(r.P6[k], cc, 2, True) for k in r.EFF]
    f0, F, D = np.mean([v[0].mean() for v in n0]), np.mean([v[0].mean() for v in ev]), np.mean([v[1].mean() for v in ev])
    w = .5
    den = w * f0 + (1 - w) * D
    R = (w * f0 + (1 - w) * F) / den
    var = sum((w / 4) ** 2 * np.var((1 - R) * v[0], ddof=1) / len(v[0]) for v in n0) + sum(((1 - w) / 8) ** 2 * np.var(v[0] - R * v[1], ddof=1) / len(v[0]) for v in ev)
    se = var ** .5 / den
    ws = (.1 * D - F) / (.1 * D - F + .9 * f0)
    print(f'   c {cc}: w* {ws:.3f};  R(0.5) {R:.4f}, SE {se:.4f}, upper 0.05 bound {R + 1.645 * se:.3f}')

print('\n5.1. Turning points of the two betting grids, and the failure count at 2,000 displays')


def turning(lams, r0, sign):
    """Share p at which the best grid strategy has zero growth. sign +1 lower test, -1 upper test."""
    out = []
    for lam in lams:
        up, dn = math.log1p(sign * lam * (1 - r0)) if 1 + sign * lam * (1 - r0) > 0 else -math.inf, math.log1p(-sign * lam * r0)
        if up == -math.inf:
            continue
        out.append(dn / (dn - up))
    return min(out) if sign > 0 else max(out)


print(f'   lower test {turning(g.LAM_L, g.A, 1):.8f}, upper test {turning(g.LAM_U, g.U, -1):.8f}')
k = min(x for x in range(2000) if float(g.lo(np.array(2000 - x), np.array(x))) >= g.T)
lp = [math.lgamma(2001) - math.lgamma(x + 1) - math.lgamma(2001 - x) + x * math.log(.08) + (2000 - x) * math.log(.92) for x in range(k, 2001)]
print(f'   2,000 displays: FAIL from {k} wrong; probability at a true 0.08: {sum(math.exp(v) for v in lp):.4f}')

print('\n7. Selection through missing tests in the generator (Z-daily60-mnar): state part by quadrature')
x, w = np.polynomial.hermite_e.hermegauss(80)
w = w / w.sum()
V = .3 + .7 / 4  # Var of the mean of the four domain states = Cov(one domain, mean)


def miss(shift):
    m = num = 0.0
    for we, pw in ((0, 5 / 7), (1, 2 / 7)):
        xt = .5 * (we - 2 / 7) + x[:, None] - shift / 30
        e = x[None, :] * V ** .5
        p = 1 / (1 + np.exp(-(-1.2 + .7 * xt - .6 * e)))
        W = pw * w[:, None] * w[None, :]
        m += (W * p).sum()
        num += (W * e * (1 - p)).sum()
    return m, num / (1 - m)


m0, e0 = miss(0)
m1, e1 = miss(60)
print(f'   missing without / with the assignment {m0:.4f} / {m1:.4f}; difference in the expected state of observed days {e1 - e0:+.4f}; -s dm V = {.6 * (m1 - m0) * V:+.4f}')
print('   (s = -0.6 is the change in the log-odds of a MISSING test per unit of the state; assigned minus not assigned)')

print('\n8.2. Reliability of the mean of two sessions with error correlation rho_e, r = 0.5: ' + ', '.join(f'{q}: {2 * .5 / (2 * .5 + .5 * (1 + q)):.3f}' for q in (0, .3, .5, 1)))

print('\n7b. The same selection in the records of Check 11 (Z-daily60-mnar, no effect of the assignment): mean estimate over 600 people')
for h, L in enumerate(a.H):
    for nm, k in a.M:
        m = a.D['Z-daily60-mnar'][:, h, :, k].mean(1)
        z = a.D['Z-daily30'][:, h, :, k].mean(1)
        print(f'   day {L} {nm}: {m.mean():+.4f} (SE {m.std(ddof=1) / 600 ** .5:.4f}), four domains averaged; without state-dependent missingness {z.mean():+.4f} (SE {z.std(ddof=1) / 600 ** .5:.4f})')
