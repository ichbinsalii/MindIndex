import numpy as np, math
NMAX=6000
LF=np.concatenate([[0.0],np.cumsum(np.log(np.arange(1,NMAX+1)))])
def pmf(n,p):
    k=np.arange(n+1)
    lp=LF[n]-LF[k]-LF[n-k]+k*math.log(p)+(n-k)*math.log1p(-p)
    return np.exp(lp)
def lower_test(n,tmax,a=0.05):
    """reject H0: theta>=tmax when X<=c; c largest with P(X<=c|tmax)<=a"""
    cdf=np.cumsum(pmf(n,tmax)); ok=np.where(cdf<=a)[0]
    return (ok[-1] if len(ok) else -1)
def power_lower(n,tmax,t1,a=0.05):
    c=lower_test(n,tmax,a)
    return 0.0 if c<0 else float(np.cumsum(pmf(n,t1))[c])
def plan(tmax,t1,target,nlo=20,nhi=5000,a=0.05):
    pw={n:power_lower(n,tmax,t1,a) for n in range(nlo,nhi+1)}
    first=min((n for n in pw if pw[n]>=target),default=None)
    bad=[n for n in pw if pw[n]<target]
    stable=(max(bad)+1) if bad else nlo
    return first, stable, pw
print("== Pooled pass (one-sided exact, alpha 0.05), checked range n=20..5000 ==")
cases=[("null rejection",0.065,0.05),("non-coverage (coverage>=0.93)",0.07,0.05),
       ("complete-null FWER",0.13,0.10),("mixed-null FDR (Bernoulli-ized), true 0.10",0.13,0.10),("mixed-null FDR, true 0.05",0.13,0.05),
       ("power floor 0.80, true power 0.90",0.20,0.10),("power floor 0.80, true power 0.85",0.20,0.15),
       ("Tier R pooled null rejection <=0.10, true 0.05",0.10,0.05),("Tier R pooled, true 0.07",0.10,0.07),
       ("assessability >=0.90, true 0.98",0.10,0.02),("assessability >=0.50, true 0.86",0.50,0.14)]
res={}
for name,tm,t1 in cases:
    out=[]
    for tg in (0.8,0.9):
        f,s,pw=plan(tm,t1,tg)
        out.append((f,s))
    res[name]=pw
    print(f"{name}: limit {tm}, true {t1}: power0.8 first {out[0][0]} stable-from {out[0][1]}; power0.9 first {out[1][0]} stable-from {out[1][1]}")
print("\n== Power at planned N ==")
for name,N in [("null rejection",1800),("non-coverage (coverage>=0.93)",1800),("complete-null FWER",800),("mixed-null FDR (Bernoulli-ized), true 0.10",800),("mixed-null FDR, true 0.05",800),("power floor 0.80, true power 0.90",800),("power floor 0.80, true power 0.85",800),("Tier R pooled null rejection <=0.10, true 0.05",1500),("Tier R pooled, true 0.07",1500),("assessability >=0.90, true 0.98",200),("assessability >=0.50, true 0.86",200)]:
    print(f"{name}: N={N} power={res[name][N]:.3f}")
# also null rejection power at 1625,1800,2000 and at true 0.055
print("null rejection, true 0.055, N=1800:", round(power_lower(1800,0.065,0.055),3))
print("\n== Fail side for pooled (upper test: fail if P(X>=x|tmax) <= a_f) ==")
def upper_k(n,tmax,a):
    sf=np.cumsum(pmf(n,tmax)[::-1])[::-1]  # P(X>=k)
    ok=np.where(sf<=a)[0]; return ok[0] if len(ok) else None
def p_ge(n,p,k):
    return float(pmf(n,p)[k:].sum())
print("\n== Per-cell veto (Bonferroni) ==")
for Kv in (207,):
    av=0.05/Kv
    for R in (150,200):
        for nm,tv,nominal,bads in [("rejection",0.10,0.05,(0.15,0.20,0.25)),("non-coverage",0.15,0.05,(0.25,0.30,0.40)),("FWER/FDP>=1",0.20,0.10,(0.30,0.35,0.45)),("H2 unconditional non-cov",0.15,0.05,(0.25,0.30,0.57))]:
            k=upper_k(R,tv,av)
            print(f"Kv={Kv} a_v={av:.2e} R={R} {nm}: veto if X>={k} (rate {k/R:.3f}); P(veto|theta_veto)={p_ge(R,tv,k):.2e}; P(veto|nominal {nominal})={p_ge(R,nominal,k):.1e}; power " + ", ".join(f"{b}:{p_ge(R,b,k):.3f}" for b in bads))
print("\nfalse-veto bound over all tests at exact limits: <=0.05 (Bonferroni)")
print("\n== Hoeffding N for FDR margin ==")
for eps in (0.03,0.05):
    print(eps, math.ceil(math.log(20)/(2*eps*eps)))
