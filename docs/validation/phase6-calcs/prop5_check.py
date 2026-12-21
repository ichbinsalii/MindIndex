"""Phase 6 session 2, exploratory check of Proposition 5 (02_PROBLEM_FORMULATION.md section 4).

Development seeds only (namespace p6dev|, docs/phase6/SEED_REGISTRY.md). Exploratory, not confirmatory.

Model (null, beta = 0): y_t = e_t, e_t = s_t + m_t, s AR(1)(psi) with Var(s) = r, m white with Var(m) = 1 - r;
x_t AR(1)(rho) with unit variance, generated independently of e (strict exogeneity in its strongest form).
Regression y on (1, x), calendar days 1..T without gaps.

Part 1. Variance ratio VR = sum_h rho_xw(h) rho_ew(h) at the pseudo-true phi* = psi*r, derived a second way
        (numerical spectral integration, Parseval), compared with the time-domain values of
        identification_checks.py section F.
Part 2. Monte Carlo at fixed phi* and large T: empirical Var(beta_hat) over the "white" variance.
Part 3. Finite samples with phi estimated (profile ML on the repository grid [-0.80, 0.97], step 0.01):
        rejection rates at 0.05 of (a) the model-based GLS t-test with t(n-2) reference and (b) the HC3 t-test
        with t(n-2) reference, in the whitened space. Candidate W adds a wild bootstrap with independent
        multipliers; that is checked separately with the repository implementation (tests/research/phase6).

Expectations written before the run (from VR, normal approximation, white-type variance):
  rejection ~ 2 * (1 - Phi(1.96 / sqrt(VR))).
Seeds: numpy PCG64 seeded with hashStringToSeed("p6dev|prop5|<part>|<condition>") (FNV-1a 32-bit, ported from
src/core/statistics/rng.ts). Usage: python3 -I prop5_check.py
"""
import math
import sys
import time

import numpy as np

Z975 = 1.959963984540054


def hash_string_to_seed(s):
    h = 0x811C9DC5
    for ch in s:
        h ^= ord(ch)
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def rng_for(label):
    assert label.startswith('p6dev|'), 'development namespace only'
    return np.random.default_rng(hash_string_to_seed(label))


def phi_cdf(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def t_cdf(t, df):
    # Student t CDF via the regularized incomplete beta (continued fraction); adequate for df >= 30.
    x = df / (df + t * t)
    ib = betainc(df / 2, 0.5, x)
    return 1 - 0.5 * ib if t > 0 else 0.5 * ib


def betainc(a, b, x):
    if x <= 0:
        return 0.0
    if x >= 1:
        return 1.0
    lbeta = math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log(1 - x)
    if x < (a + 1) / (a + b + 2):
        return math.exp(lbeta) * cf(a, b, x) / a
    return 1 - math.exp(lbeta) * cf(b, a, 1 - x) / b


def cf(a, b, x, itmax=300, eps=1e-14):
    qab, qap, qam = a + b, a + 1, a - 1
    c, d = 1.0, 1 - qab * x / qap
    d = 1 / (d if abs(d) > 1e-300 else 1e-300)
    h = d
    for m in range(1, itmax):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1 + aa * d
        d = 1 / (d if abs(d) > 1e-300 else 1e-300)
        c = 1 + aa / c
        c = c if abs(c) > 1e-300 else 1e-300
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1 + aa * d
        d = 1 / (d if abs(d) > 1e-300 else 1e-300)
        c = 1 + aa / c
        c = c if abs(c) > 1e-300 else 1e-300
        dl = d * c
        h *= dl
        if abs(dl - 1) < eps:
            break
    return h


def t_quantile(p, df):
    lo, hi = 0.0, 50.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if t_cdf(mid, df) < p:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# ---------------------------------------------------------------------------------------------------------
# Part 1: VR by spectral integration (independent of the time-domain derivation)
# ---------------------------------------------------------------------------------------------------------
def spectral_vr(psi, r, rho, phi, n=200000):
    w = (np.arange(n) + 0.5) / n * math.pi  # (0, pi); spectra are even
    e_iw = np.exp(-1j * w)
    filt = np.abs(1 - phi * e_iw) ** 2
    # spectra up to the common factor 1/(2 pi)
    f_s = (r * (1 - psi ** 2)) / np.abs(1 - psi * e_iw) ** 2
    f_e = (f_s + (1 - r)) * filt
    f_x = ((1 - rho ** 2) / np.abs(1 - rho * e_iw) ** 2) * filt
    g_e0 = np.mean(f_e)  # (1/pi) int_0^pi f = gamma(0) for these normalised spectra
    g_x0 = np.mean(f_x)
    return float(np.mean(f_e * f_x) / (g_e0 * g_x0))


def time_domain_vr(psi, r, rho, phi, H=400):
    def acov_e(h):
        return (r + (1 - r)) if h == 0 else r * psi ** abs(h)

    def acov_x(h):
        return rho ** abs(h)

    def white(acov, h):
        return (1 + phi ** 2) * acov(h) - phi * acov(h - 1) - phi * acov(h + 1)

    ge = [white(acov_e, h) for h in range(H)]
    gx = [white(acov_x, h) for h in range(H)]
    return (ge[0] * gx[0] + 2 * sum(ge[h] * gx[h] for h in range(1, H))) / (ge[0] * gx[0])


CONDS = [  # (psi, reliability r, rho_x)
    (0.8, 0.5, 0.9),
    (0.8, 1.0, 0.9),
    (0.8, 0.5, 0.3),
    (0.6, 0.5, 0.9),
    (0.8, 0.7, 0.9),
]


def section(t):
    print('=' * 100)
    print(t)
    print('=' * 100)


def simulate(rng, reps, T, psi, r, rho):
    def ar1(ph, var, size):
        out = np.empty(size)
        innov = rng.standard_normal(size) * math.sqrt(var * (1 - ph ** 2))
        out[:, 0] = rng.standard_normal(size[0]) * math.sqrt(var)
        for t in range(1, size[1]):
            out[:, t] = ph * out[:, t - 1] + innov[:, t]
        return out

    s = ar1(psi, r, (reps, T)) if r > 0 else np.zeros((reps, T))
    m = rng.standard_normal((reps, T)) * math.sqrt(1 - r)
    x = ar1(rho, 1.0, (reps, T))
    return s + m, x


def whiten(v, phi):
    z = np.empty_like(v)
    z[:, 0] = v[:, 0]
    z[:, 1:] = (v[:, 1:] - phi * v[:, :-1]) / math.sqrt(1 - phi ** 2)
    return z


def ols2(zy, z1, zx):
    """Per-row OLS of zy on (z1, zx); returns beta_x, residuals, design rows for HC3."""
    a11 = np.sum(z1 * z1, axis=1)
    a12 = np.sum(z1 * zx, axis=1)
    a22 = np.sum(zx * zx, axis=1)
    b1 = np.sum(z1 * zy, axis=1)
    b2 = np.sum(zx * zy, axis=1)
    det = a11 * a22 - a12 ** 2
    beta0 = (a22 * b1 - a12 * b2) / det
    beta1 = (a11 * b2 - a12 * b1) / det
    res = zy - beta0[:, None] * z1 - beta1[:, None] * zx
    return beta1, res, (a11, a12, a22, det)


def main():
    t_start = time.time()
    section('Part 1. Variance ratio at phi* = psi*r: spectral integration versus time-domain sum')
    print(' psi  reliab.  rho_x   phi*   VR spectral   VR time-domain   predicted rejection (white var.)')
    for psi, r, rho in CONDS:
        phi = psi * r
        vs = spectral_vr(psi, r, rho, phi)
        vt = time_domain_vr(psi, r, rho, phi)
        pred = 2 * (1 - phi_cdf(Z975 / math.sqrt(vs)))
        print(f'{psi:4.1f} {r:8.1f} {rho:6.1f} {phi:6.2f} {vs:13.4f} {vt:16.4f} {pred:20.3f}')
    print('Assumptions used: x and e independent stationary Gaussian processes (strict exogeneity with')
    print('factorising fourth moments); phi fixed at the pseudo-true value; T -> infinity. Feedback from y to')
    print('x, or exposure-dependent error variance, breaks the factorisation and the formula does not apply.')

    section('Part 2. Monte Carlo at fixed phi* (T = 2000, 2000 replicates): Var(beta_hat) / white variance')
    print(' psi  reliab.  rho_x   VR (Part 1)   empirical ratio   MC 95% band of the ratio')
    for psi, r, rho in CONDS:
        phi = psi * r
        rng = rng_for(f'p6dev|prop5|part2|psi{psi}|r{r}|rho{rho}')
        reps, T = 2000, 2000
        y, x = simulate(rng, reps, T, psi, r, rho)
        zy, zx = whiten(y, phi), whiten(x, phi)
        z1 = whiten(np.ones_like(y), phi)
        b, res, (a11, a12, a22, det) = ols2(zy, z1, zx)
        sigma2 = np.sum(res ** 2, axis=1) / (T - 2)
        white_var = np.mean(sigma2 * a11 / det)
        ratio = np.var(b, ddof=1) / white_var
        band = (ratio * (1 - Z975 * math.sqrt(2 / (reps - 1))), ratio * (1 + Z975 * math.sqrt(2 / (reps - 1))))
        print(f'{psi:4.1f} {r:8.1f} {rho:6.1f} {spectral_vr(psi, r, rho, phi):13.4f} {ratio:17.4f}   [{band[0]:.3f}, {band[1]:.3f}]')

    section('Part 3. Finite samples, phi estimated by profile ML on the grid [-0.80, 0.97] step 0.01')
    grid = np.round(np.arange(-0.80, 0.97 + 1e-9, 0.01), 2)
    print(' psi  reliab.  rho_x     T  reps   mean phi_hat   rej. GLS-model t   rej. HC3 t   expected (VR)')
    for psi, r, rho in CONDS:
        for T in (120, 365):
            reps = 4000
            rng = rng_for(f'p6dev|prop5|part3|psi{psi}|r{r}|rho{rho}|T{T}')
            y, x = simulate(rng, reps, T, psi, r, rho)
            best_ll = np.full(reps, -np.inf)
            best = {}
            for phi in grid:
                zy, zx = whiten(y, phi), whiten(x, phi)
                z1 = whiten(np.ones_like(y), phi)
                b, res, (a11, a12, a22, det) = ols2(zy, z1, zx)
                rss = np.sum(res ** 2, axis=1)
                ll = -(T / 2) * np.log(rss / T) - 0.5 * (T - 1) * math.log(1 - phi ** 2)
                upd = ll > best_ll
                if not np.any(upd):
                    continue
                best_ll = np.where(upd, ll, best_ll)
                # model-based variance of beta_x
                vm = (rss / (T - 2)) * a11 / det
                # HC3 in the whitened space: (Z'Z)^-1 Z' diag(e^2/(1-h)^2) Z (Z'Z)^-1, focus element
                inv11, inv12, inv22 = a22 / det[:], -a12 / det, a11 / det
                h = (inv11[:, None] * z1 ** 2 + 2 * inv12[:, None] * z1 * zx + inv22[:, None] * zx ** 2)
                c = inv12[:, None] * z1 + inv22[:, None] * zx  # row of (Z'Z)^-1 Z' for beta_x
                vh = np.sum((c ** 2) * (res ** 2) / (1 - h) ** 2, axis=1)
                for key, val in (('b', b), ('vm', vm), ('vh', vh), ('phi', np.full(reps, phi))):
                    best[key] = np.where(upd, val, best.get(key, val))
            q = t_quantile(0.975, T - 2)
            rej_m = np.mean(np.abs(best['b']) / np.sqrt(best['vm']) > q)
            rej_h = np.mean(np.abs(best['b']) / np.sqrt(best['vh']) > q)
            vr = spectral_vr(psi, r, rho, psi * r)
            exp_rej = 2 * (1 - phi_cdf(Z975 / math.sqrt(vr)))
            print(f'{psi:4.1f} {r:8.1f} {rho:6.1f} {T:5d} {reps:5d} {np.mean(best["phi"]):14.3f} {rej_m:18.4f} {rej_h:12.4f} {exp_rej:15.3f}')
    print('Monte Carlo SE of a rejection rate near 0.05 with 4000 replicates: 0.0034; near 0.10: 0.0047.')
    print(f'runtime {time.time() - t_start:.0f} s (one core)')


if __name__ == '__main__':
    main()
