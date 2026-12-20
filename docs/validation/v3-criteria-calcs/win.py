from math import erf, sqrt, ceil
Phi=lambda z: 0.5*(1+erf(z/sqrt(2)))
k={"none, phi 0.3":1.03,"none, phi 0.6":0.88,"MCAR, phi 0.3":1.44,"MCAR, phi 0.6":1.20}
c=1.959964; zb=0.841621
print("required n (fixed-sample Wald, two-sided 0.05, power 0.80)")
for nm,kk in k.items():
    print(nm, {d: ceil(((c+zb)*kk/d)**2) for d in (0.2,0.3)})
print("power at looks (fixed alpha 1.96 | OBF boundaries 3.947/2.793/1.978)")
ob={90:3.947,180:2.793,365:1.978}
for nm,kk in k.items():
    for d in (0.2,0.3):
        row=[]
        for n in (90,180,365):
            se=kk/sqrt(n); z=d/se
            row.append(f"{n}d {Phi(z-c):.2f}|{Phi(z-ob[n]):.2f}")
        print(nm,"delta",d," ".join(row))
