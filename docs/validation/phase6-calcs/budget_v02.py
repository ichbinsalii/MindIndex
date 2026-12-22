"""Budget for protocol v0.2 from the Check 4 runtimes, and operating characteristics of the proposed powered check of P3R (Check 5).
Usage: python3 budget_v02.py
"""
import glob
import json
import math
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
ms = defaultdict(list)
for f in glob.glob(str(ROOT / 'validation-runs/phase6/s4/remedy4[ab]-p6dev-shard*.jsonl')):
    for x in open(f):
        for o in json.loads(x)['record']:
            ms[o[0]].append(o[26])
mean = {k: sum(v) / len(v) for k, v in ms.items()}


def fit_ms(L):
    ks = sorted(mean)
    for a, b in zip(ks, ks[1:]):
        if a <= L <= b:
            return mean[a] + (mean[b] - mean[a]) * (L - a) / (b - a)


print('A. P3R fit (fine grid; the same fit gives P7-REML-t), ms per analysis: ' + ', '.join(f'look {k}: {v:.0f}' for k, v in sorted(mean.items())))
looks = range(120, 361, 30)
p3r = 4 * sum(fit_ms(L) for L in looks) / 1000
b1, sim = 0.13, 0.02
print(f'   per dataset, 4 domains x {len(looks)} looks (120-360): {p3r:.2f} s')
print('\nB. Stage costs (CPU-hours). Datasets: null cells 400, effect cells 200 in confirmation; pilot 30%')
null, eff = 16, 24 + 4 + 1  # v0.1 passive cells, plus B01-B04 and the proposed threshold-crossing cell X01
conf = null * 400 + eff * 200
pilot = round(0.3 * conf)
print(f'   passive cells {null + eff} ({null} with beta 0, {eff} with beta > 0): confirmation {conf} datasets, pilot {pilot}')
for name, s in (('P3R (+ P7-REML-t) + B1', p3r + b1 + sim), ('the same + P8 (theta_dyn, P3R-type fit)', 2 * p3r + b1 + sim)):
    print(f'   {name:<42} {s:5.1f} s/dataset: pilot {pilot * s / 3600:5.1f}, confirmation {conf * s / 3600:5.1f}')
print('   Not included: R1 randomized-design grid (6.9, unchanged from budget_v01.out), P2 and W comparators, any bootstrap remedy.')
print('   v0.1 V2 for comparison: pilot 19.2 with its profile share, confirmation and extras 71')


def cdf(k, n, p):
    if k < 0:
        return 0.0
    return sum(math.exp(math.lgamma(n + 1) - math.lgamma(i + 1) - math.lgamma(n - i + 1) + i * math.log(p) + (n - i) * math.log1p(-p)) for i in range(k + 1))


print('\nC. Check 5 (proposed): non-coverage of the P3R 95% interval at the design null, three-zone rule a 0.06, u 0.075, one-sided 0.05 bounds,')
print('   per domain x look, datasets pooled over cells')
three = 4 * sum(fit_ms(L) for L in (120, 240, 360)) / 1000
for n in (900, 1200, 1600):
    xp = max(x for x in range(n) if cdf(x, n, 0.075) <= 0.05)  # exact upper bound below u
    xf = min(x for x in range(n) if 1 - cdf(x - 1, n, 0.06) <= 0.05)  # exact lower bound above a
    print(f'   N = {n}: PASS if x <= {xp} ({xp / n:.4f}); lower bound > a from x >= {xf}; P(PASS) at true 0.05 / 0.055 / 0.06 / 0.075 = '
          + ' / '.join(f'{cdf(xp, n, p):.3f}' for p in (0.05, 0.055, 0.06, 0.075)) + f'; cost at looks 120, 240, 360: {n * three / 60:.0f} CPU-min')
print('\nD. Parametric bootstrap of the REML fit (the pre-written next step), B = 199 refits, 100 datasets x 4 domains at one look:')
for L in (60, 120):
    print(f'   look {L}: {199 * fit_ms(L) * 400 / 60000:.0f} CPU-min')
