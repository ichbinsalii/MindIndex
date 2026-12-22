"""Certification of display reliability against one limit u, and a lower confidence bound for w* (protocol v0.5 section 8.3 and 8.4).
Exact arithmetic plus the recorded session 5 and 6 outcomes; no simulation, no seed.

Per person: S = shown at least one statement, W = shown at least one wrong statement. Null person: score s0 = (1-u) S.
Associated person: score s1 = W - u S. For a share w of null people
   R(w) < u   <=>   theta(w) = w E s0 + (1-w) E s1 < 0.
One balanced block = the same number of datasets from every cell; X = w mean(s0) + (1-w) mean(s1) lies in [-u, 1-u].
   CERTIFIED: product of (1 - lam X), averaged over a fixed grid of lam, reaches 1/0.05 (test of theta(w) >= 0)
   REFUTED:   product of (1 + lam X), averaged, reaches 1/0.05 (test of theta(w) <= 0)
Both products are read after every block, in the order of the dataset index, and count if they reach the limit at any block (Ville's
inequality keeps the error at 0.05). If both are reached the result is REFUTED.
The hypotheses "w >= w*" are nested in w. Testing w = 0, 0.01, ... in order and stopping at the first failure needs no correction.
Usage: python3 certification_s7.py
"""
import contextlib
import io
import math

import numpy as np

with contextlib.redirect_stdout(io.StringIO()):
    import aggregate_s6_check11 as a
    import joint_requirements_v04 as j
r = j.r
U = .10
LAM_C = np.array([.05, .1, .2, .4, .6, .8, 1.0])   # certify: below 1/(1-u)
LAM_R = np.array([.2, .5, 1, 2, 4, 6, 9.])         # refute: below 1/u
LOG20 = math.log(20)


def evidence(X, lam, sign):
    """Largest log evidence over all blocks."""
    v = np.log1p(sign * np.outer(lam, X)).cumsum(1)
    m = v.max(0)
    return float((m + np.log(np.exp(v - m).mean(0))).max())


def bin_logp(n, p):
    k = np.arange(n + 1)
    lg = np.array([math.lgamma(x + 1) for x in range(n + 1)])
    return lg[n] - lg - lg[::-1] + k * math.log(p) + (n - k) * math.log(1 - p)


def certify_curve(N, p, u=U, lam=LAM_C):
    """w = 0: chance that the certificate has been given after 1 .. N people with a display, if a share p sees something wrong."""
    bad, ok = np.log1p(-lam * (1 - u))[:, None], np.log1p(lam * u)[:, None]
    pr = np.zeros(N + 1)
    pr[0] = 1
    out, done = np.zeros(N + 1), 0.0
    for n in range(1, N + 1):
        pr[1:n + 1] = pr[1:n + 1] * (1 - p) + pr[:n] * p
        pr[0] *= 1 - p
        k = np.arange(min(n, int(u * n) + 1) + 1)
        v = bad * k + ok * (n - k)
        m = v.max(0)
        hit = m + np.log(np.exp(v - m).mean(0)) >= LOG20
        done += pr[k][hit].sum()
        pr[k[hit]] = 0
        out[n] = done
    return out


def binom_prob(n, p, u=U):
    """The same with the exact binomial test of fixed size n."""
    lp = np.exp(bin_logp(n, u)).cumsum()
    c = np.flatnonzero(lp <= .05)
    return float(np.exp(bin_logp(n, p))[:len(c)].sum())


print('A. People with a display that are needed to certify "at most 10% see something wrong" (w = 0, error 0.05)')
print('   true share   betting: power 0.8, 0.9     exact binomial, fixed n: 0.8, 0.9')
for p in (.02, .03, .05, .06, .08):
    c = certify_curve(4000, p)
    out = [str(int(np.argmax(c >= t))) if c[-1] >= t else '> 4000' for t in (.8, .9)]
    for t in (.8, .9):
        n = next((n for n in range(20, 4001, 10) if binom_prob(n, p) >= t and binom_prob(n + 10, p) >= t), None)
        out.append(str(n) if n else '> 4000')
    print(f'   {p:.2f}         {out[0]:>7s} {out[1]:>7s}              {out[2]:>7s} {out[3]:>7s}')
print('   Chance of a certificate if the true share is exactly 0.10 (limit 0.05): ' + (lambda c: ', '.join(f'after {n}: {c[n]:.4f}' for n in (200, 500, 1000, 2000)))(certify_curve(2000, .10)))
lamT = [math.log1p(U * x) / (math.log1p(U * x) - math.log1p(-(1 - U) * x)) for x in LAM_C]
print(f'   Largest true share that is certified in an unlimited sample with this grid: {max(lamT):.4f} (u = 0.10; the grid of v0.3 stops at 0.0784)')
print('   With the promise "at most 5%" (u = 0.05), true share 0.03: ' + (lambda c: ', '.join(f'power {t}: {int(np.argmax(c >= t))}' for t in (.8, .9)))(certify_curve(3000, .03, .05)))


def wstar(f0, D, F):
    g = U * D - F
    return g / (g + (1 - U) * f0) if g > 0 else None


def bound(nul, asc):
    """nul, asc: lists of (W, S) per cell. Returns plug-in values, certified w, refuted w."""
    J = min(len(x[0]) for x in nul + asc)
    k0, k1 = (min(len(x[0]) for x in q) // J for q in (nul, asc))
    red = lambda v, k: v[:J * k].reshape(J, k).mean(1)
    s0 = np.mean([red((1 - U) * S.astype(float), k0) for W, S in nul], 0)
    s1 = np.mean([red(W.astype(float) - U * S, k1) for W, S in asc], 0)
    f0, D, F = np.mean([S.mean() for W, S in nul]), np.mean([S.mean() for W, S in asc]), np.mean([W.mean() for W, S in asc])
    ws = np.arange(0, 1, .01)
    cert = None
    for w in ws:
        if evidence(w * s0 + (1 - w) * s1, LAM_C, -1) < LOG20:
            break
        cert = w
    refuted = [w for w in ws if evidence(w * s0 + (1 - w) * s1, LAM_R, +1) >= LOG20]
    # normal-theory lower bound for comparison
    z = [w for w in ws if (lambda x: x.mean() + 1.645 * x.std(ddof=1) / J ** .5)(w * s0 + (1 - w) * s1) < 0]
    return J, f0, D, F, wstar(f0, D, F), cert, min(refuted) if refuted else None, max(z) if z else None


fmt = lambda v: ' none ' if v is None else f'{v:6.3f}'
print('\nB. Recorded policies (exploratory, limits and boundaries chosen after these data; no correction for looking at several rows)')
print('   null cells C02-C08; associated: all eight mixed cells, then only the four with the same persistence as the null cells')
print('   policy                        blocks  f0      D       F       w* plug-in  certified up to  refuted from  (normal lower bound)')
pol = dict(r.POL)
pol['first look 180, c 3.5'] = (3.5, 2, 0)
pol['first look 180, c 4.0'] = (4.0, 2, 0)
pol['first look 180, c 4.5'] = (4.5, 2, 0)
for nm, (c, st, mr) in pol.items():
    nul = [r.events(r.P5[k], c, st, False, mr)[:2] for k in r.NULL]
    for lab, cells in (('all', r.EFF), ('matched', r.HP)):
        J, f0, D, F, ws, ce, rf, z = bound(nul, [r.events(r.P6[k], c, st, True, mr)[:2] for k in cells])
        print(f'   {nm[:22]:22s} {lab:7s} {J:5d}  {f0:.4f}  {D:.4f}  {F:.4f}  {fmt(ws)}      {fmt(ce)}           {fmt(rf)}        {fmt(z)}')

print('\nC. Randomized design, Check 11 records, day 120, primary domain, "no short video". f0 measured in the two null configurations')
print('   estimator, level, beta        f0      D       F       w* plug-in  certified up to  refuted from  (normal lower bound)')
for nm, k in a.M:
    for lev in (.05, .01):
        nul = [(lambda s: (s, s))(a.D[c][:, 1, 0, k + 1] <= lev) for c in ('Z-daily30', 'Z-daily60-mnar')]
        for b in ('0.2', '0.4'):
            d = a.D[f'E{b}-dailyzero'][:, 1, 0]
            S = d[:, k + 1] <= lev
            J, f0, D, F, ws, ce, rf, z = bound(nul, [(S & (d[:, k] > 0), S)])
            print(f'   {nm} {lev:<5} beta {b}             {f0:.4f}  {D:.4f}  {F:.4f}  {fmt(ws)}      {fmt(ce)}           {fmt(rf)}        {fmt(z)}')
print('   f0 over all four domains of both null configurations: ' + ', '.join(f'{nm} level {lev}: {np.mean([a.D[c][:, 1, :, k + 1] <= lev for c in ("Z-daily30", "Z-daily60-mnar")]):.4f}' for nm, k in a.M for lev in (.05, .01)) + ' (4,800 tests, 1,200 people)')

print('\nD. Display probability D that associated people need so that R(w) = 0.10, no wrong signs: D = w (1-u) f0 / (u (1-w))')
for f0 in (.05, .01, .005):
    print(f'   f0 {f0:<6}' + ', '.join(f'w {w}: {w * (1 - U) * f0 / (U * (1 - w)):.2f}' for w in (.5, .75, .8, .9)))
