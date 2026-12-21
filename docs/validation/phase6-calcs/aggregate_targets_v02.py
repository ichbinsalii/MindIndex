"""Aggregate of the Phase 6 target run v0.2 (docs/phase6/TARGET_RUN_SPEC_v0.2.md). Written before the results were read.
Usage: python3 aggregate_targets_v02.py [--write-truth]   (--write-truth writes docs/validation/phase6-targets-v0.2/truth-v0.2.json)
"""
import glob
import hashlib
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
MPATH = ROOT / 'docs/phase6/target-manifest-v0.2.json'
OUT = ROOT / 'docs/validation/phase6-targets-v0.2'
raw = MPATH.read_bytes()
m = json.loads(raw)
sha = hashlib.sha256(raw).hexdigest()
DOM = ['reaction', 'attention', 'working_memory', 'processing_speed']
EFFECT = (0, 2)
C, C_DN, SESOI = m['signC'], m['designNullC'], m['sesoi']
B = m['batches']

lines = [json.loads(x) for f in sorted(glob.glob(str(OUT / 'targets-p6target-shard*.jsonl'))) for x in open(f) if x.strip()]
by = {}
for ln in lines:
    assert ln['stage'] == 'p6target' and ln['manifestSha256'] == sha, 'stage or manifest mismatch'
    assert ln['id'] not in by, f"duplicate cell {ln['id']}"
    by[ln['id']] = ln
commits = {ln['commit'] for ln in lines}
missing = [c['id'] for c in m['cells'] if c['id'] not in by]
errors = [i for i, ln in by.items() if ln['status'] != 'ok']
print('A. Completeness and cost')
print(f'   manifest {sha[:12]}…, code commit(s) {sorted(commits)}')
print(f"   cells {len(by)}/{len(m['cells'])}; missing {missing or 'none'}; errors {errors or 'none'}")
recs = {i: ln['record'] for i, ln in by.items() if ln['status'] == 'ok'}
print(f"   CPU {sum(r['ms'] for r in recs.values()) / 60000:.1f} min; datasets {sum(r['datasets'] for r in recs.values())}; M per cell "
      f"{dict(sorted(Counter(r['datasets'] for r in recs.values()).items()))}")
over = {i: round(r['mcseMaxFinal'], 5) for i, r in recs.items() if not r['mcseMaxFinal'] <= m['mcseTarget']}
print(f"   largest final MCSE (m1 and v0, looks >= {m['mcseLooksFrom']}): {max(r['mcseMaxFinal'] for r in recs.values()):.5f}; "
      f"cells above {m['mcseTarget']}: {over or 'none'}")

T = {}
for i, r in recs.items():
    for spec, look, d, th, mc, rows, dn in r['targets']:
        T[(i, spec, look, d)] = (th, mc, rows, dn)
cells = [c for c in m['cells'] if c['id'] in recs]
LOOKS = [L for L in m['looks'] if L >= m['analysedLooksFrom']]

print('\nB. Design-null check (Bonferroni t(19) cut-off, family of all design-null targets at analysed looks)')
z = [(abs(v[0]) / v[1] if v[1] and math.isfinite(v[1]) else math.inf, k) for k, v in T.items() if v[3] and k[2] in LOOKS]
z.sort(reverse=True)
blocked = sorted({k[0] for zz, k in z if not zz < C_DN})
print(f"   targets {len(z)} (manifest {m['designNullCount']}); max |theta|/MCSE {z[0][0]:.2f} at {z[0][1]}; cut-off {C_DN}; blocked cells {blocked or 'none'}")
print(f'   descriptive: {sum(zz >= C for zz, _ in z)} targets at or above {C} (3.4 expected if independent); share >= 2.093 (t(19) 0.05): '
      f'{sum(zz >= 2.093 for zz, _ in z) / len(z):.3f}')
print(f'   largest |theta_hat| among design-null m1 targets at look 360: '
      f"{max(abs(T[k][0]) for _, k in z if k[1] == 'm1' and k[2] == 360):.4f}")


def sign_class(v):
    th, mc, _, dn = v
    if dn:
        return 'null'
    if not math.isfinite(mc):
        return 'failed'
    return ('pos' if th > 0 else 'neg') if abs(th) >= C * mc else 'indet'


def eq_class(v):
    th, mc, _, dn = v
    if dn:
        return 'inside'
    if not math.isfinite(mc):
        return 'failed'
    lo, hi = th - C * mc, th + C * mc
    if lo > -SESOI and hi < SESOI:
        return 'inside'
    return 'outside' if abs(th) - C * mc >= SESOI else 'indet'


def stratum(v):
    th, mc, _, dn = v
    if dn:
        return 'null'
    if not math.isfinite(mc):
        return 'failed'
    a, h = abs(th), C * mc
    for name, lo, hi in (('(0, 0.05)', 0, 0.05), ('grey [0.05, 0.10)', 0.05, 0.10), ('A1 [0.10, 0.15)', 0.10, 0.15), ('A2 >= 0.15', 0.15, 9)):
        if a - h >= lo and a + h < hi:
            return name
    return 'between'


def lam_d(cell):
    vx = 1 + 0.25 * (2 / 7) * (5 / 7)
    return 1 / (1 + cell['reportRatio'] * vx + (15 ** 2 / 12) / 900)


print('\nC. theta_E3 (m1) at look 360 in every cell with a non-null target; lambda = mean of the two effect domains / beta')
print('   id   r   psi rho  beta miss         rep  stress           theta(reaction) theta(wm)  MCSE    lambda  derived  theta(attention) theta(speed)')
for c in cells:
    x = c['cell']
    v = [T[(c['id'], 'm1', 360, d)] for d in range(4)]
    if all(q[3] for q in v):
        continue
    lam = f"{(v[0][0] + v[2][0]) / 2 / x['beta']:.3f}" if x['beta'] else '  -  '
    der = f'{lam_d(x):.3f}' if x['beta'] else '  -  '
    print(f"   {c['id']:<4} {x['reliability']:<3} {x['psi']:<3} {x['rhoX']:<4} {x['beta']:<4} {x['missing']:<12} {x['reportRatio']:<4} {x['stress']:<16} "
          f"{v[0][0]:+.4f}         {v[2][0]:+.4f}    {max(q[1] for q in v):.4f}  {lam:<6}  {der:<6}   {v[1][0]:+.4f}{'*' if v[1][3] else ' '}         {v[3][0]:+.4f}{'*' if v[3][3] else ' '}")
print('   * = design null (truth 0; the value is Monte Carlo error)')

print('\nD. theta_E3 (m1) by look, mean of the two effect domains (cells with beta > 0)')
show = [60, 90, 120, 180, 240, 300, 360]
print('   id   beta ' + ' '.join(f'{L:>7}' for L in show))
for c in cells:
    if c['cell']['beta']:
        print(f"   {c['id']:<4} {c['cell']['beta']:<4} " + ' '.join(f"{(T[(c['id'], 'm1', L, 0)][0] + T[(c['id'], 'm1', L, 2)][0]) / 2:7.4f}" for L in show))

print('\nE. Conditioning sensitivity: v0 minus m1 at look 360 (paired batches), effect domains averaged, and the change in rows')
print('   id   stress           theta m1  theta v0  difference  SE(paired)  |diff|/SE  rows m1  rows v0  change in rows')
for c in cells:
    i = c['id']
    if all(T[(i, 'm1', 360, d)][3] for d in EFFECT):
        continue
    bt = recs[i]['batchThetas']
    diff = [sum(bt[f'v0|360|{DOM[d]}'][b] - bt[f'm1|360|{DOM[d]}'][b] for d in EFFECT) / 2 for b in range(B)]
    mu = sum(diff) / B
    se = math.sqrt(sum((q - mu) ** 2 for q in diff) / (B - 1) / B)
    t1 = sum(T[(i, 'm1', 360, d)][0] for d in EFFECT) / 2
    t0 = sum(T[(i, 'v0', 360, d)][0] for d in EFFECT) / 2
    r1, r0 = T[(i, 'm1', 360, 0)][2], T[(i, 'v0', 360, 0)][2]
    lab = c['cell']['stress'] if c['cell']['stress'] != 'none' else ('mnar' if c['cell']['missing'] == 'informative' else 'none')
    print(f"   {i:<4} {lab:<16} {t1:+.4f}   {t0:+.4f}   {t0 - t1:+.4f}     {se:.4f}      {abs(mu) / se:5.1f}      {r1:5.0f}    {r0:5.0f}    {100 * (r0 / r1 - 1):+.0f}%")

print('\nF. Classification of the m1 targets at analysed looks (47 cells x 4 domains per look)')
print('   look  sign: null pos neg indet failed | equivalence: inside outside indet | indet share of non-null: sign, equivalence')
for L in LOOKS:
    vs = [T[(c['id'], 'm1', L, d)] for c in cells for d in range(4)]
    s, e = Counter(map(sign_class, vs)), Counter(map(eq_class, vs))
    nn = [v for v in vs if not v[3]]
    print(f"   {L:>4}        {s['null']:>4} {s['pos']:>3} {s['neg']:>3} {s['indet']:>5} {s['failed']:>6} |              {e['inside']:>6} {e['outside']:>7} {e['indet']:>5} | "
          f"{sum(sign_class(v) == 'indet' for v in nn) / len(nn):.2f}, {sum(eq_class(v) == 'indet' for v in nn) / len(nn):.2f}")

print('\nG. Usefulness strata on theta_E3 (m1), number of cells per look; a cell counts when both effect domains are in the stratum')
names = ['null', '(0, 0.05)', 'grey [0.05, 0.10)', 'A1 [0.10, 0.15)', 'A2 >= 0.15', 'between']
groups = {'core C': [c for c in cells if c['id'][0] == 'C'], 'all passive (C, S, B)': [c for c in cells if c['id'][0] in 'CSB']}
for g, cs in groups.items():
    print(f'   {g}: ' + ' | '.join(names) + ' | mixed')
    for L in (60, 120, 240, 360):
        cnt = Counter()
        for c in cs:
            a, b = (stratum(T[(c['id'], 'm1', L, d)]) for d in EFFECT)
            cnt[a if a == b else 'mixed'] += 1
        print(f'     look {L:>3}: ' + ' | '.join(f'{cnt[n]:>4}' for n in names + ['mixed']))

print('\nH. Indeterminate m1 targets at looks >= 120')
ind = defaultdict(list)
for c in cells:
    for d in range(4):
        for L in LOOKS:
            v = T[(c['id'], 'm1', L, d)]
            if L >= 120 and sign_class(v) == 'indet':
                ind[(c['id'], DOM[d], 'sign')].append(L)
            if L >= 120 and eq_class(v) == 'indet':
                ind[(c['id'], DOM[d], 'equivalence')].append(L)
for k, v in sorted(ind.items()):
    print(f'   {k[0]} {k[1]:<17} {k[2]:<12} looks {v}')

if '--write-truth' in sys.argv:
    truth = {'manifestSha256': sha, 'commits': sorted(commits), 'signC': C, 'sesoi': SESOI, 'blockedCells': blocked, 'cells': {}}
    for c in cells:
        truth['cells'][c['id']] = {
            f'{s}|{L}|{DOM[d]}': {
                'theta': 0 if T[(c['id'], s, L, d)][3] else T[(c['id'], s, L, d)][0], 'mcse': T[(c['id'], s, L, d)][1],
                'sign': 'failed' if c['id'] in blocked else sign_class(T[(c['id'], s, L, d)]),
                'equivalence': 'failed' if c['id'] in blocked else eq_class(T[(c['id'], s, L, d)])}
            for s in ('m1', 'v0', 'dyn') for L in LOOKS for d in range(4)}
    (OUT / 'truth-v0.2.json').write_text(json.dumps(truth, indent=0) + '\n')
    print('\ntruth table written')
