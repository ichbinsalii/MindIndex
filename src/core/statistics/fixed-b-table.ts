/**
 * Quantiles of |t| under the null for the prototype's HAC statistic (Bartlett kernel, bandwidth
 * L = b · span), simulated by tests/unit/statistics/fixed-b-generate.test.ts.
 * Setting: N = 200 equally spaced days, 20000 replications, seed 20261219; both series independent
 * Gaussian, detrended on the day number, then standardized ranks. These approximate the fixed-b
 * limiting distribution (Kiefer & Vogelsang, 2005) for this statistic; the Monte Carlo error of
 * the 0.999 quantile is large (about 20 exceedances). Regenerate rather than edit.
 */
export const FIXED_B_BARTLETT = {
  b: [0.02,0.05,0.1,0.15,0.2,0.3,0.4,0.5],
  probs: [0.5,0.6,0.7,0.8,0.85,0.9,0.925,0.95,0.975,0.99,0.995,0.999],
  // quantiles[i][k]: the probs[i] quantile of |t| at b[k].
  quantiles: [
    [0.6878,0.702,0.7317,0.7618,0.7886,0.8463,0.9073,0.9746],
    [0.861,0.8819,0.9181,0.9497,0.9894,1.0664,1.1503,1.239],
    [1.0641,1.0904,1.1356,1.1804,1.2275,1.339,1.4541,1.5661],
    [1.3193,1.3609,1.4224,1.4869,1.5508,1.7038,1.8673,2.0237],
    [1.4821,1.5373,1.6062,1.6888,1.7786,1.9598,2.1508,2.3402],
    [1.7052,1.7618,1.8712,1.9794,2.0891,2.316,2.5463,2.7753],
    [1.8573,1.9308,2.0453,2.1786,2.3101,2.5712,2.8181,3.0933],
    [2.0642,2.1389,2.2748,2.4261,2.5986,2.9098,3.2313,3.549],
    [2.3684,2.4671,2.6767,2.8568,3.0741,3.4645,3.9126,4.3163],
    [2.7812,2.9127,3.1341,3.4398,3.7133,4.3228,4.9145,5.3688],
    [3.0097,3.1699,3.5496,3.8855,4.292,4.9553,5.6336,6.1421],
    [3.5334,3.8601,4.4485,4.9767,5.3454,6.2976,7.0906,7.9177],
  ],
} as const;
