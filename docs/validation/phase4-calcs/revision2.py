"""Phase 4 audit, revision 2: exact arithmetic for the proposed Phase 5 battery expansion (§7).

No simulation, no data. Deterministic closed-form arithmetic only.

1. Rotating-schedule burden: calendar days until a rotating task reaches the session counts that
   the current baseline configuration needs (src/core/scoring-engine/baseline.ts:46-53 on main:
   familiarizationSessions 1 (max 6), minSessions 7, referenceSessions 14, rollingWindow 7).
   These counts are reused only as a yardstick; each new task needs its own calibration.
2. Reliability of a difference score (classical test theory), with illustrative values only.
"""
from fractions import Fraction


def days_to_reach(n_sessions: int, cadence_days: int, adherence: Fraction = Fraction(1)) -> Fraction:
    """Calendar days from the first scheduled day until the n-th completed session.

    With every scheduled day completed, sessions fall on days 1, 1+c, 1+2c, ... so the n-th is on
    day c*(n-1)+1. With adherence a < 1 (scheduled days completed, in expectation), the expected
    number of scheduled days needed is n/a; the span is reported as c*(n/a - 1) + 1.
    """
    return cadence_days * (Fraction(n_sessions) / adherence - 1) + 1


FAM_MIN, FAM_MAX, MIN_SESSIONS, REFERENCE, ROLLING = 1, 6, 7, 14, 7
targets = {
    "first score (fam 1 + min 7 = 8)": FAM_MIN + MIN_SESSIONS,
    "full reference (fam 1 + ref 14 = 15)": FAM_MIN + REFERENCE,
    "full reference, fam cap (6 + 14 = 20)": FAM_MAX + REFERENCE,
}
schedules = {
    "daily (core four)": 1,
    "wave of 2 alternating": 2,
    "4 rotating (no Response Inhibition)": 4,
    "5 rotating (all new tasks)": 5,
}
print("1. Calendar days to reach session counts (adherence 100 % / 80 %)")
for sname, c in schedules.items():
    cells = []
    for tname, n in targets.items():
        full = days_to_reach(n, c)
        part = days_to_reach(n, c, Fraction(4, 5))
        cells.append(f"{tname}: {float(full):.0f} / {float(part):.0f}")
    print(f"  {sname} (every {c} day(s)): " + "; ".join(cells))
print("  rolling window of 7 sessions spans (days, 100 % adherence): " + ", ".join(
    f"every {c}: {c * (ROLLING - 1) + 1}" for c in schedules.values()))

print()
print("2. Reliability of a difference score D = X - Y (classical test theory)")
print("   rel_D = (s_X^2 rel_X + s_Y^2 rel_Y - 2 s_X s_Y r_XY) / (s_X^2 + s_Y^2 - 2 s_X s_Y r_XY)")
print("   equal variances: rel_D = ((rel_X + rel_Y)/2 - r_XY) / (1 - r_XY)")
print("   Illustrative values only (not MindIndex properties):")
for rel in (Fraction(8, 10), Fraction(9, 10)):
    for r in (Fraction(0), Fraction(4, 10), Fraction(6, 10), Fraction(7, 10)):
        rel_d = (rel - r) / (1 - r)
        print(f"     rel_X = rel_Y = {float(rel):.1f}, r_XY = {float(r):.1f} -> rel_D = {float(rel_d):.3f}")

print()
print("3. Resolution of a prospective-memory score with k cues per session")
for k in (1, 2, 3, 4, 6):
    print(f"   k = {k}: {k + 1} possible accuracy values, step {1 / k:.3f}")
