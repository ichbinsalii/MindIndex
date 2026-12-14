# Real-device timing check (before any public release)

Simulators and the web preview do not reproduce display refresh, touch sampling or JS-thread load,
so reaction-time numbers from them are not trustworthy. This protocol checks that timing on real
phones is good enough for **within-person** comparison (the only comparison the app makes).
It does not, and cannot, validate absolute latency.

## Devices (minimum)

| # | Device class | Why |
|---|---|---|
| 1 | Recent iPhone, 120 Hz (ProMotion) | Variable refresh rate path |
| 2 | Older iPhone, 60 Hz | Baseline iOS path |
| 3 | Mid-range Android, 60/90 Hz | Most common Android class |
| 4 | (Optional) low-end Android | Worst case, decides whether to warn or block |

Release build only (`eas build --profile preview` or Xcode Release). Debug builds run slower JS.

## Procedure per device

1. Fresh install, Low Power Mode **off**, brightness fixed, notifications silenced, no other apps open.
2. Run the full battery 5 times, about 10 minutes apart, same posture and hand.
3. Run it twice more with Low Power Mode **on**, and once while a large download runs.
4. Profile → Export my data. Keep the JSON per device, named `<device>-<os>.json`.

## What to read from the export

For every session, from `timing`: `frameIntervalMedianMs`, `frameIntervalP95Ms`, `longFrameRatio`,
`quality`; and from trials the share flagged `timing_unstable`.

| Check | Pass |
|---|---|
| Median frame interval | ≈ 16.7 ms (60 Hz) or ≈ 8.3 ms (120 Hz), stable across sessions |
| `longFrameRatio` (normal conditions) | ≤ 0.05 → `quality: good` in ≥ 4 of 5 runs |
| Low Power / load runs | Quality drops to `fair`/`poor` and the result screen says so (the check must *detect* it) |
| Reaction-task median RT, 5 normal runs | Within-device spread (max − min) ≤ 40 ms for one rested person |
| `timing_unstable` trials | ≤ 5 % in normal runs |
| Same person, device 1 vs device 2 | A shift is expected; it must be handled by the device-change / rebuild-baseline flow, never mixed into one baseline |

## If a check fails

- Fails only under load → acceptable if the result screen flags it; note in KNOWN_ISSUES.
- Fails in normal conditions on a device class → do not release for that class until fixed;
  candidates: move stimulus onset timing to the native frame callback, or warn and mark sessions
  unscored on that device.
- Record results (devices, OS, numbers, date) in `docs/TESTING.md` under "Device timing".
