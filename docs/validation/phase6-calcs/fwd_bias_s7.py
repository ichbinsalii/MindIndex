"""Where the finite-sample offset of the randomized estimators comes from, by complete enumeration of all assignments of small
designs (review S6, D3 and M2). Nothing is simulated: potential outcomes are fixed numbers, and every assignment is visited.

Outcome of day t: y_t = m_t + tau_t a_{t-1} + c a_{t-2}; daily fair coin; the first a_{t-2} is averaged over 0 and 1.
Usage: python3 fwd_bias_s7.py
"""
import os
import subprocess
import sys

import numpy as np

import estimators_s7 as es


def bits(n):
    return ((np.arange(2 ** n)[:, None] >> np.arange(n)) & 1).astype(float)


def parts(n, r, psi):
    d = np.arange(1, n + 1)
    K = es.cov(d, r, psi)
    D = es.Design(d, K)
    return d, D


def estimates(n, r, psi, c):
    """Mean over all assignments (not constant) of each estimator, noise-free outcome a_{t-1} + c a_{t-2}."""
    d, D = parts(n, r, psi)
    A = bits(n)
    keep = (A.sum(1) > 0) & (A.sum(1) < n)
    A = A[keep]
    out = {}
    prev = [np.column_stack([np.full(len(A), v), A[:, :-1]]) for v in (0.0, 1.0)]
    Y = [A + c * p for p in prev]
    H = A - .5
    F, PZ, P0 = D.F, D.PZ, D.P0
    mean = lambda num, den: float(np.mean([(num(y) / den).mean() for y in Y]))
    out['OLS'] = mean(lambda y: ((A @ P0) * y).sum(1), ((A @ P0) * A).sum(1))
    PF = PZ @ F
    out['FWD'] = mean(lambda y: ((A @ PF) * y).sum(1), ((A @ PF) * A).sum(1))
    # step 1: centred instrument a - 1/2
    out['FWD centred'] = mean(lambda y: ((H @ PF) * y).sum(1), ((H @ PF) * A).sum(1))
    # step 2: fixed denominator (its expectation), projection kept
    dn = ((H @ PF) * A).sum(1).mean()
    out['fixed denominator'] = float(np.mean([((H @ PF) * y).sum(1).mean() for y in Y]) / dn)
    # step 3: no projection of the trend over the whole period
    out['no projection'] = float(np.mean([((H @ F) * y).sum(1).mean() for y in Y]) / (n / 4))
    out['PRED'] = float(np.mean([4 * ((H @ D.Fs) * y).sum(1).mean() / n for y in Y]))
    return out


N = 12
ALT = np.where(np.arange(N) % 2, 1., -1.)
SCEN = {
    'sharp null': lambda e, A: np.tile(e, (len(A), 1)),
    'effects +-1.5 by day, average 0': lambda e, A: e + 1.5 * ALT * A,
    'effect follows the state, average 0': lambda e, A: e + 1.5 * np.sign(e - np.median(e)) * A,
    'lag-1 zero, carryover 1.5': lambda e, A: e + 1.5 * np.column_stack([np.zeros(len(A)), A[:, :-1]]),
}


def scenario(nm):
    """One row of table B: every assignment is realised once, and tested against all redraws."""
    d, D = parts(N, .8, .8)
    A = bits(N)
    H = A - .5
    L = np.linalg.cholesky(es.cov(d, .8, .8))
    rng = np.random.default_rng(11)
    paths = [L @ rng.standard_normal(N) for _ in range(160)]
    k0 = 40 * list(SCEN).index(nm)
    den = lambda M: np.maximum(np.einsum('ij,jk,ik->i', A, M, A), 1e-9)
    stats = {'OLS': (A, D.P0, den(D.P0)), 'FWD': (A, D.PZ @ D.F, den(D.PZ)), 'PRED': (H, D.Fs, np.ones(len(A))), 'GLS': (A, D.M, den(D.M))}
    const = (A.sum(1) == 0) | (A.sum(1) == N)
    res = {k: [] for k in stats}
    for e in paths[k0:k0 + 40]:
        Y = SCEN[nm](e, A)
        for k, (I, M, dn) in stats.items():
            R = Y @ M.T
            S = np.abs(R @ I.T)  # row: realised assignment, column: redraw
            S /= dn
            S[:, const] = 0
            rej = (S >= np.diag(S)[:, None] * (1 - 1e-12) - 1e-12).mean(1) <= .05
            res[k].append((rej.mean(), (rej & (np.einsum('ij,ij->i', R, I) > 0)).mean()))
    m = {k: np.array(v) for k, v in res.items()}
    print(f'   {nm:38s} ' + '  '.join(f'{v[:, 0].mean():.3f} ({v[:, 0].std(ddof=1) / 40 ** .5:.3f}), {v[:, 1].mean() / v[:, 0].mean():.2f}' for v in m.values()))


if __name__ == '__main__' and len(sys.argv) > 1:
    scenario(sys.argv[1])
elif __name__ == '__main__':
    print('A. Mean estimate over all assignments; true lag-1 effect 1, carryover 0.5, r 0.8, psi 0.8, known working covariance')
    names = None
    for c in (.5, 0):
        print(f'   carryover {c}')
        for n in (8, 10, 12, 14, 16):
            e = estimates(n, .8, .8, c)
            if names is None:
                names = list(e)
            if n == 8:
                print('   n   ' + '  '.join(f'{k:>17s}' for k in e))
            print(f'   {n:2d}  ' + '  '.join(f'{v:17.4f}' for v in e.values()))
    print('   The table leaves out the two constant assignments, for which the ratio estimators do not exist. That alone moves the last two')
    print('   columns away from 1:')
    n = 10
    d, D = parts(n, .8, .8)
    A = bits(n)
    H = A - .5
    Y = [A + .5 * np.column_stack([np.full(len(A), v), A[:, :-1]]) for v in (0., 1.)]
    print(f'   over all {2 ** n} assignments of n = {n}: no projection {np.mean([((H @ D.F) * y).sum(1).mean() for y in Y]) / (n / 4):.12f}, PRED {np.mean([4 * ((H @ D.Fs) * y).sum(1).mean() / n for y in Y]):.12f}')

    print('\nB. Exact rejection rate of the randomization test (all 2^n redraws), n = 12, level 0.05, by complete enumeration.')
    print('   Outcomes: 40 fixed noise paths (seed 11, AR state psi 0.8 + error, r 0.8); effects as named. Mean over the paths of P(reject),')
    print('   its standard error over the paths, and the share of the rejections that point to a positive effect.')
    print('   scenario                               ' + '  '.join(f'{k:>20s}' for k in ('OLS', 'FWD', 'PRED', 'GLS')), flush=True)
    env = dict(os.environ, OPENBLAS_NUM_THREADS='1')
    ps = [subprocess.Popen([sys.executable, __file__, nm], stdout=subprocess.PIPE, text=True, env=env) for nm in SCEN]
    for q in ps:
        sys.stdout.write(q.communicate()[0])
        assert q.returncode == 0
