"""Session 9: independent check of the six corrections D1 to D6 of review S8 and the small calculations that the measurement protocol and the
reporting architecture need. Exact enumeration, numerical integration and closed formulas; no random numbers, no seed, no data from people.
Asserts: the reviewer's counterexample (section C) and the reviewer's quantiles (section D) are kept as regression examples.
True rates and response-time distributions are ILLUSTRATIVE. MindIndex has measured none of them. Usage: python3 corrections_s9.py
"""
import math
from fractions import Fraction as Fr
from itertools import product
from statistics import NormalDist

import numpy as np

ND = NormalDist()
inv, cdf, pdf = ND.inv_cdf, ND.cdf, ND.pdf
Z95, Z80, Z995 = inv(.975), inv(.8), inv(.995)

# ---------------------------------------------------------------- A
print('A. D1: effect in SDs of one daily score = d_z x SD(difference) / sigma')
print('   var(difference) / sigma^2 = 2 (1 - rho) + h^2 + 2 k h sqrt(2 (1 - rho)): rho = correlation of the two residuals, h = SD of the individual')
print('   effects / sigma, k = correlation of the individual effect with the residual difference')
print('   d_z 0.23:   rho      homogeneous   h 0.5, k 0   h 1, k 0   h 0.5, k -0.5   h 1, k -0.5')
f = lambda rho, h, k: .23 * math.sqrt(2 * (1 - rho) + h * h + 2 * k * h * math.sqrt(2 * (1 - rho)))
for rho in (0, .25, .5, .8):
    print(f'             {rho:5.2f}        {f(rho, 0, 0):.3f}         {f(rho, .5, 0):.3f}       {f(rho, 1, 0):.3f}         {f(rho, .5, -.5):.3f}          {f(rho, 1, -.5):.3f}')
print('   So sqrt(2) x d_z = 0.325 is neither a lower nor an upper bound. It is the value for rho = 0 and equal effects.')

print('\nB. Castelo et al. (2025), sustained attention d-prime, from the printed means, t and n (rounded to 0.01, so the last digit is uncertain)')
n1, n2 = 131, 113
d1, t1, d2, t2 = 2.91 - 2.75, 2.71, 2.81 - 2.85, -.65
se1, se2 = d1 / t1, d2 / t2
sd1, sd2 = se1 * n1 ** .5, se2 * n2 ** .5
sp = math.sqrt(((n1 - 1) * sd1 ** 2 + (n2 - 1) * sd2 ** 2) / (n1 + n2 - 2))
sb = math.sqrt(((n1 - 1) * n1 * .07 ** 2 + (n2 - 1) * n2 * .06 ** 2) / (n1 + n2 - 2))
did, se = d1 - d2, math.hypot(se1, se2)
print(f'   SD of the change: blocked {sd1:.2f}, waiting {sd2:.2f}, pooled {sp:.2f}; SD between people at T1 {sb:.2f}; implied correlation T1 to T2 {1 - sp ** 2 / (2 * sb ** 2):.2f}')
print(f'   before-after in the blocked group {d1:.2f} (d_z {d1 / sd1:.2f}); randomized contrast of the changes {did:.2f}, SE {se:.3f}, about 95%: {did - Z95 * se:.2f} to {did + Z95 * se:.2f}')
print(f'   in SDs of the change: {did / sp:.2f} ({(did - Z95 * se) / sp:.2f} to {(did + Z95 * se) / sp:.2f}); in SDs between people: {did / sb:.2f}')
print('   in SDs of one session, only if effects are equal and the residuals two weeks apart have correlation rho:')
for rho in (0, .25, .5):
    u = sp / math.sqrt(2 * (1 - rho))
    print(f'     rho {rho:.2f}: {did / u:.2f} ({(did - Z95 * se) / u:.2f} to {(did + Z95 * se) / u:.2f})')

# ---------------------------------------------------------------- power
print('\n   Chance to state the correct direction in 120 days, OLS planning scenario (25% missing, known covariance, normal): Phi(d / e x (z + 0.842) - z)')
pw = lambda d, e, z: cdf(d / e * (z + Z80) - z)
print('   true effect   level 0.01 (e 0.78)   level 0.05 (e 0.63)   days for 80%: level 0.01 / 0.05')
for d in (.10, .20, .33, .42, .46, .50, .63, .78):
    print(f'     {d:.2f}            {pw(d, .78, Z995):.3f}                 {pw(d, .63, Z95):.3f}              {120 * (.78 / d) ** 2:6.0f} / {120 * (.63 / d) ** 2:5.0f}')

# ---------------------------------------------------------------- C
print('\nC. D3: probability that a Brownian motion leaves the fixed-level limits at some information time between 1 and rho.')
print('   Second method: u = B_v / sqrt(v) is an Ornstein-Uhlenbeck process in ln v; eigenvalues of its generator on (-c, c), 1,600 cells, Richardson')


def cross(c, rho, m):
    h = 2 * c / m
    u = -c + h * np.arange(1, m)
    # symmetrised generator L = f''/2 - u f'/2 with weight phi: g = f sqrt(phi) gives g''/2 + (1/4 - u^2/8) g
    A = np.diag(-1 / h ** 2 + .25 - u ** 2 / 8) + np.diag(np.full(m - 2, .5 / h ** 2), 1) + np.diag(np.full(m - 2, .5 / h ** 2), -1)
    w, V = np.linalg.eigh(A)
    r = np.exp(-u ** 2 / 4) / (2 * math.pi) ** .25
    a = V.T @ r
    return 1 - h * float((a * a * np.exp(w * math.log(rho))).sum())


print('   rho    level 0.05   level 0.01')
REV = {1.1: (.0844, .0190), 1.25: (.1074, .0255), 1.5: (.1339, .0332), 2.: (.1699, .0441), 4.: (.2448, .0681)}
for rho, rv in REV.items():
    val = []
    for c in (Z95, Z995):
        a, b = cross(c, rho, 800), cross(c, rho, 1600)
        val.append(b + (b - a) / 3)
    assert all(abs(x - y) < 3e-4 for x, y in zip(val, rv)), (rho, val)
    print(f'   {rho:.2f}    {val[0]:.4f}       {val[1]:.4f}')
print('   All ten values agree with the reviewer (tolerance 0.0003).')

print('\n   The reviewer\'s 17-observation example, exact counts over all assignments (sums compared after rounding to 10 decimals)')


def tail(groups):
    """groups: [(number of signs, magnitude^2)]. Number of assignments for every combination of sign sums."""
    law = {}
    for ks in product(*[range(n + 1) for n, _ in groups]):
        w = 1
        for (n, _), k in zip(groups, ks):
            w *= math.comb(n, k)
        law[tuple(2 * k - n for (n, _), k in zip(groups, ks))] = w
    return law


def absval(j, groups):
    return round(abs(sum(x * math.sqrt(m) for x, (_, m) in zip(j, groups))), 10)


out = {}
for lab, groups, first in (('first two signs agree', [(2, Fr(1)), (9, Fr(4, 9))], (2, -2)), ('first two signs differ', [(2, Fr(1)), (15, Fr(4, 15))], (0,))):
    law = tail(groups)
    N = sum(law.values())
    V = sum(n * m for n, m in groups)
    p = {}
    for j in law:
        p[j] = Fr(sum(w for i, w in law.items() if absval(i, groups) >= absval(j, groups)), N)
    rej = [j for j in law if p[j] <= Fr(1, 20)]
    un = Fr(sum(law[j] for j in rej), N)
    given = Fr(sum(law[j] for j in rej if j[0] in first), sum(law[j] for j in law if j[0] in first))
    out[lab] = given
    print(f'     {lab:23s}: V = {V}, size over all redraws {float(un):.4f}, rejection given this history {given * 2 ** groups[1][0]}/{2 ** groups[1][0]} = {float(given):.8f}')
    assert V == 6
assert out['first two signs agree'] == Fr(46, 512) and out['first two signs differ'] == Fr(1152, 32768)
tot = (out['first two signs agree'] + out['first two signs differ']) / 2
assert tot == Fr(1, 16)
print(f'     together {float(tot):.4f} at level 0.05 although V is 6 on every path. Largest single step: 1 / 6 = {1 / 6:.2f} of V (first history)')

print('   The same example with every observation split into m smaller ones (|sum of the first 2m| above its median rule instead of "agree"): the excess goes away')
for m in (1, 4, 16, 64):
    a = 1 / m ** .5
    n0, n9, n15 = 2 * m, 9 * m, 15 * m
    lf = [math.lgamma(k + 1) for k in range(n15 + 1)]
    bin_ = lambda n: np.array([math.exp(lf[n] - lf[k] - lf[n - k] - n * math.log(2)) for k in range(n + 1)])
    s0, w0 = a * (2 * np.arange(n0 + 1) - n0), bin_(n0)
    big = np.abs(s0) > 1
    size = 0
    for nn, b, mask in ((n9, 2 / 3, big), (n15, 2 / 15 ** .5, ~big)):
        s1, w1 = a * b * (2 * np.arange(nn + 1) - nn), bin_(nn)
        S = np.round(np.abs(s0[:, None] + s1[None, :]), 9)
        W = w0[:, None] * w1[None, :]
        o = np.argsort(-S, axis=None)
        sv, wv = S.ravel()[o], W.ravel()[o]
        cw = np.cumsum(wv)
        ends = np.flatnonzero(np.append(np.diff(sv) != 0, True))
        ok = ends[cw[ends] <= .05 + 1e-12]
        crit = sv[ok[-1]] if len(ok) else np.inf
        size += (W * (S >= crit) * mask[:, None]).sum()
    print(f'     m {m:3d}: size {size:.4f}   largest step {1 / (6 * m):.3f} of V')

print('\n   Explicit finite-sample version (STATISTICAL_CORRECTIONS_S9 section 3): if no squared step exceeds delta x the smallest V, the size is at most')
print('   P(exit between 1 - e and rho + e of the limit c*) + 2 delta rho / (3 e^2), c* = Phi^-1(1 - (0.05 + 1.12 sqrt(delta)) / 2) sqrt((1 - 2 e) / (1 - e)). Best e, rho = 1:')
for dl in (1e-2, 1e-3, 1e-4, 1e-6, 1e-8):
    best = 1.
    for e in np.geomspace(1e-3, .4, 25):
        c = inv(1 - min(.05 + 1.12 * dl ** .5, .999) / 2) * math.sqrt((1 - 2 * e) / (1 - e))
        if c > .05:
            best = min(best, cross(c, (1 + e) / (1 - e), 200) + 2 * dl / (3 * e * e))
    print(f'     delta {dl:.0e}: {best:.3f}')
print('   So it proves convergence and says nothing useful at 90 or 120 days (there delta is about 0.05 to 0.1).')
print('   Exponential test: sample-size factor against the usual test, 80% power, lambda tuned to the true effect: ' + ', '.join(f'level {a}: {((math.sqrt(2 * math.log(2 / a)) + Z80) / (inv(1 - a / 2) + Z80)) ** 2:.2f}' for a in (.05, .01)))

# ---------------------------------------------------------------- D
print('\nD. D4: two sessions of one unchanged person, exact joint distribution of both log-linear d-prime values (independent trials).')
print('   q95 = smallest x with P(|difference| <= x) >= 0.95. "Local" = the old column: 1.96 sqrt2 SD / slope, in units of the TRUE d-prime')


def law_d(H, F, s, n, icc=0.):
    def b(N, p):
        if icc == 0:
            return np.array([math.comb(N, k) * p ** k * (1 - p) ** (N - k) for k in range(N + 1)])
        c = 1 / icc - 1
        A, B = p * c, (1 - p) * c
        lb = lambda x, y: math.lgamma(x) + math.lgamma(y) - math.lgamma(x + y)
        return np.array([math.comb(N, k) * math.exp(lb(k + A, N - k + B) - lb(A, B)) for k in range(N + 1)])
    zh = np.array([inv((k + .5) / (s + 1)) for k in range(s + 1)])
    zf = np.array([inv((k + .5) / (n + 1)) for k in range(n + 1)])
    v = (zh[:, None] - zf[None, :]).ravel()
    w = (b(s, H)[:, None] * b(n, F)[None, :]).ravel()
    return v, w


def absdiff(l1, l2):
    d = np.round(np.abs(l1[0][:, None] - l2[0][None, :]), 9).ravel()
    w = (l1[1][:, None] * l2[1][None, :]).ravel()
    o = np.argsort(d)
    return d[o], np.cumsum(w[o]), w[o]


def q95(l):
    d, c, _ = absdiff(l, l)
    i = np.flatnonzero(np.append(np.diff(d) != 0, True))
    return float(d[i[np.flatnonzero(c[i] >= .95 - 1e-12)[0]]])




def exceed(l1, l2, x):
    d = np.abs(l1[0][:, None] - l2[0][None, :])
    return float(((l1[1][:, None] * l2[1][None, :]) * (d > x + 1e-6)).sum())


stat = lambda l: (float((l[0] * l[1]).sum()), math.sqrt(float((l[0] ** 2 * l[1]).sum() - (l[0] * l[1]).sum() ** 2)))
shift = lambda H, F, g: (cdf(inv(H) + g / 2), cdf(inv(F) - g / 2))
FORMS = {'attention': [('daily 48/12', 48, 12), ('36/21', 36, 21), ('full 96/24', 96, 24)], '2-back': [('daily 8/18', 8, 18), ('11/15', 11, 15), ('full 15/35', 15, 35)]}
RATES = {'attention': [(.99, .30), (.97, .10), (.99, .10)], '2-back': [(.95, .05), (.85, .10), (.70, .15)]}
CHECK = {('attention', .97, 'daily 48/12'): 1.391, ('attention', .99, 'daily 48/12', .1): 1.346, ('2-back', .85, 'daily 8/18'): 1.599, ('2-back', .95, 'daily 8/18'): 1.445, ('2-back', .70, 'daily 8/18'): 1.599}
print('   task       hit, FA     form          SD    1.96r2 SD   q95    P(> q95)   local (old)  P(> local)  P(no difference)')
for t in FORMS:
    for H, F in RATES[t]:
        for lab, s, n in FORMS[t]:
            l = law_d(H, F, s, n)
            m, sd = stat(l)
            e = .05
            k = (stat(law_d(*shift(H, F, e), s, n))[0] - stat(law_d(*shift(H, F, -e), s, n))[0]) / (2 * e)
            q, loc = q95(l), 1.96 * 2 ** .5 * sd / k
            for key in ((t, H, lab), (t, H, lab, F)):
                if key in CHECK:
                    assert abs(q - CHECK[key]) < 6e-4, (key, q)
            d, c, w = absdiff(l, l)
            print(f'   {t:9s}  {H:.2f}, {F:.2f}  {lab:12s}  {sd:.2f}    {1.96 * 2 ** .5 * sd:.2f}     {q:.3f}  {exceed(l, l, q):.3f}      {loc:.2f}        {exceed(l, l, loc):.5f}     {float(w[d == 0].sum()):.2f}')
print('   The five quantiles of the review are reproduced (tolerance 0.0006), and so is P(> 2.39) = 0.0084% for 0.95 / 0.05.')
l = law_d(.95, .05, 8, 18)
assert abs(exceed(l, l, 2.39) - .000084) < 2e-6

print('\n   Finite changes of the true d-prime, daily forms: mean observed change, and the chance that two sessions differ by more than q95 of "no change"')
print('   task       hit, FA      true change:   -1.5            -1.0            -0.5            +0.5            +1.0')
for t in FORMS:
    lab, s, n = FORMS[t][0]
    for H, F in RATES[t]:
        l = law_d(H, F, s, n)
        q = q95(l)
        cells = []
        for g in (-1.5, -1, -.5, .5, 1):
            l2 = law_d(*shift(H, F, g), s, n)
            cells.append(f'{stat(l2)[0] - stat(l)[0]:+.2f}, {exceed(l, l2, q):4.0%}')
        print(f'   {t:9s}  {H:.2f}, {F:.2f}                ' + '     '.join(cells))
print('   Dependent trials (beta-binomial, correlation 0.05 between trials of one session): SD and q95 of the daily forms')
for t, H, F in (('attention', .97, .10), ('2-back', .85, .10), ('2-back', .95, .05)):
    _, s, n = FORMS[t][0]
    a, b = law_d(H, F, s, n), law_d(H, F, s, n, .05)
    print(f'     {t:9s} {H:.2f}, {F:.2f}: SD {stat(a)[1]:.2f} -> {stat(b)[1]:.2f}, q95 {q95(a):.2f} -> {q95(b):.2f}')

print('\n   My own specification (08 section 6 item 1) estimates the sampling variance of d-prime from the corrected rates of the session.')
print('   Mean of that estimate / true sampling variance (1 would be unbiased):')


def plug(s, n):
    v = lambda k, N: ((k + .5) / (N + 1)) * (1 - (k + .5) / (N + 1)) / (N * pdf(inv((k + .5) / (N + 1))) ** 2)
    return (np.array([v(k, s) for k in range(s + 1)])[:, None] + np.array([v(k, n) for k in range(n + 1)])[None, :]).ravel()


for t in FORMS:
    for lab, s, n in (FORMS[t][0], FORMS[t][2]):
        print(f'     {t:9s} {lab:12s} ' + ', '.join(f'{H:.2f}/{F:.2f}: {float((plug(s, n) * (l := law_d(H, F, s, n))[1]).sum()) / stat(l)[1] ** 2:.2f}' for H, F in RATES[t]))

# ---------------------------------------------------------------- E
print('\nE. Reaction time, 15 independent trials, ex-Gaussian, window 100 to 1,500 ms: two sessions of an unchanged person')
print('   distribution      median: SD, 1.96r2 SD, q95    mean: SD, q95    mean speed (1/s): SD, q95; as ms at the mean     P(lapse > 500 ms) per trial, P(no lapse in 15)')


def exg(mu, sg, tau, h=1.):
    x = np.arange(100 + h / 2, 1500, h)
    P = np.array([cdf((v - mu) / sg - sg / tau) for v in x])
    g = np.exp((mu - x) / tau + sg ** 2 / (2 * tau ** 2)) / tau * P
    return x, g / g.sum()


def q95_grid(p, h):
    ac = np.convolve(p, p[::-1])
    mid = len(p) - 1
    c = ac[mid] + 2 * np.cumsum(np.concatenate(([0.], ac[mid + 1:])))
    i = int(np.argmax(c >= .95))
    return (i - (c[i] - .95) / (c[i] - c[i - 1]) + .5) * h


def summean(p, n):
    N = len(p) * n
    return np.maximum(np.fft.irfft(np.fft.rfft(p, 2 * N) ** n, 2 * N)[:N], 0)


for d in ((250, 25, 30), (270, 30, 60), (290, 40, 100)):
    x, g = exg(*d)
    G = g.cumsum() - g / 2
    med = g * np.exp(math.lgamma(16) - 2 * math.lgamma(8) + 7 * np.log(np.clip(G, 1e-300, 1)) + 7 * np.log(np.clip(1 - G, 1e-300, 1)))
    med /= med.sum()
    sdm = math.sqrt((med * x * x).sum() - (med * x).sum() ** 2)
    mean = (g * x).sum()
    sda = math.sqrt(((g * x * x).sum() - mean ** 2) / 15)
    qa = q95_grid(summean(g, 15), 1 / 15)
    hs = .005
    edges = np.arange(1000 / 1500, 10 + hs, hs)
    sp_, _ = np.histogram(1000 / x, bins=edges, weights=g)
    mid = (edges[1:] + edges[:-1]) / 2
    ms = (g * 1000 / x).sum()
    sds = math.sqrt(((g * (1000 / x) ** 2).sum() - ms ** 2) / 15)
    qs = q95_grid(summean(sp_, 15), hs / 15)
    pl = g[x > 500].sum()
    print(f'   {str(d):15s}   {sdm:4.1f}, {1.96 * 2 ** .5 * sdm:4.1f}, {q95_grid(med, 1.):4.1f} ms       {sda:4.1f}, {qa:4.1f} ms    {sds:.3f}, {qs:.3f}; {qs / ms * 1000 / ms:4.1f} ms                         {pl:.4f}, {(1 - pl) ** 15:.2f}')

print('\nF. Symbol match, 45 s: exact distribution of the number of correct answers, two sessions of an unchanged person')


def counts(T, mean, cv, acc, h=.01):
    k = 1 / cv ** 2
    th = mean / k
    x = np.arange(h / 2, T + h, h)
    g = np.exp((k - 1) * np.log(x) - x / th - math.lgamma(k) - k * math.log(th)) * h
    L, lag = len(x), int(round(.15 / h))
    q = np.zeros(L)
    q[lag:] = g[:L - lag]
    n2 = 2 ** int(math.ceil(math.log2(2 * L)))
    fq = np.fft.rfft(q, n2)
    cur, S = q.copy(), [1.0]
    while S[-1] > 1e-9 and len(S) < 400:
        S.append(cur.sum())
        cur = np.fft.irfft(np.fft.rfft(cur, n2) * fq, n2)[:L]
    S = np.array(S)
    p = S[:-1] - S[1:]
    c = np.zeros(len(p))
    for j, pj in enumerate(p):
        for r in range(j + 1):
            c[r] += pj * math.comb(j, r) * acc ** r * (1 - acc) ** (j - r)
    return c


for mean, cv, acc in ((1.2, .35, .97), (1.6, .40, .95), (2.0, .50, .92)):
    c = counts(45, mean, cv, acc)
    r = np.arange(len(c))
    sd = math.sqrt((c * r * r).sum() - (c * r).sum() ** 2)
    ac = np.convolve(c, c[::-1])
    m0 = len(c) - 1
    cum = ac[m0] + 2 * np.cumsum(np.concatenate(([0.], ac[m0 + 1:])))
    k95 = int(np.argmax(cum >= .95))
    print(f'   {mean:.1f} s, CV {cv:.2f}, accuracy {acc:.2f}: SD {sd / .75:.2f} per min; 1.96r2 SD {1.96 * 2 ** .5 * sd / .75:.1f}; q95 = {k95} answers = {k95 / .75:.1f} per min, P(more) {1 - cum[k95]:.3f}')

# ---------------------------------------------------------------- G
print('\nG. D5: factor of the error in 08 section 6 item 4: 1.96 sqrt2 SD(differences) / (1.96 SD(differences)) = ' + f'{2 ** .5:.4f}; under normal errors the wrong limit is exceeded by {2 * cdf(-1.96 * 2 ** .5):.2%} instead of 5%')

# ---------------------------------------------------------------- H
print('\nH. Averaging. Daily score = persistent part S (share q, correlation psi per day) + rest (independent between days). SDs of one daily score')
print('   q     psi    SE of a 7-day mean around       error (RMSE) if used as "today\'s S":       half-width of the usual range (95%), reference = 14 days, SD known:')
print('                the long-run level   independent     today alone   7-day mean     one day   mean of 7 days   mean of 30 days')


def acov(a, b, q, psi):
    d = np.abs(np.subtract.outer(a, b))
    return q * psi ** d + (1 - q) * (d == 0)


for q, psi in ((0., .5), (.3, .3), (.5, .3), (.5, .6), (.5, .8), (.7, .8), (.5, .95)):
    d7 = np.arange(7)
    v7 = acov(d7, d7, q, psi).mean()
    mse = v7 + q - 2 * q * (psi ** d7.astype(float)).mean()
    hw = []
    ref = np.arange(-60, -46)
    for m in (1, 7, 30):
        w = np.arange(m)
        hw.append(Z95 * math.sqrt(acov(w, w, q, psi).mean() + acov(ref, ref, q, psi).mean() - 2 * acov(w, ref, q, psi).mean()))
    print(f'   {q:.1f}   {psi:.2f}      {v7 ** .5:.2f}               {7 ** -.5:.2f}            {(1 - q) ** .5:.2f}          {mse ** .5:.2f}           {hw[0]:.2f}       {hw[1]:.2f}             {hw[2]:.2f}')

print(f'   If the limit for a 7-day mean is computed as if days were independent (0.91), an unchanged person with q 0.5, psi 0.8 leaves it {2 * cdf(-.91 / 1.58 * Z95):.0%} of the time instead of 5%')

print('\n   One day against a reference of n days with estimated mean and SD (independent normal days): limit in reference SDs for a 5% error, and how often')
print('   an unchanged person falls below "1 SD under the reference" (mean and SD; the app uses median and scaled MAD, which are less precise)')


def tcdf(t, v):
    x = np.linspace(0, abs(t), 4001)
    y = np.exp(math.lgamma((v + 1) / 2) - math.lgamma(v / 2) - .5 * math.log(v * math.pi)) * (1 + x * x / v) ** (-(v + 1) / 2)
    s = float(((y[1:] + y[:-1]) / 2).sum() * (x[1] - x[0]))
    return .5 + math.copysign(s, t)


def tinv(p, v):
    lo, hi = 0., 50.
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if tcdf(mid, v) < p else (lo, mid)
    return lo


for n in (7, 14, 30, 60):
    print(f'     n {n:3d}: +-{tinv(.975, n - 1) * math.sqrt(1 + 1 / n):.2f} SD;  below -1 SD: {tcdf(-1 / math.sqrt(1 + 1 / n), n - 1):.1%} (known reference {cdf(-1):.1%})')
print('   Flags for an unchanged person in 30 days and 4 domains: 5% limits give ' + f'{120 * .05:.0f}, 1% limits {120 * .01:.1f}, one flag a month needs {1 / 120:.2%} per domain and day; the present label (one side, known reference) {120 * cdf(-1):.0f}')

print('\n   Rank against the reference days, no scale and no normality needed. A new day exchangeable with n reference days is below all of them with')
print('   probability at most 1 / (n + 1) (exact without ties): ' + ', '.join(f'n {n}: {1 / (n + 1):.1%}' for n in (7, 14, 30)) + '. If the persistent part stayed at one level during the whole')
print('   reference and is at an unrelated level now (an unfavourable case, not a proven maximum; normal), n = 14:')
x = np.linspace(-12, 12, 24001)
surv = np.array([1 - cdf(v) for v in x]) ** 14
print('     ' + ', '.join(f'q {q:.1f}: {float((np.exp(-x * x / (2 * (1 + q) / (1 - q))) / math.sqrt(2 * math.pi * (1 + q) / (1 - q)) * surv).sum() * (x[1] - x[0])):.0%}' for q in (0, .1, .3, .5)))
print(f'   Composite of four independent domains: SD of the mean z is {4 ** -.5:.1f}, so one typical swing would be 5 index points and not 10')

print('\n   Difference between two single days that error alone exceeds in 5% of the cases, in units of the daily SD, if a share w of the daily variance is error:')
print('     ' + ', '.join(f'w {w:.1f}: {Z95 * math.sqrt(2 * w):.2f}' for w in (.3, .5, .7, 1.)))

# ---------------------------------------------------------------- I
print('\nI. Precision for a reliability study. P people, m replicate pairs each. The error variance differs between people with coefficient of variation c.')
print('   Relative standard error of the pooled SEM (first order): 0.5 sqrt(2 / (P m) + c^2 / P)')
print('   P x m       pairs    c 0      c 0.5    c 1')
for P, m in ((10, 12), (20, 12), (30, 6), (30, 12), (60, 6), (60, 12)):
    print(f'   {P:3d} x {m:2d}    {P * m:4d}     ' + '    '.join(f'{.5 * math.sqrt(2 / (P * m) + c * c / P):5.1%}' for c in (0, .5, 1)))
print('   One person alone, SD of the daily score from n days, daily scores uncorrelated or with q 0.5, psi 0.8 (first order, normal):')
for n in (14, 30, 60, 90):
    d = np.arange(n)
    R = acov(d, d, .5, .8)
    C = np.eye(n) - 1 / n
    e = [math.sqrt(2 * np.trace(C @ M @ C @ M)) / (2 * np.trace(C @ M)) for M in (np.eye(n), R)]
    b = math.sqrt(np.trace(C @ R) / (n - 1))
    print(f'     n {n:3d}: relative SE {e[0]:.0%} / {e[1]:.0%}; the correlated case also reads the SD {1 - b:.0%} too low')

# ---------------------------------------------------------------- J
print('\nJ. Labels of the app and valid trials')
print('   Index label ("today" screen, week screen) at |mean z| >= 1; mean of four domains, known reference, equal correlation r between the domains:')
for r in (0, .3, .5, 1.):
    s = math.sqrt((1 + 3 * r) / 4)
    print(f'     r {r:.1f}: SD of the mean {s:.2f} = {10 * s:.1f} index points; "below" on {cdf(-1 / s):.1%} of the days')
print('   Median of fewer valid times (first order, scatter grows with sqrt(15 / n)): ' + ', '.join(f'{n} of 15: x{math.sqrt(15 / n):.2f}' for n in (12, 9, 8)))
from statistics import NormalDist
print('   Limit for a difference of two sessions in units of the session error (SEM), 4 tasks and 30 days, error only:')
for a in (.05, .01, 1 / 120):
    z = NormalDist().inv_cdf(1 - a / 2)
    p = [1 - cdf(z - d / math.sqrt(2)) + cdf(-z - d / math.sqrt(2)) for d in (2, 3, 4)]
    print(f'     level {a:.2%}: limit {z * math.sqrt(2):.2f} SEM, {120 * a:.1f} false flags a month; a real change of 2 / 3 / 4 SEM is flagged in ' + ' / '.join(f'{v:.0%}' for v in p))
