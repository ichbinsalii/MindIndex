<!-- Codex read-only colour proposal, 2026-12-16. Agreed version: docs/COLOR_PLAN.md -->

# A. Audit of the current colour system

**Recommendation: warm paper, blue-black ink and deep petrol teal.** Keep the current backgrounds and text colours. Replace the bright blue action colour with a petrol teal. Separate the look of measurements from the look of actions. Strengthen control boundaries, and give demo data its own colour.

Codex read the design tokens, theme provider, chart components, primitives, dashboard, assessment stages, feature screens, brand-asset generator and existing tests on `ui/declutter`. The ratios below are WCAG contrast ratios. Translucent colours were composited onto their backgrounds first. No files were changed.

## A1. Existing palette

Source: `src/design-system/tokens/color.ts`, documented in D-030. Eight-digit hex values are the existing RGBA colours.

| Token | Light | Dark | Current use |
|---|---|---|---|
| `bg` | `#F6F4EF` | `#0A1220` | Screens, navigation, launch reveal, chart selection |
| `surface` | `#FDFCFA` | `#111B2E` | Sheets, selected segments, reaction task |
| `surfaceAlt` | `#ECE9E2` | `#18243A` | Neutral tags, segmented background, pressed calendar dates |
| `hairline` | `#12161D1A` | `#A3AEC224` | Dividers, sheet borders, progress tracks, task boundaries |
| `outline` | `#12161D38` | `#A3AEC247` | Buttons, switches, scrubber, inputs, chart reference line |
| `text` | `#12161D` | `#EEF2F8` | Primary text, scores, glyphs, chart crosshair |
| `textSecondary` | `#4A5261` | `#A3AEC2` | Supporting copy, icons, readings |
| `textTertiary` | `#5C6474` | `#8592A8` | Captions, dates, inactive tabs, missing values |
| `accent` | `#2450C8` | `#82A8FF` | Actions, charts, navigation, progress, demo, selected states |
| `onAccent` | `#FFFFFF` | `#0A1220` | Primary button text, checkmarks |
| `accentSoft` | `#2450C81A` | `#82A8FF24` | Accent tags, selected dates |
| `signal` | `#1C7362` | `#80D6C3` | Profile status, practice feedback, illustrations |
| `signalSoft` | `#1E7E6A1A` | `#80D6C324` | Signal tag background |
| `warning` | `#8E5D0E` | `#E7B66D` | Errors and the delete-all row |
| `warningSoft` | `#8E5D0E1A` | `#E7B66D24` | Warning tag background |
| `band` | `#1C73621A` | `#80D6C31A` | Usual range in charts and index scale |
| `overlay` | `#12161D73` | `#040810B8` | Confirmation and assessment-quit scrims |
| `stimulusGo` | `#2D5BA8` | `#8CB7FF` | Timed attention stimulus |
| `stimulusLit` | `#1C7362` | `#80D6C3` | Reaction stimulus |
| `onStimulus` | `#FBFAF7` | `#0B1018` | Reaction stimulus centre |

`ThemeProvider` resolves light, dark and system correctly and syncs the native root background with `color.bg`. That architecture stays.

## A2. Current contrast

Each cell is foreground on `bg / surface / surfaceAlt`. The targets are 4.5:1 for text and 3:1 for control boundaries and meaningful graphics.

| Foreground | Light | Dark |
|---|---|---|
| Primary | 16.50 / 17.68 / 14.95 | 16.68 / 15.32 / 13.82 |
| Secondary | 7.15 / 7.67 / 6.49 | 8.38 / 7.70 / 6.94 |
| Tertiary | 5.41 / 5.80 / 4.91 | 5.96 / 5.47 / 4.94 |
| Accent | 6.25 / 6.70 / 5.67 | 8.03 / 7.37 / 6.65 |
| Signal | 5.19 / 5.57 / 4.71 | 11.00 / 10.10 / 9.11 |
| Warning | 5.13 / 5.50 / 4.65 | 10.10 / 9.27 / 8.36 |

All six text-like tokens pass on all three surfaces, so the text hierarchy needs no change. The problems are in composed controls, opacity tricks and tinted backgrounds.

| Current pairing | Light | Dark | Assessment |
|---|---:|---:|---|
| `onAccent` on `accent` | 6.87 | 8.03 | Pass |
| Hairline on background | 1.22 | 1.26 | Decorative only |
| Outline on background | 1.60 | 1.74 | Too weak for essential boundaries |
| Outline on surface | 1.62 | 1.76 | Too weak |
| Selected segment surface against rail | 1.18 | 1.11 | Selection too subtle |
| Switch thumb against active track | 6.70 | 2.08 | Dark thumb fails |
| Accent on accentSoft over bg | 5.40 | 6.39 | Pass |
| Signal on signalSoft over bg | 4.57 | 8.34 | Marginal in light |
| Warning on warningSoft over bg | 4.51 | 7.82 | Marginal in light |
| Signal on signalSoft over surfaceAlt | 4.16 | 6.62 | Light fails |
| Warning on warningSoft over surfaceAlt | 4.11 | 6.31 | Light fails |
| Primary button pressed (opacity 0.78) on bg | 4.32 | 5.31 | Light fails |
| Primary button disabled (opacity 0.4) on bg | 1.99 | 2.27 | Hard to read |
| Accent text at opacity 0.6 on bg | 2.77 | 3.62 | Fails |

## A3. Component inconsistencies

| Area | Finding | Decision |
|---|---|---|
| Brand | The icon generator uses older paper, ink and blue values. | Sync assets with the semantic palette. |
| Demo | `DemoBadge` uses the same accent tag as other highlighted content. | Add dedicated slate demo colours. |
| Charts | Every `TrendChart` path and point uses `accent`, including lifestyle charts. | Give composite, each task and lifestyle their own series colour. |
| Usual range | The green-tinted band suggests a desirable zone. | Use neutral blue-grey with visible edges. |
| Chart reference line | Uses low-contrast `outline`. | Add a stronger reference stroke. |
| Index scale | The accent marker looks like an interactive control. | Use composite ink for the marker. |
| Calibration | Filled dots use accent, the current dot has an accent border, and future connections use a faint outline. | Define completed, current and pending roles. |
| Progress | Assessment, onboarding and rhythm each combine text, accent and hairline differently. | Share progress tokens. |
| Scrubber | Track and unfilled dots share the faint outline. Fill, filled dots and thumb all use accent. | Separate track, fill, dots, thumb and thumb edge. |
| Segmented | Selection relies on a tiny surface difference and a hairline. | Use accent text, soft fill and a visible selected border. |
| Toggle | Dark active thumb is 2.08:1. | Use state-dependent thumb colours. |
| Buttons | Pressed and disabled states fade the whole component. | Use explicit foreground and background pairs. |
| Focus | No consistent focus colour on custom controls. | Add one shared focus treatment. |
| Profile | Delete-all uses warning amber. Success, no-data and errors can all render through `signal`. | Separate technical error, info status and destructive confirmation. |
| Insights | Association strength uses an accent tag. | Use neutral tags for all strengths. |
| Guide | Strong and moderate evidence get accent, limited and mixed get neutral. | Treat all evidence levels equally, with explicit labels. |
| Assessment | Correct practice feedback uses signal green. | Use neutral feedback text with explicit wording. |
| Measurement anatomy | Response ticks use secondary text at 0.6 opacity. | Use a solid graphical token. |

## A4. Hard-coded colours outside tokens

| File | Existing value | Decision |
|---|---|---|
| `app.json` lines 10, 21, 56 | `#F6F4EF` | Keep in sync with light `bg`. |
| `app.json` line 60 | `#0A1220` | Keep in sync with dark `bg`. |
| `src/features/report/buildReport.ts` line 231 | `#ffffff` | Replace with an explicit print-paper token. |
| `scripts/make-icons.py` | RGB tuples for old paper, ink, night and accent | Replace with values from the approved palette. |

The icon generator and the runtime already disagree:

| Role | Generator | Runtime |
|---|---|---|
| Light paper | `#F4F2ED` | `#F6F4EF` |
| Light ink | `#0E141C` | `#12161D` |
| Light accent | `#2D5BA8` | `#2450C8` |
| Night | `#0B1018` | `#0A1220` |
| Night ink | `#F4F7FB` | `#EEF2F8` |
| Night accent | `#8CB7FF` | `#82A8FF` |

`BrandMark.tsx` loads raster splash images. Changing the runtime accent alone will not change the monogram. There are no raw hex colours in the React Native component files. The bigger problem is shared tokens used for unrelated purposes.

---

# B. Proposed palette

## B1. Art direction

Keep the ivory paper and the navy-black dark surface. Use petrol teal for interaction, navigation and the brand dot. Use dark ink for the composite reading. Reserve restrained mineral colours for telling the tasks apart. The design must still read in greyscale.

This revises D-030's blue brand decision on purpose. The fixed assessment stimulus colours stay as they are.

## B2. Foundation

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `bg` | `#F6F4EF` | `#0A1220` | Main paper |
| `surface` | `#FDFCFA` | `#111B2E` | Sheets, contained controls |
| `surfaceAlt` | `#ECE9E2` | `#18243A` | Rails, neutral labels, pressed surfaces |
| `hairline` | `#DCDAD3` | `#29374B` | Decorative separators |
| `outline` | `#777E85` | `#77869D` | Essential control boundaries |
| `text` | `#12161D` | `#EEF2F8` | Titles, readings, body |
| `textSecondary` | `#4A5261` | `#A3AEC2` | Explanations, secondary data |
| `textTertiary` | `#5C6474` | `#8592A8` | Metadata, labels |
| `overlay` | `#12161D73` | `#040810B8` | Modal scrim |
| `printPaper` | `#FFFFFF` | `#FFFFFF` | PDF only |

Hairlines, outlines and soft fills become opaque, so they look the same on nested surfaces. The scrim stays translucent.

## B3. Interaction and brand

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `accent` | `#00675F` | `#85D7C8` | Primary action, active nav, links, brand dot |
| `accentPressed` | `#004E49` | `#A7EADD` | Pressed primary action |
| `accentSoft` | `#DCEDE8` | `#173A39` | Selected options and dates |
| `onAccent` | `#FFFFFF` | `#0A1220` | Filled button content |
| `focusRing` | `#00675F` | `#85D7C8` | Keyboard focus |
| `focusGap` | `#F6F4EF` | `#0A1220` | Gap around filled controls |
| `disabledBg` | `#ECE9E2` | `#18243A` | Disabled fill |
| `disabledFg` | `#5C6474` | `#8592A8` | Disabled labels and icons |
| `disabledOutline` | `#777E85` | `#77869D` | Disabled boundary |

## B4. Status and semantic

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `info` | `#4A5261` | `#A3AEC2` | Neutral informational tag |
| `infoSoft` | `#ECE9E2` | `#18243A` | Neutral tag fill |
| `demo` | `#3E566B` | `#BBD1E5` | Demo label |
| `demoSoft` | `#E3EAF0` | `#243649` | Demo label fill |
| `warning` | `#805207` | `#FFCB83` | Technical failure or reliability issue only |
| `warningSoft` | `#F9ECD4` | `#402E18` | Technical notice background |
| `destructive` | `#913D30` | `#FFB4A6` | Irreversible confirmation action |
| `destructiveSoft` | `#F8E5DF` | `#442721` | Destructive pressed surface |

- **Remove `signal` and `signalSoft`** after migrating their users.
- **No global success colour.** Saves, exports and progress are shown with text, checkmarks and position.
- **Destructive colour appears only at the final irreversible decision.** The Profile delete-all row stays neutral. The confirmation sheet uses the brick colour, and Cancel stays the dominant safe action. The same applies to a restore that overwrites existing data.

## B5. Charts and measurement

| Token | Light | Dark | Marker / style |
|---|---|---|---|
| `chartComposite` | `#12161D` | `#EEF2F8` | Solid line, circle |
| `chartReaction` | `#225C94` | `#91C7FF` | Blue, circle |
| `chartAttention` | `#915509` | `#F2B66E` | Ochre, square |
| `chartMemory` | `#006D63` | `#89D5C5` | Petrol, diamond |
| `chartSymbol` | `#98435C` | `#EFAABF` | Muted rose, triangle |
| `chartLifestyle` | `#4A5261` | `#A3AEC2` | Slate, dashed line |
| `band` | `#E1E6E9` | `#223349` | Usual-range fill |
| `bandEdge` | `#777E85` | `#77869D` | Range boundary |
| `chartReference` | `#4A5261` | `#A3AEC2` | Dashed median |
| `chartCursor` | `#12161D` | `#EEF2F8` | Selected date, crosshair |
| `chartCursorFill` | `#F6F4EF` | `#0A1220` | Selected-point interior |
| `chartEvent` | `#4A5261` | `#A3AEC2` | Experiment or context marker |
| `chartGrid` | `#DCDAD3` | `#29374B` | Decorative grid |

Task colours are categorical. They never vary with a result's size, direction or quality. Tasks keep separate charts and headings, each with its own marker shape, and the readings list stays. If series are ever overlaid, add line patterns and direct labels. Missing dates stay as gaps. Codex did not run a colour-vision simulator, so that check is still required before claiming the palette is colour-blind safe.

## B6. Progress and controls

| Token | Light | Dark |
|---|---|---|
| `progressComplete` | `#00675F` | `#85D7C8` |
| `progressCurrent` | `#00675F` | `#85D7C8` |
| `progressPending` | `#777E85` | `#77869D` |
| `progressEmpty` | `#F6F4EF` | `#0A1220` |
| `controlTrack` | `#777E85` | `#77869D` |
| `controlFill` | `#00675F` | `#85D7C8` |
| `controlThumb` | `#00675F` | `#85D7C8` |
| `controlThumbEdge` | `#FFFFFF` | `#0A1220` |
| `controlDot` | `#777E85` | `#77869D` |
| `controlDotFilled` | `#FFFFFF` | `#0A1220` |
| `switchThumbOn` | `#FFFFFF` | `#0A1220` |
| `switchThumbOff` | `#FFFFFF` | `#0A1220` |
| `controlClear` | `#4A5261` | `#A3AEC2` |

Completed progress is a filled mark. Current is a hollow accent ring. Pending is a hollow neutral ring.

## B7. Fixed assessment colours (preserve exactly)

| Token | Light | Dark |
|---|---|---|
| `stimulusGo` | `#2D5BA8` | `#8CB7FF` |
| `stimulusLit` | `#1C7362` | `#80D6C3` |
| `onStimulus` | `#FBFAF7` | `#0B1018` |
| `stimulusInk` | `#12161D` | `#EEF2F8` |
| `stimulusSecondary` | `#4A5261` | `#A3AEC2` |
| `stimulusSurface` | `#FDFCFA` | `#111B2E` |
| `stimulusBackground` | `#F6F4EF` | `#0A1220` |

The last four are new aliases pinned to today's rendered values. The translucent task boundaries also move to dedicated tokens, so a design-system change can't alter the stimulus environment silently:

| Token | Light | Dark |
|---|---|---|
| `stimulusHairline` | `rgba(18,22,29,0.10)` | `rgba(163,174,194,0.14)` |
| `stimulusOutline` | `rgba(18,22,29,0.22)` | `rgba(163,174,194,0.28)` |

## B8. Computed contrast, proposed palette

### Foregrounds on `bg / surface / surfaceAlt`

| Foreground | Light | Dark |
|---|---|---|
| Primary | 16.50 / 17.68 / 14.95 | 16.68 / 15.32 / 13.82 |
| Secondary / info | 7.15 / 7.67 / 6.49 | 8.38 / 7.70 / 6.94 |
| Tertiary / disabled | 5.41 / 5.80 / 4.91 | 5.96 / 5.47 / 4.94 |
| Accent / focus | 6.15 / 6.60 / 5.58 | 11.20 / 10.29 / 9.28 |
| Accent pressed | 8.74 / 9.37 / 7.92 | 13.80 / 12.67 / 11.43 |
| Demo | 6.95 / 7.45 / 6.30 | 11.93 / 10.95 / 9.88 |
| Warning | 6.11 / 6.55 / 5.54 | 12.61 / 11.57 / 10.44 |
| Destructive | 6.56 / 7.03 / 5.94 | 11.01 / 10.11 / 9.12 |
| Outline | 3.74 / 4.01 / 3.39 | 5.07 / 4.66 / 4.20 |
| Hairline | 1.27 / 1.36 / 1.15 | 1.56 / 1.43 / 1.29 |

The new outline clears 3:1 on all three surfaces. Hairlines stay quiet and must never be the only way to identify a control.

### Explicit pairs

| Pair | Light | Dark |
|---|---:|---:|
| `onAccent` / `accent` | 6.76 | 11.20 |
| `onAccent` / `accentPressed` | 9.61 | 13.80 |
| `accent` / `accentSoft` | 5.58 | 7.38 |
| `text` / `accentSoft` | 14.96 | 10.99 |
| `textSecondary` / `accentSoft` | 6.49 | 5.52 |
| `info` / `infoSoft` | 6.49 | 6.94 |
| `demo` / `demoSoft` | 6.29 | 7.87 |
| `warning` / `warningSoft` | 5.75 | 8.71 |
| `destructive` / `destructiveSoft` | 5.92 | 7.91 |
| `disabledFg` / `disabledBg` | 4.91 | 4.94 |
| Active switch thumb / track | 6.76 | 11.20 |
| Inactive switch thumb / track | 4.11 | 5.07 |
| Filled scrubber dot / fill | 6.76 | 11.20 |
| Thumb edge / thumb | 6.76 | 11.20 |
| Outline / selected soft fill | 3.39 | 3.34 |
| Print primary text / white | 18.13 | n/a (print uses light palette) |
| Print secondary text / white | 7.86 | n/a |
| Print tertiary text / white | 5.95 | n/a |

Do not place tertiary text on `accentSoft` in dark mode (3.92:1). Use secondary or accent text there.

### Chart series on `bg / surface / band`

| Series | Light | Dark |
|---|---|---|
| Composite / cursor | 16.50 / 17.68 / 14.42 | 16.68 / 15.32 / 11.41 |
| Reaction | 6.31 / 6.77 / 5.52 | 10.55 / 9.69 / 7.22 |
| Attention | 5.45 / 5.84 / 4.76 | 10.44 / 9.58 / 7.14 |
| Memory | 5.67 / 6.08 / 4.96 | 11.06 / 10.15 / 7.56 |
| Symbol | 5.80 / 6.22 / 5.07 | 9.97 / 9.16 / 6.82 |
| Lifestyle / reference | 7.15 / 7.67 / 6.25 | 8.38 / 7.70 / 5.73 |
| Range edge | 3.74 / 4.01 / 3.27 | 5.07 / 4.66 / 3.47 |

The band fill is subtle on purpose, so draw its edges in `bandEdge`. Keep chart labels outside the band where possible, since dark tertiary text on the band is only 4.08:1.

### Assessment

| Pair | Light | Dark |
|---|---:|---:|
| `stimulusGo` / bg | 6.02 | 9.22 |
| `stimulusGo` / surface | 6.45 | 8.47 |
| `stimulusLit` / bg | 5.19 | 11.00 |
| `stimulusLit` / surface | 5.57 | 10.10 |
| `onStimulus` / `stimulusLit` | 5.47 | 11.19 |
| Glyphs and digits / bg | 16.50 | 16.68 |
| Symbol-key secondary digits / bg | 7.15 | 8.38 |

The existing stimuli already have good contrast, so lock them.

---

# C. Token-to-usage map

## C1. Shell and typography

| Element | Token |
|---|---|
| Screen canvas, navigation, nested stacks | `bg` |
| Status bar | Dark icons in light theme, light icons in dark |
| Screen titles, serif figures, body | `text` |
| Descriptions | `textSecondary` |
| Dates, units, captions | `textTertiary` |
| Text links | `accent` |
| Section rules, tab divider | `hairline` |
| Interactive boundaries | `outline` |
| Active tab icon, label, indicator | `accent` |
| Inactive tab | `textTertiary` |
| Refresh spinner, loading state | `textSecondary` |
| Empty-state heading / explanation | `text` / `textSecondary` |
| Technical error | `warning` plus explanatory text |
| Retry | Standard primary or secondary button |

## C2. Today

| Element | Token |
|---|---|
| Main reading area | `bg`, no card fill |
| Greeting, date | `textSecondary` or `textTertiary` |
| Brand monogram | `text` with `accent` dot |
| Index label | `textSecondary` |
| Large calibrated index | `text` |
| Above, within or below usual | Same `textSecondary` in every case |
| Provisional label | `info` on `infoSoft` |
| Calibration heading, count | `text` |
| Calibration tally | Progress tokens |
| Primary assessment CTA | `accent` with `onAccent` |
| Completed assessment time | `textSecondary` |
| Unrecorded daily-log prompt | `bg`, `outline`, `text` |
| History, result, experiment, edit-log rows | Standard row |
| Demo badge | `demo` on `demoSoft` |
| Demo-disabled CTA | `disabledFg` on `disabledBg` |

With no baseline, keep the "Establishing your baseline" text. Do not use a coloured placeholder number.

## C3. Buttons

| Variant | Rest | Pressed | Disabled |
|---|---|---|---|
| Primary | `accent` fill, `onAccent` content | `accentPressed` fill | `disabledBg` fill, `disabledFg` |
| Secondary | Transparent, `outline` border, `text` | `surfaceAlt` fill | `disabledFg`, `disabledOutline` |
| Quiet | Transparent, `accent` text | `accentSoft` fill | `disabledFg` |
| Destructive confirmation | Transparent, `destructive` text and border | `destructiveSoft` fill | `disabledFg`, `disabledOutline` |
| Loading primary | `accent` fill, `onAccent` spinner and label | none | Readable |
| Loading secondary | `surface`, `text` spinner and label | none | Readable |

Remove component-wide opacity for pressed and disabled states. Keyboard focus is a 2pt `focusRing` outside a 2pt `focusGap`, with no layout change.

## C4. Segmented, toggles, checkboxes

- **Segmented:** container `surfaceAlt`. Unselected labels `textSecondary`. Selected segment `accentSoft` fill, `accent` border and label, heavier weight. Pressed unselected `surface`. Reserve border space in both states so labels don't shift.
- **Toggles:** off track `controlTrack`, on track `controlFill`, thumbs from the switch tokens. Thumb position carries state independent of colour. Labels `text`, descriptions `textSecondary`. Check the native `Switch` rendering on iOS and Android, since they may re-tint.
- **Checkboxes:** unchecked is transparent with `outline`. Checked is `accent` fill with an `onAccent` check. Completed checklist text is `textSecondary`. Used in onboarding, experiment setup and experiment creation.

## C5. Daily log, scrubber, stepper

| Detail | Token |
|---|---|
| Field name, recorded value | `text` |
| Unrecorded placeholder | `textTertiary` |
| Units, endpoint labels | `textSecondary` |
| Clear × | `controlClear` (pressed: `accent` on `accentSoft`) |
| Unfilled track | `controlTrack` |
| Filled track | `controlFill` |
| Unfilled dots | `controlDot` |
| Filled dots | `controlDotFilled` |
| Thumb | `controlThumb` with `controlThumbEdge` ring |
| Disabled readout | `disabledFg` |
| Disabled control | `disabledBg`, `disabledOutline` |
| Keyboard focus | `focusRing` |

- Use filled-dot cutouts only where the fill is wide enough. Otherwise use larger filled dots and outlined pending dots.
- Unrecorded must differ from a recorded zero. Zero shows a thumb at the first valid position.
- Stepper: `outline`, `text` icons, explicit disabled icons, `surfaceAlt` pressed.
- Save failures use `warning`. Personal inputs never get red-to-green scales.

## C6. Tags

| Content | Treatment |
|---|---|
| Demo data | `demo` on `demoSoft` |
| Provisional baseline, limited quality | `info` on `infoSoft` |
| Association strength, evidence level, experiment status | `info` on `infoSoft` |
| Selected filter | `accent` on `accentSoft` |
| Technical issue | `warning` on `warningSoft` |
| Irreversible action | Destructive confirmation button, no tag |

No green for positive associations, no red for negative, no brighter colour for stronger ones.

## C7. Index scale and calibration

**Index scale**

| Element | Token |
|---|---|
| Range fill | `band` |
| Range boundaries | `bandEdge` |
| Major ticks | `textSecondary` |
| Minor ticks | `outline` |
| Labels | `textTertiary` |
| Current reading line and dot | `chartComposite`, the same at every reading |

The 90 to 110 range logic and positioning don't change.

**Calibration tally**

- Completed: filled `progressComplete` circle. Current: empty `progressCurrent` ring with a heavier stroke. Future: hollow `progressPending`.
- Completed connections `progressComplete`, remaining `progressPending`, interiors `progressEmpty`.
- Keep the visible count and the accessibility description.
- Use the same vocabulary in `DataProgressCard`, onboarding and assessment progress. No warning colour for inactivity or missed days.

## C8. Trends, task detail, readings

| Chart | Series |
|---|---|
| Composite | `chartComposite` |
| `reaction_time` | `chartReaction` |
| `sustained_attention` | `chartAttention` |
| `working_memory_nback` | `chartMemory` |
| `symbol_match` | `chartSymbol` |
| Lifestyle | `chartLifestyle` |

- Range fill `band`, edges `bandEdge`, median `chartReference` (dashed), context markers `chartEvent` (dotted).
- Selected date `chartCursor`, selected point `chartCursorFill` with a `chartCursor` boundary.
- Axis labels `textTertiary`, selected reading `text`, dates and units `textSecondary`.
- Missing readings `textTertiary` with explicit missing-value wording.
- Reading navigation `accent`, disabled `disabledFg`.
- `MeasurementAnatomy`: neutral baseline, solid secondary ticks, primary median. Timing values and statistics are unchanged.
- `TaskMark`: apply the task colour to its highlighted geometry and keep structural strokes secondary.

## C9. Insights and research

| Element | Token |
|---|---|
| Finding title, direction and magnitude | `text` |
| Explanation, observation count, limitations | `textSecondary` |
| Strength tag | `info` on `infoSoft` |
| Methodology, metadata | `textTertiary` |
| Disclosure chevron | `textSecondary` |
| Selected research question | `accent` with an explicit selected indicator |
| Pin, change, cancel actions | `accent` |
| Failed mutation | `warning` |

Frame positive, negative, weak and inconclusive findings identically.

## C10. History and Week

**History:** canvas `bg`. Recorded dates `text`. Unrecorded `textTertiary`. Selected date `accent` on `accentSoft` with a visible boundary. Data-availability dot `accent`. Disabled navigation `disabledFg`. Pressed date `surfaceAlt`.

**Week:** titles and readings `text`. Date range and coverage `textSecondary`. Missing values `textTertiary`. Arrows `text`, disabled `disabledFg`. Comparison values use primary ink whatever the direction. Section breaks `hairline`. No performance heatmap.

## C11. Profile, privacy, backup, restore

| Element | Token |
|---|---|
| Sections | `bg` with `hairline` dividers |
| Row label | `text` |
| Row description, value | `textSecondary` |
| Chevron | `textTertiary` |
| Pressed row | `surfaceAlt` |
| Theme selector, preferences | Standard segmented and toggle |
| Export, backup, privacy, recalibrate | Standard row |
| Successful export, nothing to export | `textSecondary` |
| Export or backup failure | `warning` |
| Delete-all row | Standard row (neutral) |
| Confirmation sheet | `surface`, title `text`, body `textSecondary` |
| Cancel on destructive sheet | Primary button |
| Final delete or overwrite | Destructive confirmation button |
| Scrim | `overlay` |

Change Profile's single status string into a typed status carrying its message and role. Today an export failure can render in the same green as success.

## C12. Result

Main result and task measurements use `text`. Units and descriptions use `textSecondary`. Unavailable scores use `textTertiary` with the existing explanation. Limited-quality sessions get a neutral tag. Task identifiers may use their categorical colours. Method and detail links use `accent`. No directional arrows or colour implying good or bad performance.

## C13. Assessment and stimuli

| Element | Token |
|---|---|
| Assessment background | `stimulusBackground` |
| Reaction waiting surface | `stimulusSurface` |
| Reaction active surface | `stimulusLit` |
| Reaction centre | `onStimulus` |
| Attention filled target | `stimulusGo` |
| Attention outlined distractor | `stimulusInk` |
| N-back letters, symbol glyphs and digits | `stimulusInk` |
| Symbol-key secondary digits | `stimulusSecondary` |
| Stimulus-area separators | `stimulusHairline` / `stimulusOutline` |
| Practice feedback | `textSecondary` with explicit wording |
| Assessment progress | Shared progress tokens |
| Exit icon | `textSecondary` |
| Quit sheet | `surface` and `overlay` |
| Pre-check | Standard segmented |

Do not apply chart task colours to live targets. Do not change durations, response windows, geometry, trial order, mapping, scoring or baselines. The N-back and symbol response borders currently use the weak global outline and need a separate accessibility check. Any strengthening must be weighed against previously recorded sessions.

## C14. Onboarding and launch reveal

**Onboarding:** `bg`. Titles `text`. The italic highlighted phrase may use `accent`. Body `textSecondary`. Consent uses the standard checkbox. Page progress uses progress tokens. Example habit bars `chartLifestyle`, example performance bars `chartComposite`, and examples stay labelled as examples. Primary CTA `accent` with `onAccent`.

**Brand and launch:** an ink lowercase **m** with one petrol dot.

| Asset element | Light | Dark |
|---|---|---|
| Canvas | `#F6F4EF` | `#0A1220` |
| Monogram | `#12161D` | `#EEF2F8` |
| Dot | `#00675F` | `#85D7C8` |

Use the same values in the splash generator, launch reveal and Today header. The `Imprint` illustration uses `textSecondary` and `accent` for its two line families and keeps its restrained line opacity. Keep the reveal timing and Reduce Motion behaviour. No glow, gradient or atmospheric colour.

---

# D. Implementation plan

## D1. Phase 1: colour contract

Files: `src/design-system/tokens/color.ts`, `src/design-system/tokens/index.ts`, `src/design-system/themes/ThemeProvider.tsx`, `docs/DECISIONS.md`.

1. Keep the foundation background and text values.
2. Add the petrol accent and pressed pair.
3. Replace translucent outlines and soft fills with opaque tokens.
4. Add chart series, status, focus and disabled roles.
5. Add the fixed assessment aliases before changing any shared colour.
6. Keep `ThemeProvider`'s light, dark and system resolution as it is.
7. Record the D-030 revision and the assessment isolation in `docs/DECISIONS.md`.

## D2. Phase 2: primitives

| File | Change |
|---|---|
| `src/design-system/primitives/Text.tsx` | Add demo, info, destructive and disabled tones. Drop signal after migration. |
| `src/design-system/primitives/Tag.tsx` | Add demo and info mappings. Retire signal. |
| `src/design-system/primitives/Button.tsx` | Explicit pressed, disabled, loading and destructive styling. |
| `src/design-system/primitives/Row.tsx` | Pressed `surfaceAlt` instead of opacity. Remove warning-as-delete. |
| `src/design-system/primitives/Segmented.tsx` | `accentSoft` selection, accent label, visible selected border. |
| `src/design-system/primitives/Toggle.tsx` | Explicit on/off tracks and thumbs. |
| `src/design-system/primitives/Stepper.tsx` | Explicit disabled and pressed foregrounds and boundaries. |
| `src/design-system/primitives/Disclosure.tsx` | Replace pressed opacity. |
| `src/design-system/primitives/ConfirmSheet.tsx` | Destructive confirmation variant, Cancel stays prominent. |
| `src/design-system/primitives/States.tsx` | Separate technical error text from neutral empty states. |
| `src/design-system/primitives/Divider.tsx` | Keep as decorative hairline. |
| `src/design-system/primitives/Screen.tsx` | Check background and refresh spinner. |
| `src/design-system/Scrubber.tsx` | Dedicated track, dots, fill, thumb, clear, disabled and focus tokens. |

Add one shared focus treatment under `src/design-system/primitives/`. Check the focus APIs in the installed React Native and web versions before building it.

## D3. Phase 3: charts and dashboard

| File | Change |
|---|---|
| `src/design-system/charts/TrendChart.tsx` | Typed series identity, series colours, marker shapes, range edges, reference tokens. |
| `src/design-system/charts/ChartReadings.tsx` | Explicit disabled and pressed navigation. |
| `src/design-system/charts/index.ts` | Export the series type if callers need it. |
| `src/app/(tabs)/trends.tsx` | Pass composite, task IDs and lifestyle series. |
| `src/app/task/[id].tsx` | Pass the selected task ID. |
| `src/features/dashboard/IndexScale.tsx` | Neutral marker, band edges, calibration roles. |
| `src/features/dashboard/TaskMark.tsx` | Map accent geometry to task identity. |
| `src/features/analytics/MeasurementAnatomy.tsx` | Remove reduced-opacity data ticks. |
| `src/features/analytics/AssociationResults.tsx` | Equal neutral styling for strength. |

```ts
type ChartSeries =
  | 'composite'
  | 'reaction_time'
  | 'sustained_attention'
  | 'working_memory_nback'
  | 'symbol_match'
  | 'lifestyle';
```

The chart resolves the colour from the series ID, so callers never pass hex strings.

## D4. Phase 4: feature screens

| File | Change |
|---|---|
| `src/app/(tabs)/_layout.tsx` | Check active indicator and inactive contrast. |
| `src/app/(tabs)/today.tsx` | Neutral measurement, log prompt, demo-disabled treatment. |
| `src/app/(tabs)/profile.tsx` | Remove warning from delete row. Typed status. |
| `src/app/week.tsx` | Explicit disabled arrow foreground. |
| `src/app/result/[batteryId].tsx` | Keep neutral score and quality presentation. |
| `src/app/restore.tsx` | Destructive confirmation only when replacing existing data. |
| `src/app/lifestyle.tsx` | Warnings technical-only, migrated controls. |
| `src/app/onboarding.tsx` | Progress, consent, example bars. |
| `src/app/assessment/[mode].tsx` | Isolate assessment canvas, standard non-stimulus progress. |
| `src/app/experiments/new.tsx` | Checkbox, input, focus colours. |
| `src/app/experiments/[id].tsx` | Technical failures distinct from results. |
| `src/features/demo/DemoBadge.tsx` | Demo tone. |
| `src/features/history/DayHistory.tsx` | Explicit selected, pressed, recorded, disabled states. |
| `src/features/rhythm/DataProgressCard.tsx` | Shared progress tokens. |
| `src/features/rhythm/DailyCheckIn.tsx` | Standard failure and disabled treatment. |
| `src/features/guide/GuideBits.tsx` | Neutral evidence tags. |
| `src/features/research/QuestionSection.tsx` | Selection and pressed states, neutral suggestions. |
| `src/features/experiments/SetupChecklist.tsx` | Standard checkbox. |
| `src/features/assessments/TaskStage.tsx` | Fixed stimulus roles, neutral practice feedback. |

Screens that inherit colours only from primitives need visual checks, not local overrides.

## D5. Phase 5: brand and report

Files: `src/components/BrandMark.tsx`, `src/components/LaunchReveal.tsx`, `scripts/make-icons.py`, `app.json`, `src/features/report/buildReport.ts`.

Regenerate `assets/icon.png`, `favicon.png`, `splash-icon.png`, `splash-icon-dark.png`, `android-icon-foreground.png`, `android-icon-background.png` and `android-icon-monochrome.png`. Keep the Android monochrome icon compatible with OS tinting. Use one palette source or a deterministic generation step so the Python script and the runtime can't drift apart again. The PDF stays white paper with light-theme text colours and uses the print token instead of a literal white.

## D6. Tests

Codex found no existing colour-value assertions or `toMatchSnapshot` tests in a targeted search. The suite mostly tests behaviour.

**New: `src/design-system/tokens/color.test.ts`**
- Compute WCAG luminance from the real token values.
- Foregrounds pass 4.5:1 on permitted surfaces. Filled-control and soft-tag pairs pass 4.5:1.
- Outlines, focus rings, chart strokes and range edges pass 3:1.
- Chart series stay visible over the band.
- Switch thumb contrast in both states and themes.
- Assessment stimulus values stay exactly pinned.
- Print palette uses white paper.

**New: `tests/screens/colors.test.tsx`**
- Render both palettes. Check selected segments, readable disabled buttons, the demo role, a neutral delete-all row, warning on technical errors, consistent chart identities, and no performance colour on missing readings.

**Existing tests to rerun:** `tests/screens/accessibility.test.tsx`, `scrubber.test.tsx`, `today.test.tsx`, `launch.test.tsx` and `tests/unit/report/buildReport.test.ts`. Also add an assessment rendering test that checks the stimulus colours before and after migration. Scoring and assessment-engine tests stay unchanged.

## D7. Visual acceptance

Run light, dark and system modes across: launch (normal, reduced motion, cold start), onboarding, Today (no baseline, partial, provisional, scored, demo), daily log, scrubber (drag, focus, disabled, clear), Trends, task detail (all four), Insights, History, Week, Result, Profile, delete and restore, and assessment (wait, target, distractor, response, practice, quit sheet). Also check keyboard-only focus, large text, narrow screens, greyscale, protanopia, deuteranopia and tritanopia simulation, native switches on iOS and Android, and the splash-to-runtime transition for a colour flash.

## D8. Risks

| Priority | Risk | Mitigation |
|---|---|---|
| Critical | Shared colour changes alter timed assessment appearance | Pin stimulus colours and surrounding roles before migrating. |
| High | Task colours read as quality ratings | Fixed categorical identities, labels, marker shapes. |
| High | Selected or disabled controls vanish in dark mode | Explicit foreground pairs and contrast tests. |
| High | Native switch or browser focus styling differs from token assumptions | Inspect rendered controls. |
| Medium | Stronger outlines make the app look boxed in | Outline only for essential boundaries, hairline for decoration. |
| Medium | Accent and memory series share a hue family | Separate chart context, diamond marker, labelled task. |
| Medium | Amber task series resembles a technical warning | Keep amber confined to labelled charts and task identifiers. |
| Medium | Old raster branding survives | Regenerate assets, verify cold launch. |
| Medium | Dark soft surfaces cut tertiary contrast | Enforce allowed pairings in tests. |

Before implementing, claim the files on `AGENT_BOARD.md`, run `npm run check` for a baseline, and commit in small steps. Update `PROGRESS.md`, `CHANGELOG.md`, `docs/DECISIONS.md` and the known issues. No scoring spec or `SCORING_VERSION` change is needed, since this is a visual migration only.

**Final decision:** keep the warm paper, night background and text hierarchy. Add petrol teal for interaction and the monogram dot, ink for the composite reading, neutral blue-grey for the usual range, restrained categorical task colours, slate for demo data, amber only for technical warnings, and muted brick only for irreversible confirmations. Contrast is computed. Rendered visual checks, colour-vision simulation and implementation tests are still outstanding.