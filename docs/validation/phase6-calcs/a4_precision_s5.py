"""Analytic precision of the randomized personal experiment, before any simulation (A4_DESIGN_SPEC_v0.1.md section 4).
Model: coefficient of A_{t-1} in the outcome on (1, log(1+d), d/100, A_{t-1}); 25% of outcomes missing at random; oracle
error covariance = AR(1) state (variance 1, coefficient psi) + session error (1-r)/r. The person's own exposure variation is
ignored (it adds beta^2 to the error variance). Normal approximation, two-sided 0.05, one primary domain.
"""
import math

import numpy as np

import s5_common as s

rng = np.random.default_rng(20261222)


def Phi(x):
    return 0.5 * math.erfc(-x / math.sqrt(2))


def e_floor(m, sd=30.0):
    """E max(0, N(m, sd^2))."""
    return m * Phi(m / sd) + sd * math.exp(-0.5 * (m / sd) ** 2) / math.sqrt(2 * math.pi)


def mean_x(shift):
    """Marginal mean exposure: 45 + 30 x, x = 0.5(weekend - 2/7) + N(0,1), shifted by -shift minutes, floored at 0."""
    return 5 / 7 * e_floor(45 + 15 * (-2 / 7) - shift) + 2 / 7 * e_floor(45 + 15 * (5 / 7) - shift)


base = mean_x(0)
ACH = {'30 min less': base - mean_x(30), '60 min less': base - mean_x(60), 'no video': base}
print(f'Mean exposure without an assignment {base:.2f} min; achieved mean reduction: ' + ', '.join(f'{k} {v:.2f}' for k, v in ACH.items()))


def assign(T, b):
    if b == 1:
        return rng.integers(0, 2, T).astype(float)
    seq = []
    while len(seq) * b < T:
        f = int(rng.integers(0, 2))
        seq += [f, 1 - f]
    return np.repeat(seq, b)[:T].astype(float)


def ses(T, r, psi, b, nsim=300):
    lag = np.abs(np.subtract.outer(np.arange(T), np.arange(T)))
    S = psi ** lag + (1 - r) / r * np.eye(T)
    vo, vg = [], []
    for _ in range(nsim):
        a = assign(T, b)
        d = np.flatnonzero(rng.random(T) >= .25)
        d = d[d >= 1]
        X = np.column_stack([np.ones(len(d)), np.log1p(d), d / 100, a[d - 1]])
        K = S[np.ix_(d, d)]
        G = np.linalg.solve(X.T @ X, X.T)
        vo.append((G @ K @ G.T)[3, 3])
        vg.append(np.linalg.inv(X.T @ np.linalg.solve(K, X))[3, 3])
    return math.sqrt(np.mean(vo)), math.sqrt(np.mean(vg))


def power(delta, se, c=1.96):
    return Phi(delta / se - c) + Phi(-delta / se - c)


print('\nSE of the assignment effect (OLS / GLS) and GLS power for beta 0.20 and 0.40 per 30 min')
print('   T    r   psi  block  | SE OLS  SE GLS | ' + ' | '.join(f'{k}: b0.2 b0.4' for k in ACH))
for T in (60, 120, 180, 360):
    for r in (0.5, 0.8):
        for psi in (0.3, 0.8):
            for b in (1, 3, 7):
                o, g = ses(T, r, psi, b)
                print(f'   {T:3d} {r:4.1f} {psi:4.1f}  {b:4d}   | {o:.3f}   {g:.3f}  | ' + ' | '.join(' '.join(f'{power(be * v / 30, g):.2f}' for be in (.2, .4)) + '      ' for v in ACH.values()))

print('\nSmallest effect per 30 min of achieved change that one primary domain detects with probability 0.80 (GLS), "no video" day, daily assignment')
for T in (60, 120, 180, 360):
    out = []
    for r in (0.5, 0.8):
        for psi in (0.3, 0.8):
            _, g = ses(T, r, psi, 1)
            out.append(f'r {r} psi {psi}: {2.802 * g / ACH["no video"] * 30:.2f}')
    print(f'   day {T}: ' + '; '.join(out))
