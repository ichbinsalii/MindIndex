exec(open('calc.py').read().split('print("== Pooled')[0])
def upper_k(n,tmax,a):
    sf=np.cumsum(pmf(n,tmax)[::-1])[::-1]; ok=np.where(sf<=a)[0]; return ok[0]
def p_ge(n,p,k): return float(pmf(n,p)[k:].sum())
# operating characteristics per window (independence approximation)
for lab,(r,f) in {"boundary truths (rej .05, FWER .10)":(0.05,0.10),"favourable (rej .045, FWER .09)":(0.045,0.09),"pilot-like (rej .05, FWER .096)":(0.05,0.096)}.items():
    pr=power_lower(1800,0.065,r); pc=power_lower(1800,0.07,0.05); pf=power_lower(800,0.13,f); pd=power_lower(800,0.13,0.05)
    w=pr*pc*pf*pd
    crit=power_lower(400,0.10,r)**6
    print(lab, "rej",round(pr,3),"cov",round(pc,3),"fwer",round(pf,3),"fdr",round(pd,3),"per-window",round(w,3),"two windows",round(w*w,3),"critical cells (6 tests)",round(crit,3),"overall~",round(w*w*crit,3))
# pooled fail tests at Bonferroni level 0.05/207
av=0.05/207
for nm,N,tm,bads in [("Tier P null rejection",1800,0.065,(0.08,0.09,0.10)),("Tier P non-coverage",1800,0.07,(0.09,0.10,0.12)),("complete-null FWER",800,0.13,(0.18,0.20)),("Tier R pooled rej",2250,0.10,(0.13,0.15))]:
    k=upper_k(N,tm,av); print(nm,"fail if X>=",k,f"(rate {k/N:.3f})", {b:round(p_ge(N,b,k),3) for b in bads})
