"""Phase 4 audit revision 1: exact arithmetic requested by the independent review.

No simulation, no randomness. All "true" accuracies are ILLUSTRATIVE, not measured MindIndex values.

1. Symbol match validity rules: probability that a session from a genuine responder with true
   per-response accuracy p is classified INVALID, for n scored responses, under
   (a) the current rule: invalid if error rate > 0.5  (i.e. correct < n/2), and
   (b) a candidate rule: valid only if a one-sided exact binomial test against 0.5 gives
       p-value < alpha (alpha = 0.05 and 0.01).
   Model assumption (stated in the audit): responses are independent Bernoulli(p) given n.
   This ignores response dependence, balanced forms and response-dependent stopping; see audit.
2. N-back: probability that one or both of the two initial scored positions (which can never be
   targets in the generator) repeat the practice letter two positions earlier, with an 8-letter pool.
3. Median standard error: asymptotic ratio between 15 and 30 trials (distribution-free).

Run: python3 docs/validation/phase4-calcs/revision1.py > docs/validation/phase4-calcs/revision1.out
"""
from math import comb, sqrt


def binom_sf(x, n, p):
    """P(X >= x), X ~ Bin(n, p)."""
    return sum(comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(x, n + 1))


def critical(n, alpha):
    """Smallest x with P(X >= x | 0.5) < alpha; None if unattainable."""
    for x in range(n + 1):
        if binom_sf(x, n, 0.5) < alpha:
            return x
    return None


def p_invalid_current(n, p):
    # invalid if errors/n > 0.5  <=>  correct < n/2
    return sum(comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(n + 1) if (n - k) / n > 0.5)


def p_invalid_binom(n, p, alpha):
    x = critical(n, alpha)
    if x is None:
        return 1.0
    return 1 - binom_sf(x, n, p)


def part1():
    print("== 1. Symbol match: P(session classified invalid | true accuracy p, n responses) ==")
    print("rule            n   crit  " + "  ".join(f"p={p:.2f}" for p in (0.5, 0.6, 0.7, 0.8, 0.9, 0.95)))
    for n in (10, 15, 20, 30, 45, 60):
        row = "  ".join(f"{p_invalid_current(n, p):6.3f}" for p in (0.5, 0.6, 0.7, 0.8, 0.9, 0.95))
        print(f"current >0.5err {n:3d}   -   {row}")
        for alpha in (0.05, 0.01):
            x = critical(n, alpha)
            row = "  ".join(f"{p_invalid_binom(n, p, alpha):6.3f}" for p in (0.5, 0.6, 0.7, 0.8, 0.9, 0.95))
            print(f"binom a={alpha:<5} {n:3d}  {x if x is not None else '-':>3}  {row}")
    print("p = 0.50 column = probability that pure chance responding is (correctly) invalid.")
    print()


def part2():
    pool = 8
    p1 = 1 / pool
    p_any = 1 - (1 - p1) ** 2
    print("== 2. N-back initial positions ==")
    print(f"scored daily sequence: 26 positions, 8 targets placed at indices >= 2; 18 non-targets,")
    print(f"of which 2 are the initial positions (indices 0 and 1) that cannot be targets.")
    print(f"P(an initial position repeats the practice letter 2 back) = 1/{pool} = {p1:.3f} each")
    print(f"P(at least one of the two) = {p_any:.3f}; expected count = {2 * p1:.3f}")
    print()


def part3():
    print("== 3. Median SE ==")
    print("Asymptotically SE(median) = 1 / (2 f(m) sqrt(n)), f(m) = density at the median.")
    print("The constant 1.2533 (= sqrt(pi/2)) relates this to sigma ONLY for a Gaussian.")
    print(f"Distribution-free ratio SE(n=15)/SE(n=30) = sqrt(2) = {sqrt(2):.3f} (asymptotic).")


if __name__ == "__main__":
    part1()
    part2()
    part3()
