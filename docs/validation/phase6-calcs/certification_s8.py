"""Certification with the conflict rule of STATISTICAL_CORRECTIONS_S8.md section 4, and what the exact binomial test may be used for (review S7, D4 and 4.2-4.4).
Exact arithmetic and the recorded session 5 and 6 outcomes; no simulation, no seed. Usage: python3 certification_s8.py

States, read after every complete block up to the planned size:
   NEITHER   -> no process has reached its limit                         verdict at the planned size: INCONCLUSIVE
   CERTIFIED -> only the certificate has reached its limit               can still be withdrawn by a later refutation; final at the planned size
   REFUTED   -> the refutation has reached its limit, alone or not       final at once
For the composition w: the certified range is scanned upwards from w = 0 and stops at the first w that is not certified OR is refuted;
the refuted range is scanned downwards from w = 0.99 and stops at the first w that is not refuted. {w: R(w) >= u} is an interval up to 1,
because theta(w) = w E s0 + (1 - w) E s1 with E s0 >= 0. So both scans are fixed sequences of nested hypotheses.
"""
import contextlib
import io
import math

import numpy as np

with contextlib.redirect_stdout(io.StringIO()):
    import certification_s7 as c7
a, r, U, LAM_C, LAM_R, LOG20 = c7.a, c7.r, c7.U, c7.LAM_C, c7.LAM_R, c7.LOG20


def path(X, lam, sign):
    v = np.log1p(sign * np.outer(lam, X)).cumsum(1)
    m = v.max(0)
    return m + np.log(np.exp(v - m).mean(0)) >= LOG20


def verdict(X):
    """State machine for one hypothesis; X holds one value per block, all blocks up to the planned size."""
    if path(X, LAM_R, +1).any():
        return 'REFUTED'
    return 'CERTIFIED' if path(X, LAM_C, -1).any() else 'INCONCLUSIVE'


def bound(nul, asc):
    J = min(len(x[0]) for x in nul + asc)
    k0, k1 = (min(len(x[0]) for x in q) // J for q in (nul, asc))
    red = lambda v, k: v[:J * k].reshape(J, k).mean(1)
    s0 = np.mean([red((1 - U) * S.astype(float), k0) for W, S in nul], 0)
    s1 = np.mean([red(W.astype(float) - U * S, k1) for W, S in asc], 0)
    ws = np.round(np.arange(0, 1, .01), 2)
    v = [verdict(w * s0 + (1 - w) * s1) for w in ws]
    both = sum(path(x, LAM_R, 1).any() and path(x, LAM_C, -1).any() for x in (w * s0 + (1 - w) * s1 for w in ws))
    cert = ref = None
    for w, x in zip(ws, v):
        if x != 'CERTIFIED':
            break
        cert = w
    for w, x in zip(ws[::-1], v[::-1]):
        if x != 'REFUTED':
            break
        ref = w
    return np.mean([S.mean() for W, S in nul]), cert, ref, both


def oc(N, p, u=U):
    """w = 0: probabilities of the three verdicts after N people with a display when a share p of them sees something wrong."""
    g = lambda lam, s: (np.log1p(s * lam * (1 - u))[:, None], np.log1p(-s * lam * u)[:, None])
    (cb, co), (rb, ro) = g(LAM_C, -1), g(LAM_R, +1)
    ev = lambda b, o, k, n: (lambda v: v.max(0) + np.log(np.exp(v - v.max(0)).mean(0)))(b * k + o * (n - k)) >= LOG20
    pr = np.zeros((2, N + 1))  # row 1: certificate reached before
    pr[0, 0] = 1
    ref = wd = 0.0
    for n in range(1, N + 1):
        nx = pr * (1 - p)
        nx[:, 1:] += pr[:, :-1] * p
        pr = nx
        k = np.arange(N + 1)
        h = ev(rb, ro, k, n) & (k <= n)
        ref += pr[:, h].sum()
        wd += pr[1, h].sum()
        pr[:, h] = 0
        h = ev(cb, co, k, n) & (k <= n)
        pr[1, h] += pr[0, h]
        pr[0, h] = 0
    return pr[1].sum(), ref, pr[0].sum(), wd


fmt = lambda v: ' none ' if v is None else f'{v:6.2f}'
if __name__ == '__main__':
    print('A. Verdicts with both processes running (w = 0, u 0.10): people with a display, true share -> CERTIFIED, REFUTED, INCONCLUSIVE, certificate withdrawn')
    for N in (210, 350, 700):
        for p in (.03, .05, .08, .10, .12, .20):
            x = oc(N, p)
            print(f'   {N:4d}  {p:.2f}   {x[0]:.4f}  {x[1]:.4f}  {x[2]:.4f}  {x[3]:.5f}   (certificate alone, as in S7: {c7.certify_curve(N, p)[-1]:.4f})')

    print('\nB. Recorded policies again, with the conflict rule and the downward scan. "both" = values of w at which both processes reach their limit')
    print('   (exploratory; limits, boundaries and rule chosen after these data)')
    print('   policy                          f0      certified up to  refuted from  both')
    for nm, (c, st, mr) in dict(c7.pol).items():
        nul = [r.events(r.P5[k], c, st, False, mr)[:2] for k in r.NULL]
        for lab, cells in (('all', r.EFF), ('matched', r.HP)):
            f0, ce, rf, bo = bound(nul, [r.events(r.P6[k], c, st, True, mr)[:2] for k in cells])
            print(f'   {nm[:22]:22s} {lab:7s} {f0:.4f}   {fmt(ce)}          {fmt(rf)}       {bo}')

    print('\nC. Randomized design by null configuration (Check 11, day 120, level 0.01, primary domain). No null cell matches the assignment "no short video":')
    print('   the two null cells use a daily limit of 30 minutes and a daily limit of 60 minutes with state-dependent missing scores')
    print('   estimator, beta   Z-daily30: f0, certified   Z-daily60-mnar: f0, certified   both: f0, certified, refuted from')
    for nm, k in a.M:
        for b in ('0.2', '0.4'):
            d = a.D[f'E{b}-dailyzero'][:, 1, 0]
            S = d[:, k + 1] <= .01
            asc = [(S & (d[:, k] > 0), S)]
            n1 = lambda c: (lambda s: (s, s))(a.D[c][:, 1, 0, k + 1] <= .01)
            x, y, z = bound([n1('Z-daily30')], asc), bound([n1('Z-daily60-mnar')], asc), bound([n1('Z-daily30'), n1('Z-daily60-mnar')], asc)
            print(f'   {nm} {b}          {x[0]:.4f} {fmt(x[1])}              {y[0]:.4f} {fmt(y[1])}                   {z[0]:.4f} {fmt(z[1])} {fmt(z[2])}')

    print('\nD. Exact binomial test on pooled displays (certify if P(Bin(N, 0.10) <= wrong) <= 0.05), true pooled share exactly 0.10, so every certificate is wrong')
    print('   "fixed": the same number of people in every cell. "drawn": the cell of each person is drawn at random, so the displayed people are')
    print('   independent draws from one mixture and the test is exact given their number')
    print('   people per cell   display prob.   error among displays   P(wrong certificate): fixed    drawn')
    lgam = [math.lgamma(i + 1) for i in range(4001)]
    crit = {}

    def ncrit(N):
        """Largest number of wrong ones that still certifies, -1 if none."""
        if N not in crit:
            s, k = 0.0, -1
            for i in range(N + 1):
                s += math.exp(lgam[N] - lgam[i] - lgam[N - i] + i * math.log(U) + (N - i) * math.log(1 - U))
                if s > .05:
                    break
                k = i
            crit[N] = k
        return crit[N]

    for J, f, e in ((200, (.5, .5), (.10, .10)), (200, (.5, .5), (.0, .20)), (200, (.9, .1), (.0, 1.0)), (100, (.8, .2, .2, .2), (.0, .2333, .2333, .2334)), (400, (.3, .02), (.05, .85))):
        assert abs(sum(x * y for x, y in zip(f, e)) / sum(f) - .10) < 1e-3
        M = J * len(f)

        def conv(cells):
            g = np.zeros((M + 1, M + 1))  # [displayed and right, displayed and wrong]
            g[0, 0] = 1
            t = 0
            for m, pw, pr_ in cells:
                for _ in range(m):
                    t += 1
                    n = g[:t + 1, :t + 1] * (1 - pw - pr_)
                    n[1:] += g[:t, :t + 1] * pr_
                    n[:, 1:] += g[:t + 1, :t] * pw
                    g[:t + 1, :t + 1] = n
            return sum(g[R, W] for W in range(M + 1) for R in range(M + 1 - W) if g[R, W] > 1e-16 and W <= ncrit(R + W))
        fixed = conv([(J, x * y, x * (1 - y)) for x, y in zip(f, e)])
        pw = np.mean([x * y for x, y in zip(f, e)])
        drawn = conv([(M, pw, np.mean(f) - pw)])
        print(f'   {J:4d}   {str(f):22s} {str(e):34s} {fixed:.4f}   {drawn:.4f}')
