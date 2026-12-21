"""Phase 6 protocol v0.1 computational budget from the measured Check 2a costs (smoke seeds, cost only).

Per-analysis wall times come from validation-runs/phase6/s3/bench-p6smoke-*.jsonl, cell B-mcar-m1 (the core default:
MCAR, m1 conditioning; B-mcar-v0 is cheaper because it keeps fewer rows). The measurement load (4 single-threaded
jobs on 4 cores) is the load of a production run, so CPU-hours are sums and wall time is CPU-hours / 4.
Assumptions are printed with every line. Usage: python3 budget_v01.py validation-runs/phase6/s3
"""
import glob, json, statistics as st, sys

recs = [json.loads(l)['record'] for f in glob.glob(sys.argv[1] + '/bench-p6smoke-shard*of2.jsonl') for l in open(f)]
cell = [r for r in recs if r['cell'] == 'B-mcar-m1']
LOOKS = list(range(30, 361, 30))
IDX = {'P2': 3, 'P3': 4, 'P7': 6, 'B1': 8, 'R1': 9}  # fine grid for P3 and P7 (the grid rule kept it)


def per_look(m):
    """Mean seconds per dataset at each look (4 domains)."""
    return {L: st.mean(sum(a[IDX[m]] for a in r['analyses'] if a[0] == L) for r in cell) / 1000 for L in LOOKS}


cost = {m: per_look(m) for m in IDX}
all_looks = {m: sum(v.values()) for m, v in cost.items()}
print('Measured seconds per dataset (4 domains), B-mcar-m1:')
for m in IDX:
    print(f'  {m}: all 12 looks {all_looks[m]:.2f}; look 120 {cost[m][120]:.2f}; look 360 {cost[m][360]:.2f}')

# Assumptions (labelled).
W_LOOK = {120: 1.3, 360: 4.0}  # W, primary unit, 4 domains: 3.8-4.9 s at T = 365 (session 2 S5 records); look 120 scaled by rows [J]
P7_PROFILE_FACTOR = 5.0  # profile interval: 4-6x a Wald fit (Check 2b) [E]
TARGET_S_PER_CELL = 4600 * 0.0140  # datasets for MCSE <= 0.005 at every look >= 60 (MCAR) x 14 ms [E]
# Protocol v0.1 design: 24 core + 16 implemented stress cells = 40; null cells (8 core + 8 stress) R = 400, effect cells R = 200.
CELLS = 40
NULL_DATASETS = 16 * 400
CONFIRMATION = NULL_DATASETS + 24 * 200
DEVELOPMENT = round(0.3 * CONFIRMATION)
RANDOMIZED = 8 * 500  # A-4 design grid: 8 cells x 500 datasets [J]
P8 = all_looks['P3']  # P8 (theta_dyn) with P3-type sandwich inference: cost assumed equal to P3 [J]

core = all_looks['P3'] + all_looks['P7'] + all_looks['B1']
two = lambda m: cost[m][120] + cost[m][360]
variants = {
    'V1 full: P3, P7, B1, P8 at 12 looks; P2 at 12 looks (B 499, unadjusted); W at 120, 360': core + P8 + all_looks['P2'] + sum(W_LOOK.values()),
    'V2 recommended: P3, P7, B1, P8 at 12 looks; P2 and W at looks 120 and 360': core + P8 + two('P2') + sum(W_LOOK.values()),
    'V3 minimal: P3, P7, B1 at 12 looks; P2 at looks 120 and 360; no P8, no W': core + two('P2'),
}
profile_per_dataset = P7_PROFILE_FACTOR * two('P7')  # profile intervals at looks 120 and 360, null cells only
r1_final = cost['R1'][360] * 10  # R1 at the final look with 9,999 redraws [J]
print()
print(f'Design: {CELLS} cells; confirmation {CONFIRMATION} datasets ({NULL_DATASETS} in null cells); development {DEVELOPMENT} (30%).')
print(f'{"variant":86s} {"s/dataset":>9s} {"conf":>6s} {"dev":>6s} {"targets":>7s} {"R1":>5s} {"profile":>7s} {"total CPU-h":>11s} {"wall h, 4 cores":>15s}')
for name, s_ in variants.items():
    conf = s_ * CONFIRMATION / 3600
    dev = s_ * DEVELOPMENT / 3600
    tgt = CELLS * TARGET_S_PER_CELL / 3600
    r1 = RANDOMIZED * r1_final / 3600
    prof = profile_per_dataset * NULL_DATASETS * 1.3 / 3600
    total = conf + dev + tgt + r1 + prof
    print(f'{name:86s} {s_:9.1f} {conf:6.1f} {dev:6.1f} {tgt:7.1f} {r1:5.1f} {prof:7.1f} {total:11.1f} {total / 4:15.1f}')
print()
print('Assumptions: W per-look times from session 2 records, look 120 scaled by rows [J]; P8 costs as P3 [J];')
print(f'profile intervals at looks 120 and 360 in null cells, confirmation and development (factor {P7_PROFILE_FACTOR}, Check 2b) [E];')
print('R1 grid 8 cells x 500 datasets at the final look with 9,999 redraws [J]; targets 4,600 datasets per cell [E].')
print('Measured on 4 single-threaded jobs sharing 4 cores; wall time assumes the same load and no other work.')
print('Not included and not affordable: P2 with bootstrap critical values at multiplicity-adjusted levels. With a Pocock')
print('boundary and Bonferroni over 4 domains the per-look two-sided level is about 0.0025; resolving that tail needs')
print(f'B of the order of 8,000 replicates (about 16x the measured P2 cost, +{15 * all_looks["P2"]:.0f} s per dataset at 12 looks,')
print(f'about {15 * all_looks["P2"] * CONFIRMATION / 3600:.0f} CPU-hours for the confirmation run alone).')
