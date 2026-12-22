"""Boundary constants for protocol v0.2: first analysed look 60, 90 or 120, family sizes D x E, and the t mapping.
Exact recursion for a Brownian path (Armitage, McPherson & Rowe 1969), information proportional to rows. No random numbers.
Usage: python3 boundary_v02.py
"""
import math
from statistics import NormalDist

import numpy as np

nd = NormalDist()


def crossing(c, t, h=0.01):
    s, f, w = np.array([0.0]), np.array([1.0]), np.array([1.0])
    prev = 0.0
    for tk in t:
        dk = tk - prev
        prev = tk
        b = c * math.sqrt(tk)
        m = max(int(math.ceil(2 * b / h)), 40)
        g = np.linspace(-b, b, m + 1)
        kern = np.exp(-(g[:, None] - s[None, :]) ** 2 / (2 * dk)) / math.sqrt(2 * math.pi * dk)
        f = kern @ (f * w)
        w = np.full(g.size, g[1] - g[0])
        w[0] = w[-1] = w[0] / 2
        s = g
    return 1 - float(np.sum(f * w))


def constant(alpha, t):
    lo, hi = 1.5, 5.0
    for _ in range(32):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if crossing(mid, t) > alpha else (lo, mid)
    return (lo + hi) / 2


def t_tail2(x, df):
    k = math.exp(math.lgamma((df + 1) / 2) - math.lgamma(df / 2)) / math.sqrt(df * math.pi)
    f = lambda u: k * (1 + u * u / df) ** (-(df + 1) / 2)
    n, a, b = 40000, x, x + 200
    h = (b - a) / n
    return 2 * h / 3 * (f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n)))


def t_quant2(a, df):
    lo, hi = 0.0, 30.0
    for _ in range(45):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if t_tail2(mid, df) > a else (lo, mid)
    return (lo + hi) / 2


print('A. Two-sided constant c for a family level 0.05 split over D x E paths (common interval for both statement types)')
print('   first look  looks   D4E1    D4E2    D4E3    D4E4    per path (0.05)')
C = {}
for first in (60, 90, 120):
    days = np.arange(first, 361, 30)
    t = (days - 1) / 359
    row = [constant(0.05 / k, t) for k in (4, 8, 12, 16, 1)]
    C[first] = row
    print(f'   {first:>9}  {len(days):>5}   ' + '   '.join(f'{x:.3f}' for x in row))
print('\nB. The same nominal per-look tail expressed on t(n - k), k = 7')
for first, c in ((60, C[60][0]), (120, C[120][0])):
    a = 2 * (1 - nd.cdf(c))
    print(f'   c = {c:.3f}: two-sided normal tail {a:.5f}; t critical value at rows ' + ', '.join(f'{n}: {t_quant2(a, n - 7):.2f}' for n in (30, 34, 51, 68, 136, 205)))
