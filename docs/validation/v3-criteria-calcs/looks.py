import numpy as np, math
from math import erf, sqrt
Phi=lambda z: 0.5*(1+erf(z/sqrt(2)))
def crossing_prob(looks, crit, h=0.02):
    """P(exists k: |B(n_k)|/sqrt(n_k) > crit_k), B Brownian motion; recursive numerical integration."""
    nmax=looks[-1]; L=max(crit)*sqrt(nmax)+8*sqrt(nmax)
    L=min(L, 12*sqrt(nmax))
    x=np.arange(-L,L+h/2,h)
    n0=looks[0]; dens=np.exp(-x*x/(2*n0))/sqrt(2*math.pi*n0)
    cross=0.0
    def absorb(dens,n,c):
        inside=np.abs(x)<=c*sqrt(n)
        lost=dens[~inside].sum()*h
        d=dens.copy(); d[~inside]=0; return d,lost
    dens,lost=absorb(dens,n0,crit[0]); cross+=lost
    for k in range(1,len(looks)):
        dn=looks[k]-looks[k-1]; s=sqrt(dn)
        m=int(math.ceil(8*s/h)); kx=np.arange(-m,m+1)*h
        ker=np.exp(-kx*kx/(2*dn))/sqrt(2*math.pi*dn)*h
        dens=np.convolve(dens,ker,mode='same')
        dens,lost=absorb(dens,looks[k],crit[k]); cross+=lost
    return cross
c=1.959963985
print("check single look:", round(crossing_prob([100],[c]),4))
for K in (2,3,5,10,20):
    print("equal looks",K, round(crossing_prob([10*(i+1) for i in range(K)],[c]*K,h=0.02),4))
sched={"looks 90,180,365":[90,180,365],
       "monthly 90..365 (every 30 d)":list(range(90,366,30))+([365] if 365%30 else []),
       "weekly 90..365":list(range(90,366,7))+[365],
       "daily 90..365":list(range(90,366)),
       "daily 14..365 (current production minPairs)":list(range(14,366))}
for k,v in sched.items():
    v=sorted(set(v)); hh=0.05 if len(v)>50 else 0.02
    print(k, len(v), "looks: P(ever |Z|>1.96) =", round(crossing_prob(v,[c]*len(v),h=hh),4))
# Lan-DeMets spending for 3 looks
t=np.array([90,180,365])/365
alpha=0.05
def zq(p):  # upper quantile via bisection
    lo,hi=0,10
    for _ in range(100):
        mid=(lo+hi)/2
        if 1-Phi(mid)>p: lo=mid
        else: hi=mid
    return (lo+hi)/2
def boundaries(spend):
    looks=[90,180,365]; crits=[]
    cum=0
    for k in range(3):
        target=spend[k]
        lo,hi=0.5,8.0
        for _ in range(60):
            mid=(lo+hi)/2
            p=crossing_prob(looks[:k+1],crits+[mid],h=0.02)
            if p>target: lo=mid
            else: hi=mid
        crits.append((lo+hi)/2)
    return crits
obf=[2-2*Phi(zq(alpha/2)/sqrt(ti)) for ti in t]
poc=[alpha*math.log(1+(math.e-1)*ti) for ti in t]
for name,sp in (("OBF-type",obf),("Pocock-type",poc)):
    cr=boundaries(sp)
    print(name,"cumulative spend",[round(s,4) for s in sp],"two-sided z boundaries",[round(z,3) for z in cr],"nominal p per look",[round(2*(1-Phi(z)),4) for z in cr])
