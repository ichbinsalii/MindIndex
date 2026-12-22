"""Linear estimators of the lag-1 assignment effect, written once and used by every session 7 calculation. `fwd` is the formula of
tests/helpers/p6/randomizedPrimary.ts; estimators_s7.json holds a common test case for both languages (p6-session7.test.ts).

Rows are the observed days d_1 < ... < d_n; a = assignment of the day before (0/1); Z = trend columns; F = forward filter (unit
lower triangular). P = residual maker of FZ.
  ols   a'Py / a'Pa                 (F = I)
  gls   generalized least squares with covariance K
  fwd   a'PFy / a'PFa               (implemented)
  past  a'PFy / a'Pa                (what a4_estimators_s6.py and measurement_requirements_s6.py computed)
  pred  4 h'F*y / n, h = a - 1/2    (predictable: F* filters with a prior on the trend, nothing is projected out)
Each estimator is returned as a row vector g with estimate = g y for the given assignment.
"""
import math

import numpy as np

# Prior SDs of the trend coefficients (score units) used by `pred`: level, log(1 + day), day / 100. A working choice, fixed in advance.
TREND_SD = (1.0, 0.3, 0.3)


def cov(d, r, psi):
    """State variance 1 plus session error (1 - r) / r."""
    d = np.asarray(d)
    return psi ** np.abs(np.subtract.outer(d, d)).astype(float) + (1 - r) / r * np.eye(len(d))


def trend(d):
    d = np.asarray(d, float)
    return np.column_stack([np.ones(len(d)), np.log1p(d), d / 100])


def unit_filter(K):
    L = np.linalg.cholesky(K)
    return np.diag(np.diag(L)) @ np.linalg.inv(L)


def residual_maker(X):
    q, _ = np.linalg.qr(X)
    return np.eye(len(X)) - q @ q.T


class Design:
    """Everything that does not depend on the assignment, for one set of observed days and one working covariance."""

    def __init__(self, d, K):
        n = len(d)
        Z = trend(d)
        self.n = n
        self.P0 = residual_maker(Z)
        F = unit_filter(K)
        self.F = F
        self.PF = residual_maker(F @ Z) @ F
        self.PZ = residual_maker(F @ Z)
        Ki = np.linalg.inv(K)
        KZ = Ki @ Z
        self.M = Ki - KZ @ np.linalg.solve(Z.T @ KZ, KZ.T)
        self.Fs = unit_filter(K + Z @ np.diag(np.square(TREND_SD)) @ Z.T)

    def rows(self, a):
        a = np.asarray(a, float)
        out = {}
        g = a @ self.P0
        out['ols'] = g / (g @ a)
        g = a @ self.M
        out['gls'] = g / (g @ a)
        g = a @ self.PF
        out['fwd'] = g / (g @ a)
        out['past'] = g / (a @ self.PZ @ a)
        out['pred'] = 4 * (a - .5) @ self.Fs / self.n
        return out


NAMES = ('ols', 'gls', 'fwd', 'past', 'pred')


def Phi(x):
    return 0.5 * math.erfc(-x / math.sqrt(2))


if __name__ == '__main__':
    import json
    import os

    rng = np.random.default_rng(7)
    cases = []
    for T, miss, r, psi in ((12, 0, .8, .8), (60, .25, .5, .3), (120, .25, .8, .8), (120, .4, .9, .95)):
        d = np.flatnonzero(rng.random(T + 1) >= miss)
        d = d[d >= 1]
        a = rng.integers(0, 2, len(d))
        y = np.round(np.sin(d) + .3 * a + .1 * np.log1p(d), 6)
        g = Design(d, cov(d, r, psi)).rows(a)
        cases.append(dict(days=d.tolist(), a=a.tolist(), y=y.tolist(), psi=psi, q=r, ols=float(g['ols'] @ y), fwd=float(g['fwd'] @ y)))
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'estimators_s7.json'), 'w') as f:
        json.dump(cases, f)
        f.write('\n')
