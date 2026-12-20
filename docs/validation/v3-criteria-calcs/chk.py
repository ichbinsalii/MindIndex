exec(open('calc.py').read().split('print("== Pooled')[0])
def upper_k(n,tmax,a):
    sf=np.cumsum(pmf(n,tmax)[::-1])[::-1]; ok=np.where(sf<=a)[0]; return ok[0]
def p_ge(n,p,k): return float(pmf(n,p)[k:].sum())
av=0.05/207
for R in range(600,1800,50):
    k=upper_k(R,0.10,av); print(R, round(p_ge(R,0.16,k),3), end='; ')
print()
f,s,_=plan(0.065,0.05,0.95,nlo=2000,nhi=4000); print("0.95 power null rej:",f,s)
