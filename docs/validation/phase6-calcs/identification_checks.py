"""Phase 6, session 1: closed-form checks behind the independent failure analysis.

Exact arithmetic and deterministic numerical integration only. No simulation, no random numbers,
no repository code. Every input that comes from the repository is read from a committed file and
named in the output. Usage:

    python3 -I docs/validation/phase6-calcs/identification_checks.py <repo root>

Sections
  A. Bartlett variance inflation for correlations of autocorrelated series (Phase 1/2 claims).
  B. Operating characteristics of the Wilson verdict rules used in Phases 2.1-3.1.
  C. Measurement-error attenuation under OLS versus calendar-AR(1) GLS (E-meas-error).
  D. Omitted-variable bias under GLS quasi-differencing (E-stress-confound, E-unmeasured).
  E. Type S / Type M errors at the precision the Phase 3.1 pilot actually achieved.
  F. Session measurement error in the outcome: what AR(1) whitening leaves behind (W assumption).
"""
import json
import math
import sys

import numpy as np

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
Z975 = 1.959963984540054


def phi_cdf(x):
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def section(title):
    print()
    print('=' * 100)
    print(title)
    print('=' * 100)


# --------------------------------------------------------------------------------------------
section('A. Bartlett variance inflation for a sample correlation of two independent series')
# Var(r) ~ (1/n) * sum_h rho_x(h) rho_y(h) for independent stationary series (Bartlett 1935).
# Rejection rate of a nominal two-sided 5% test that assumes independence = 2*(1 - Phi(1.96/sqrt f)).


def ar1_acf(phi, H):
    return np.array([phi ** abs(h) for h in range(-H, H + 1)])


def moving_mean_acf(phi, w, H):
    """ACF of the w-day trailing mean of a unit AR(1)(phi), lags -H..H."""
    lags = range(-H - w, H + w + 1)
    g = {h: phi ** abs(h) for h in lags}
    def cov(h):
        return sum(g[h + i - j] for i in range(w) for j in range(w)) / (w * w)
    c0 = cov(0)
    return np.array([cov(h) / c0 for h in range(-H, H + 1)])


H = 400
print(f"{'exposure':<34}{'outcome noise':<18}{'inflation f':>12}{'rejection (nominal 0.05)':>28}")
for phi in (0.0, 0.3, 0.5, 0.6, 0.8):
    for w, label in ((1, 'same/previous day'), (3, 'prior-3-day mean'), (7, 'prior-7-day mean')):
        rx = moving_mean_acf(phi, w, H) if w > 1 else ar1_acf(phi, H)
        ry = ar1_acf(phi, H)
        f = float(np.sum(rx * ry))
        rej = 2 * (1 - phi_cdf(Z975 / math.sqrt(f)))
        print(f"{label + f' (phi={phi})':<34}{f'AR(1) phi={phi}':<18}{f:>12.3f}{rej:>28.3f}")
print('Repository claim to check: production same-day independence p-values reject a true null at')
print('up to 0.195 at phi = 0.6 (series with >= 60 pairs; Spec section 3.5). Large-n Bartlett value: see the')
print('phi = 0.6 same-day row. Agreement within a few points is expected; finite-n detrending and ranks')
print('add to it.')

# --------------------------------------------------------------------------------------------
section('B. Wilson verdict rules: false-fail and pass probabilities (exact binomial)')


def wilson(x, n, z=Z975):
    p = x / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return c - h, c + h


def binom_pmf(n, p):
    return [math.exp(math.lgamma(n + 1) - math.lgamma(k + 1) - math.lgamma(n - k + 1)
                     + k * math.log(p) + (n - k) * math.log(1 - p)) for k in range(n + 1)]


def rule_probs(n, p, T):
    pmf = binom_pmf(n, p)
    fail = sum(pr for k, pr in enumerate(pmf) if wilson(k, n)[0] > T)
    pas = sum(pr for k, pr in enumerate(pmf) if wilson(k, n)[1] <= T)
    return fail, pas


print(f"{'true rate':>10}{'bound T':>9}{'R':>7}{'P(fail)':>10}{'P(pass)':>10}{'P(inconcl.)':>13}")
for (p, T, n) in ((0.05, 0.065, 200), (0.05, 0.065, 500), (0.05, 0.065, 2000), (0.06, 0.065, 200),
                  (0.065, 0.065, 200), (0.10, 0.10, 200), (0.10, 0.10, 1000)):
    f, s = rule_probs(n, p, T)
    print(f"{p:>10.3f}{T:>9.3f}{n:>7d}{f:>10.4f}{s:>10.4f}{1 - f - s:>13.4f}")
print('Independent-cell illustration: P(at least one false fail) = 1 - (1 - P(fail))^K')
f10, _ = rule_probs(200, 0.10, 0.10)
for K in (13, 21, 39, 100):
    print(f'  T = 0.10, truth = 0.10, R = 200, K = {K:>3}: {1 - (1 - f10) ** K:.3f}')

# --------------------------------------------------------------------------------------------
section('C. Classical measurement error in the exposure: OLS versus calendar-AR(1) GLS')
# Exposure (per 30 min) after partialling M1 columns: s * nu, nu AR(1)(rho_x), unit variance.
# Recorded exposure adds white error u with variance su2. GLS quasi-differences with phi:
#   x* = x_t - phi x_{t-1}:  Var(signal*) = s2 (1 + phi^2 - 2 phi rho_x),  Var(u*) = su2 (1 + phi^2)
# Attenuation lambda = Var(signal*) / (Var(signal*) + Var(u*)); OLS is phi = 0.


def attenuation(s2, rho_x, su2, phi):
    sig = s2 * (1 + phi * phi - 2 * phi * rho_x)
    return sig / (sig + su2 * (1 + phi * phi))


targets = json.load(open(f'{ROOT}/docs/validation/p3v2-targets.json'))['targets']
rounding = (15 ** 2 / 12) / 30 ** 2          # 15-minute steps, in (30 min)^2 units
me = (20 / 30) ** 2                          # E-meas-error: N(0, 20^2) minutes
for label, su2, cell in (('clean (rounding only)', rounding, 'P-effect|d120|phi0.3|none'),
                         ('E-meas-error', me + rounding, 'E-meas-error|d120|phi0.3|none')):
    t = targets[cell]['observed']['M1:model_complete']['gls']['reaction']
    lam_ols = attenuation(1.0, 0.3, su2, 0.0)
    lam_gls = attenuation(1.0, 0.3, su2, t['phiMean'])
    print(f'{label:<24} OLS 0.3*lambda = {0.3 * lam_ols:.4f}   GLS(phi={t["phiMean"]}) 0.3*lambda = '
          f'{0.3 * lam_gls:.4f}   repository tau_O (reaction, {cell}) = {t["mean"]:.4f}')
print('Ignored: clipping at 0 minutes, the 12-hour ceiling, score clamping and rounding.')
print('Implication: whenever phi * rho_x > 0, GLS attenuates more than OLS (differencing removes slow')
print('signal but not white error).')
for phi in (0.3, 0.6):
    for rho_x in (0.3, 0.6, 0.9):
        print(f'  reliability-1 ratio 0.5 (su2 = s2): phi={phi}, rho_x={rho_x}: OLS lambda = '
              f'{attenuation(1, rho_x, 1, 0):.3f}, GLS lambda = {attenuation(1, rho_x, 1, phi):.3f}')

# --------------------------------------------------------------------------------------------
section('D. Omitted-variable bias under GLS quasi-differencing (stationary Gaussian approximation)')
# A series is a list of terms (coef, process, lag); processes are independent unit AR(1).


def cov(a, b, rho):
    return sum(ca * cb * rho[pa] ** abs((-la) - (-lb)) for ca, pa, la in a for cb, pb, lb in b if pa == pb)


def qdiff(series, phi):
    return series + [(-phi * c, p, l + 1) for c, p, l in series]


def gls_slope(x_terms, y_terms, phi, rho):
    xs, ys = qdiff(x_terms, phi), qdiff(y_terms, phi)
    return cov(xs, ys, rho) / cov(xs, xs, rho)


# E-stress-confound (Phase 3 section 10.2): x~_d += 0.5 r_d; Y_d += -0.3 r_{d-1} - 0.2 r_d; r AR(1) 0.5.
# Regressor on outcome day d is x~_{d-1} = 0.5 r_{d-1} + nu_{d-1} (weekend partialled out).
rho = {'r': 0.5, 'nu': 0.3, 'U': 0.7}
x = [(0.5, 'r', 1), (1.0, 'nu', 1)]
y_conf = [(-0.3, 'r', 1), (-0.2, 'r', 0)]
t = targets['E-stress-confound|d120|phi0.3|none']['observed']['M1:model_complete']['gls']['attention']
for phi in (0.0, t['phiMean']):
    print(f'E-stress-confound null domain: phi = {phi:<6} bias = {gls_slope(x, y_conf, phi, rho):+.4f}')
print(f'  repository tau_O (attention, d120): {t["mean"]:+.4f} (pseudo-true phi {t["phiMean"]})')
# E-unmeasured: x~_d += 0.5 U_d; Y_d += 0.3 U_d; U AR(1) 0.7.
x = [(0.5, 'U', 1), (1.0, 'nu', 1)]
y_conf = [(0.3, 'U', 0)]
t = targets['E-unmeasured|d120|phi0.3|none']['observed']['M1:model_complete']['gls']['attention']
for phi in (0.0, t['phiMean']):
    print(f'E-unmeasured null domain:      phi = {phi:<6} bias = {gls_slope(x, y_conf, phi, rho):+.4f}')
print(f'  repository tau_O (attention, d120): {t["mean"]:+.4f} (pseudo-true phi {t["phiMean"]})')
print('Ignored: clipping at 0 minutes (about 9% of days here), rounding, clamping, trend.')

# --------------------------------------------------------------------------------------------
section('E. Type S and Type M errors at the precision the Phase 3.1 pilot achieved (Gelman & Carlin 2014)')
rows = json.load(open(f'{ROOT}/docs/validation/p3v2-pilot-rows.json'))['perMin']['30']['units']
se = {}
for u in rows:
    c = u['cell']
    if (u['unit'] == 'W:M1:model_complete' and c['scenario'] == 'P-effect' and c['phi'] == 0.3
            and c['missing'] == 'none' and u['domain'] == 'reaction'):
        se[c['days']] = u['empSe']
grid = np.linspace(-12, 12, 240001)
dens = np.exp(-0.5 * grid ** 2) / math.sqrt(2 * math.pi)
dz = grid[1] - grid[0]
print('Empirical SD of the W:M1 estimate (per 30 min, baseline-scale units), P-effect, phi 0.3, no missingness:')
print('  ' + ', '.join(f'{d} d: {s:.3f}' for d, s in sorted(se.items())))
print(f"{'days':>5}{'true effect':>13}{'power':>8}{'Type S':>9}{'exaggeration':>14}")
for d in sorted(se):
    for delta in (0.05, 0.10, 0.20, 0.30):
        zc = delta / se[d]
        est = grid + zc                       # estimate / SE
        sig = np.abs(est) > Z975
        power = float(np.sum(dens[sig]) * dz)
        type_s = float(np.sum(dens[sig & (est < 0)]) * dz) / power
        exagg = float(np.sum((np.abs(est) * dens)[sig]) * dz) / power / zc
        print(f'{d:>5}{delta:>13.2f}{power:>8.3f}{type_s:>9.3f}{exagg:>14.2f}')
print('Interpretation: true effect in baseline-scale units per 30 extra minutes; Y residual SD is about 1')
print('in the generator, so these are roughly standardized within-person slopes. Plausible MindIndex')
print('effect sizes are unknown; the rows are conditional illustrations, not predictions.')

# --------------------------------------------------------------------------------------------
section('F. Outcome = AR(1) state + white session error: residual dependence after AR(1) whitening')
# Y_t = s_t + m_t, s AR(1)(psi) with variance r, m white with variance 1 - r (r = reliability of a single
# daily score for the persistent state). Y is ARMA(1,1) (Granger & Morris 1976). A Gaussian AR(1) fit
# converges to phi* = rho_Y(1) = r * psi. Whitened residual w_t = Y_t - phi* Y_{t-1}. Candidate W
# treats w as serially uncorrelated (wild multipliers are independent). For a regressor x (AR(1)(rho_x),
# whitened at phi*), the large-sample variance of the slope relative to the white-residual assumption is
#   VR = sum_h rho_x*(h) rho_w(h)   (>1: intervals too narrow; <1: too wide).
HH = 400


def acov_y(h, psi, r):
    return r * psi ** abs(h) + ((1 - r) if h == 0 else 0.0)


def acov_ar1(h, rho):
    return rho ** abs(h)


def whitened(acov, phi, h, *args):
    return acov(h, *args) * (1 + phi * phi) - phi * (acov(h - 1, *args) + acov(h + 1, *args))


print(f"{'psi':>5}{'reliab.':>9}{'phi*':>7}{'rho_w(1)':>10}{'rho_w(2)':>10}{'rho_x':>7}{'VR':>8}")
for psi in (0.3, 0.6, 0.8):
    for r in (1.0, 0.7, 0.5):
        ph = r * psi
        w0 = whitened(acov_y, ph, 0, psi, r)
        rw = [whitened(acov_y, ph, h, psi, r) / w0 for h in range(HH)]
        for rho_x in (0.3, 0.6, 0.9):
            x0 = whitened(acov_ar1, ph, 0, rho_x)
            rx = [whitened(acov_ar1, ph, h, rho_x) / x0 for h in range(HH)]
            vr = rx[0] * rw[0] + 2 * sum(rx[h] * rw[h] for h in range(1, HH))
            print(f'{psi:>5}{r:>9}{ph:>7.2f}{rw[1]:>10.3f}{rw[2]:>10.3f}{rho_x:>7}{vr:>8.3f}')
print('r = 1 is the Tier P assumption of Phases 3/3.1 (no session error): VR = 1 exactly. Reliability of a')
print('single MindIndex daily score is unknown (Phase 4 audit, PSY findings); the r < 1 rows are conditional.')
