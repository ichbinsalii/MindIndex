"""Check 6: flatQ as a flag (policy A) or as a refusal (policy B), paired on identical datasets (EXPLORATORY_S5_PLAN.md
section 3). Safety side: the design-null datasets of Check 5. Usefulness side: C17-C24 (beta 0.20). Written before any
result was read. Usage: python3 aggregate_s5_check6.py [p6dev|p6smoke]
"""
import sys

import numpy as np

import s5_common as s

stage = sys.argv[1] if len(sys.argv) > 1 else 'p6dev'
NULL = ['C02', 'C04', 'C06', 'C08']
EFF = [f'C{i}' for i in range(17, 25)]
b5, _ = s.load('check5', stage)
b6, _ = s.load('check6', stage)
truth = s.truth()
z05 = s.z_of(0.05)
nl = len(s.LOOKS)


def arrays(blocks, cid, null):
    n, est, se, flat = s.path_arrays(blocks, cid)
    th = np.zeros((nl, 4))
    status = np.zeros((nl, 4), int)  # 0 null, +1 / -1 decided sign, 9 indeterminate
    inside = np.ones((nl, 4), int)
    if not null:
        for i, L in enumerate(s.LOOKS):
            for d in s.EFFECT:
                e = truth[cid][f'm1|{L}|{s.DOM[d]}']
                th[i, d] = e['theta']
                status[i, d] = {'pos': 1, 'neg': -1, 'null': 0}.get(e['sign'], 9)
                inside[i, d] = {'inside': 1, 'outside': 0}.get(e['equivalence'], 9)
    ok = ~np.isnan(est)
    c95, cadj = s.crit_array(n, .05)[:, :, None], s.crit_array(n, s.ADJ)[:, :, None]
    fl = np.nan_to_num(flat) > 0
    miss = np.where(ok, np.abs(est - th) > c95 * se, False)
    with np.errstate(invalid='ignore'):
        eq = ok & (np.abs(est) + cadj * se < s.SESOI)
        dirn = ok & (np.abs(est) > cadj * se) & ~eq
    sg = np.sign(np.nan_to_num(est))
    false = (dirn & (status != 9) & (sg != status)) | (eq & (inside == 0))
    right = dirn & (status != 9) & (status != 0) & (sg == status)
    return dict(ok=ok, flat=fl, miss=miss, dirn=dirn, eq=eq, false=false, right=right)


print('\n1. Conditional non-coverage of the unadjusted 95% interval, with and without the flag, WITHIN each design-null cell')
D = {c: arrays(b5, c, True) for c in NULL}
E = {c: arrays(b6, c, False) for c in EFF}
for L in (120, 180, 240, 360):
    i = s.LOOKS.index(L)
    out = []
    for c in NULL:
        d = D[c]
        r = []
        for f in (True, False):
            k = d['ok'][:, i, :] & (d['flat'][:, i, :] == f)
            if k.sum() >= 100:
                p, e = s.ratio_se((d['miss'][:, i, :] & k).sum(1), k.sum(1))
                r.append(f'{p:.3f}({e:.3f}, n {k.sum()})')
            else:
                r.append(f'n {k.sum()}')
        out.append(f'{c} flag {r[0]} / none {r[1]}')
    print(f'   look {L}: ' + ';  '.join(out))

print('\n2. Safety at the design null, statements over the nine looks')
safe = {}
for pol in 'AB':
    zones = []
    for c in NULL:
        d = D[c]
        shown = d['ok'] & (~d['flat'] if pol == 'B' else True)
        f = d['false'] & shown
        fam = f.any((1, 2))
        x, N = int(fam.sum()), len(fam)
        lo, up = s.cp_lower(x, N, .05), s.cp_upper(x, N, .05)
        zones.append('PASS' if up < s.U and lo <= s.A else 'FAIL' if lo > s.A else 'INCONCLUSIVE')
        m, e = s.ratio_se((d['miss'] & shown).sum((1, 2)), shown.sum((1, 2)))
        print(f"   policy {pol} {c}: any false statement {x}/{N} = {x / N:.4f} [{lo:.4f}, {up:.4f}] {zones[-1]};  false statements per analysed look x domain {f.sum() / shown.sum():.5f};  non-coverage of shown analyses {m:.4f} ({e:.4f});  refused {1 - shown.mean():.3f}, at look 120 {1 - shown[:, 0].mean():.3f}, at 360 {1 - shown[:, -1].mean():.3f}")
    safe[pol] = zones
for c in NULL:
    d = D[c]
    fa, fb = d['false'].any((1, 2)), (d['false'] & ~d['flat']).any((1, 2))
    diff = fa.astype(float) - fb
    print(f'   paired A - B {c}: {diff.mean():+.4f} ({diff.std(ddof=1) / len(diff) ** .5:.4f});  datasets false under A only {int((fa & ~fb).sum())}, under B only {int((fb & ~fa).sum())}')

print('\n3. Usefulness, effect domains of the beta = 0.20 cells (theta_E3 about 0.16)')
tot = {'A': [], 'B': []}
for c in EFF:
    d = E[c]
    line = []
    for pol in 'AB':
        shown = d['ok'] & (~d['flat'] if pol == 'B' else True)
        r = (d['right'] & shown)[:, :, s.EFFECT]
        by = r.any(1).mean(1)
        tot[pol].append(by)
        at = r[:, -1, :].mean()
        wrong = (d['false'] & shown).any((1, 2))
        line.append(f"{pol}: by 360 {by.mean():.4f} ({by.std(ddof=1) / len(by) ** .5:.4f}), at 360 {at:.4f}, looks with a correct statement {r.sum(1).mean():.3f}, any false {wrong.mean():.4f}, refused {1 - shown[:, :, s.EFFECT].mean():.3f}")
    print(f'   {c}: ' + ' | '.join(line))
a, b = np.concatenate(tot['A']), np.concatenate(tot['B'])
ratio = b.sum() / a.sum()
e = np.sqrt(np.mean((b - ratio * a) ** 2) / len(a)) / a.mean()
print(f'   pooled over cells: A {a.mean():.4f}, B {b.mean():.4f}; relative loss of B {1 - ratio:.3f}, one-sided 95% upper bound {1 - ratio + z05 * e:.3f}')
loss_ok = 1 - ratio + z05 * e <= 0.20

print('\n4. RULE (written before the run)')
if all(z == 'PASS' for z in safe['A']):
    print('   Policy A meets the family limits in all four null cells: flatQ stays a recorded flag.')
elif all(z == 'PASS' for z in safe['B']) and loss_ok:
    print('   Policy A does not, policy B does, and B costs at most 20% of the correct statements: recommend B.')
else:
    print(f'   No policy is recommended. A zones {safe["A"]}, B zones {safe["B"]}, usefulness condition for B met: {bool(loss_ok)}')
