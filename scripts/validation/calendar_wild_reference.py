"""Independent numerical reference for src/core/statistics/calendar-wild.ts (Phase 3.1).

Builds the dense AR(1) correlation matrix for calendar days with gaps, whitens with the inverse
Cholesky factor of that matrix (a different construction from the recursive Prais-Winsten map),
and computes GLS, leverages and HC3 with numpy.linalg. Prints JSON used as a fixture in
tests/unit/statistics/calendar-wild.test.ts. Run: python3 -I scripts/validation/calendar_wild_reference.py
"""
import json
import numpy as np

days = [0, 1, 2, 4, 5, 6, 9, 10, 11, 12, 15, 16, 17, 18, 19, 22, 23, 25, 26, 27]
n = len(days)
x = [((i * 37) % 11) - 5 + 0.3 * (i % 3) for i in range(n)]
c = [((i * 13) % 7) / 3.0 for i in range(n)]
y = [0.2 * i / n + 0.15 * x[i] - 0.4 * c[i] + ((i * 29) % 17 - 8) / 6.0 * (1 + 0.1 * abs(x[i])) for i in range(n)]
X = np.column_stack([np.ones(n), np.array(days, float), np.array(x), np.array(c)])
Y = np.array(y)
out = {"days": days, "x": x, "c": c, "y": y, "cases": []}
for phi in [0.0, 0.35, 0.7]:
    t = np.array(days, float)
    R = phi ** np.abs(t[:, None] - t[None, :])
    L = np.linalg.cholesky(R)
    Linv = np.linalg.inv(L)
    Z = Linv @ X
    zy = Linv @ Y
    beta, *_ = np.linalg.lstsq(Z, zy, rcond=None)
    e = zy - Z @ beta
    ZtZinv = np.linalg.inv(Z.T @ Z)
    H = Z @ ZtZinv @ Z.T
    h = np.diag(H)
    meat = Z.T @ np.diag(e ** 2 / (1 - h) ** 2) @ Z
    V = ZtZinv @ meat @ ZtZinv
    # Partial leverage of x (column 2) on the raw nuisance design (intercept, day, c).
    N = X[:, [0, 1, 3]]
    r = X[:, 2] - N @ np.linalg.lstsq(N, X[:, 2], rcond=None)[0]
    lam = r ** 2 / np.sum(r ** 2)
    rss = float(e @ e)
    sign, logdetR = np.linalg.slogdet(R)
    out["cases"].append({
        "phi": phi,
        "beta": beta.tolist(),
        "hc3": V.tolist(),
        "leverage": h.tolist(),
        "residuals": e.tolist(),
        "partialLeverage": lam.tolist(),
        "profileLogLik": -(n / 2) * np.log(rss / n) - 0.5 * logdetR,
        "whitened_first_col_x": (Linv @ X[:, 2]).tolist(),
    })
print(json.dumps(out))
