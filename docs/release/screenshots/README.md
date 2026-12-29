# Store screenshots

**Out of date since D-067 (2026-12-22): Today, Trends and Insights changed. Do not submit this set.**

iPhone 18 Pro Max simulator, 1320×2868 px (App Store 6.9" size), light theme, status bar set to
9:41 with full signal and battery. Taken on 2026-12-14 from build `score-1.2.0` with demo data on,
so every data screen shows the "Demo data" / "Örnek veri" badge.

| File | Screen |
| ---- | ------ |
| `tr/01-onboarding.png` | Onboarding 1: "Peki ya zihnin?" |
| `tr/02-tasks.png` | Onboarding 2: the four tasks |
| `tr/03-baseline.png` | Onboarding: baseline first, "Bu ne değildir" |
| `tr/04-today.png`, `en/04-today.png` | Today: MindIndex 121 and task rows |
| `tr/05-trends.png`, `en/05-trends.png` | Trends, 30 days, with gaps shown |
| `tr/06-insights.png`, `en/06-insights.png` | Insights: associations with ρ, n, q |
| `tr/07-task-detail.png`, `en/07-task-detail.png` | Attention task detail |

The English set is missing the onboarding frames. To take them you must reset the app.

The decimal separator follows the device region, not the app language. Take the English set with
the simulator region set to en_US. Otherwise English screens show "3,58".

```bash
xcrun simctl status_bar <UDID> override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl spawn <UDID> defaults write -g AppleLocale en_US   # English set only; restore tr_TR after
xcrun simctl io <UDID> screenshot <file>.png
```

Android phone screenshots are still to do.
