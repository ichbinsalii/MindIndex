/// <reference types="node" />
/**
 * Copied into a temporary worktree of the pre-1.7.0 production revision by
 * scripts/provenance/pre-1.7.0-analytics.sh. Runs THAT revision's buildAnalytics on the
 * evaluation inputs and writes the projected outputs. Not run in the current tree.
 */
import * as fs from 'node:fs';

import { buildAnalytics } from '@/features/analytics/buildAnalytics';

import { projectAnalytics } from './analyticsProjection';

it('pre-1.7.0 analytics on the P0-4 evaluation inputs', () => {
  const inputs = JSON.parse(fs.readFileSync(process.env.P04_INPUTS as string, 'utf8')) as Record<string, { today: string; sessions: never[] }>;
  const out: Record<string, unknown> = {};
  for (const [name, d] of Object.entries(inputs)) out[name] = projectAnalytics(buildAnalytics(d.sessions, d.today, []));
  fs.writeFileSync(process.env.P04_OUTPUT as string, `${JSON.stringify(out)}\n`);
});
