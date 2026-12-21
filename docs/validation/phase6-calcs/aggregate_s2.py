"""Phase 6 session 2: aggregate the exploratory runs (validation-runs/phase6/s2/) against the reading rules written
before the runs (docs/phase6/EXPLORATORY_S2_PLAN.md). Own BH implementation; no repository code.
Usage: python3 -I aggregate_s2.py <repo root>"""
import glob
import json
import math
import sys
from collections import defaultdict

Z = 1.959963984540054
DOMS = ['reaction', 'attention', 'working_memory', 'processing_speed']


def wilson(x, n, z=Z):
    if n == 0:
        return (float('nan'), float('nan'))
    p = x / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return (c - h, c + h)


def load(root, check):
    rows, commits, versions = [], set(), set()
    for f in sorted(glob.glob(f'{root}/validation-runs/phase6/s2/{check}-p6dev-shard*of2.jsonl')):
        for line in open(f):
            if line.strip():
                j = json.loads(line)
                rows.append(j)
                commits.add(j['commit'])
                versions.add(j['version'])
    ids = [r['id'] for r in rows]
    assert len(ids) == len(set(ids)), 'duplicate job ids'
    return rows, commits, versions


def h1(root):
    rows, commits, versions = load(root, 'h1')
    print('=' * 100)
    print(f'H-1: candidate W, restricted wild bootstrap test at 0.05 (records {len(rows)}, commit {sorted(commits)}, {sorted(versions)})')
    print('=' * 100)
    by = defaultdict(list)
    for r in rows:
        by[r['id'].rsplit('|', 1)[0]].append(r)
    print(f'{"condition":28s} {"R":>4s} {"ok":>4s} {"reject":>7s} {"rate":>6s} {"Wilson 95%":>16s} {"non-cover":>9s} {"Wilson 95%":>16s} {"mean phi":>8s} {"ms":>5s}  reading')
    readings = {}
    for key in sorted(by, key=lambda k: (k.split('|')[2], k.split('|')[1], int(k.split('|')[3][1:]))):
        rs = by[key]
        ok = [r for r in rs if r['record'][0] == 1]
        rej = sum(1 for r in ok if r['record'][1] <= 0.05 + 1e-12)
        okc = [r for r in ok if r['record'][4] is not None]
        noncov = sum(1 for r in okc if not (abs(r['record'][2]) <= r['record'][4] * r['record'][3]))
        lo, hi = wilson(rej, len(ok))
        clo, chi = wilson(noncov, len(okc))
        phi = sum(r['record'][5] for r in ok) / len(ok)
        ms = sum(r['ms'] for r in rs) / len(rs)
        c1 = key.startswith('psi0.8|r0.5|rho0.9')
        reading = ''
        if c1:
            reading = 'supported' if lo > 0.065 else ('not supported' if hi < 0.08 else 'unresolved')
        else:
            reading = 'control: excess' if lo > 0.065 else 'control: no excess'
        readings[key] = reading
        print(f'{key:28s} {len(rs):4d} {len(ok):4d} {rej:7d} {rej / len(ok):6.3f}   [{lo:.3f}, {hi:.3f}] {noncov / max(1, len(okc)):9.3f}   [{clo:.3f}, {chi:.3f}] {phi:8.3f} {ms:5.0f}  {reading}')
    print('Rejection uses p <= 0.05 (textbook). Non-coverage: |beta_hat| > c95 * SE_HC3 (beta = 0).')
    print('Reading rule for C1 (psi0.8|r0.5|rho0.9): supported if Wilson lower > 0.065; not supported if')
    print('Wilson upper < 0.08; otherwise unresolved. Controls flag an excess if Wilson lower > 0.065.')
    return readings


def bh_reject(ps, q, strict):
    m = len(ps)
    order = sorted(range(m), key=lambda i: ps[i])
    k = 0
    for rank, i in enumerate(order, 1):
        if (ps[i] < q * rank / m - 1e-12) if strict else (ps[i] <= q * rank / m + 1e-12):
            k = rank
    return k > 0


def s5(root):
    rows, commits, versions = load(root, 's5')
    print()
    print('=' * 100)
    print(f'S5 replication: P-null|d365|phi0.3|mcar, W:M1:model_complete (records {len(rows)}, commit {sorted(commits)})')
    print('=' * 100)
    for strict in (False, True):
        anyrej = 0
        per = [0] * 4
        tested = [0] * 4
        for r in rows:
            ps = []
            for i, d in enumerate(DOMS):
                st, n, p = r['record'][d]
                ok = st == 0 and n >= 30 and p is not None and not (isinstance(p, float) and math.isnan(p))
                pv = p if ok else 1.0
                if ok:
                    tested[i] += 1
                    if (pv < 0.05 - 1e-12) if strict else (pv <= 0.05 + 1e-12):
                        per[i] += 1
                ps.append(pv)
            if bh_reject(ps, 0.10, strict):
                anyrej += 1
        R = len(rows)
        lo, hi = wilson(anyrej, R)
        reading = 'replicated' if lo > 0.10 else ('not replicated' if hi < 0.145 else 'unresolved')
        conv = 'strict (<)' if strict else 'textbook (<=)'
        print(f'{conv:14s} R {R}  BH any-rejection {anyrej} = {anyrej / R:.4f}  Wilson 95% [{lo:.4f}, {hi:.4f}]  reading: {reading}')
        print(f'{"":14s} per-domain rejection at 0.05: {[round(per[i] / tested[i], 4) for i in range(4)]}  tested {tested}')
    print('Pilot (p3v2dev seeds, same cell): 30/200 = 0.150 textbook, 29/200 = 0.145 strict; pooled over the')
    print('13 P-null pilot cells 252/2600 = 0.0969 (recompute_s5.out).')


if __name__ == '__main__':
    root = sys.argv[1]
    h1(root)
    s5(root)
