"""Randomized design: three linear estimators of the lag-1 assignment effect with a KNOWN error covariance (exact linear
algebra averaged over random assignments and missing days; no p6 seed, no estimated covariance). A4_DESIGN_SPEC_v0.3.md.

Model for one person: y_t = trend + tau a_{t-1} + c tau a_{t-2} + e_t; e = AR(1) state (variance 1, coefficient psi) + session
error (1-r)/r; daily assignment a ~ Bernoulli(1/2), independent; 25% of outcomes missing at random.

  OLS        regress y on (Z, a).
  GLS        generalized least squares with the true covariance: every day is compared with the days before AND after it.
  PAST       v_t = y_t - (best linear prediction of e_t from earlier outcomes), Z filtered the same way, a NOT filtered:
             regress v on (Z*, a). a_{t-1} is independent of everything observed before it was drawn, so the prediction is a
             baseline covariate and the coefficient of a keeps the lag-1 meaning.
Reported: SD of each estimator; mean multiple of tau that each returns with carryover c = 0.5; power (normal, two-sided 0.05).
Usage: python3 a4_estimators_s6.py
"""
import math

import numpy as np

import s5_common as s

rng = np.random.default_rng(20261223)
REPS = 250


def Phi(x):
    return 0.5 * math.erfc(-x / math.sqrt(2))


def one(T, r, psi, c):
    lag = np.abs(np.subtract.outer(np.arange(T), np.arange(T)))
    S = psi ** lag + (1 - r) / r * np.eye(T)
    out = []
    for _ in range(REPS):
        d = np.flatnonzero(rng.random(T) >= .25)
        d = d[d >= 2]
        a = rng.integers(0, 2, T).astype(float)
        Z = np.column_stack([np.ones(len(d)), np.log1p(d), d / 100])
        a1, a2 = a[d - 1] - .5, a[d - 2] - .5
        K = S[np.ix_(d, d)]
        L = np.linalg.cholesky(K)
        mean = a1 + c * a2  # systematic part per unit tau
        row = []
        X = np.column_stack([Z, a1])
        G = np.linalg.solve(X.T @ X, X.T)[3]
        row += [G @ K @ G, G @ mean]
        Ki = np.linalg.solve(K, X)
        G = np.linalg.solve(X.T @ Ki, Ki.T)[3]
        row += [G @ K @ G, G @ mean]
        # v = F y, F unit lower triangular (innovations): F = diag(L) L^-1.
        F = np.diag(np.diag(L)) @ np.linalg.inv(L)
        X = np.column_stack([F @ Z, a1])
        H = np.linalg.solve(X.T @ X, X.T)[3] @ F
        row += [H @ K @ H, H @ mean]
        out.append(row)
    o = np.array(out)
    # total variance over assignments = mean conditional variance (error part); the carryover part is random too, reported apart
    return o[:, [0, 2, 4]].mean(0) ** .5, o[:, [1, 3, 5]].mean(0), o[:, [1, 3, 5]].std(0, ddof=1) / REPS ** .5, o[:, [1, 3, 5]].std(0, ddof=1)


ACH = {'no video': 45.97, '30 less': 24.78}
print('A. SD of the estimate (OLS / GLS / PAST), and the multiple of tau returned with carryover 0.5 (MCSE in brackets)')
print('   T    r    psi | SD OLS  GLS    PAST   PAST/GLS | carryover 0.5: OLS          GLS          PAST')
SD = {}
for T in (60, 120, 180, 360):
    for r in (.5, .8, .9):
        for psi in (.3, .8):
            if T == 360 and r == .9:
                continue
            sd, m, e, _ = one(T, r, psi, .5)
            SD[T, r, psi] = sd
            print(f'   {T:3d}  {r}  {psi}  | {sd[0]:.3f}   {sd[1]:.3f}  {sd[2]:.3f}  {sd[2] / sd[1]:.2f}     | ' + '  '.join(f'{x:.3f} ({q:.3f})' for x, q in zip(m, e)))


def power(delta, sd, z=1.959964):
    return Phi(delta / sd - z)


print('\nB. Power in the correct direction, one domain, two-sided 0.05: OLS / GLS / PAST')
print('   T    r    psi | no video, beta 0.20     no video, beta 0.40     30 less, beta 0.20      30 less, beta 0.40')
for (T, r, psi), sd in SD.items():
    print(f'   {T:3d}  {r}  {psi}  | ' + '   '.join(' / '.join(f'{power(b * ACH[k] / 30, x):.2f}' for x in sd) + '    ' for k in ACH for b in (.2, .4)))

print('\nC. Against the simulation of Check 9 (day 120, r 0.8, psi 0.8, no video). The simulation estimates the covariance and has the')
print('   person\'s own exposure variation as extra noise')
b9, _ = s.load('check9')
N = len(b9)
for b in (.2, .4):
    d = np.array([x[f'E{b:.1f}-dailyzero'][1] for x in b9], float)[:, 4:].reshape(N, 4, 4)[:, 0]
    sd = SD[120, .8, .8]
    print(f'   beta {b}: SD simulated OLS {d[:, 0].std(ddof=1):.3f}, GLS {d[:, 2].std(ddof=1):.3f}; known covariance {sd[0]:.3f}, {sd[1]:.3f}, PAST {sd[2]:.3f};  power simulated {((d[:, 1] <= .05) & (d[:, 0] < 0)).mean():.2f}, {((d[:, 3] <= .05) & (d[:, 2] < 0)).mean():.2f}; known covariance {power(b * 45.97 / 30, sd[0]):.2f}, {power(b * 45.97 / 30, sd[1]):.2f}, PAST {power(b * 45.97 / 30, sd[2]):.2f}')
g = np.array([x['E0.4-dailyzero-carry50'][1] for x in b9], float)
d = g[:, 4:].reshape(N, 4, 4)[:, 0]
t = -.4 * g[:, 1].mean() / 30
print(f'   carryover 0.5, day 120: simulated multiples OLS {d[:, 0].mean() / t:.3f}, GLS {d[:, 2].mean() / t:.3f}')
