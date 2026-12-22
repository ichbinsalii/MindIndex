"""POST HOC analyses of the session 5 records, written after Checks 5-8 were read. Exploratory: they explain results and
produce proposals, and they change no verdict.
A. Why the sequence of nine looks makes more false statements than the boundary promises: correlation between looks.
B. Which boundary constant the measured dependence would need, and what it costs.
C. Share of wrong statements among displayed statements (mixture metric), and dataset-level G5, in the effect cells.
D. Adjusted tail at look 120 with Checks 5 and 8 together.
Usage: python3 posthoc_s5.py
"""
import math

import numpy as np

import s5_common as s

rng = np.random.default_rng(20261222)
NULL = ['C02', 'C04', 'C06', 'C08']
EFF = [f'C{i}' for i in range(17, 25)]
b5, _ = s.load('check5')
b6, _ = s.load('check6')
truth = s.truth()
nl = len(s.LOOKS)


def max_tail(R, c, n=2_000_000, chunk=200_000, seed=7):
    """P(max |Z| > c) for correlation matrix R (Monte Carlo, common random numbers)."""
    g = np.random.default_rng(seed)
    w, V = np.linalg.eigh(R)
    L = V * np.sqrt(np.maximum(w, 0))
    hit = np.zeros(np.size(c))
    for _ in range(n // chunk):
        m = np.abs(g.standard_normal((chunk, len(R))) @ L.T).max(1)
        hit += (m[:, None] > np.atleast_1d(c)).sum(0)
    return hit / n


def solve_c(R, alpha):
    g = np.random.default_rng(11)
    w, V = np.linalg.eigh(R)
    L = V * np.sqrt(np.maximum(w, 0))
    m = np.concatenate([np.abs(g.standard_normal((200_000, len(R))) @ L.T).max(1) for _ in range(10)])
    return float(np.quantile(m, 1 - alpha))


def brown(v):
    v = np.asarray(v, float)
    return np.sqrt(np.minimum.outer(v, v) / np.maximum.outer(v, v))


print('\nA. Dependence between looks. Boundary v0.2 assumes information proportional to days (120/360 = 0.333 at the first look)')
T = {}
Rlin = brown(s.LOOKS)
print(f'   reference path rate at c = {s.C_NORMAL}, information proportional to days: {max_tail(Rlin, s.C_NORMAL)[0]:.4f}')
for c in NULL:
    n, est, se, flat = s.path_arrays(b5, c)
    t = (est / se).transpose(0, 2, 1).reshape(-1, nl)
    sd = est.std((0, 2))
    info = (sd[-1] / sd) ** 2
    z = (est / sd[None, :, None]).transpose(0, 2, 1).reshape(-1, nl)
    Rz, Rt = np.corrcoef(z.T), np.corrcoef(t.T)
    T[c] = (n, est, se, flat, Rz)
    path = max_tail(Rz, s.C_NORMAL)[0]
    # Same marginal tail as nominal, dependence of the fitted t statistics.
    patht = max_tail(Rt, s.C_NORMAL)[0]
    cadj = s.crit_array(n, s.ADJ)[:, :, None]
    obs = (np.abs(est) > cadj * se).any(1).mean()
    print(f'   {c}: information at look 120 / 360 = {info[0]:.3f}; corr(120, 360) of the estimates {Rz[0, -1]:.3f} (Brownian with that information {math.sqrt(info[0]):.3f}, linear {math.sqrt(1 / 3):.3f}); '
          f'corr(120, 150) {Rz[0, 1]:.3f} (linear {math.sqrt(.8):.3f}); path rate with exact normal margins: {path:.4f} (estimates), {patht:.4f} (t statistics); observed {obs:.4f}')

print('\nB. Constant that gives 0.0125 per path under the measured dependence of the estimates, and its effect on the Check 5 and 6 data')
cs = {c: solve_c(T[c][4], 0.0125) for c in NULL}
print('   ' + ', '.join(f'{c} {v:.3f}' for c, v in cs.items()) + f'; linear information {solve_c(Rlin, 0.0125):.3f}')


def family(blocks, cid, cc, start=0):
    n, est, se, flat = s.path_arrays(blocks, cid)
    a = s.crit_array(n, s.phi_tail2(cc))[:, :, None]
    sig = np.abs(est) > a * se
    return sig[:, start:], np.sign(est[:, start:])


def useful(cc, start=0):
    return np.mean([(sig[:, :, s.EFFECT] & (sg[:, :, s.EFFECT] > 0)).any(1).mean() for sig, sg in (family(b6, c, cc, start) for c in EFF)])


base = useful(s.C_NORMAL)
print('   constant   first look | any false statement per dataset, by null cell (limits: L <= 0.06, U < 0.075)                | correct by 360, beta 0.20 cells (relative to now)')
for cc, start in ((2.948, 0), (3.0, 0), (3.05, 0), (3.1, 0), (3.15, 0), (3.2, 0), (solve_c(Rlin[1:, 1:], .0125), 1), (solve_c(Rlin[2:, 2:], .0125), 2)):
    out = []
    for c in NULL:
        x = int(family(b5, c, cc, start)[0].any((1, 2)).sum())
        out.append(f'{c} {x / 2000:.4f} [{s.cp_lower(x, 2000, .05):.4f}, {s.cp_upper(x, 2000, .05):.4f}]')
    u = useful(cc, start)
    print(f'   {cc:.3f}      {s.LOOKS[start]}        | ' + '  '.join(out) + f' | {u:.4f} ({u / base:.2f})')

print('\nC. Among displayed statements, how many are wrong? Policy A, c = 2.948, looks 120-360, unadjusted for development use')
print('   Unit for the interval: the dataset (ratio of sums). A user type with beta = 0.20 has two effect and two null domains here.')
null_rate = {}
eff_rate = {}
PAIR = {'C17': 'C01', 'C18': 'C02', 'C19': 'C03', 'C20': 'C04', 'C21': 'C05', 'C22': 'C06', 'C23': 'C07', 'C24': 'C08'}
for c in EFF:
    sig, sg = family(b6, c, s.C_NORMAL)
    e, nu = sig[:, :, list(s.EFFECT)], sig[:, :, [1, 3]]
    wrong_e = e & (sg[:, :, list(s.EFFECT)] < 0)
    F, D = wrong_e.sum((1, 2)) + nu.sum((1, 2)), e.sum((1, 2)) + nu.sum((1, 2))
    p, q = s.ratio_se(F, D)
    d1 = D > 0
    g5d = e.any((1, 2))
    # At one look, a domain with an effect shows a statement with probability a, a null domain with probability b.
    a_, b_ = e.mean(), nu.mean()
    mix = {sh: (sh * b_ + (1 - sh) * wrong_e.mean()) / (sh * b_ + (1 - sh) * a_) for sh in (.25, .5, .75, .9)}
    print(f'   {c}: statements per dataset {D.mean():.2f} ({D[d1].mean():.1f} when any); wrong share {p:.3f} ({q:.3f});  datasets with any statement {d1.mean():.3f}, of these with a wrong one {(F[d1] > 0).mean():.3f};  '
          f'effect domains only: datasets with a display {g5d.mean():.3f}, wrong sign in {wrong_e.any((1, 2))[g5d].mean():.3f};  wrong share at null shares .25/.5/.75/.9: ' + '/'.join(f'{v:.2f}' for v in mix.values()))

print('\nD. Adjusted tail of T0 at look 120, Checks 5 and 8 together (separate seeds, same cells)')
b8, _ = s.load('check8')
num, den = [], []
for c in NULL:
    n, est, se, flat = s.path_arrays(b5, c)
    k = ~np.isnan(est[:, 0, 0])
    x = np.abs(est[:, 0] / se[:, 0]) > s.crit_array(n, s.ADJ)[:, :1]
    num += list(x[k].sum(1))
    r = [b[c][2] for b in b8 if len(b[c][2]) > 2]
    v = np.array([q[2:] for q in r]).reshape(len(r), 4, 8)
    cr = np.array([s.crit(s.ADJ, q[0] - 7) for q in r])[:, None]
    num += list((np.abs(v[..., 0] / v[..., 1]) > cr).sum(1))
num = np.array(num, float)
p, e = s.ratio_se(num, np.full(len(num), 4.0))
print(f'   {int(num.sum())}/{4 * len(num)} = {p:.5f} ({e:.5f}), 90% interval [{p - 1.645 * e:.5f}, {p + 1.645 * e:.5f}], {p / s.ADJ:.2f} x nominal')
