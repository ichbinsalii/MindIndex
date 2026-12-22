"""Writes docs/phase6/target-manifest-v0.3.json (DRAFT, not approved for execution): the 47 cells of manifest v0.2 marked as
computed, plus 13 new cells, and the cut-offs for the new run. No random numbers. Usage: python3 target_manifest_v03.py [--write]
"""
import json
import sys
from pathlib import Path

import s5_common as s

D = Path(__file__).resolve().parents[2] / 'phase6'
old = json.loads((D / 'target-manifest-v0.2.json').read_text())
REF = {'days': 365, 'psi': 0.8, 'reliability': 0.8, 'rhoX': 0.9, 'beta': 0, 'missing': 'mcar', 'reportRatio': 0.2, 'stress': 'none'}
EARLY = lambda slope: {'share': 0.3, 'sMin': 0.3, 'stateSlope': slope}
new = [{'id': 'X01', 'role': 'threshold-crossing', 'cell': {**REF, 'beta': 0.16, 'stress': 'slip'}}]
for i, (b, sl) in enumerate(((0, 0), (0, 1), (0.2, 0), (0.2, 1)), 1):
    new.append({'id': f'U0{i}', 'role': 'under-recording', 'cell': {**REF, 'beta': b, 'early': EARLY(sl)}})
i = 0
for r in (0.5, 0.8):
    for psi in (0.3, 0.8):
        for rho in (0.3, 0.9):
            i += 1
            new.append({'id': f'H0{i}', 'role': 'core-large-effect', 'cell': {**REF, 'reliability': r, 'psi': psi, 'rhoX': rho, 'beta': 0.4}})

EFFECT = ('reaction', 'working_memory')
DOMAINS = ('reaction', 'working_memory', 'attention', 'processing_speed')


def design_null(cell, domain):
    b = cell['beta'] if domain in EFFECT else 0
    return b == 0 and cell['stress'] not in ('confound-weak', 'confound-strong', 'feedback') and cell['missing'] != 'informative' and cell.get('early', {}).get('stateSlope', 0) == 0


pairs = {c['id']: sum(design_null(c['cell'], d) for d in DOMAINS) for c in new}
looks = [L for L in old['looks'] if L >= old['analysedLooksFrom']]
n_dn = sum(pairs.values()) * len(looks) * len(old['specs'])
df = old['batches'] - 1
c = round(s.crit(old['designNullAlpha'] / n_dn, df), 3)
assert round(s.crit(0.001, df), 3) == old['signC'] and round(s.crit(old['designNullAlpha'] / old['designNullCount'], df), 3) == old['designNullC']
print(f'cells: {len(old["cells"])} computed in v0.2 + {len(new)} new = {len(old["cells"]) + len(new)}')
print(f'design-null cell x domain pairs in the new cells: {pairs}')
print(f'design-null targets of the new run: {sum(pairs.values())} x {len(looks)} looks x {len(old["specs"])} specs = {n_dn}; Bonferroni t({df}) cut-off at family {old["designNullAlpha"]}: {c}')
M = 4000
print(f'size: fixed M = {M} per new cell, no adaptive stage; cost at the v0.2 rate (51.7 CPU-min for 144,000 datasets): {len(new) * M * 51.7 / 144000:.1f} min')
m = {**old, 'manifest': 'p6-target-manifest-0.3', 'protocol': 'Phase 6 protocol v0.3 target run (TARGET_RUN_SPEC_v0.3.md). DRAFT: execution not approved', 'generator': 'p6-generator-3.1',
     'seedPattern': 'p6target|v0.3|', 'stage1Datasets': M, 'maxDatasets': M, 'designNullC': c, 'designNullCount': n_dn,
     'cells': [{**x, 'computedIn': 'v0.2'} for x in old['cells']] + new}
if '--write' in sys.argv:
    (D / 'target-manifest-v0.3.json').write_text(json.dumps(m, indent=1) + '\n')
    print('manifest written')
