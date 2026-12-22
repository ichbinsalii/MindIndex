"""Check 11: estimate, test and interval of the randomized design from one estimator, paired with Check 9
(EXPLORATORY_S6_PLAN.md section 2). Synthetic data only. Written before any p6dev result was read.
Usage: python3 aggregate_s6_check11.py [p6dev|p6smoke]
"""
import glob
import gzip
import json
import sys

import numpy as np

import s5_common as s

stage = sys.argv[1] if len(sys.argv) > 1 else 'p6dev'
blocks, ends = {}, []
for f in sorted(glob.glob(str(s.ROOT / f'validation-runs/phase6/s6/check11-{stage}-shard*.jsonl*'))):
    with (gzip.open if f.endswith('.gz') else open)(f, 'rt') as fh:
        for line in fh:
            j = json.loads(line)
            if j.get('end'):
                ends.append(j)
            else:
                assert j['block'] not in blocks
                blocks[j['block']] = dict(j['cells'])
assert ends and len({e['commit'] for e in ends}) == 1
N = len(blocks)
print(f"check11: commit {ends[0]['commit'][:7]}, planned blocks {ends[0]['plannedBlocks']}, done {N}, stopped by the CPU limit: "
      f"{any(e['stoppedByCpuLimit'] for e in ends)}, process CPU {sum(e['cpuMs'] for e in ends) / 60000:.2f} min (start-up included)")
order = sorted(blocks)
IDS = list(blocks[order[0]])
H = (60, 120)
z = s.z_of(0.05)
R = {c: np.array([blocks[b][c] for b in order], float) for c in IDS}  # (N, 2, 50)
D = {c: R[c][:, :, 2:].reshape(N, 2, 4, 12) for c in IDS}  # OLS est p lo hi se, FWD est p lo hi se, psi, q


def beta(c):
    return float(c[1:4]) if c[0] == 'E' else 0.0


def target(c, h):
    return -beta(c) * R[c][:, h, 1] / 30


def ratio(num, den):
    r, e = s.ratio_se(num, den)
    return r, abs(e)  # the effects are negative


OLD = None
if stage == 'p6dev':
    b9, _ = s.load('check9')
    OLD = {c: np.array([b9[b][c] for b in order], float)[:, :, 4:].reshape(N, 2, 4, 4) for c in IDS}
    bad = sum(int((np.abs(OLD[c][:, :, :, :2] - D[c][:, :, :, :2]) > 1e-9).sum()) for c in IDS)
    print(f'\n0. Reproduction: OLS estimates and p-values that differ from the Check 9 record: {bad} of {len(IDS) * N * 16}')
    assert bad == 0, 'reproduction failed: stop (plan 2.4 rule 0)'

M = (('OLS', 0), ('FWD', 5))
print('\n1. Size at 0.05: sharp-null domains')
for c in IDS:
    doms = range(4) if beta(c) == 0 else (1, 3)
    out = []
    for h, L in enumerate(H):
        for nm, k in M:
            p, e = s.ratio_se((D[c][:, h][:, doms, k + 1] <= .05).sum(1), np.full(N, len(list(doms))))
            out.append(f"day {L} {nm} {p:.3f} ({e:.3f}){' ABOVE' if p - z * e > .05 else ''}")
    print(f'   {c:24s} ' + '; '.join(out))
for nm, k in M:
    x = np.concatenate([(D[c][:, h][:, list(range(4)) if beta(c) == 0 else [1, 3], k + 1] <= .05).sum(1)[:, None] for c in IDS if c != 'Z-daily60-mnar' for h in (0, 1)], 1)
    n = sum((4 if beta(c) == 0 else 2) for c in IDS if c != 'Z-daily60-mnar') * 2
    p, e = s.ratio_se(x.sum(1), np.full(N, n))
    print(f'   pooled without the MNAR cell, {nm}: {p:.4f} ({e:.4f})')

print('\n2. Target: mean estimate / mean sample-average lag-1 effect of the assignment (primary domain), 95% interval')
for c in IDS:
    if beta(c) == 0:
        continue
    for h, L in enumerate(H):
        t = target(c, h)
        row = [f'{nm} {r:.3f} [{r - 1.96 * e:.3f}, {r + 1.96 * e:.3f}]' for nm, k in M for r, e in [ratio(D[c][:, h, 0, k], t)]]
        if OLD:
            r, e = ratio(OLD[c][:, h, 0, 2], t)
            row.append(f'GLS {r:.3f} [{r - 1.96 * e:.3f}, {r + 1.96 * e:.3f}]')
        print(f'   {c:24s} day {L:3d}: mean effect {t.mean():+.3f};  ' + ';  '.join(row))

print('\n3. Power, primary domain, two-sided 0.05, correct direction; paired gain of FWD over OLS')
for c in IDS:
    if beta(c) == 0:
        continue
    for h, L in enumerate(H):
        d = D[c][:, h, 0]
        o, f = (d[:, 1] <= .05) & (d[:, 0] < 0), (d[:, 6] <= .05) & (d[:, 5] < 0)
        g = f.astype(float) - o
        e = g.std(ddof=1) / N ** .5
        w = ''
        if OLD:
            q = (OLD[c][:, h, 0, 3] <= .05) & (OLD[c][:, h, 0, 2] < 0)
            w = f';  GLS {q.mean():.3f}'
        print(f'   {c:24s} day {L:3d}: OLS {o.mean():.3f}, FWD {f.mean():.3f}{w};  gain {g.mean():+.3f} [{g.mean() - z * e:+.3f}, {g.mean() + z * e:+.3f}];  SD OLS {d[:, 0].std(ddof=1):.3f}, FWD {d[:, 5].std(ddof=1):.3f}')

print('\n4. Coverage of the sample-average lag-1 effect by 95% intervals, all four domains (dataset as the unit); median width')
ok = {'OLS': True, 'FWD': True}
for c in IDS:
    for h, L in enumerate(H):
        t = np.zeros((N, 4))
        t[:, [0, 2]] = target(c, h)[:, None]
        out = []
        for nm, k in M:
            d = D[c][:, h]
            cov = ((d[:, :, k + 2] <= t) & (t <= d[:, :, k + 3])).mean(1)
            p, e = cov.mean(), cov.std(ddof=1) / N ** .5
            tc = np.array([s.crit(.05, int(v) - 4) for v in R[c][:, h, 0]])[:, None]
            rb = (np.abs(d[:, :, k] - t) <= tc * d[:, :, k + 4]).mean(1)
            state = 'holds' if p - z * e >= .92 else 'fails' if p + z * e < .94 else 'undecided'
            if state != 'holds' and c != 'Z-daily60-mnar':
                ok[nm] = False
            out.append(f'{nm} inverted {p:.3f} ({e:.3f}) {state}, width {np.median(d[:, 0, k + 3] - d[:, 0, k + 2]):.2f}; HC2 {rb.mean():.3f}, width {np.median(2 * tc[:, 0] * d[:, 0, k + 4]):.2f}')
        print(f'   {c:24s} day {L:3d}: ' + ' | '.join(out))
print(f'   rule 4, every cell except MNAR holds: {ok}')

print('\n5. Agreement: test significant and interval excludes zero must be the same event')
print('   disagreements:', {nm: int(sum(((D[c][..., k + 1] <= .05) != ((D[c][..., k + 2] > 0) | (D[c][..., k + 3] < 0))).sum() for c in IDS)) for nm, k in M}, f'of {len(IDS) * N * 8} each (limits are stored with four decimals)')
if OLD:
    for c in ('E0.2-dailyzero', 'E0.4-dailyzero'):
        g = (OLD[c][:, 1, 0, 3] <= .05)
        for nm, k in M:
            x = D[c][:, 1, 0, k + 1] <= .05
            print(f'   {c} day 120: GLS significant and {nm} not {int((g & ~x).sum())}, the reverse {int((x & ~g).sum())} of {N}')
