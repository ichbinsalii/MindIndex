/**
 * Phase 6 target run (manifest docs/phase6/target-manifest-v0.2.json; spec docs/phase6/TARGET_RUN_SPEC_v0.2.md).
 * Research only. The manifest lists every cell; this module turns it into P6Cells and runs one cell with the
 * two-stage size rule. The opt-in runner is tests/research/phase6/p6-targets.test.ts.
 * Session 5: manifest v0.3 (draft, TARGET_RUN_SPEC_v0.3.md) is validated here but the runner only executes v0.2.
 */
import { DOMAIN_IDS, type DomainId } from '@/core/assessment-engine/types';
import { p6CellKey, type P6Cell, type P6Missing, type P6Stress } from './generatorV3';
import { accumulateTargetBlocks, finalizeTargets, stageTwoDatasets, type MultiTargetEstimate, type TargetSpec } from './target';

export interface TargetManifest {
  manifest: string;
  protocol: string;
  generator: string;
  seedPattern: string;
  looks: number[];
  specs: TargetSpec[];
  primarySpec: string;
  /** Specs whose MCSE drives the stage-2 size. */
  mcseSpecs: string[];
  batches: number;
  blockSize: number;
  stage1Datasets: number;
  maxDatasets: number;
  datasetUnit: number;
  mcseTarget: number;
  mcseLooksFrom: number;
  sesoi: number;
  analysedLooksFrom: number;
  /** t(19) cut-off of the sign and equivalence rule (two-sided 0.001). */
  signC: number;
  designNullAlpha: number;
  /** Bonferroni t(19) cut-off over every design-null target at analysed looks, all specs. */
  designNullC: number;
  designNullCount: number;
  /** `computedIn`: the cell's targets already exist (manifest v0.3 keeps the 47 cells of v0.2 for reference). */
  cells: { id: string; role: string; cell: P6Cell; computedIn?: string }[];
}

const STRESSES: readonly P6Stress[] = ['none', 'confound-weak', 'confound-strong', 'feedback', 'slip', 'level-shift', 't5'];
const MISSING: readonly P6Missing[] = ['none', 'mcar', 'informative'];

export function validateManifest(m: TargetManifest): void {
  const version = /^p6-target-manifest-(0\.[23])$/.exec(m.manifest)?.[1];
  if (!version) throw new Error('unknown manifest version');
  if (!m.seedPattern.startsWith(`p6target|v${version}|`)) throw new Error(`seed pattern must be p6target|v${version}|…`);
  if (m.stage1Datasets % (m.batches * m.blockSize) !== 0) throw new Error('stage 1 must fill whole batches of blocks');
  if (m.datasetUnit % (m.batches * m.blockSize) !== 0) throw new Error('the dataset unit must fill whole batches of blocks');
  if (m.maxDatasets % m.datasetUnit !== 0) throw new Error('the cap must be a multiple of the dataset unit');
  if (!m.specs.some((s) => s.name === m.primarySpec)) throw new Error('primary spec missing');
  if (!m.mcseSpecs.every((n) => m.specs.some((s) => s.name === n))) throw new Error('unknown MCSE spec');
  if (!(m.signC > 3) || !(m.designNullC > m.signC) || !(m.designNullCount > 0)) throw new Error('cut-offs not set');
  const ids = new Set<string>();
  const keys = new Set<string>();
  for (const c of m.cells) {
    if (ids.has(c.id)) throw new Error(`duplicate cell id ${c.id}`);
    ids.add(c.id);
    const key = p6CellKey(c.cell);
    if (keys.has(key)) throw new Error(`duplicate cell ${key}`);
    keys.add(key);
    if (!STRESSES.includes(c.cell.stress) || !MISSING.includes(c.cell.missing)) throw new Error(`bad cell ${c.id}`);
    if (c.cell.assignment) throw new Error('targets are for observational cells only');
    if (version === '0.2' && (c.cell.early || c.cell.carryover || c.computedIn)) throw new Error('not a manifest v0.2 cell');
    const e = c.cell.early;
    if (e && !(e.share > 0 && e.share < 1 && e.sMin > 0 && e.sMin <= 1 && Number.isFinite(e.stateSlope))) throw new Error(`bad early saving in ${c.id}`);
  }
}

export interface TargetCellRecord {
  id: string;
  role: string;
  key: string;
  stage1: number;
  datasets: number;
  mcseMaxStage1: number;
  mcseMaxFinal: number;
  /** max |θ̂| / MCSE over the cell's design-null targets at analysed looks (all specs). */
  designNullMaxAbsZ: number;
  /** designNullMaxAbsZ ≥ designNullC: the cell is not scored until the cause is found (spec §4). */
  designNullFlag: boolean;
  ms: number;
  /** [spec, look, domain index, θ̂, MCSE, mean rows, design null 0/1] */
  targets: [string, number, number, number, number, number, number][];
  batchThetas: Record<string, number[]>;
}

function primaryMcseMax(est: readonly MultiTargetEstimate[], m: TargetManifest): number {
  let mx = 0;
  for (const e of est) {
    if (!m.mcseSpecs.includes(e.spec) || e.look < m.mcseLooksFrom) continue;
    if (!Number.isFinite(e.mcse)) return NaN;
    mx = Math.max(mx, e.mcse);
  }
  return mx;
}

/** Runs one manifest cell: stage 1, the size rule, stage 2, then the design-null check. Seeds `${seedPattern}<cell key>|ds|<i>`. */
export function runTargetCell(m: TargetManifest, index: number, seedRoot = m.seedPattern, tick?: () => void): TargetCellRecord {
  const entry = m.cells[index];
  if (!entry) throw new Error(`no cell ${index}`);
  const domains = DOMAIN_IDS as readonly DomainId[];
  const prefix = `${seedRoot}${p6CellKey(entry.cell)}|ds`;
  const t0 = Date.now();
  const blocks = accumulateTargetBlocks(entry.cell, m.specs, m.looks, domains, prefix, 0, m.stage1Datasets, m.blockSize, tick);
  const est1 = finalizeTargets(entry.cell, blocks, m.specs, m.looks, domains, m.batches);
  const mcse1 = primaryMcseMax(est1, m);
  const total = stageTwoDatasets(m.stage1Datasets, mcse1, m.mcseTarget, m.datasetUnit, m.maxDatasets);
  if (total > m.stage1Datasets) {
    blocks.push(...accumulateTargetBlocks(entry.cell, m.specs, m.looks, domains, prefix, m.stage1Datasets, total, m.blockSize, tick));
  }
  const est = total > m.stage1Datasets ? finalizeTargets(entry.cell, blocks, m.specs, m.looks, domains, m.batches) : est1;
  let maxZ = 0;
  for (const e of est) {
    if (!e.designNull || e.look < m.analysedLooksFrom) continue;
    const z = Math.abs(e.theta) / e.mcse;
    maxZ = Number.isFinite(z) ? Math.max(maxZ, z) : Infinity;
  }
  const batchThetas: Record<string, number[]> = {};
  for (const e of est) batchThetas[`${e.spec}|${e.look}|${e.domain}`] = e.batchThetas;
  return {
    id: entry.id,
    role: entry.role,
    key: p6CellKey(entry.cell),
    stage1: m.stage1Datasets,
    datasets: total,
    mcseMaxStage1: mcse1,
    mcseMaxFinal: primaryMcseMax(est, m),
    designNullMaxAbsZ: maxZ,
    designNullFlag: !(maxZ < m.designNullC),
    ms: Date.now() - t0,
    targets: est.map((e) => [e.spec, e.look, DOMAIN_IDS.indexOf(e.domain), e.theta, e.mcse, e.meanRows, e.designNull ? 1 : 0]),
    batchThetas,
  };
}
