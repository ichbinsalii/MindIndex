"""Trial-sampling error of the four MindIndex tasks from their specification, what longer or rebalanced sessions can gain, and what
published within-person results mean for the personal experiment. Exact enumeration and numerical integration; no simulation, no seed.
Task parameters: src/core/assessment-engine/tasks/*.ts; scoring: src/core/scoring-engine/session-metrics.ts, src/core/statistics/inference.ts.
True rates and response-time distributions are ILLUSTRATIVE. MindIndex has measured none of them. Usage: python3 measurement_s8.py
"""
import math
from statistics import NormalDist

import numpy as np

ND = NormalDist()
inv, pdf = ND.inv_cdf, ND.pdf


def dstat(H, F, s, n):
    """Mean and SD of the log-linear d' of one session."""
    b = lambda N, p: np.array([math.comb(N, k) * p ** k * (1 - p) ** (N - k) for k in range(N + 1)])
    zh = np.array([inv((k + .5) / (s + 1)) for k in range(s + 1)])
    zf = np.array([inv((k + .5) / (n + 1)) for k in range(n + 1)])
    ph, pf = b(s, H), b(n, F)
    mh, mf = (ph * zh).sum(), (pf * zf).sum()
    v = (ph * zh ** 2).sum() - mh ** 2 + (pf * zf ** 2).sum() - mf ** 2
    return mh - mf, math.sqrt(v), ph[-1] * pf[0]


def slope(H, F, s, n, e=.05):
    """Change of the mean observed d' per unit of true d' (true change split evenly between hits and false alarms)."""
    P = lambda z: ND.cdf(z)
    zh, zf = inv(H), inv(F)
    up, dn = (dstat(P(zh + g * e / 2), P(zf - g * e / 2), s, n)[0] for g in (1, -1))
    return (up - dn) / (2 * e)


print('A. d-prime tasks: one session. "noise" = SD of trial sampling / slope, in units of true d-prime; MDC95 = change between two single')
print('   sessions that trial sampling alone exceeds in 5% of the pairs (1.96 sqrt2 noise)')
TASK = {'attention': [('daily 48 go / 12 no-go', 48, 12), ('36 / 21, same time', 36, 21), ('full 96 / 24', 96, 24)],
        '2-back': [('daily 8 targets / 18', 8, 18), ('11 / 15, same trials', 11, 15), ('full 15 / 35', 15, 35)]}
RATES = {'attention': [(.99, .30), (.97, .10), (.99, .10)], '2-back': [(.95, .05), (.85, .10), (.70, .15)]}
print('   task       form                      true hit, FA   true d\'  mean   SD     slope  noise  MDC95  P(perfect)')
for t, forms in TASK.items():
    for H, F in RATES[t]:
        for lab, s, n in forms:
            m, sd, top = dstat(H, F, s, n)
            k = slope(H, F, s, n)
            print(f'   {t:9s}  {lab:24s}  {H:.2f}, {F:.2f}     {inv(H) - inv(F):5.2f}   {m:5.2f}  {sd:.2f}   {k:.2f}   {sd / k:.2f}   {1.96 * 2 ** .5 * sd / k:.2f}   {top:.2f}')


def exg(mu, sg, tau):
    x = np.arange(100.5, 1500, 1.)
    phi = lambda z: np.array([ND.cdf(v) for v in z])
    f = np.exp((mu - x) / tau + sg ** 2 / (2 * tau ** 2)) / tau * phi((x - mu) / sg - sg / tau)
    f /= f.sum()
    return x, f


def rtstats(mu, sg, tau, n):
    """Mean and SD of: median of n, mean of n, mean of 1000/RT."""
    x, f = exg(mu, sg, tau)
    F = f.cumsum() - f / 2
    out = []
    if n % 2:
        k = (n - 1) // 2
        lg = math.lgamma(n + 1) - 2 * math.lgamma(k + 1)
        g = f * np.exp(lg + k * np.log(np.clip(F, 1e-300, 1)) + k * np.log(np.clip(1 - F, 1e-300, 1)))
        g /= g.sum()
        m = (g * x).sum()
        out.append((m, math.sqrt((g * x * x).sum() - m * m)))
    for y in (x, 1000 / x):
        m = (f * y).sum()
        out.append((m, math.sqrt(((f * y * y).sum() - m * m) / n)))
    return out


print('\nB. Simple reaction time, 15 trials (29 stands for the 30 of a full session; the median of an odd number is exact). Ex-Gaussian (mu, sigma, tau) in ms, illustrative')
print('   distribution     n    SD of the median (now)  MDC95   | change that equals 1 SD of sampling, in ms: a shift of all responses / of the slow tail (tau)')
print('                                                         |    median         mean           mean speed 1/RT')
for d in ((250, 25, 30), (270, 30, 60), (290, 40, 100)):
    for n in (15, 29):
        base = rtstats(*d, n)
        sh, ta = rtstats(d[0] + 5, *d[1:], n), rtstats(d[0], d[1], d[2] + 5, n)
        cell = [f'{b[1] / abs(s[0] - b[0]) * 5:5.1f} / {b[1] / abs(u[0] - b[0]) * 5:5.1f}' for b, s, u in zip(base, sh, ta)]
        print(f'   {str(d):15s} {n:3d}    {base[0][1]:5.1f} ms                {1.96 * 2 ** .5 * base[0][1]:5.1f}   |   ' + '  '.join(cell))
print('   foreperiod: 15 independent draws from 1 to 4 s have a mean with SD ' + f'{3 / 12 ** .5 / 15 ** .5:.2f} s; with a slope of 10 or 30 ms per s this adds {10 * 3 / 12 ** .5 / 15 ** .5:.1f} or {30 * 3 / 12 ** .5 / 15 ** .5:.1f} ms')


def counts(T, mean, cv, acc):
    """Correct answers in T seconds: trial time = 0.15 s + gamma(mean - 0.15); exact distribution of the number completed by convolution."""
    h = .01
    k = 1 / cv ** 2
    th = mean / k
    x = np.arange(h / 2, T + h, h)
    g = np.exp((k - 1) * np.log(x) - x / th - math.lgamma(k) - k * math.log(th)) * h
    L = len(x)
    lag = int(round(.15 / h))
    q = np.zeros(L)
    q[lag:] = g[:L - lag]
    n2 = 2 ** int(math.ceil(math.log2(2 * L)))
    fq = np.fft.rfft(q, n2)
    cur, S = q.copy(), [1.0]
    while S[-1] > 1e-9 and len(S) < 400:
        S.append(cur.sum())
        cur = np.fft.irfft(np.fft.rfft(cur, n2) * fq, n2)[:L]
    S = np.array(S)  # S[j] = P(N >= j)
    p = S[:-1] - S[1:]
    j = np.arange(len(p))
    m = (p * j).sum()
    v = (p * j * j).sum() - m * m
    return m, math.sqrt(acc ** 2 * v + m * acc * (1 - acc)), acc * m


print('\nC. Symbol match: correct answers per minute (pure trial sampling, independent response times)')
print('   mean response time, CV, accuracy     45 s: trials, score, SD, MDC95        90 s: SD, MDC95')
for mean, cv, acc in ((1.2, .35, .97), (1.6, .40, .95), (2.0, .50, .92)):
    m, sd, c = counts(45, mean, cv, acc)
    m2, sd2, c2 = counts(90, mean, cv, acc)
    print(f'   {mean:.1f} s, {cv:.2f}, {acc:.2f}                    {m:5.1f}  {c / .75:5.1f}  {sd / .75:5.2f}  {1.96 * 2 ** .5 * sd / .75:5.1f}               {sd2 / 1.5:5.2f}  {1.96 * 2 ** .5 * sd2 / 1.5:5.1f}')
print('   one answer more or less changes the score by 1.33 per minute')

print('\nD. What a longer test can gain. Share rho of the variance between occasions that is not trial sampling, from Sliwinski et al. (2018):')
print('   symbol search 12 trials 0.53, n-back 12 trials 0.41. Spearman-Brown to the MindIndex number of trials (other tasks, other scores, five')
print('   occasions a day: a scenario, not an estimate for MindIndex). Days needed fall by the ratio of the shares, effects fixed in units of the state')
for lab, R, k0, ks in (('symbol match', .53, 12, (26, 52)), ('2-back', .41, 12, (26, 50))):
    sb = lambda k: k * R / (k0 + (k - k0) * R)
    print(f'   {lab:13s} rho: ' + ', '.join(f'{k} trials {sb(k):.2f}' for k in ks) + f'; days: daily to full form -{1 - sb(ks[0]) / sb(ks[1]):.0%}, to an endless test -{1 - sb(ks[0]):.0%}'
          + f'; smallest detectable effect 0.63 / 0.78 -> {.63 * (sb(ks[0]) / sb(ks[1])) ** .5:.2f} / {.78 * (sb(ks[0]) / sb(ks[1])) ** .5:.2f} (full), {.63 * sb(ks[0]) ** .5:.2f} / {.78 * sb(ks[0]) ** .5:.2f} (endless)')

print('\nE. Published effects in SDs of a single session within one person: d_z of a before-after comparison times sqrt(2) (a LOWER value if people')
print('   respond differently: the SD of the differences then contains more than session noise)')
E = (('No mobile internet for 2 weeks, sustained attention d-prime, ITT (Castelo 2025)', .23), ('the same, people who complied', .26),
     ('Total sleep loss, best PVT measure, 10 min (Basner & Dinges 2011)', 1.94), ('Partial sleep loss, weakest of the best PVT measures', .88))
for lab, dz in E:
    print(f'   {lab:82s} {dz:.2f} -> {dz * 2 ** .5:.2f}' + f'   if half of that variance were differences between people: {dz * 2:.2f}')
print('   Nightly wakefulness +30 min, symbol search, older adults (Buxton 2026: 0.4626 ms per min): 13.9 ms; within-person SD of one test in')
print(f'   another sample (Sliwinski 2018, variance 0.364 s^2): 603 ms -> {.4626 * 30 / 1000 / .364 ** .5:.3f} SD')

print('\nF. Days for 80% power for a true effect d (SDs of the daily score): 120 (e / d)^2 with e = 0.63 (level 0.05) and 0.78 (level 0.01), 25% missing')
for d in (.55, .33, .27, .2, .1):
    print(f'   d {d:.2f}: {120 * (.63 / d) ** 2:6.0f} / {120 * (.78 / d) ** 2:6.0f} days; chance to see it in 120 days, level 0.01: {ND.cdf(d / .78 * (2.576 + .842) - 2.576):.2f}')

print('\n   Chance to state the correct direction at level 0.01 (OLS, 25% missing; replaces the decision table of 07 section 9)')
E1 = {60: 1.19, 90: .93, 120: .78, 180: .62, 240: .53}
print('   true effect   ' + '  '.join(f'{n:>4d} d' for n in E1))
for d in (.1, .2, .3, .35, .4, .5, .6, .7, .8):
    print(f'   {d:.2f} SD       ' + '  '.join(f'{ND.cdf(d / e * (2.576 + .842) - 2.576):6.2f}' for e in E1.values()))

print('\nG. The average effect over many people is another question. SD of the average, independent days, everybody 60 days, 25% missing (45 observed),')
print('   individual effects with SD g: sqrt((4 / 45 + g^2) / people). People for 80% power at 0.05, two-sided')
for d in (.1, .2, .33):
    print(f'   average effect {d:.2f}: ' + ', '.join(f'g {g}: {math.ceil((1.96 + .842) ** 2 * (4 / 45 + g * g) / d ** 2)}' for g in (0, .2, .3)))

print('\nH. Labels of the app (band limit z = 1, scores.ts) for a person in whom nothing changes, normal scores, reference median and scale known exactly:')
p = ND.cdf(-1)
print(f'   "below usual" on {p:.1%} of the days in one domain; in at least one of four independent domains on {1 - (1 - p) ** 4:.0%} of the days; a mean of 7 days has')
print(f'   {7 ** -.5:.2f} of the error of one day if the errors are independent')
print('   Scale floors (task-scoring.ts) against trial sampling of one daily session: reaction 10 ms against 11 to 28, d-prime 0.15 against 0.46 to 0.58,')
print('   symbol match 1 per minute against 2.7 to 3.1. If the scaled MAD of the reference falls to the floor, the label reacts to 1 or 2 single answers')
