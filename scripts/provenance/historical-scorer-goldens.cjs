#!/usr/bin/env node
/**
 * P0-4 historical scorer goldens (docs/PHASE5_P0-4_PROVENANCE.md, protocol revision 1 §2.2).
 *
 * Extracts each distinct historical revision of the session scoring path from git
 * (src/core/scoring-engine/session-metrics.ts and src/core/statistics/*), transpiles it in a
 * temporary directory, runs it on the deterministic recorded inputs in
 * tests/helpers/recordedRuns.ts, applies the saveRun status/quality derivation (identical in
 * every revision of saveSession.ts: 1a8f858, 0082eb3) and writes the outputs to
 * tests/fixtures/historical-scorer-goldens.json. The current scorer is then tested against them.
 *
 * Read-only on the repository except for the output file. Run: node scripts/provenance/historical-scorer-goldens.cjs
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '..', '..');
/** Every commit that changed session-metrics.ts, with the scoring versions it served. */
const REVISIONS = [
  { commit: '1a8f858', scoringVersions: ['score-1.0.0'] },
  { commit: 'a91f12c', scoringVersions: ['score-1.0.1', 'score-1.1.0', 'score-1.2.0', 'score-1.3.0', 'score-1.4.0', 'score-1.5.0'] },
  // score-1.7.0 (P0-4) changed calibration eligibility only; score-1.8.0 (D-072) and score-1.9.0 (D-080)
  // which runs share a baseline: since d22257d the scoring path has received no change to session-metrics.ts and only
  // additive statistics exports it does not use.
  { commit: 'd22257d', scoringVersions: ['score-1.6.0', 'score-1.7.0', 'score-1.8.0', 'score-1.9.0'] },
];
const STATS = ['correlation', 'descriptive', 'distributions', 'index', 'inference', 'rng'];

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
const transpile = (src) =>
  ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;

function load(commit, dir) {
  fs.mkdirSync(path.join(dir, 'statistics'), { recursive: true });
  for (const f of STATS) fs.writeFileSync(path.join(dir, 'statistics', `${f}.js`), transpile(git('show', `${commit}:src/core/statistics/${f}.ts`)));
  const sm = transpile(git('show', `${commit}:src/core/scoring-engine/session-metrics.ts`)).replace(
    /require\("@\/core\/statistics"\)/g,
    'require("./statistics/index.js")',
  );
  if (/require\("@\//.test(sm)) throw new Error(`${commit}: unresolved runtime import`);
  fs.writeFileSync(path.join(dir, 'session-metrics.js'), sm);
  return require(path.join(dir, 'session-metrics.js'));
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-goldens-'));
fs.writeFileSync(path.join(tmp, 'recordedRuns.js'), transpile(fs.readFileSync(path.join(ROOT, 'tests/helpers/recordedRuns.ts'), 'utf8')));
const { RECORDED_RUNS } = require(path.join(tmp, 'recordedRuns.js'));

const out = { generatedBy: 'scripts/provenance/historical-scorer-goldens.cjs', revisions: [] };
for (const rev of REVISIONS) {
  const dir = path.join(tmp, rev.commit);
  const { computeSessionMetrics } = load(rev.commit, dir);
  const runs = {};
  for (const r of RECORDED_RUNS) {
    const res = computeSessionMetrics({ assessmentId: r.assessmentId, trials: r.trials, timeLimitMs: r.timeLimitMs, timing: r.timing, interruptionCount: r.interruptionCount, status: r.outcome });
    const status = r.outcome === 'completed' ? (res.validity.valid ? 'completed' : 'invalid') : r.outcome;
    runs[r.name] = { status, quality: status === 'completed' ? res.quality : 'invalid', reasons: res.validity.reasons, metrics: res.metrics };
  }
  out.revisions.push({ commit: rev.commit, scoringVersions: rev.scoringVersions, runs });
}
fs.rmSync(tmp, { recursive: true, force: true });
const file = path.join(ROOT, 'tests/fixtures/historical-scorer-goldens.json');
fs.writeFileSync(file, `${JSON.stringify(out, null, 1)}\n`);
console.log(`wrote ${path.relative(ROOT, file)}: ${out.revisions.length} revisions × ${RECORDED_RUNS.length} runs`);
