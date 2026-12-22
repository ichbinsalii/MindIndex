"""Shared helpers for the session 5 aggregates (no SciPy). Written before any session 5 result was read."""
import glob
import gzip
import json
import math
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
DOM = ['reaction', 'attention', 'working_memory', 'processing_speed']
EFFECT = (0, 2)
LOOKS = [120, 150, 180, 210, 240, 270, 300, 330, 360]
C_NORMAL = 2.948
SESOI = 0.10
A, U = 0.06, 0.075


def phi_tail2(c):
    return math.erfc(c / math.sqrt(2))


ADJ = phi_tail2(C_NORMAL)


def betacf(a, b, x):
    tiny = 1e-300
    qab, qap, qam = a + b, a + 1, a - 1
    c, d = 1.0, 1 - qab * x / qap
    d = 1 / (d if abs(d) > tiny else tiny)
    h = d
    for m in range(1, 500):
        m2 = 2 * m
        for aa in (m * (b - m) * x / ((qam + m2) * (a + m2)), -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))):
            d = 1 + aa * d
            d = 1 / (d if abs(d) > tiny else tiny)
            c = 1 + aa / c
            c = c if abs(c) > tiny else tiny
            h *= d * c
        if abs(d * c - 1) < 1e-14:
            break
    return h


def betainc(a, b, x):
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    bt = math.exp(math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log1p(-x))
    return bt * betacf(a, b, x) / a if x < (a + 1) / (a + b + 2) else 1 - bt * betacf(b, a, 1 - x) / b


def t_tail2(x, df):
    return betainc(df / 2, 0.5, df / (df + x * x))


_crit = {}


def crit(alpha, df):
    """Two-sided critical value of t(df)."""
    key = (alpha, round(df, 2))
    if key not in _crit:
        lo, hi = 0.0, 1000.0
        for _ in range(80):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if t_tail2(mid, df) > alpha else (lo, mid)
        _crit[key] = (lo + hi) / 2
    return _crit[key]


def cp_lower(x, n, alpha):
    if x == 0:
        return 0.0
    lo, hi = 0.0, x / n
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if betainc(x, n - x + 1, mid) < alpha else (lo, mid)
    return (lo + hi) / 2


def cp_upper(x, n, alpha):
    if x == n:
        return 1.0
    lo, hi = x / n, 1.0
    for _ in range(60):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if 1 - betainc(x + 1, n - x, mid) > alpha else (lo, mid)
    return (lo + hi) / 2


def z_of(alpha):
    lo, hi = 0.0, 10.0
    for _ in range(80):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if 0.5 * math.erfc(mid / math.sqrt(2)) > alpha else (lo, mid)
    return (lo + hi) / 2


def ratio_se(num, den):
    """Cluster (dataset) SE of sum(num) / sum(den)."""
    num, den = np.asarray(num, float), np.asarray(den, float)
    p = num.sum() / den.sum()
    n = len(num)
    return p, math.sqrt(((num - p * den) ** 2).sum() * n / (n - 1)) / den.sum()


def load(check, stage='p6dev'):
    """Blocks {block: {cell id: record}} in block order, plus the end lines. Refuses mixed commits or a missing end line."""
    files = sorted(glob.glob(str(ROOT / f'validation-runs/phase6/s5/{check}-{stage}-shard*.jsonl*')))
    assert files, f'no records for {check}'
    blocks, ends = {}, []
    for f in files:
        op = gzip.open if f.endswith('.gz') else open
        with op(f, 'rt') as fh:
            for line in fh:
                j = json.loads(line)
                if j.get('end'):
                    ends.append(j)
                else:
                    assert j['block'] not in blocks
                    blocks[j['block']] = dict(j['cells'])
    assert len(ends) == len(files) and len({e['commit'] for e in ends}) == 1, 'incomplete shard or mixed commits'
    print(f"{check}: commit {ends[0]['commit'][:7]}, planned blocks {ends[0]['plannedBlocks']}, done {len(blocks)}, "
          f"stopped by the CPU limit: {any(e['stoppedByCpuLimit'] for e in ends)}, process CPU {sum(e['cpuMs'] for e in ends) / 60000:.2f} min (start-up included)")
    return [blocks[b] for b in sorted(blocks)], ends


def truth():
    return json.loads((ROOT / 'docs/validation/phase6-targets-v0.2/truth-v0.2.json').read_text())['cells']


def path_arrays(blocks, cid, nl=len(LOOKS)):
    """(n, est, se, flat) with shapes (N, nl), (N, nl, 4) ...; refused looks are NaN."""
    N = len(blocks)
    n = np.zeros((N, nl), int)
    est, se, flat = (np.full((N, nl, 4), np.nan) for _ in range(3))
    for i, b in enumerate(blocks):
        for l, r in enumerate(b[cid]):
            n[i, l] = r[0]
            if len(r) > 2:
                v = np.array(r[1:]).reshape(4, 5)
                est[i, l], se[i, l], flat[i, l] = v[:, 0], v[:, 1], v[:, 4]
    return n, est, se, flat


def crit_array(n, alpha, k=7):
    out = np.zeros(n.shape)
    for v in np.unique(n):
        if v > k:
            out[n == v] = crit(alpha, int(v) - k)
    return out
