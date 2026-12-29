# Digital awareness: a possible direction

Status: **proposal, 2026-12-28.** The direction is not decided and the app is unchanged. The owner had the exercise
of section 3 built the same day, as one page outside the app: `exercise/index.html`. The proposal comes from a
discussion that the owner asked for between Claude Code and Codex: how can people become more conscious of their
digital behaviour, and is this in MindIndex's future? Two rounds; both agents agreed on what follows. An agreement of two agents is no evidence and no approval.

## 1. Answer

- **Yes, as a direction.** Digital behaviour fits the goal of the app better than the cognitive tests do. The
  tests cannot tell one person what a habit does to them within a few months (`docs/phase6` on the research
  branch), and a test that works shows about the same result on most days.
- **Not yet, as a change of the app.** First a small exercise outside the app, one page, used once. MindIndex
  gets a part in it only if something turns out to need continuity.

## 2. Three outcomes that must not be mixed

| Outcome | What the evidence says |
|---|---|
| Knowing where the time goes | Own estimates are rarely accurate (Parry 2021). Seeing the real use improved the estimates, and use went **down for some underestimated apps and up for some overestimated ones** (Josset 2022, abstract) |
| Using selected apps less | Best supported: limits people set themselves (Allcott 2022), a changed environment such as grayscale (Zimmermann & Sobolev 2023), a chance to turn back at the moment of opening (Grüning 2023), a reminder at a self-set limit (Wellspent 2026) |
| Living closer to one's own intention | Not shown by any study we read. This is the gap |

Less use is not the same as a better life. A meta-analysis of ten studies on leaving social media found no
significant effect on mood or life satisfaction (Lemahieu 2025). One trial with a limit of two hours a day found
small to medium gains, and use rose again afterwards (Pieh 2025).

## 3. The exercise: "One week, one exchange"

One page for phone and computer, no account, nothing leaves the device.

1. **Guess** the weekly hours of one app. Then **read the real number** in the phone's settings.
2. See the hours per year at this rate, and beside it only the share the person calls not worth it.
3. **Decide:** keep it as it is, or exchange a part for one thing of one's own, with a time and one device setting.
   Keeping it is an equal answer.
4. **After seven days, once:** "What did you learn about how you spend this time? What would you choose next
   week?" Keep, change and take back are equally good answers. Then the exercise is over.

**As built** (`exercise/index.html`, Turkish only, no build step, no library; two web fonts from Google):
- Entries stay in the browser (`localStorage`). A browser may delete them and they do not move to another device, so
  the page offers the note to copy and an entry for Google Calendar that names neither the app nor its time.
- The daily mean is rounded to whole minutes before the year is calculated, so that every figure can be recomputed
  from the one beside it. Days left empty are left out, never counted as 0. Computer time counts as an estimate
  unless the person says that it was read from a counter.
- Tried in a browser on 2026-12-28 (360 to 1280 px, light and dark, both decisions, wrong entries, seven days later,
  storage refused). Not tried on a phone. The menu names follow the help pages of Google and Apple and differ by model.

It succeeds when a person understands their own trade-off better, not when they save minutes.

**What others already do:** the amount (Digital Wellbeing, Screen Time), the projection (Opal, Doomscroll
Calculator), the pause and own alternatives (one sec). New here would be the guess before the number, keeping as
an equal answer, and an end. Neither agent can rule out that somebody offers this already.

## 4. Order and stop rules

These show whether the exercise can be understood and finished. They show no effect, no demand and nothing about
other people.

1. **The owner alone, one week.** Stop and find the useless step if it brings neither a concrete observation nor a
   clearer choice.
2. **Up to five people the owner knows**, only if the owner decides so, and without any data collected by the
   project. Revise if two of them misunderstand the projection, feel that keeping their use is a failure, or need
   help. Rethink the second part if fewer than three do it.
3. **A group activity of 30 minutes** with the same page (class, library, club). Everyone's numbers stay private.
   Probably reaches more people than one more app; this is a forecast.
4. **An app** last, and only for what needs continuity.

A study with participants needs its own protocol and the owner's approval.

## 5. What it must not do

- Say that all hours of a year could be won back. 2 hours a day are 730 hours a year; that is arithmetic. Two-minute
  pieces do not become free evenings, and phone and computer time can overlap.
- Name lost dreams, unread books, a degree of addiction or damage to the brain. That is a forecast nobody can make
  for one person, and fear-based copy.
- Treat contact, rest and fun as waste, block apps by force, or remind with guilt.

## 6. Limits found on the way

- iPhone: usage figures may be shown inside Apple's report extension, which may not pass them on
  ([DeviceActivityReport](https://developer.apple.com/documentation/deviceactivity/deviceactivityreport)). Android:
  readable after the person grants usage access
  ([UsageStatsManager](https://developer.android.com/reference/android/app/usage/UsageStatsManager)). Computers: no
  common source. The page therefore asks the person to copy one number.
- Monitoring progress towards a goal helped in 138 randomized studies (d 0.40, Harkin 2016), mostly on other goals. It
  does not show that an amount without a goal helps, nor that it does not.

## 7. What changed in the discussion

- Codex withdrew: rebuilding the app first; a trial with 30 people and its decision rule (it would have dropped a
  product that adds 20 to 30 points in 42 to 62% of the cases); counting "did the chosen activity" as the success.
- Claude withdrew: "remembers the number and changed something" as the sign of success, because it counts a
  conscious "keep" as a failure; the sentence that awareness alone is weak, which was too broad; and "stands by the
  decision" as the outcome, because taking a decision back can be the lesson.

## Sources

Read as abstracts unless noted. Parry 2021, 10.1038/s41562-021-01117-5. Allcott, Gentzkow & Song 2022,
10.1257/aer.20210867. Zimmermann & Sobolev 2023, 10.1089/cyber.2022.0027. Grüning, Riedel & Lorenz-Spreen 2023,
10.1073/pnas.2213114120 (one author made the app; the 57% has no control group). Wellspent: Mertens et al. 2026,
10.2196/56824 (company among the authors). Lemahieu et al. 2025, 10.1038/s41598-025-90984-3. Pieh et al. 2025,
10.1186/s12916-025-03944-z (not blinded). Harkin et al. 2016, 10.1037/bul0000025. Josset, Mazengani & Ragot 2022,
[conference paper](https://escholarship.org/uc/item/85t819mk), found by Codex; Claude saw only a search summary of
the abstract.
