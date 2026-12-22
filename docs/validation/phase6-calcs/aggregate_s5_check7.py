"""Check 7: where the OLS bias of R01 comes from (EXPLORATORY_S5_PLAN.md section 4). Written before any result was read.
Usage: python3 aggregate_s5_check7.py [p6dev|p6smoke]
"""
import sys

import numpy as np

import s5_common as s

stage = sys.argv[1] if len(sys.argv) > 1 else 'p6dev'
blocks, _ = s.load('check7', stage)
LOOKS = [60, 90, 120, 180, 240, 360]
VAR = [f'{e}|{o}|{m}' for e in ('true', 'reported', 'rounded') for o in ('raw', 'recorded') for m in ('complete', 'mcar')]
REC = 'rounded|recorded|mcar'
truth = s.truth()
old = {60: (0.0576, 0.0279), 120: (0.0483, 0.0178), 240: (0.0071, 0.0127), 360: (-0.0035, 0.0104)}


def get(cid):
    """per chunk x variant x look: mean OLS (all fits), mean OLS (after refusals), pooled theta; effect domains averaged; and null domains."""
    X = np.array([b[cid] for b in blocks], float).reshape(len(blocks), len(VAR), len(LOOKS), 2 + 16)
    n_all, n_ok = X[..., 0], X[..., 1]
    v = X[..., 2:].reshape(*X.shape[:3], 4, 4)
    m_all = v[..., 0] / n_all[..., None]
    m_ok = v[..., 2] / n_ok[..., None]
    sd = np.sqrt((v[..., 1].sum(0) - v[..., 0].sum(0) ** 2 / n_all.sum(0)[..., None]) / (n_all.sum(0)[..., None] - 1))
    return n_all, n_ok, m_all, m_ok, v[..., 3], sd


def ms(x):
    return x.mean(0), x.std(0, ddof=1) / np.sqrt(len(x))


for cid in ('R01', 'C24'):
    n_all, n_ok, m_all, m_ok, pool, sd = get(cid)
    eff = lambda a: a[..., list(s.EFFECT)].mean(-1)
    iv = {v: i for i, v in enumerate(VAR)}
    r = iv[REC]
    print(f'\n=== {cid}: {int(n_all[:, 0, 0].sum())} datasets, effect domains averaged; MCSE over {len(blocks)} chunks in brackets')
    print('1. Recorded data (rounded exposure, clipped outcome, MCAR)')
    for l, L in enumerate(LOOKS):
        a, b = ms(eff(m_all)[:, r, l]), ms(eff(m_ok)[:, r, l])
        p = ms(eff(pool)[:, r, l])
        d1, d2 = ms(eff(m_all)[:, r, l] - eff(pool)[:, r, l]), ms(eff(m_ok)[:, r, l] - eff(pool)[:, r, l])
        t = [truth[cid].get(f'm1|{L}|{s.DOM[d]}') for d in s.EFFECT]
        ts = 'n/a' if None in t else f"{np.mean([e['theta'] for e in t]):.4f} ({np.mean([e['mcse'] for e in t]):.4f})"
        print(f"   look {L}: mean OLS {a[0]:.4f} ({a[1]:.4f}), after refusals {b[0]:.4f} ({b[1]:.4f}), refused {1 - n_ok[:, r, l].sum() / n_all[:, r, l].sum():.3f}; pooled target {p[0]:.4f} ({p[1]:.4f}), v0.2 target {ts}; mean OLS - target {d1[0]:+.4f} ({d1[1]:.4f}), after refusals {d2[0]:+.4f} ({d2[1]:.4f}); SD of one estimate {sd[r, l, 0]:.3f}")
    print('2. Paired factor effects on the mean OLS estimate (all fits)')
    pairs = [('rounding of the exposure', 'rounded|recorded|mcar', 'reported|recorded|mcar'),
             ('reporting error', 'reported|recorded|mcar', 'true|recorded|mcar'),
             ('clipping and rounding of the outcome', 'rounded|recorded|mcar', 'rounded|raw|mcar'),
             ('missing days (MCAR against complete)', 'rounded|recorded|mcar', 'rounded|recorded|complete')]
    for name, x, y in pairs:
        e = eff(m_all)[:, iv[x], :] - eff(m_all)[:, iv[y], :]
        g = (eff(m_all)[:, iv[x], :] - eff(pool)[:, iv[x], :]) - (eff(m_all)[:, iv[y], :] - eff(pool)[:, iv[y], :])
        a, b = ms(e), ms(g)
        print(f'   {name:38s} mean ' + ' '.join(f'{L}: {a[0][l]:+.4f} ({a[1][l]:.4f})' for l, L in enumerate(LOOKS)))
        print(f'   {"":38s} mean minus its own target ' + ' '.join(f'{L}: {b[0][l]:+.4f} ({b[1][l]:.4f})' for l, L in enumerate(LOOKS)))
    x = ms(eff(m_ok)[:, r, :] - eff(m_all)[:, r, :])
    print(f'   {"refusals (after minus before)":38s} mean ' + ' '.join(f'{L}: {x[0][l]:+.4f} ({x[1][l]:.4f})' for l, L in enumerate(LOOKS)))
    print('3. Null domains, recorded data: mean OLS ' + ' '.join(f'{L}: {m:+.4f} ({e:.4f})' for L, m, e in zip(LOOKS, *ms(m_all[:, r, :, 1::2].mean(-1)))))
    l = LOOKS.index(120)
    b, e = ms(eff(m_ok)[:, r, l] - eff(pool)[:, r, l])
    if cid == 'R01':
        v = 'session 4 value was mostly Monte Carlo noise' if abs(b) + 2 * e < 0.015 else 'a real finite-sample bias above 0.010' if abs(b) - 2 * e > 0.010 else 'no conclusion'
        print(f'4. RULE at look 120: bias after refusals {b:+.4f} ({e:.4f}) -> {v}')
        for L, (o, se) in old.items():
            i = LOOKS.index(L)
            nb = ms(eff(m_ok)[:, r, i] - eff(pool)[:, r, i])[0]
            print(f'   session 4 at look {L}: {o:+.4f} ({se:.4f}); distance from the new value {(o - nb) / se:+.2f} of its MCSE')
