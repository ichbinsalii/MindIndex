import type { AssociationSummary, ExtendedAnalysis } from './associations';
import type { DomainId } from '@/core/assessment-engine/types';
import { isActiveVariable } from '@/core/lifestyle/eligibility';
import type { ActiveLifestyleVariable, LifestyleVariable } from '@/types/lifestyle';

type Tested = ExtendedAnalysis['tested'][number];
type Untested = ExtendedAnalysis['untested'][number];

export type InsightRow = Tested & { variable: ActiveLifestyleVariable };
export type PendingRow = Untested & { variable: ActiveLifestyleVariable };

type Pin = { variable: LifestyleVariable; domain: DomainId };



function visible(row: Tested | Untested, pin?: Pin | null): boolean {
  return !(
    pin &&
    'domain' in row &&
    row.domain === pin.domain &&
    row.variable === pin.variable
  );
}

export function insightRows(summary: AssociationSummary, pin?: Pin | null) {
  const analysis: ExtendedAnalysis = summary.extended ?? summary.analysis;
  const reportable = analysis.tested
    .filter((row): row is InsightRow =>
      row.reportable && isActiveVariable(row.variable) && visible(row, pin),
    )
    .sort((a, b) => Math.abs(b.rho) - Math.abs(a.rho));

  const pending = analysis.untested
    .filter((row): row is PendingRow =>
      isActiveVariable(row.variable) && visible(row, pin),
    )
    .sort((a, b) => b.n - a.n);

  return {
    reportable,
    pending,
    tested: analysis.tested.some((row) => isActiveVariable(row.variable) && visible(row, pin)),
  };
}

export function remainingDays(n: number, minPairs: number): number {
  return Math.max(0, minPairs - n);
}
