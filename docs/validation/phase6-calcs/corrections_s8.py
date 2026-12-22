"""Session 8 corrections: size of the weak-null test when the information depends on the assignments, and the denominator problem.
Numerical integration and complete enumeration; no simulation, no seed. Usage: python3 corrections_s8.py
"""
import numpy as np


def crossing(c, rho, N=2000, steps=2000):
    """P(sup over 1 <= v <= rho of |B_v| / sqrt(v) >= c), B a Brownian motion. X_s = B(e^s) e^(-s/2) is a stationary OU process;
    Crank-Nicolson for its density with absorbing limits at +-c."""
    x = np.linspace(-c, c, N + 1)
    h = x[1] - x[0]
    p = np.exp(-x * x / 2) / np.sqrt(2 * np.pi)
    p[[0, -1]] = 0
    m0 = p.sum() * h
    dt = np.log(rho) / steps
    i = np.arange(1, N)
    # p_t = (x p / 2)_x + p_xx / 2
    lo, di, up = .5 / h ** 2 - x[i - 1] / (4 * h), np.full(N - 1, -1 / h ** 2), .5 / h ** 2 + x[i + 1] / (4 * h)
    a, b, d = -dt / 2 * lo, 1 - dt / 2 * di, -dt / 2 * up
    # Thomas factors, constant in time
    cp, den = np.zeros(N - 1), np.zeros(N - 1)
    den[0] = b[0]
    cp[0] = d[0] / den[0]
    for k in range(1, N - 1):
        den[k] = b[k] - a[k] * cp[k - 1]
        cp[k] = d[k] / den[k]
    A = np.diag(den) + np.diag(a[1:], -1)
    inv = np.linalg.inv(np.eye(N - 1) + np.diag(cp[:-1], 1)) @ np.linalg.inv(A)
    M = inv @ (np.eye(N - 1) + dt / 2 * (np.diag(di) + np.diag(lo[1:], -1) + np.diag(up[:-1], 1)))
    q = p[1:-1]
    # implicit Euler start is not needed: the density is 0 at the limits after the first steps
    q = np.linalg.matrix_power(M, steps) @ q
    return 1 - q.sum() * h - (1 - m0 - 2 * tail(c))


def tail(c):
    from math import erfc
    return .5 * erfc(c / 2 ** .5)


print('A. Largest possible size of the redraw test of "no lag-1 effect on any day" if the information V = sum (h_t r_t)^2 can be moved')
print('   by earlier assignments within a range of the ratio rho = largest / smallest (large-sample limit, attained by the worst case)')
print('   rho          ' + '  '.join(f'{r:>6}' for r in (1.0, 1.1, 1.25, 1.5, 2, 4, 10)))
for lv, c in ((.05, 1.959964), (.01, 2.575829)):
    print(f'   level {lv:<5}  ' + '  '.join(f'{crossing(c, r, 500, 400) if r > 1 else lv:6.4f}' for r in (1.0, 1.1, 1.25, 1.5, 2, 4, 10)))
print('   check: reviewer\'s two-look process has rho 2 and the limits 0.0831 and 0.0177, below the largest values')
walk = np.zeros(8003)
walk[4001] = 1
hit, pos = 0., np.arange(-4001, 4002)
for k in range(1, 4001):
    walk = .5 * (np.roll(walk, 1) + np.roll(walk, -1))
    if k >= 2000:
        o = np.abs(pos) >= 1.959964 * k ** .5
        hit += walk[o].sum()
        walk[o] = 0
print(f'   check: fair-coin walk stopped at any day from 2,000 to 4,000 (rho 2, level 0.05): {hit:.4f}; finer grid for the table value: {crossing(1.959964, 2, 1000, 1000):.4f}')
print('   Linear carryover c on residuals of SD s: relative SD of V over the assignments is about c / (s sqrt(n)):')
print('   ' + ', '.join(f'c/s {q}, n 90: {q / 90 ** .5:.3f}' for q in (.25, .5, 1)))


def bits(n):
    return ((np.arange(2 ** n)[:, None] >> np.arange(n)) & 1).astype(float)


def means(n, mu, dep, lag, tau=1., p1=.6, p0=.9):
    """Exact mean over all assignments and all missingness patterns. Residual r_t = mu + tau h_t. The score of day t is observed with
    probability p1 if a_(t-1-lag) = 1 and p0 if 0 (dep), else with the average. Returns ratio and fixed-denominator estimator."""
    A = bits(n + 1)  # column 0 is an older day
    a = A[:, 1:]
    H = a - .5
    src = a if lag == 0 else A[:, :-1]
    P = np.where(src == 1, p1, p0) if dep else np.full(a.shape, (p1 + p0) / 2)
    X = H * (mu + tau * H)
    # distribution of the number of the other observed days
    full = np.zeros((len(A), n + 1))
    full[:, 0] = 1
    ratio = np.zeros(len(A))
    for t in range(n):
        d = np.zeros((len(A), n))
        d[:, 0] = 1
        for s in range(n):
            if s != t:
                q = P[:, s:s + 1]
                nx = d * (1 - q)
                nx[:, 1:] += d[:, :-1] * q
                d = nx
        ratio += X[:, t] * P[:, t] * (d / np.arange(1, n + 1)).sum(1)
    fixed = (X * P).sum(1) / (n * (p1 + p0) / 2)
    return 4 * ratio.mean(), 4 * fixed.mean()


print('\nB. Missing scores: exact mean of the estimate, true effect 1 on every day, residual level mu (error of the prediction on all days)')
print('   observed with probability 0.6 or 0.9. "ratio" divides by the number of observed days, "fixed" by its expected number')
print('   mechanism                                       n    mu 0: ratio, fixed     mu 1: ratio, fixed    (mu 1: ratio - 1) * n')
for lab, dep, lag in (('independent of the assignments', 0, 0), ('depends on an OLDER assignment (review M2 B)', 1, 1), ('depends on THIS assignment (selection)', 1, 0)):
    for n in (6, 9, 12):
        r0, f0 = means(n, 0., dep, lag)
        r1, f1 = means(n, 1., dep, lag)
        print(f'   {lab:46s} {n:2d}    {r0:.4f}, {f0:.4f}         {r1:.4f}, {f1:.4f}       {(r1 - 1) * n:7.2f}')
print(f'   So the denominator alone adds (p0 - p1) mu / (n pbar) = {.3 / .75:.2f} mu / n: {.3 / .75 / 120:+.4f} mu at 120 planned days')

import estimators_s7 as es

N = 12
ALT = np.where(np.arange(N) % 2, 1., -1.)
SC = {'sharp null': lambda e, A: np.tile(e, (len(A), 1)),
      'effects +-1.5 by day, average 0': lambda e, A: e + 1.5 * ALT * A,
      'effect follows the state, average 0': lambda e, A: e + 1.5 * np.sign(e - np.median(e)) * A,
      'lag-1 zero, carryover 1.5': lambda e, A: e + 1.5 * np.column_stack([np.zeros(len(A)), A[:, :-1]])}
d = np.arange(1, N + 1)
D = es.Design(d, es.cov(d, .8, .8))
A = bits(N)
H = A - .5
L = np.linalg.cholesky(es.cov(d, .8, .8))
rng = np.random.default_rng(11)
paths = [L @ rng.standard_normal(N) for _ in range(160)]
print('\nC. Table B of fwd_bias_s7.out for PRED with the two constant assignments kept (they are defined for PRED). Same 40 random noise paths per row:')
print('   exact over assignments and redraws, Monte Carlo over the paths (standard error in brackets)')
for i, (nm, f) in enumerate(SC.items()):
    q = []
    for e in paths[40 * i:40 * i + 40]:
        S = np.abs((f(e, A) @ D.Fs.T) @ H.T)
        q.append(((S >= np.diag(S)[:, None] * (1 - 1e-12) - 1e-12).mean(1) <= .05).mean())
    print(f'   {nm:38s} {np.mean(q):.5f} ({np.std(q, ddof=1) / 40 ** .5:.5f})')
