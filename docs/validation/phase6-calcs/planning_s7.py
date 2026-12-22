"""Planning figures for the randomized design with exactly the implemented estimators (replaces a4_estimators_s6.py and
measurement_requirements_s6.py A to C, which used another denominator; review S6, D2). Known covariance, exact linear algebra
averaged over random assignments and missing days. No p6 seed, no simulated outcome.

y_t = trend + tau a_{t-1} + c tau a_{t-2} + e_t; e = AR(1) state (variance 1, psi) + session error (1-r)/r; 25% of the days missing.
"pred" subtracts a prediction from earlier outcomes with a fixed prior on the trend and divides by n/4 (estimators_s7.py).
Randomization threshold: z times the SD of the redraw distribution, which also contains the effect itself (tau^2 / n).
Usage: python3 planning_s7.py        (starts one process per section)
"""
import os
import subprocess
import sys

import numpy as np

import estimators_s7 as es

ACH = 45.97  # mean minutes removed by a "no short video" day (a4_precision_s5.out)
Z = {.05: 1.959964, .01: 2.575829}
SHOW = ('ols', 'gls', 'fwd', 'pred')


def draws(T, reps, seed):
    rng = np.random.default_rng([20261225, T, seed])
    for _ in range(reps):
        d = np.flatnonzero(rng.random(T) >= .25)
        d = d[d >= 2]
        yield d, rng.integers(0, 2, T).astype(float)


def evaluate(T, r, psi, reps, seed=0, names=SHOW, work=None):
    """Per estimator: conditional SDs of the error part, mean multiple of tau for the lag-1 and for the lag-2 assignment."""
    sd, m1, m2, n = {k: [] for k in names}, {k: [] for k in names}, {k: [] for k in names}, []
    for d, x in draws(T, reps, seed):
        K = es.cov(d, r, psi)
        D = es.Design(d, K if work is None else es.cov(d, *work))
        g = D.rows(x[d - 1])
        Ks = K + es.trend(d) @ np.diag(np.square(es.TREND_SD)) @ es.trend(d).T
        for k in names:
            v = g[k] @ (Ks if k == 'pred' else K) @ g[k]
            sd[k].append(v ** .5)
            # a - 1/2 for the prediction-based estimator: its constant part belongs to the trend
            m1[k].append(g[k] @ (x[d - 1] - .5 * (k == 'pred')))
            m2[k].append(g[k] @ (x[d - 2] - .5))
        n.append(len(d))
    return {k: (np.array(sd[k]), np.array(m1[k]), np.array(m2[k])) for k in names}, np.mean(n)


def power(sd, m1, n, tau, level):
    """P(significant in the correct direction), averaged over the designs."""
    s = np.sqrt(sd ** 2 + tau ** 2 / n)
    return float(np.mean([es.Phi((tau * m - Z[level] * q) / v) for m, q, v in zip(m1, s, sd)]))


def section_a():
    print('A. Corrected table: total SD (error part), and multiple of the lag-1 effect returned with carryover 0.5 (MCSE). 250 designs')
    print('   T    r    psi | SD ols   gls    fwd    pred  | multiple ols     gls            fwd            pred')
    for T in (60, 120, 180):
        for r in (.5, .8):
            for psi in (.3, .8):
                e, n = evaluate(T, r, psi, 250)
                f = lambda k: e[k][1] + .5 * e[k][2]
                print(f'   {T:3d}  {r}  {psi}  | ' + '  '.join(f'{np.mean(e[k][0] ** 2) ** .5:.3f}' for k in SHOW) + '  | ' + '  '.join(f'{f(k).mean():.3f} ({f(k).std(ddof=1) / 250 ** .5:.4f})' for k in SHOW))


def section_b():
    print('\nB. What a carryover effect alone (lag-1 effect zero) does to the estimate: mean multiple of the lag-2 effect, r 0.8')
    for T in (60, 120):
        for psi in (.3, .8):
            e, n = evaluate(T, .8, psi, 250, 1)
            print(f'   T {T}, psi {psi}: ' + ', '.join(f'{k} {e[k][2].mean():+.3f} ({e[k][2].std(ddof=1) / 250 ** .5:.3f})' for k in SHOW))


def section_c():
    print('\nC. Power in the correct direction, "no short video", one domain, by r (known covariance). First 0.05, then 0.01')
    RS = (.3, .4, .5, .6, .7, .8, .9)
    print('   T    psi  beta estimator | ' + '  '.join(f'r={r}      ' for r in RS))
    P = {}
    for T in (120, 180):
        for psi in (.3, .8):
            E = {r: evaluate(T, r, psi, 60, 2, ('ols', 'fwd', 'pred')) for r in RS}
            for b in (.2, .4):
                for k in ('ols', 'fwd', 'pred'):
                    for r in RS:
                        for a in Z:
                            P[T, psi, b, k, r, a] = power(E[r][0][k][0], E[r][0][k][1], E[r][1], b * ACH / 30, a)
                    print(f'   {T}  {psi}  {b}  {k:4s}      | ' + '  '.join(f'{P[T, psi, b, k, r, .05]:.2f} {P[T, psi, b, k, r, .01]:.2f}   ' for r in RS))
    print('   Against the simulation with estimated covariance (Check 11, T 120, r 0.8, psi 0.8): beta 0.40 ols 0.735 / 0.515, fwd 0.805 / 0.618;')
    print('   beta 0.20 ols 0.283 / 0.128, fwd 0.360 / 0.157. The planning figures ignore exposure noise and clipping.')


def section_d():
    print('\nD. The filter of "pred" may use wrong working values: the estimate stays unbiased, only the SD changes. T 120, SD by truth')
    print('   truth r, psi | own values   fixed (0.8, 0.8)   fixed (0.5, 0.8)   ols')
    for r in (.3, .5, .8):
        for psi in (.3, .8, .95):
            v = [evaluate(120, r, psi, 60, 3, ('pred',), w)[0]['pred'][0] for w in (None, (.8, .8), (.5, .8))]
            o = evaluate(120, r, psi, 60, 3, ('ols',))[0]['ols'][0]
            print(f'   {r}, {psi:4}    | ' + '         '.join(f'{np.mean(x ** 2) ** .5:.3f}' for x in v + [o]))


def section_e():
    print('\nE. Could the interval defect of session 6 have touched the records of Check 11? It needs a redraw with |w_b| >= w.')
    print('   Largest |w_b| / w over 200 random designs x 999 redraws:')
    for T in (60, 120):
        for work in ((1e-9, 0.0), (.5, .3), (.8, .8), (.95, .95)):
            rng = np.random.default_rng([5, T])
            top = 0
            for d, x in draws(T, 200, 4):
                D = es.Design(d, es.cov(d, *work))
                X = rng.integers(0, 2, (999, T)).astype(float)[:, d - 1]
                a = x[d - 1]
                pa = D.PF @ a
                den = lambda v: np.einsum('ij,jk,ik->i', v, D.PZ, v)
                w = (a @ pa) / den(a[None])[0]
                top = max(top, np.max(np.abs(X @ pa / den(X))) / w)
            print(f'   T {T}, working r {work[0]:.2g}, psi {work[1]}: {top:.2f}')


def section_f():
    print('\nF. The same precision in units that can be observed: SD of the estimate divided by the within-person SD of the daily score')
    print('   (state + error, after trend and practice). T 120')
    print('   r    psi | ols     fwd     pred')
    for r in (.3, .5, .8):
        for psi in (.3, .8, .95):
            e, n = evaluate(120, r, psi, 60, 3, ('ols', 'fwd', 'pred'))
            print(f'   {r}  {psi:4} | ' + '   '.join(f'{(np.mean(e[k][0] ** 2) * r) ** .5:.3f}' for k in e))
    print('   Smallest effect, in SDs of the daily score, with OLS and r 0.5, psi 0.3 (close to 2 / sqrt(observed days)):')
    print('   planned days | 80% power at 0.05   80% power at 0.01   chance 0.36 at 0.01')
    for T in (60, 90, 120, 180, 240):
        e, n = evaluate(T, .5, .3, 60, 5, ('ols',))
        grid = np.arange(.1, 2, .01)
        pw = {a: np.array([power(e['ols'][0], e['ols'][1], n, x * 2 ** .5, a) for x in grid]) for a in Z}
        print(f'   {T:4d}         | {grid[np.argmax(pw[.05] >= .8)]:.2f}                {grid[np.argmax(pw[.01] >= .8)]:.2f}                {grid[np.argmax(pw[.01] >= .36)]:.2f}')


def section_h():
    print('\nH. An effect of the assignment on the score of the SAME day (test taken after the assignment is known), lag-1 effect zero: mean')
    print('   multiple of the same-day effect that is added to the estimate, T 120 (MCSE). "fixed" = working values r 0.5, psi 0.8')
    for r in (.5, .8):
        for psi in (.3, .8):
            out = {k: [] for k in SHOW + ('fixed',)}
            for d, x in draws(120, 250, 6):
                g = es.Design(d, es.cov(d, r, psi)).rows(x[d - 1])
                g['fixed'] = es.Design(d, es.cov(d, .5, .8)).rows(x[d - 1])['pred']
                for k in out:
                    out[k].append(g[k] @ (x[d] - .5))
            print(f'   r {r}, psi {psi}: ' + ', '.join(f'{k} {np.mean(v):+.3f} ({np.std(v, ddof=1) / 250 ** .5:.3f})' for k, v in out.items()))


def section_g():
    print('\nG. A second session on the same day (mean of both) or a more reliable session: factor by which the needed days fall, T 120')
    print('   from r, psi | mean of two sessions, error correlation 0 / 0.3 / 0.5: OLS and (pred)   | r raised to 0.8: OLS (pred)')
    for r in (.5, .7):
        for psi in (.3, .8):
            base = evaluate(120, r, psi, 60, 3, ('ols', 'pred'))[0]
            f = lambda q: [np.mean(base[k][0] ** 2) / np.mean(v[k][0] ** 2) for v in [evaluate(120, q, psi, 60, 3, ('ols', 'pred'))[0]] for k in ('ols', 'pred')]
            two = [f(2 * r / (2 * r + (1 - r) * (1 + e))) for e in (0, .3, .5)]
            up = f(.8)
            print(f'   {r}, {psi}    | ' + '   '.join(f'{x:.2f} ({y:.2f})' for x, y in two) + f'                               | {up[0]:.2f} ({up[1]:.2f})')


if __name__ == '__main__':
    if len(sys.argv) > 1:
        globals()[f'section_{sys.argv[1]}']()
    else:
        env = dict(os.environ, OPENBLAS_NUM_THREADS='1')
        ps = [subprocess.Popen([sys.executable, __file__, s], stdout=subprocess.PIPE, text=True, env=env) for s in 'abcdefgh']
        texts = [p.communicate()[0] for p in ps]
        assert all(p.returncode == 0 for p in ps)
        sys.stdout.write(''.join(texts))
