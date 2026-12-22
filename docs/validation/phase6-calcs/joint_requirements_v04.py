"""Joint requirements on usefulness and conditional reliability (protocol v0.4 section 8.4). Exact arithmetic, plus the recorded
session 5 rates as inputs; no simulation.

People are the unit. A share w of them has no association in any domain ("null" people). The others have an association in some
domains. Per person and per complete display sequence:
  f0  probability that a null person is shown at least one (necessarily wrong) statement
  D   probability that a non-null person is shown at least one statement
  F   probability that a non-null person is shown at least one wrong statement
  R(w) = (w f0 + (1-w) F) / (w f0 + (1-w) D)       the G5-all ratio (people with a wrong statement / people with a statement)
Usage: python3 joint_requirements_v04.py
"""
import contextlib
import io

import numpy as np

import s5_common as s

with contextlib.redirect_stdout(io.StringIO()):
    import review_s5_checks as r

U = 0.10
SH = (0, .25, .5, .8, .9)


def R(w, f0, D, F):
    return (w * f0 + (1 - w) * F) / (w * f0 + (1 - w) * D)


print('A. Upper limit on f0 for R(w) <= 0.10, by the share w of null people and the display probability D of the others.')
print('   Best case F = 0:  f0 <= u (1-w) D / ((1-u) w)')
print('   w      ' + ''.join(f'D={d:<8}' for d in (.15, .3, .5, .8, 1)))
for w in SH[1:]:
    print(f'   {w:<6} ' + ''.join(f'{U * (1 - w) * d / ((1 - U) * w):<10.4f}' for d in (.15, .3, .5, .8, 1)))
print('   Non-null people have null domains too. With four domains of which two are null, F is about half of f0 or more, so the real')
print('   limits are lower. With F = f0/2:  f0 <= u (1-w) D / ((1-u) w + (1-w)/2)')
for w in SH:
    print(f'   {w:<6} ' + ''.join(f'{U * (1 - w) * d / ((1 - U) * w + (1 - w) / 2):<10.4f}' for d in (.15, .3, .5, .8, 1)))
print('   Largest share w of null people that a rule with f0 = 0.05 and F = 0.025 can serve, by D:')
print('          ' + ''.join(f'D={d:<4} w<={max(0, (U * d - .025) / (U * d - .025 + .9 * .05)):.2f}    ' for d in (.3, .5, .8, 1)))

print('\nB. The passive engine, high-persistence cells, session 5 records (person = dataset, any display over the looks)')
for nm in ('Original (120, 2.948)', 'A (180, 2.948)', 'B (120, 3.10), 60 rows'):
    c, st, mr = r.POL[nm]
    f0 = np.mean([r.events(r.P5[k], c, st, False, mr)[0].mean() for k in r.NULL])
    ev = [r.events(r.P6[k], c, st, True, mr) for k in r.HP]
    F, D = np.mean([e[0].mean() for e in ev]), np.mean([e[1].mean() for e in ev])
    print(f'   {nm:24s} f0 {f0:.4f}, D {D:.4f}, F {F:.4f};  R at w = ' + ', '.join(f'{w}: {R(w, f0, D, F):.3f}' for w in SH))
    need = U * D
    print(f'      even without null people (w = 0) the limit asks F <= {need:.4f}: {"met" if F <= need else "not met"}')

print('\nC. A tighter boundary on the same records (c varies, first look 180, all eight mixed cells; null cells C02-C08). R(0) is the reference')
print('   composition (every person has two associated and two null domains)')
print('   c      f0      D       F       R(0)    R(0.5)  correct per effect domain')
for c in (2.5, 2.7, 2.948, 3.1, 3.3, 3.5, 3.7, 4.0, 4.5):
    f0 = np.mean([r.events(r.P5[k], c, 2, False)[0].mean() for k in r.NULL])
    ev = [r.events(r.P6[k], c, 2, True) for k in r.EFF]
    F, D = np.mean([e[0].mean() for e in ev]), np.mean([e[1].mean() for e in ev])
    ok = np.mean([e[6].mean() for e in ev])
    print(f'   {c:<6} {f0:.4f}  {D:.4f}  {F:.4f}  {R(0, f0, D, F):.4f}  {R(.5, f0, D, F):.4f}  {ok:.4f}')

print('\nD. The randomized design under the same metric: one pre-specified domain, one analysis, so a non-null person is wrong only by sign.')
print('   R(w) = (w a + (1-w) F) / (w a + (1-w) (power + F)); a = level of the test; F from Check 9 (wrong sign and significant)')
b9, _ = s.load('check9')
N = len(b9)
for cid in ('E0.2-daily30', 'E0.4-daily30', 'E0.2-dailyzero', 'E0.4-dailyzero'):
    d = np.array([b[cid][1] for b in b9], float)[:, 4:].reshape(N, 4, 4)[:, 0]
    for m, k in (('OLS', 0), ('GLS', 2)):
        out = []
        for a in (.05, .01):
            sig = d[:, k + 1] <= a
            F, P = (sig & (d[:, k] > 0)).mean(), (sig & (d[:, k] < 0)).mean()
            out.append(f'level {a}: power {P:.3f}, ' + ', '.join(f'w {w}: {R(w, a, P + F, F):.3f}' for w in SH[1:]))
        print(f'   {cid:16s} {m} day 120  ' + ';  '.join(out))
print('   Power needed for R(w) <= 0.10 with F = 0: a w (1-u) / (u (1-w))')
for a in (.05, .025, .01, .005):
    print(f'   level {a:<6}' + ', '.join(f'w {w}: {a * w * (1 - U) / (U * (1 - w)):.2f}' for w in SH[1:]))

print('\nE. What the three-zone rule with a = 0.05 and u = 0.10 asks in a large sample. A ratio between a and u is shown to exceed a, so it FAILS;')
lam = float(min(r.g.LAM_L))
star = np.log1p(-lam * r.g.A) / (np.log1p(-lam * r.g.A) - np.log1p(lam * (1 - r.g.A)))
print(f'   with the fixed grid of the lower test every true ratio above {star:.4f} FAILS in an unlimited sample. Upper limit on f0 for R(w) <= 0.05, F = 0:')
print('   w      ' + ''.join(f'D={d:<8}' for d in (.3, .5, .8, 1)))
for w in SH[1:]:
    print(f'   {w:<6} ' + ''.join(f'{.05 * (1 - w) * d / (.95 * w):<10.4f}' for d in (.3, .5, .8, 1)))
f0 = np.mean([r.events(r.P5[k], 2.948, 2, False)[0].mean() for k in r.NULL])
F = np.mean([r.events(r.P6[k], 2.948, 2, True)[0].mean() for k in r.EFF])
for lim in (.10, .05):
    print(f'   candidate A (f0 {f0:.4f}, F {F:.4f}): D needed at w = 0.5 for R <= {lim}: {(f0 * (1 - lim) + F) / lim:.2f}')
for n, p in ((1999, .08), (5000, .08), (1999, .06), (5000, .06), (20000, .06)):
    x = round(n * p)
    e_lo, e_up = float(r.g.lo(np.array(n - x), np.array(x))), float(r.g.up(np.array(n - x), np.array(x)))
    print(f'   {n} displays, observed share {p}: {"FAIL" if e_lo >= r.g.T else "PASS" if e_up >= r.g.T else "INCONCLUSIVE"}')
