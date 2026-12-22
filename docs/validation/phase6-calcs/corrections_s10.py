"""Phase 6 session 10: checks of review S9. Exact or closed form, no random numbers."""
import math
from fractions import Fraction
from statistics import NormalDist
N = NormalDist()
C = math.comb

print('A. Relative SE of the pooled SEM: session 9 formula -> with E[v^2] = (1 + c^2) E[v]^2 (review F6)')
for P, m in ((10, 12), (20, 12), (30, 6), (30, 12), (60, 6), (60, 12)):
    print(f'   {P} x {m}: ' + '   '.join(f'c {c}: {.5*math.sqrt(2/(P*m)+c*c/P):.1%} -> {.5*math.sqrt(2*(1+c*c)/(P*m)+c*c/P):.1%}' for c in (0, .5, 1)))
f = lambda P, m, c: 1.96 * .5 * math.sqrt(2*(1+c*c)/(P*m)+c*c/P)
print(f'   95% half-width 30 x 12, c 1: {f(30,12,1):.1%}; fewest people for +-20% with c 1: ' + ', '.join(f'{next(P for P in range(2,999) if f(P,m,1)<=.2)} with {m} pairs' for m in (6, 12)))

print('\nB. Certifying an exceedance rate <= p with one-sided 95% exact bound, independent people (review F7)')
def cdfb(k, n, p): return sum(C(n, i)*p**i*(1-p)**(n-i) for i in range(k+1))
def crit(n, p):  # largest count that still certifies, -1 if none
    k = -1
    while cdfb(k+1, n, p) <= .05: k += 1
    return k
for p in (.05, .01, 1/120):
    n0 = next(n for n in range(1, 2000) if (1-p)**n <= .05)
    n = n0
    while True:
        k = crit(n, p)
        if k >= 0 and cdfb(k, n, p/2) >= .8 and all(cdfb(crit(j, p), j, p/2) >= .8 for j in range(n, n+10)): break
        n += 1 if p > .02 else 10
    print(f'   p {p:.2%}: zero exceedances need n >= {n0}. A method whose true rate is exactly p passes with probability {(1-p)**n0:.1%}, one with p/2 with {(1-p/2)**n0:.0%}; 80% chance to pass at a true p/2 needs about {n}')
for v in (.5, 1.5): print(f'   pooled 5% limit, own variance {v} x pooled: exceeded in {2*(1-N.cdf(N.inv_cdf(.975)/math.sqrt(v))):.2%}')

print('\nC. Symbol match, 90 independent coin flips in 45 s, session kept if errors <= 50%')
w = [Fraction(C(90, c), 2**90) for c in range(91)]
q = sum(w[45:]); ec = sum(c*w[c] for c in range(45, 91))/q
print(f'   kept {float(q):.2%}; kept sessions: correct per min {float(ec)/.75:.2f} (score today), (correct - wrong) per min {float(2*ec-90)/.75:.2f}')
print(f'   without the error rule: 60 and 0. Honest example of session 8 (1.6 s, 95% correct): about {.95*45/1.6/.75:.1f} and {.9*45/1.6/.75:.1f}')
for lim in (.4, .3): print(f'   error limit {lim:.0%} instead: kept {float(sum(w[math.ceil(90*(1-lim)-1e-9):])):.2%}')

print('\nD. Others')
print(f'   Frozen reference, n 14: 95th percentile of the share of later days below the minimum {1-.05**(1/14):.4f}')
print(f'   Index with z = (0,0,0,2): {100+10*.5:.1f}; without the first task: {100+10*2/3:.1f}')
print(f'   Reaction, 9 x 300 ms and 6 missed: median with misses slowest 300 ms (8th of 15); mean 1/RT {9/.3/15:.2f} per s against {1/.3:.2f}')
def tp(t, v, n=200000):
    h = t/n; g = lambda x: (1+x*x/v)**(-(v+1)/2)
    s = sum(g((i+.5)*h) for i in range(n))*h
    return 1-2*s*math.gamma((v+1)/2)/(math.sqrt(v*math.pi)*math.gamma(v/2))
print(f'   F(1,36) = 4.89: p {tp(math.sqrt(4.89),36):.3f}; Bonferroni limit for six tests {.05/6:.4f}')
print('   Clock factor: 1/sqrt(1+e) against sqrt((1-2e)/(1-e)): ' + ', '.join(f'e {e}: {1/math.sqrt(1+e):.3f} / {math.sqrt((1-2*e)/(1-e)):.3f}' for e in (.05,.1,.2)))
