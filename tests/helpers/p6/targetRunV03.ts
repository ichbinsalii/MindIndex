/**
 * Target run v0.3: the safeguards that reviews S5 §7 and S6 §2 D4 require before any target seed may be opened
 * (docs/phase6/TARGET_RUN_SPEC_v0.3.2.md). Research only.
 *
 * EXECUTION IS NOT APPROVED. `V03_EXECUTION_APPROVED` is false, so the runner refuses the stage p6target. Changing it needs the
 * owner's approval, and it is a commit of its own.
 */
import { p6CellKey } from './generatorV3';
import { validateManifest, type TargetCellRecord, type TargetManifest } from './targetRun';

export const V03_EXECUTION_APPROVED = false;
/** SHA-256 of docs/phase6/target-manifest-v0.3.json as reviewed in S5. */
export const V03_MANIFEST_SHA256 = '841d138eacaaf606279ee3ba149b85faa4997537f552eeccecdd260ee991009d';
/** The only cells this run may compute. */
export const V03_NEW_CELLS = ['X01', 'U01', 'U02', 'U03', 'U04', 'H01', 'H02', 'H03', 'H04', 'H05', 'H06', 'H07', 'H08'] as const;
/** t(19) cut-off for 792 design-null targets at family 0.01. Exact 5.84017; the manifest carries it rounded DOWN to 5.84. */
export const V03_DESIGN_NULL_C = 5.841;
/** Limit on the summed process CPU of all shards, start-up included. */
export const V03_TOTAL_CPU_MIN = 30;

/** The manifest with the corrected cut-off, after every identity check. Throws unless the file is the reviewed one. */
export function loadV03(bytesSha256: string, m: TargetManifest): TargetManifest {
  if (bytesSha256 !== V03_MANIFEST_SHA256) throw new Error('not the reviewed manifest v0.3 (SHA-256 mismatch)');
  validateManifest(m);
  if (m.manifest !== 'p6-target-manifest-0.3') throw new Error('not a v0.3 manifest');
  const fresh = m.cells.filter((c) => !c.computedIn).map((c) => c.id);
  if (fresh.length !== V03_NEW_CELLS.length || fresh.some((id, i) => id !== V03_NEW_CELLS[i])) throw new Error('the new cells differ from the approved list');
  return { ...m, designNullC: V03_DESIGN_NULL_C };
}

/** Manifest index of an approved cell. Refuses the 47 cells computed in v0.2 and anything unknown. */
export function approvedCellIndex(m: TargetManifest, id: string): number {
  const i = m.cells.findIndex((c) => c.id === id);
  if (i < 0) throw new Error(`unknown cell ${id}`);
  if ((m.cells[i] as { computedIn?: string }).computedIn) throw new Error(`${id} was computed in v0.2 and is never recomputed`);
  if (!(V03_NEW_CELLS as readonly string[]).includes(id)) throw new Error(`${id} is not on the approved list`);
  return i;
}

/**
 * May this process start another cell? `limitMin` is this shard's part of the total. The largest cell cost seen so far (or the
 * prior estimate) is reserved in advance, so that a cell is rarely started only to be stopped. The limit itself is `cpuGuard`.
 */
export const mayStartCell = (usedMin: number, limitMin: number, largestCellMin: number) => usedMin + largestCellMin <= limitMin;

export class CpuLimitError extends Error {}

/** Part of a shard's limit that is kept for the work after the last dataset: final solve, writing, jest teardown. */
export const V03_CPU_RESERVE_MIN = 0.1;

/** Hard limit inside a cell: throws before the next dataset once `used()` has reached the limit minus the reserve. */
export const cpuGuard = (used: () => number, limitMin: number) => () => {
  const u = used();
  if (!(u < limitMin - V03_CPU_RESERVE_MIN)) throw new CpuLimitError(`stopped at ${u.toFixed(2)} of ${limitMin} CPU minutes`);
};

export interface TargetLine {
  id: string;
  stage: string;
  commit: string;
  manifestSha256: string;
  status: string;
  record?: TargetCellRecord;
}
export interface TargetEnd {
  end: true;
  shard: string;
  cpuMin: number;
  cpuLimitMin: number;
  commit: string;
}

/**
 * One table with exactly one record per manifest cell: 47 from v0.2, 13 from v0.3. Throws on a duplicate, missing or unknown
 * cell, a cell in the wrong run, an error line, a key that is not the key of the manifest cell, a wrong stage, manifest or number of
 * datasets, a missing, doubled or unexpected target, a line that is not from `commit`, a set of shards that is not exactly
 * 0/n … (n−1)/n, a CPU figure that is not a positive finite number, or a shard or total above its limit.
 */
export function joinTargets(m: TargetManifest, old: { sha256: string; lines: readonly TargetLine[] }, fresh: { sha256: string; lines: readonly TargetLine[]; ends: readonly TargetEnd[]; commit: string }): Map<string, TargetCellRecord> {
  const byId = new Map(m.cells.map((c) => [c.id, c]));
  const out = new Map<string, TargetCellRecord>();
  const expected = m.specs.length * m.looks.length * 4;
  const add = (l: TargetLine, sha: string, isNew: boolean) => {
    const c = byId.get(l.id);
    if (!c) throw new Error(`unknown cell ${l.id}`);
    if (!c.computedIn !== isNew) throw new Error(`${l.id} comes from the wrong run`);
    if (out.has(l.id)) throw new Error(`duplicate cell ${l.id}`);
    if (l.stage !== 'p6target') throw new Error(`${l.id}: stage ${l.stage}`);
    if (l.manifestSha256 !== sha) throw new Error(`${l.id}: another manifest`);
    if (l.status !== 'ok' || !l.record) throw new Error(`${l.id}: status ${l.status}`);
    const key = p6CellKey(c.cell);
    if (l.record.id !== l.id || l.record.key !== key) throw new Error(`${l.id}: key mismatch`);
    if (isNew && l.record.datasets !== m.maxDatasets) throw new Error(`${l.id}: ${l.record.datasets} datasets`);
    const seen = new Set(l.record.targets.map(([spec, look, d]) => `${spec}|${look}|${d}`));
    if (l.record.targets.length !== expected || seen.size !== expected) throw new Error(`${l.id}: missing or doubled targets`);
    for (const s of m.specs) for (const L of m.looks) for (let d = 0; d < 4; d++) if (!seen.has(`${s.name}|${L}|${d}`)) throw new Error(`${l.id}: no target ${s.name}|${L}|${d}`);
    out.set(l.id, l.record);
  };
  old.lines.forEach((l) => add(l, old.sha256, false));
  fresh.lines.forEach((l) => add(l, fresh.sha256, true));
  const missing = m.cells.filter((c) => !out.has(c.id)).map((c) => c.id);
  if (missing.length) throw new Error(`missing cells ${missing.join(', ')}`);
  if (!/^[0-9a-f]{40}$/.test(fresh.commit)) throw new Error('the approved code commit is missing');
  if ([...fresh.lines, ...fresh.ends].some((l) => l.commit !== fresh.commit)) throw new Error('a v0.3 line is not from the approved commit');
  const n = fresh.ends.length;
  const labels = new Set(fresh.ends.map((e) => e.shard));
  if (n < 1 || labels.size !== n || fresh.ends.some((_, k) => !labels.has(`${k}/${n}`))) throw new Error('the end lines are not exactly the shards 0/n to (n-1)/n');
  const limit = V03_TOTAL_CPU_MIN / n;
  for (const e of fresh.ends) {
    if (e.end !== true || !Number.isFinite(e.cpuMin) || !(e.cpuMin > 0)) throw new Error(`shard ${e.shard}: invalid CPU figure`);
    if (!Number.isFinite(e.cpuLimitMin) || !(Math.abs(e.cpuLimitMin - limit) <= 1e-9)) throw new Error(`shard ${e.shard}: wrong CPU limit`);
    // Compared with the limit computed here, never with the reported one.
    if (!(e.cpuMin <= limit)) throw new Error(`shard ${e.shard}: ${e.cpuMin.toFixed(2)} min is above its limit`);
  }
  const cpu = fresh.ends.reduce((t, e) => t + e.cpuMin, 0);
  if (!(cpu <= V03_TOTAL_CPU_MIN)) throw new Error(`total process CPU ${cpu.toFixed(1)} min is above the limit`);
  return out;
}
