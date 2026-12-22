"""What the two inference layers need from the measurement layer (docs/phase6/06_MEASUREMENT_STRATEGY.md). Exact linear algebra
averaged over random assignments and missing days, and closed formulas. No p6 seed, no user data.

r = Var(daily state) / (Var(daily state) + error variance of one day's score), within one person after the trend, state variance 1.
Usage: python3 measurement_requirements_s6.py
"""
import math

import numpy as np

rng = np.random.default_rng(20261224)
ACH = 45.97  # mean minutes removed by a "no short video" day (a4_precision_s5.out)


def Phi(x):
    return 0.5 * math.erfc(-x / math.sqrt(2))


def sd(T, r, psi, reps=120, missing=.25):
    """SD of the forward-filtered estimate (known covariance), daily fair coin."""
    lag = np.abs(np.subtract.outer(np.arange(T), np.arange(T)))
    S = psi ** lag + (1 - r) / r * np.eye(T)
    v = []
    for _ in range(reps):
        d = np.flatnonzero(rng.random(T) >= missing)
        d = d[d >= 1]
        K = S[np.ix_(d, d)]
        L = np.linalg.cholesky(K)
        dg = np.diag(L) ** 2  # innovation variances: F K F' is diagonal
        F = np.diag(np.diag(L)) @ np.linalg.inv(L)
        a = rng.integers(0, 2, T).astype(float)[d - 1]
        X = np.column_stack([F @ np.column_stack([np.ones(len(d)), np.log1p(d), d / 100]), a])
        h = np.linalg.solve(X.T @ X, X.T)[3]
        v.append((h * h * dg).sum())
    return math.sqrt(np.mean(v))


RS = (.3, .4, .5, .6, .7, .8, .9)
print('A. Power of the randomized design ("no short video", one primary domain, two-sided 0.05, forward-filtered estimate) by r')
print('   T    psi  beta | ' + '  '.join(f'r={r}' for r in RS))
SD = {}
for T in (60, 120, 180):
    for psi in (.3, .8):
        for r in RS:
            SD[T, psi, r] = sd(T, r, psi)
        for b in (.2, .4):
            print(f'   {T:3d}  {psi}  {b}  | ' + '  '.join(f'{Phi(b * ACH / 30 / SD[T, psi, r] - 1.96):.2f} ' for r in RS))

print('\nB. Days needed for the same precision as r = 0.8, relative to r = 0.8 (variance ratio at day 120)')
for psi in (.3, .8):
    print(f'   psi {psi}: ' + ', '.join(f'r {r}: x{(SD[120, psi, r] / SD[120, psi, .8]) ** 2:.2f}' for r in RS))

print('\nC. A second session on the same day. If the errors of the two sessions are independent, the mean of both has r2 = 2r/(1+r).')
print('   Factor by which the needed number of days falls:')
for psi in (.3, .8):
    print(f'   psi {psi}: ' + ', '.join(f'r {r} -> {2 * r / (1 + r):.2f}: /{(SD[120, psi, r] / sd(120, 2 * r / (1 + r), psi)) ** 2:.2f}' for r in (.3, .5, .7, .8)))
print('   A factor below 2 means that a second session a day buys less than the same session on another day.')

print('\nD. Precision of r from days with two sessions (one-way variance components, two replicates per day, person means removed):')
print('   SE(r) = (1 - r^2) / sqrt(k), k = replicate days minus persons (normal errors, large k)')
print('   k      ' + ''.join(f'r={r:<7}' for r in (.3, .5, .7, .8)))
for k in (30, 60, 120, 250, 500):
    print(f'   {k:<6} ' + ''.join(f'{(1 - r * r) / math.sqrt(k):<9.3f}' for r in (.3, .5, .7, .8)))
print('   k needed for a 95% half-width of 0.10: ' + ', '.join(f'r {r}: {math.ceil(((1 - r * r) * 1.96 / .1) ** 2)}' for r in (.3, .5, .7, .8)))
print('   Autocorrelation of the daily state does not affect the within-day part. It lowers the effective k of the between-day part, so these')
print('   are lower limits.')
