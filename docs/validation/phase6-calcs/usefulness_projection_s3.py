"""Planning approximation (not a result): probability that P7 shows a correct directional statement at one look,
P(|theta_hat| / SE > c) ~ Phi(|theta| / SE - c), with the median P7 SE measured on development seeds (Check 2b, cell
psi 0.8, r 0.5, rho_x 0.5, MCAR, m1 conditioning, beta = 0, which does not change the SE much) and the critical values
of gate_design_v01.out (C). Normal approximation; P7's Wald interval was anti-conservative at look 120 (Check 2b),
so the real c needed for calibration is larger than nominal there.
Usage: python3 usefulness_projection_s3.py validation-runs/phase6/s3
"""
import glob, json, statistics as st, sys
from statistics import NormalDist
nd = NormalDist()
recs = [json.loads(l) for f in glob.glob(sys.argv[1] + '/wvp-p6dev-shard*of2.jsonl') for l in open(f)]
CRIT = [('unadjusted 95%', 1.960), ('Pocock 12 looks, alpha 0.05 per path', 2.535), ('+ Bonferroni D=4', 3.026), ('+ Bonferroni D=4, E=3', 3.370)]
SESOI = 0.10
for cell in ('W-psi0.8-r0.5', 'W-psi0.3-r0.5', 'W-psi0.8-r1'):
    for look in (120, 360):
        se = st.median(e[5] for o in recs if o['id'].split('|')[1] == cell for e in o['record'] if e[0] == look and e[3] == 1)
        rows = st.median(e[2] for o in recs if o['id'].split('|')[1] == cell for e in o['record'] if e[0] == look and e[3] == 1)
        print(f'{cell} look {look}: median rows {rows:.0f}, median P7 SE {se:.3f}')
        for name, c in CRIT:
            hw = c * se
            pw = '  '.join(f'theta {th:.1f}: {nd.cdf(th / se - c):.2f}' for th in (0.1, 0.2, 0.3))
            gate1 = 'met' if hw <= SESOI else 'not met'
            gate2 = 'met' if hw <= 2 * SESOI else 'not met'
            print(f'   {name:38s} c {c:.3f}: half-width {hw:.3f} (gate <= SESOI {gate1}; <= 2 SESOI {gate2});  P(correct directional) {pw}')

print()
print('C-WA among displayed statements on a mixture (Bayes identity, mathematical implication, not a simulation):')
print('C-WA = pi0 * a_s / (pi0 * a_s + (1 - pi0) * w), pi0 = share of null analyses, a_s = probability a null analysis shows a')
print('(false) directional statement, w = probability a non-null analysis shows a correct one; wrong-sign errors ignored.')
for a_s, label in ((0.0125, 'Bonferroni D = 4, path-wise per domain (upper bound)'), (0.05, 'per-path control only')):
    print(f'  a_s = {a_s} ({label})')
    for w in (0.05, 0.15, 0.30, 0.50):
        row = '  '.join(f'pi0 {p0:.2f}: {p0 * a_s / (p0 * a_s + (1 - p0) * w):.3f}' for p0 in (0.25, 0.50, 0.75, 0.90))
        print(f'    w {w:.2f}:  {row}')
print('The core grid of protocol v0 has 1/3 null cells and 2 of 4 null domains in every effect cell: pi0 = 2/3 of')
print('domain analyses by cell count, 0.75 by dataset count (null cells R = 400, effect cells R = 200).')
