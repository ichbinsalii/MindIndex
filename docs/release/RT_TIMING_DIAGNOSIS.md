# Reaction time: diagnosis without a camera (D-079)

**Status: diagnosis read on 2026-12-27 (section 5). The fix (D-080, reaction 1.1.0) was confirmed on the
owner's phone by five new runs on 2026-12-28 (section 7).** The rules in section 3 were written before any recording; the
clarification below them was not. Background: `S4A_FINDING_RT_TIMING.md` (F-S4A-1).

## 1. Question

On the owner's phone 30 of 65 reaction trials were set aside as `timing_unstable` (export of
2026-12-21), so nearly every run is invalid. The stored data cannot say whether the times of those
trials are wrong or whether the rule is. The camera measurement (R2) would answer that against the
physical screen. This diagnosis answers a narrower question from inside the phone: **was the light
drawn when the app says it was?**

## 2. What the build records

*As built for the diagnosis. Since D-080 the module also times the reaction test itself, in every build.*

EAS profile `diagnosis` (the `preview` build plus `EXPO_PUBLIC_TIMING_DIAGNOSIS=1`). In every other build
the screen, the listener and the native calls are off; the small Android module is included but unused.

Per scored trial of a single reaction test: planned wait; request for the light; commit; onset callback;
touch as handled by the app and as dated by Android (`MotionEvent.getEventTime`); result of the flag
rule. Per run: the timer loop; every frame that Android reports as drawn (`FrameMetrics`); changes of the
refresh rate; Android version, power saving, thermal status; both Android clocks against the app clock.

- The test itself, its rules, its scoring and the stored records are unchanged (tested: same records with
  and without the listener). `src/core/assessment-engine` and `src/core/scoring-engine` are untouched.
- Recordings stay in memory and leave the phone only when the person shares the file. The file holds
  reaction times: never commit it.
- Calculation: `src/core/timing/reactionDiagnosis.ts`. Native part: `modules/timing-probe`.

**Procedure:** power saving off, usual grip, three single reaction tests, then share the file
before leaving the app. Save or send it completely before returning: the temporary file is deleted then.

## 3. Rules, fixed before the data

O is the onset the app used, G the completion of the frame with the light, g = G − O, and B the median of
g over all hits of the three runs. A hit is **wrong** when |g − B| > 20 ms. The limits are those of the
finding, section 8; none is new.

| Step | Condition | Consequence |
|---|---|---|
| Usable | At least 10 set-aside and 10 kept hits with a frame, and a clock difference of at most 1 ms | Otherwise inconclusive: repeat once, propose no change |
| Onset is right | Over all hits: robust SD(g) ≤ 10 ms, SD(g) ≤ 12 ms, and no kept hit with \|g − B\| > 50 ms | See the next two rows |
| … and fewer than half of the set-aside hits are wrong | | The rule discards good trials. Propose to judge a trial by its own frame instead of the timer loop |
| … and at least half are wrong | | The rule is right. Propose to make drawing the light cheaper |
| Onset is not right | | Propose to date the light by its frame, and to set a trial aside when the frame is missing |
| Touch | 95 % of the touch delays ≤ 5 ms | Leave it. Otherwise propose Android's touch time |

**Clarification, 2026-12-27.** Written after the on-screen summary of the first test had been seen (3 of 19
trials set aside, all by the timer loop) and before the other tests. The rule "repeat once" did not say how.
If three tests give fewer than ten set-aside hits, three more follow, and all six are read together, B
included. Only the number of set-aside trials decides this, never the times. If there are still fewer than
ten, the diagnosis is inconclusive and no change is proposed. No limit changes.

**Lost recordings, 2026-12-27.** One test and then three more were taken, and their recordings were gone when
the app was opened again: they are held in memory only, a weakness of this build. Only the summaries on the
screen were seen (3 of 19 and 21 of 53 trials set aside, all by the timer loop; every 95 % touch delay above
5 ms). They decide nothing. The next three tests are the ones that are read, whatever their summaries show.

Every proposal goes to the owner first and needs a new task version; old records stay as they are. It is
accepted only if at most 10 % of the trials are set aside and the medians of five runs lie within 40 ms.

## 4. What this cannot show

- G is when the frame was handed to the display system, not when the panel lit. The delay after it, and
  the delay of the touch panel, stay unknown. If they are constant they cancel in a comparison with
  oneself; whether they are is not tested here.
- One phone, one build, normal conditions. Nothing about other phones or about power saving.
- The listener adds a little work of its own. The share of set-aside trials is reported next to the earlier
  46 % so that a large difference would show.
- The camera measurement stays required before a release (D-065, item 4).

## 5. Result, 2026-12-27

Three single tests, 60 trials, 7 false starts, 53 hits; every hit has a frame. Android 16, 120 Hz mode, power
saving off, thermal status "light", no lost frame report. Read twice, with a separate script and with the
code of the app; the same counts.

| Step | Found | Limit | Outcome |
|---|---|---|---|
| Usable | 26 set-aside and 27 kept hits; clock difference at most 0.94 ms | 10 and 10; 1 ms | Usable |
| Onset is right | B 4.0 ms; robust SD 0.8 ms; SD 5.5 ms; kept hits with an error > 50 ms: 0 | 10; 12; 0 | Right |
| Set-aside hits that are wrong | 1 of 26 (the light was drawn 36 ms before the noted onset) | half | **The rule discards good trials** |
| Kept hits that are wrong | 0 of 27; largest error 5.7 ms | | |
| Touch delay | Median 11 ms, 95 % 38 ms, 5 to 46 ms | 95 % ≤ 5 ms | **Propose Android's touch time** |

The share of set-aside hits, 49 %, is close to the earlier 46 %.

**Is the matched frame the light?** Nothing was drawn during any of the 53 waits, and every matched frame
began after the commit.

**Why trials are set aside.** After the light the loop pauses: in 50 of 53 trials an interval of more than
25 ms begins after the noted onset, so it cannot have delayed it. The rule compares that pause with twice the
median interval of the loop, and the median alternates between about 9 ms and about 16 ms. In the fast state
the pause counts as long (16 of 17 trials set aside), in the slow state mostly not (10 of 36). The rule mainly
reads the state of the loop. This table was made after the data and is an explanation, not one of the rules.

**Proposal, approved by the owner the same day (D-080).** For the reaction test only: set a trial aside when its frame is missing or lies
more than 20 ms from the noted onset, and use Android's touch time. On these recordings 1 of 53 hits would be
set aside and all three runs, which are invalid today, would be valid. The same data suggested and tested
this, so five new runs have to confirm it.

**Weak points.**
- The limit of 40 ms between the medians of five runs also contains the person. The three runs lie further
  apart than that with the present and with the proposed timing, while the onset error is a few milliseconds.
  The limit stays as it is; if it fails, that alone does not show a timing error.
- One phone, one sitting, 53 hits. The other tasks use the same rule and were not examined.
- Section 4 holds unchanged. Without a camera the delay of the panel is unknown.

## 6. Confirmation, fixed before the data (2026-12-27)

Five single reaction tests with version 1.1.0, one after the other, in the `diagnosis` build. All five count,
whatever their summaries show. An interrupted run is repeated.

| Check | Limit | Source |
|---|---|---|
| Trials set aside, all five runs together | ≤ 10 % | Section 3 |
| Distance between the lowest and the highest median of the five runs | ≤ 40 ms | Section 3 |
| Every run timed by Android's reports (`timing.clock`), clock difference | all five; ≤ 1 ms | Section 3 |

- **All three hold:** the fix is confirmed on this phone.
- **More than 10 % set aside:** not confirmed. The file shows for each trial whether its frame was far from the
  onset, missing, or reported too late.
- **Only the 40 ms fail:** not confirmed, and not proof of a timing error either (section 5, weak points). The
  owner decides what follows; the limit is not moved.
- The file also shows what the earlier rule would have set aside in the same runs. From file version 2 on, each
  frame carries the moment its drawing began, and the light is the first frame drawn after the commit
  (D-080, correction after the review). This changes no frame of section 5.

## 7. Result of the confirmation, 2026-12-28

Five single tests, one after the other, `diagnosis` build from `1333239`. 100 trials: 88 hits and 12 false
starts, 11 of them before the light was requested. Android 16, 120 Hz mode, power saving off, thermal status
"none", no lost frame report. Read twice, with a separate script and with the code of the app; the same counts.

| Check | Found | Limit | Outcome |
|---|---|---|---|
| Trials set aside, all five runs | 0 of 89 with a light | ≤ 10 % | Holds |
| Distance between the lowest and the highest median | within the limit, but close to it | ≤ 40 ms | Holds |
| Runs timed by Android's reports; clock difference | five of five; at most 0.97 ms | all; ≤ 1 ms | Holds |

**The fix is confirmed on this phone.** All five runs are valid.

- **The earlier rule** would have set aside 49 of the same 89 trials, at least 9 in each run, and all five runs
  would have been invalid.
- **Onset:** in the 88 hits the light was drawn between 3.0 ms before and 4.9 ms after the noted onset.
- **Touch:** the app handled it a median of 10 ms late, 95 % within 32 ms, at most 46 ms. That delay is no longer part
  of the result.
- **The rules corrected in the review were needed in two trials.** In one, the frame with the light belonged to a
  vsync 0.1 ms before the commit, and its drawing began after it; a rule that starts at the vsync would have
  set this good trial aside. In the other, Android dated the touch 1.8 ms before the request for the light and
  the app handled it 37 ms after the request; it counts as a false start.

**Weak points.**
- The 40 ms hold only just. With this many trials, chance alone would put five runs of an unchanging person
  above the limit in about 1 of 25 cases (resampling, made after the data). A later set of five can
  therefore fail without a timing error.
- One phone, one sitting, cool and not saving power. The `preview` build has the same measurement without
  the listener of the diagnosis; it was not measured by itself.
- This is not the camera measurement. Section 4 holds unchanged, and the criteria of the finding (section 8
  there) and the matrix checks T1 and T3 are not passed by it.
