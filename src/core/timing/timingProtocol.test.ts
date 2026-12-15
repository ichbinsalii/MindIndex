import { BATTERY_ORDER } from '../assessment-engine/registry';
import type { TrialRecord } from '../assessment-engine/types';
import { timingProtocol, type TimingSession } from './timingProtocol';

function trials(count: number, flagged: number): Pick<TrialRecord, 'practice' | 'flags'>[] {
  return Array.from({ length: count }, (_, index) => ({
    practice: false,
    flags: index < flagged ? ['timing_unstable'] : [],
  }));
}

function battery(index: number, rt = 250): TimingSession[] {
  return BATTERY_ORDER.map((assessmentId, task) => ({
    id: `session-${index}-${task}`,
    batteryId: `battery-${index}`,
    assessmentId,
    mode: 'full',
    status: 'completed',
    startedAtUtc: `2026-12-14T${String(index).padStart(2, '0')}:0${task}:00Z`,
    isDemo: false,
    device: {
      platform: 'ios',
      deviceClass: 'phone',
      osVersion: '18',
      model: null,
      installId: 'phone-a',
    },
    timing: {
      clock: 'performance.now',
      frameIntervalMedianMs: 16.7,
      frameIntervalP95Ms: 18,
      longFrameRatio: 0.05,
      quality: 'good',
    },
    metrics: assessmentId === 'reaction_time' ? { rt_median_ms: rt } : {},
    trials: trials(20, 1),
  }));
}

function normal(): TimingSession[] {
  return Array.from({ length: 5 }, (_, index) => battery(index, 250 + index * 10)).flat();
}

function summary(sessions: TimingSession[]) {
  return timingProtocol(sessions)[0]!.summary;
}

it('returns no diagnostics for empty or demo-only input', () => {
  expect(timingProtocol([])).toEqual([]);
  expect(timingProtocol(normal().map((s) => ({ ...s, isDemo: true })))).toEqual([]);
});

it('reports measured session fields and excludes practice trials', () => {
  const session = battery(0)[0]!;
  session.trials = [
    { practice: true, flags: ['timing_unstable'] },
    ...trials(4, 1),
  ];

  const result = timingProtocol([session])[0]!;
  expect(result.sessions[0]).toMatchObject({
    frameIntervalMedianMs: 16.7,
    frameIntervalP95Ms: 18,
    longFrameRatio: 0.05,
    quality: 'good',
    scoredTrials: 4,
    unstableTrials: 1,
    unstableShare: 0.25,
    reactionMedianMs: 250,
  });
  expect(result.summary.normalRunCount).toBe(1);
  expect(result.summary.qualityCheck).toBe('missing');
  expect(result.summary.reactionCheck).toBe('missing');
  expect(result.summary.unstableCheck).toBe('missing');
});

it('passes the inclusive thresholds and reports the frame range for review', () => {
  const sessions = normal();
  sessions[0]!.timing!.frameIntervalMedianMs = 16.5;

  const result = summary(sessions);
  expect(result).toMatchObject({
    normalRunCount: 5,
    frameMedianMinMs: 16.5,
    frameMedianMaxMs: 16.7,
    frameStability: 'review',
    goodRuns: 5,
    goodRunShare: 1,
    qualityCheck: 'pass',
    reactionSpreadMs: 40,
    reactionCheck: 'pass',
    unstableShare: 0.05,
    unstableCheck: 'pass',
  });
  expect(result.frameMedianSpreadMs).toBeCloseTo(0.2);
});

it('counts batteries rather than tasks and accepts exactly four good runs', () => {
  const sessions = normal();
  sessions[0]!.timing!.quality = 'fair';
  sessions[1]!.timing!.quality = 'poor';
  sessions[1]!.status = 'invalid';

  expect(summary(sessions)).toMatchObject({
    goodRuns: 4,
    goodRunShare: 0.8,
    qualityCheck: 'pass',
  });

  sessions[BATTERY_ORDER.length]!.timing!.longFrameRatio = 0.051;
  expect(summary(sessions)).toMatchObject({
    goodRuns: 3,
    goodRunShare: 0.6,
    qualityCheck: 'fail',
  });
});

it('fails a reaction spread above 40 ms and uses only reaction-task metrics', () => {
  const sessions = normal();
  sessions[0]!.metrics = { rt_median_ms: 249 };
  sessions[1]!.metrics = { rt_median_ms: 900 };
  expect(summary(sessions)).toMatchObject({
    reactionSpreadMs: 41,
    reactionCheck: 'fail',
  });
  sessions[0]!.metrics = {};
  expect(summary(sessions).reactionCheck).toBe('missing');
});

it('pools trial counts and fails above five percent', () => {
  const sessions = normal();
  sessions[0]!.trials = trials(1, 1);
  const result = summary(sessions);
  expect(result.unstableShare).toBeCloseTo(20 / 381);
  expect(result.unstableCheck).toBe('fail');

  sessions[0]!.trials = trials(100, 0);
  expect(summary(sessions).unstableShare).toBeCloseTo(19 / 480);
  expect(summary(sessions).unstableCheck).toBe('pass');
});

it('preserves missing timing, insufficient samples and missing trial lists', () => {
  const sessions = normal();
  sessions[0]!.timing = null;
  delete sessions[0]!.trials;
  sessions[1]!.timing = {
    clock: 'performance.now',
    frameIntervalMedianMs: null,
    frameIntervalP95Ms: null,
    longFrameRatio: null,
    quality: 'fair',
  };
  sessions[1]!.trials = [];
  sessions[2]!.trials = [{ practice: true, flags: ['timing_unstable'] }];

  const result = timingProtocol(sessions)[0]!;
  expect(result.sessions[0]).toMatchObject({
    frameIntervalMedianMs: null,
    frameIntervalP95Ms: null,
    longFrameRatio: null,
    quality: null,
    scoredTrials: null,
    unstableTrials: null,
    unstableShare: null,
  });
  expect(result.sessions[1]!.quality).toBeNull();
  expect(result.sessions[1]!.unstableShare).toBeNull();
  expect(result.sessions[2]!.unstableShare).toBeNull();
  expect(result.summary).toMatchObject({
    frameStability: 'missing',
    frameMedianSpreadMs: null,
    goodRuns: null,
    goodRunShare: null,
    qualityCheck: 'missing',
    unstableShare: null,
    unstableCheck: 'missing',
    reactionCheck: 'pass',
  });
});

it('rejects non-finite measurements, impossible ratios and nonpositive RTs', () => {
  const sessions = normal();
  sessions[0]!.timing!.frameIntervalMedianMs = Number.NaN;
  sessions[0]!.timing!.frameIntervalP95Ms = -1;
  sessions[0]!.timing!.longFrameRatio = 1.1;
  sessions[0]!.metrics = { rt_median_ms: 0 };
  const result = timingProtocol(sessions)[0]!;
  expect(result.sessions[0]).toMatchObject({
    frameIntervalMedianMs: null,
    frameIntervalP95Ms: null,
    longFrameRatio: null,
    quality: null,
    reactionMedianMs: null,
  });
  expect(result.summary.reactionCheck).toBe('missing');
});

it('keeps measured zero ratios and zero unstable trials', () => {
  const sessions = normal();
  for (const session of sessions) {
    session.timing!.longFrameRatio = 0;
    session.trials = trials(5, 0);
  }
  expect(summary(sessions)).toMatchObject({
    unstableShare: 0,
    unstableCheck: 'pass',
    qualityCheck: 'pass',
  });
});

it('uses the first five chronological full batteries without mutating the input', () => {
  const stress = [5, 6, 7].flatMap((index) => battery(index, 800));
  for (const session of stress) {
    session.timing!.quality = 'poor';
    session.timing!.longFrameRatio = 0.3;
    session.trials = trials(20, 20);
  }
  const sessions = [...normal(), ...stress].reverse();
  const before = sessions.map((s) => s.id);
  const result = timingProtocol(sessions)[0]!;
  expect(sessions.map((s) => s.id)).toEqual(before);
  expect(result.sessions).toHaveLength(32);
  expect(result.summary.normalBatteryIds).toEqual([
    'battery-0', 'battery-1', 'battery-2', 'battery-3', 'battery-4',
  ]);
  expect(result.summary.qualityCheck).toBe('pass');
  expect(result.summary.reactionCheck).toBe('pass');
  expect(result.summary.unstableCheck).toBe('pass');
});

it('lists daily and single sessions without including them in normal runs', () => {
  const daily = battery(0).map((s) => ({ ...s, mode: 'daily' as const }));
  const single: TimingSession = {
    ...battery(1)[0]!,
    mode: 'single',
    batteryId: null,
  };
  const result = timingProtocol([...daily, single])[0]!;
  expect(result.sessions).toHaveLength(5);
  expect(result.summary.normalRunCount).toBe(0);
});

it('does not substitute stress runs for incomplete, interrupted or duplicate batteries', () => {
  const sessions = [...normal(), ...battery(5)];
  sessions[0]!.status = 'interrupted';
  expect(summary(sessions).qualityCheck).toBe('missing');

  sessions[0]!.status = 'abandoned';
  expect(summary(sessions).reactionCheck).toBe('missing');

  sessions[0]!.status = 'completed';
  sessions[0]!.assessmentId = sessions[1]!.assessmentId;
  expect(summary(sessions).unstableCheck).toBe('missing');

  sessions.shift();
  expect(summary(sessions).qualityCheck).toBe('missing');
});

it('keeps installations separate and cannot assess an unknown installation', () => {
  const sessions = normal();
  const other = battery(5).map((s) => ({
    ...s,
    device: { ...s.device, installId: 'phone-b' },
  }));
  const unknown = battery(6).map((s) => ({
    ...s,
    device: { ...s.device, installId: '' },
  }));
  const results = timingProtocol([...sessions, ...other, ...unknown]);
  expect(results).toHaveLength(3);
  expect(results[0]!.summary.normalRunCount).toBe(5);
  expect(results[1]!.summary.normalRunCount).toBe(1);
  expect(results[2]!.installId).toBe('unknown');
  expect(results[2]!.sessions).toHaveLength(4);
  expect(results[2]!.summary.normalRunCount).toBe(0);
});
