"""Constants of target manifest v0.2 (docs/phase6/TARGET_RUN_SPEC_v0.2.md): t(19) cut-offs, design-null family size,
attenuation derivation, and the cost projection. No random numbers.
Usage: python3 target_manifest_v02.py [--write]   (--write fills signC, designNullC and designNullCount in the manifest)
"""
import json
import math
import sys
from pathlib import Path

MANIFEST = Path(__file__).resolve().parents[2] / 'phase6' / 'target-manifest-v0.2.json'
m = json.loads(MANIFEST.read_text())
DF = m['batches'] - 1


def t_tail2(t, df):
    """Two-sided tail of Student t: 2 * integral from t to t + 400 of the density (Simpson, 400,000 steps)."""
    c = math.exp(math.lgamma((df + 1) / 2) - math.lgamma(df / 2)) / math.sqrt(df * math.pi)
    f = lambda x: c * (1 + x * x / df) ** (-(df + 1) / 2)
    a, b, n = t, t + 400.0, 400000
    h = (b - a) / n
    s = f(a) + f(b) + sum((4 if i % 2 else 2) * f(a + i * h) for i in range(1, n))
    return 2 * s * h / 3


def t_quantile2(alpha, df):
    lo, hi = 0.0, 50.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if t_tail2(mid, df) > alpha:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


print('A. Sign and equivalence rule for non-design targets: |theta_hat| >= c * MCSE, MCSE from 20 batch means, t(19)')
sign_c = round(t_quantile2(0.001, DF), 3)
print(f'   c with two-sided tail 0.001 under t({DF}): {sign_c}  (check: tail at c = {t_tail2(sign_c, DF):.5f}; tail at 3 = {t_tail2(3.0, DF):.4f})')

EFFECT = ('reaction', 'working_memory')
DOMAINS = ('reaction', 'working_memory', 'attention', 'processing_speed')
NON_NULL_STRESS = ('confound-weak', 'confound-strong', 'feedback')


def design_null(cell, domain):
    beta = cell['beta'] if domain in EFFECT else 0
    return beta == 0 and cell['stress'] not in NON_NULL_STRESS and cell['missing'] != 'informative'


looks = [L for L in m['looks'] if L >= m['analysedLooksFrom']]
cell_domains = sum(design_null(c['cell'], d) for c in m['cells'] for d in DOMAINS)
n_dn = cell_domains * len(looks) * len(m['specs'])
dn_c = round(t_quantile2(m['designNullAlpha'] / n_dn, DF), 3)
print('\nB. Design-null check (family of every design-null target at analysed looks, all specs; Bonferroni)')
print(f'   design-null cell x domain pairs: {cell_domains}; x {len(looks)} looks x {len(m["specs"])} specs = {n_dn} targets')
print(f'   family alpha {m["designNullAlpha"]}: per-target two-sided {m["designNullAlpha"] / n_dn:.2e}; c = {dn_c} under t({DF})')

print('\nC. Attenuation of theta_E3 relative to beta [D, approximate]: lambda_OLS = s2 / (s2 + su2)')
VX = 1 + 0.25 * (2 / 7) * (5 / 7)
s2 = 1.0  # residual variance of the true exposure (units of 30 min) after the weekend and trend terms: Var(nu) = 1
for ratio in (0.0, 0.2, 0.5):
    su2 = ratio * VX + (15 ** 2 / 12) / 900  # reporting error + 15-minute rounding (uniform, approximately classical)
    lam = s2 / (s2 + su2)
    print(f'   reportRatio {ratio}: su2 = {su2:.4f}, lambda_OLS = {lam:.3f}; theta at beta 0.10 / 0.16 / 0.20 = '
          f'{0.10 * lam:.3f} / {0.16 * lam:.3f} / {0.20 * lam:.3f}')
print('   Ignores the clamp of the true exposure at 0 (about 7% of days) and the second-order terms; the target run measures it.')
print('   Proposition 4 (AR(1) working GLS with coefficient phi): lambda_GLS = s2(1 + phi^2 - 2 phi rho) / [s2(1 + phi^2 - 2 phi rho) + su2(1 + phi^2)]')
su2 = 0.2 * VX + (15 ** 2 / 12) / 900
for psi, r in ((0.8, 0.5), (0.8, 0.8), (0.3, 0.8)):
    phi = r * psi
    for rho in (0.3, 0.9):
        a = s2 * (1 + phi ** 2 - 2 * phi * rho)
        print(f'   psi {psi}, r {r} (phi* = r psi = {phi:.2f}), rho_x {rho}: lambda_GLS = {a / (a + su2 * (1 + phi ** 2)):.3f}'
              f' vs lambda_OLS {s2 / (s2 + su2):.3f}')
print('   Illustration only: P7 fits state + noise, not AR(1); its effective filter differs, so these values are indicative [D, approximate].')

print('\nD. Cost projection (p6smoke timing, cost only: 21.5 CPU-s per 1,000 datasets per cell for the three specs)')
per1000 = 21.5
n_cells = len(m['cells'])
for M in (m['stage1Datasets'], 2000, 3000, m['maxDatasets']):
    print(f'   every cell at M = {M}: {n_cells * M / 1000 * per1000 / 60:.1f} CPU-min')

if '--write' in sys.argv:
    m['signC'] = sign_c
    m['designNullC'] = dn_c
    m['designNullCount'] = n_dn
    MANIFEST.write_text(json.dumps(m, indent=1) + '\n')
    print('\nmanifest updated')
