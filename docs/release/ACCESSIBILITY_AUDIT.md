# MINDINDEX accessibility audit

2026-12-14 · Static review of the main checkout. I inspected routes, shared components and features against AGENTS.md, traced trial timing into the assessment engine, checked English and Turkish copy and calculated token contrast. This was a code review only. I did not run the app or test a device. Paths below are relative to `src/`. A blocker prevents access to information essential to a task.

## Status (2026-12-14, Claude Code)

Palette update (2026-12-15, D-030): every text token still passes 4.5:1 on bg, surface and
surfaceAlt in both themes; the lowest is 4.65:1 (light warning on surfaceAlt).

Fixed:
- **Contrast.** New values are textTertiary `#5D6674` light and `#8591A1` dark, and signal
  `#1C7362` light. Each one is at least 4.6:1 on bg, surface and surfaceAlt.
- **44 pt.** Chips and segments use `minTarget` (44) on both axes.
- **Reduce Motion.** The stack and modal animations, and the ConfirmSheet fade, are set to `none`
  when Reduce Motion is on.

Not verified on a device:
- Reduce Motion behaviour.
- The 44 pt targets, with VoiceOver.

Also fixed:
- **Screen-reader notice.** It appears in the task intro, before Start and Skip, in both locales,
  with a "Leave for now" button. It shows only when a screen reader is on. On web it always shows,
  because react-native-web cannot detect a screen reader.
- **Device checks.** Checked on web at 375×812 by forcing the notice on, then reverted. Not yet
  checked with VoiceOver or TalkBack on a device.

Labels pass:
- **Row values.** Rows take a `valueLabel`. Today's rows read their value, or "no result today".
- **Spoken counts.** These now use `tPlural` (en/tr): IndexScale, Trends, and the
  sessions-in-period caption.
- **Explicit labels.** Added on About and Lifestyle Close, the onboarding goals and Back, and the
  Insights method toggle.
- **Guide cards.** The button now holds only the title. The body sits outside it, so it is still
  read once the card is open.
- **ConfirmSheet.** The backdrop is hidden from screen readers.
- **How it was checked.** On web, through the accessibility tree. Not yet with VoiceOver or
  TalkBack on a device.

Second pass (2026-12-14, Claude Code). These are code changes only and have not been checked on a device:
- **Stepper.** It is now one adjustable control. Its label is the field name, and its value is the
  formatted value or the empty label. The +/− buttons are touch-only and hidden from screen
  readers. Both inputs use `nextStepperValue`: + on an empty field sets `initial`, clamped to the
  limits, and − on an empty field does nothing. Values are rounded to 2 dp and clamped. An action
  is offered only when it would change the value. Covered by `tests/screens/accessibility.test.tsx`.
- **Quit sheet.** It is now a native `Modal`, so Android traversal stays inside it, and the
  Android back button closes it. When it opens, focus moves to its title, which is a header.
  When it closes, focus goes back to the quit button.
- **Announcements.** The interrupted and save-error states are announced once with
  `announceForAccessibility`. Each state uses a polite live region, and its title is a header.
- **Dynamic Type.** Body text has no scaling cap now. Display figures keep the 1.3× cap. Button
  and Segmented labels wrap. The N-back and Symbol Match stimulus boxes and the feedback line use
  `minHeight`. Task timings and scoring are unchanged.

Integrated pass on 2026-12-14
- The chart and weekly strip offer dated text rows. Gaps, zero values, reference ranges and
  markers are represented. The calendar switches to weekly rows at compact widths or large text.
- The task header can grow. The tab bar accounts for text scaling. Onboarding and preparation
  screens allow text to wrap or scroll. Lifestyle and experiment save errors expose alerts.
- Symbol pairs name both items in English and Turkish. All tasks offer a self-paced explanation
  with no clock, data capture or score. This leaves the timed visual protocol unchanged.
- Checked the Turkish mobile web preview for question selection and persistence, chart list
  navigation and calendar layouts at 375 and 320 px. Automated tests exercise both languages.

Open release checks include VoiceOver and TalkBack traversal, actual speech and timing, maximum
text sizes, target bounds and modal focus. A validated nonvisual measurement is still missing.
The findings and contrast table below record the original inspection before these changes.

## Findings

| Severity | File:line | Issue | Suggested fix |
| --- | --- | --- | --- |
| blocker | features/assessments/Glyph.tsx:25, features/assessments/TaskStage.tsx:168–184, 212–228 | Symbol Match hides every glyph with `aria-hidden`. The key has a generic label and the digits and Yes/No buttons have text, but VoiceOver has no glyph identity to compare with the key. | Give each shape a stable localized name. Expose each key pair and the current pair as separate spoken units without revealing the answer. Validate any adapted task separately. |
| blocker | features/assessments/ResponseSurface.tsx:34–39, features/assessments/TaskStage.tsx:61, 99, 133–146, core/assessment-engine/runner.ts:192–209 | VoiceOver double-tap has an activation handler. Reaction and go/no-go change the button label without an explicit onset announcement. The 2-back letter uses an Android live region and is separate from Match. Timing starts on the next frame independent of focus or speech. There is no speech-synchronized way to receive and act on each cue. | Offer an untimed, self-paced walkthrough with spoken cues and stable response focus. Keep it outside scoring. Preserve standard timing and validate a separate nonvisual protocol before comparing results. |
| should fix | app/assessment/[mode].tsx:278–297, features/assessments/ResponseSurface.tsx:11–12 | Neither locale tells users before practice or scoring that these visual timed tasks lack full screen-reader access or that assistive input changes response timing. The caveat appears in a code comment. | Explain the limitation before Start and Skip in both locales and provide a clear way back. |
| should fix | design-system/charts/TrendChart.tsx:99–120, app/(tabs)/trends.tsx:112, 132, 171, app/task/[id].tsx:99 | The chart exposes an image named by measure or count. The adjacent readout defaults to the last value. Inspecting earlier dates and gaps requires touch coordinates. | Provide a chronological text view with dates, values, units and missing days, or adjustable navigation with a spoken value for each point. |
| should fix | design-system/primitives/Row.tsx:50, app/(tabs)/today.tsx:177–181 | The grouped button label includes title and detail but omits the visible task value. | Include the formatted value or localized missing state in the accessible name or value. |
| should fix | app/assessment/[mode].tsx:179–189 | The quit overlay sets iOS modal isolation on the inner panel. The underlying screen is a sibling of the outer overlay. The background remains in the Android accessibility tree. | Use a native modal or isolate the outer overlay and hide background descendants while open. Move focus to the title and restore it on dismissal. |
| should fix | design-system/primitives/Stepper.tsx:32–36, 55–64 | The adjustable parent lacks explicit focusability and contains two accessible buttons. Its actions also differ from the buttons when empty. Increment computes initial plus one step and decrement can set a value. | Use one accessible adjustable control or separately labelled buttons with a spoken value. Share initialization, bounds and rounding across inputs. |
| should fix | design-system/primitives/ChoiceChips.tsx:32, design-system/primitives/Segmented.tsx:33 | Both allow 40 pt targets with no hit expansion. Neither enforces a 44 pt minimum width. | Apply the shared 44 pt minimum on both axes and wrap options when needed. |
| should fix | design-system/primitives/Text.tsx:29, design-system/primitives/Segmented.tsx:43, design-system/primitives/Button.tsx:77 | Scaling stops at 1.3× for figures and 2× elsewhere. Options are limited to one line and button labels to two. | Allow full scaling and wrapping. Stack options and let buttons grow at large sizes. |
| should fix | features/assessments/TaskStage.tsx:133–139, 214–220, 247–250, app/assessment/[mode].tsx:121–127, app/onboarding.tsx:206–223, app/(tabs)/_layout.tsx:29–33 | Text sits in fixed-height containers. At the configured 1.3× cap the 2-back line needs 171.6 pt in 140 pt and the symbol digit needs 119.6 pt in 110 pt. Headers and tab bar also have fixed heights. | Use minimum heights and measure scaled content before trials. Reserve stable space for cues and let navigation labels reflow. |
| should fix | app/lifestyle.tsx:141–145, app/experiments/new.tsx:161–165, app/assessment/[mode].tsx:158–174 | Save failures and interrupted task states insert ordinary text without a live region, announcement or focus transfer. | Announce the change once using a persistent Android live region and an iOS announcement or focus transfer to the new heading. |
| should fix | app/_layout.tsx:48–60, design-system/primitives/ConfirmSheet.tsx:32 | Stack fades, bottom slides and the confirmation fade are requested unconditionally. Only onboarding checks Reduce Motion. | Use `useReducedMotion` to select `none` for stack and modal animations when enabled. |
| should fix | design-system/tokens/color.ts:41, 61, 65, app/week.tsx:66, app/(tabs)/profile.tsx:78 | Tertiary captions miss body AA on both backgrounds in both themes. The light signal status text also misses on bg. | Use textSecondary for small copy or adjust these foregrounds to reach 4.5 across their intended backgrounds. |
| minor | app/about.tsx:14, app/lifestyle.tsx:77, app/onboarding.tsx:90, 220, app/guide/index.tsx:38, app/(tabs)/insights.tsx:93 | These controls rely on descendant text for naming and lack the explicit label required by AGENTS.md. | Reuse the localized visible action, goal or question as the label. Keep checked and expanded states separate. |
| minor | design-system/primitives/ConfirmSheet.tsx:33 | The dismiss backdrop has a cancel label but no role and precedes the panel in source order. | Hide the redundant backdrop from accessibility traversal and retain the explicit Cancel button. |
| minor | features/dashboard/IndexScale.tsx:54, app/(tabs)/trends.tsx:112, 132 | Spoken counts hard-code English “of”, “days” and “sessions” in both locales. | Use localized count strings with plural forms. |

Timing references in `core/assessment-engine/tasks/` are `reactionTime.ts:17` (1,500 ms), `sustainedAttention.ts:23` (800 ms), `workingMemory.ts:22–23` (500 ms visible, 2,000 ms to respond) and `symbolMatch.ts:23–25` (6,000 ms per scored pair within a mode limit). Actual speech delivery and latency remain untested.

## WCAG AA contrast

I converted the opaque sRGB values in `design-system/tokens/color.ts:33–70` to linear channels, computed relative luminance with weights 0.2126, 0.7152 and 0.0722, then divided lighter luminance plus 0.05 by darker luminance plus 0.05. Ratios are rounded to two decimals. **Bold** fails body text (4.5:1). † also fails large text (3:1). These are base pairs before opacity or overlays.

| Text token | Light bg | Light surface | Dark bg | Dark surface |
| --- | ---: | ---: | ---: | ---: |
| text | 16.53:1 | 17.72:1 | 17.74:1 | 15.93:1 |
| textSecondary | 6.43:1 | 6.89:1 | 8.39:1 | 7.53:1 |
| textTertiary | **3.32:1** | **3.56:1** | **4.38:1** | **3.93:1** |
| accent | 5.91:1 | 6.34:1 | 9.38:1 | 8.42:1 |
| signal | **4.42:1** | 4.74:1 | 11.19:1 | 10.05:1 |
| warning | 5.04:1 | 5.41:1 | 10.27:1 | 9.22:1 |
| onAccent | **1.07:1†** | **1.00:1†** | **1.00:1†** | **1.11:1†** |

The onAccent row is a reference check only. Its intended pairing on accent passes at 6.34:1 light and 9.38:1 dark.

## Device checks still required

- With VoiceOver and TalkBack, swipe through onboarding, tabs, rows, steppers, charts and dialogs in both languages. Verify names, values, state, traversal order, modal containment and focus return.
- Run each practice task. Record which cues, feedback and interruptions are spoken, whether focus stays on the response target and whether double-tap registers once within the window. Trigger save errors and verify announcements.
- On a compact phone at the largest Dynamic Type or Android font and display sizes, inspect tabs, headers, options, task keys, stimuli and sheets for clipping, overlap and unreachable actions. Measure touch bounds including switches and text links.
- Enable Reduce Motion before launch and check navigation, onboarding and confirmations on both platforms.
