import type { DomainId } from '@/core/assessment-engine/types';
import type { LifestyleVariable } from '@/types/lifestyle';

/**
 * Static, reviewed guide content (no generated text). One module per language implements
 * `GuideContent`; every claim carries an evidence level and reference ids.
 */
export type Evidence = 'strong' | 'moderate' | 'limited' | 'mixed';

/** Experiment template keys (see src/features/experiments/templates.ts). */
export type GuideExperimentKind =
  | 'less_short_video'
  | 'consistent_sleep'
  | 'less_late_screen'
  | 'more_reading'
  | 'focused_work';

export interface GuideFactor {
  id: string;
  title: string;
  body: string;
  evidence: Evidence;
  refs: string[];
  /** Lifestyle-log field the user's own data can be checked against, if any. */
  relatedVariable?: LifestyleVariable;
}

export interface GuideAction {
  id: string;
  title: string;
  body: string;
  evidence: Evidence;
  refs: string[];
  /** Offer this experiment template as "try it". */
  experimentKind?: GuideExperimentKind;
}

export interface DomainGuide {
  domain: DomainId;
  /** What the task measures, one or two sentences. */
  measures: string;
  /** What it does not measure. */
  doesNotMeasure: string;
  factors: GuideFactor[];
  actions: GuideAction[];
  /** Honest note on things with weak evidence (brain-training transfer, supplements). */
  weakEvidence: string;
}

export interface InfoCard {
  id: string;
  title: string;
  body: string;
  refs: string[];
}

export interface GuideReference {
  id: string;
  /** APA-style citation. */
  citation: string;
  /** DOI URL or stable URL. */
  url: string;
}

export interface GuideContent {
  domains: Record<DomainId, DomainGuide>;
  cards: InfoCard[];
  references: GuideReference[];
}
