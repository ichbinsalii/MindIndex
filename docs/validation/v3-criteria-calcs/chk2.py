exec(open('chk.py').read().split('for R in range(600')[0])
for R in range(400,620,10):
    k=upper_k(R,0.10,av); print(R, round(p_ge(R,0.16,k),3), end='; ')
