"""Independent check of the Monte Carlo Pocock-type constants in gate_design_v01.out (section C).

Exact method: recursive numerical integration of the density of the Brownian score S(t_k) over the continuation region
|S(t_k)| < c sqrt(t_k) (the Armitage-McPherson-Rowe recursion), on a fine grid, then bisection on c so that the
probability of ever crossing equals alpha. No random numbers. Discretisation error is checked by halving the grid step.
Usage: python3 boundary_check_v01.py
"""
import numpy as np
from statistics import NormalDist

nd = NormalDist()


def crossing_prob(c, info, h):
    t = np.asarray(info, float)
    inc = np.diff(np.concatenate([[0.0], t]))
    s = None
    f = None
    stay = 1.0
    for k, (tk, dk) in enumerate(zip(t, inc)):
        bound = c * np.sqrt(tk)
        grid = np.arange(-bound, bound + h / 2, h)
        if k == 0:
            dens = np.exp(-grid ** 2 / (2 * dk)) / np.sqrt(2 * np.pi * dk)
        else:
            diff = grid[:, None] - s[None, :]
            kern = np.exp(-diff ** 2 / (2 * dk)) / np.sqrt(2 * np.pi * dk)
            dens = kern @ (f * w)
        w = np.full(grid.size, h)
        w[0] = w[-1] = h / 2  # trapezoid weights
        s, f = grid, dens
        stay = float(np.sum(f * w))
    return 1 - stay


def solve(info, alpha, h):
    lo, hi = 1.5, 4.5
    for _ in range(40):
        mid = (lo + hi) / 2
        if crossing_prob(mid, info, h) > alpha:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


equal12 = [k / 12 for k in range(1, 13)]
rows = [0.57 * (L - 1) for L in range(30, 361, 30)]
used = [r for r in rows if r >= 30]
row11 = [r / used[-1] for r in used]
cases = [
    ('K = 1 (must equal 1.960)', [1.0], 0.05),
    ('K = 2 equal increments', [0.5, 1.0], 0.05),
    ('K = 12 equal increments', equal12, 0.05),
    ('K = 12 equal increments', equal12, 0.10),
    ('row-based, 11 analysed looks', row11, 0.05),
    ('row-based, 11 analysed looks', row11, 0.10),
    ('row-based, 11 looks, D = 4 (alpha 0.0125)', row11, 0.0125),
    ('row-based, 11 looks, D = 4, E = 3 (alpha 0.05/12)', row11, 0.05 / 12),
    ('row-based, 11 looks, equivalence TOST, D = 4 (2 x 0.0125)', row11, 0.025),
    ('row-based, 11 looks, equivalence TOST, D = 4, E = 3', row11, 0.10 / 12),
]
mc = {('K = 12 equal increments', 0.05): 2.588, ('K = 12 equal increments', 0.10): 2.304,
      ('row-based, 11 analysed looks', 0.05): 2.535, ('row-based, 11 analysed looks', 0.10): 2.247,
      ('row-based, 11 looks, D = 4 (alpha 0.0125)', 0.0125): 3.026,
      ('row-based, 11 looks, D = 4, E = 3 (alpha 0.05/12)', 0.05 / 12): 3.370}
print(f'{"case":52s} {"alpha":>7s} {"c, h = 0.02":>11s} {"c, h = 0.01":>11s} {"MC (gate_design_v01)":>20s}')
for name, info, alpha in cases:
    c1 = solve(info, alpha, 0.02)
    c2 = solve(info, alpha, 0.01)
    ref = mc.get((name, alpha))
    print(f'{name:52s} {alpha:7.4f} {c1:11.4f} {c2:11.4f} {ref if ref is not None else "-":>20}')
print(f'(single test at 0.05: {nd.inv_cdf(0.975):.4f})')
