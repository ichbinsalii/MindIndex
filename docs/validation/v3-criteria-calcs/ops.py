exec(open('calc.py').read().split('print("== Pooled')[0])
# critical cells per-cell pass
for R in (300,400,500,600):
    print("R",R,"rej<=0.10 true .05/.07:",round(power_lower(R,0.10,0.05),3),round(power_lower(R,0.10,0.07),3),
          " noncov<=0.15 true .05/.08/.10:",round(power_lower(R,0.15,0.05),3),round(power_lower(R,0.15,0.08),3),round(power_lower(R,0.15,0.10),3),
          " false pass if true rej .16:",round(power_lower(R,0.10,0.16),4))
# contamination pooled pass: spurious <=0.10 (N=600 null domains), H2<=0.15, H3<=0.10
for nm,tm,t1,N in [("spurious<=0.10 true .03",0.10,0.03,600),("H2<=0.15 true .08",0.15,0.08,600),("H3<=0.10 true .04",0.10,0.04,600)]:
    print(nm,N,round(power_lower(N,tm,t1),3))
