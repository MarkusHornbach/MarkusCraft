# Story 3: the owner's findings

What the owner writes as "Finding: …" while playing, and what became of it. The way of a finding, its kinds and who writes here:
`docs/story-3-half-2b-plan.md`, section 6. What each finding may turn: section 5 there.

- The first commit of every package carries the findings of the issue "Chain status" (section "### Findings") over that are not here yet.
- Every package reads, before its step 1, the entries that name it ("later" and "for" in the last column); its report says what it did with them.
- A finding package writes its own section "Package F<n>" at the end of this file (findings, result, steps, criteria with numbers) before it builds.
- The words stay as the owner wrote them. No name, address or date of birth of anybody belongs here: the repository is public.

## Findings

| No. | Date | The owner's words | Kind | What became of it |
| --- | ---- | ----------------- | ---- | ----------------- |

None yet (2026-12-28, B0).

Kinds: **later** (the place is not built; name the package that builds it so), **built** (a finding package), **first half** (a finding package of its own), **choice** (one question to the owner), **none** (works as designed, or known; say why).

## Findings of the chain

What the test players show and no value of `HALF2` cures (`docs/story-3-half-2b-plan.md`, B4b and B7).

| No. | Date       | What                                                                                                                                                                                                                                                                  | What became of it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | 2026-12-28 | Murklings round the home by night cause 62 % of the deaths after the first morning (the plan allows half): the stores send everybody home, and many arrive in the dark                                                                                                | Tried in B7: four and three pieces instead of six, an earlier fire road. Fewer die, but the share stays, so nothing changed. If everybody waited for day with the stores, half as many would die there. **For B8:** a hint of the stores' task that says so. A cure by number would be `HOME_MURKLINGS` (`src/game/config.ts`): a **first half** finding, if the owner feels it too. **B8:** the task itself says now to be home before dark; the fresh player who read it was. The bots do not read, so their share stays (62 %) |
| C2  | 2026-12-29 | Fresh players fall into deep holes on the home beach and on the way to the Works, and some take many tries to climb out; the bowl offers no "Sleep" by day and does not say why; the second lamp post of the Tor road is hidden by trees when one stands at the third | Kind **choice**, all three are the first half's. Left as it is: the holes are the land's and the earlier players' own, and a campfire does say why. A finding of the owner's would make it a package                                                                                                                                                                                                                                                                                                                              |
