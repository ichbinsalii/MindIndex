"""What repeated daily and same-day sessions can identify, and with how many people (docs/phase6/07_MEASUREMENT_ANALYSIS_SPEC.md).
Large-sample (Fisher information) standard errors; no simulation, no data. Normal errors and equal variances for everybody are assumed.

Score of person i, day d, session k:  y = person + practice b log(1 + sessions so far) + S_d + C_d + e_dk
  S  persistent daily state, AR(1) with psi       variance vS
  C  shared by the sessions of one day, new every day (sleep, setting, or a state that is gone tomorrow)   variance vC
  e  session error                                variance vE
Person mean and practice slope are removed per person (REML information). q = vS / (vS + vC + vE) = the r of the generator.
Usage: python3 measurement_design_s7.py
"""
import math

import numpy as np


def info(days, sess, vS, psi, vC, vE):
    """REML information per person for (vS, psi, vC, vE)."""
    D = np.repeat(days, sess)
    lag = np.abs(np.subtract.outer(D, D)).astype(float)
    same = (lag == 0).astype(float)
    n = len(D)
    R = psi ** lag
    dR = np.where(lag > 0, lag * psi ** np.maximum(lag - 1, 0), 0)
    V = vS * R + vC * same + vE * np.eye(n)
    X = np.column_stack([np.ones(n), np.log1p(np.arange(1, n + 1))])
    Vi = np.linalg.inv(V)
    P = Vi - Vi @ X @ np.linalg.solve(X.T @ Vi @ X, X.T @ Vi)
    G = [P @ M for M in (R, vS * dR, same, np.eye(n))]
    return np.array([[.5 * np.sum(a * b.T) for b in G] for a in G])


def se(I, grad, free):
    """SE of a function with gradient grad for one person; free = estimated parameters, the others are fixed at their value."""
    J = I[np.ix_(free, free)]
    if np.linalg.cond(J) > 1e12:
        return math.inf
    g = np.asarray(grad, float)[free]
    return math.sqrt(g @ np.linalg.solve(J, g))


def grads(vS, vC, vE):
    t = vS + vC + vE
    return {'q': [(vC + vE) / t ** 2, 0, -vS / t ** 2, -vS / t ** 2],
            'icc': [vE / t ** 2, 0, vE / t ** 2, -(vS + vC) / t ** 2],
            'psi': [0, 1, 0, 0]}


ALL, NOC = [0, 1, 2, 3], [0, 1, 3]
need = lambda s, hw: math.inf if math.isinf(s) else (s * 1.96 / hw) ** 2
show = lambda v: '    inf' if math.isinf(v) or v > 99999 else f'{math.ceil(v):7d}'
seq = lambda T: np.arange(1, T + 1)

print('A. One session a day: people needed for a 95% half-width of 0.10 for q and of 0.15 for psi. vC cannot be told from vE and does not')
print('   have to be: only q and psi enter the precision of the daily experiment.')
print('   q    psi | 30 days: q     psi  | 60 days: q     psi  | 90 days: q     psi')
for q in (.3, .5, .7):
    for psi in (.3, .6, .8, .95):
        row = []
        for T in (30, 60, 90):
            I = info(seq(T), np.ones(T, int), q, psi, 0, 1 - q)
            g = grads(q, 0, 1 - q)
            row += [need(se(I, g['q'], NOC), .1), need(se(I, g['psi'], NOC), .15)]
        print(f'   {q}  {psi:4} |  ' + '  |  '.join(f'{show(row[i])} {show(row[i + 1])}' for i in (0, 2, 4)))

print('\nB. Two sessions a day, 20 consecutive days, total variance 1. People needed for +-0.10')
print('   ICC = (vS + vC) / total: agreement of two sessions on one day. q = vS / total. "vC = 0" is the usual replicate analysis.')
print('   vS   vC   psi | ICC     q if vC = 0 is assumed   the value it then claims   q with vC estimated')
for vS, vC in ((.5, 0), (.4, .1), (.25, .25), (.7, 0), (.5, .2)):
    for psi in (.3, .8):
        vE = 1 - vS - vC
        I = info(seq(20), np.full(20, 2), vS, psi, vC, vE)
        g = grads(vS, vC, vE)
        a = need(se(I, g['icc'], ALL), .1)
        b = need(se(info(seq(20), np.full(20, 2), vS + vC, psi, 0, vE), grads(vS + vC, 0, vE)['q'], NOC), .1)
        c = need(se(I, g['q'], ALL), .1)
        print(f'   {vS:4} {vC:4} {psi}  | {show(a)}         {show(b)}                 {vS + vC:.2f} (true {vS:.2f})        {show(c)}')
print('   psi = 0: S and C are the same thing. The information matrix is singular: ' + str(math.isinf(se(info(seq(20), np.full(20, 2), .4, 1e-9, .1, .5), grads(.4, .1, .5)['q'], ALL)) or 'SE of q for one person ' + f'{se(info(seq(20), np.full(20, 2), .4, 1e-3, .1, .5), grads(.4, .1, .5)["q"], ALL):.0f}'))

print('\nC. Raw replicate days against the planning formula SE = (1 - r^2)/sqrt(k): the k that gives the large-sample SE of r (vC = 0)')
print('   people x days    r    psi  | raw replicate days   formula k implied   ratio')
for P, T in ((30, 7), (20, 10), (10, 20)):
    for rr, psi in ((.5, 0.001), (.5, .8), (.7, .8), (.5, .95)):
        s = se(info(seq(T), np.full(T, 2), rr, psi, 0, 1 - rr), grads(rr, 0, 1 - rr)['q'], NOC if psi > .01 else [0, 3]) / P ** .5
        k = ((1 - rr * rr) / s) ** 2
        print(f'   {P:3d} x {T:2d}         {rr}  {psi:5}  | {P * T:6d}               {k:6.0f}             {k / (P * T):.2f}')

print('\nD. A daily score and a change are different things: reliability of the difference between two days, r (1 - psi^l) / (r (1 - psi^l) + 1 - r)')
print('   r    psi | next day   7 days   30 days')
for rr in (.5, .7, .8, .9):
    for psi in (.3, .8, .95):
        f = lambda l: rr * (1 - psi ** l) / (rr * (1 - psi ** l) + 1 - rr)
        print(f'   {rr}  {psi:4} | {f(1):.2f}       {f(7):.2f}     {f(30):.2f}')

print('\nE. Mean of two sessions, error correlation rho between them (rho = vC / (vC + vE) if the shared part counts as error):')
for rr in (.3, .5, .7):
    print(f'   r {rr}: ' + ', '.join(f'rho {q}: {2 * rr / (2 * rr + (1 - rr) * (1 + q)):.3f}' for q in (0, .1, .3, .5, 1)))
