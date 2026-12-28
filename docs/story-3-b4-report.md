# Story 3, second half, B4 report: The Gate Court, and a breath

Plan: `docs/story-3-half-2b-plan.md`, section "B4". Branch `claude/story-3-half-2b-b4`. Package 5 of the chain of part B.

## In short

- In `story-3-full` the Gate Court can be fought for: three strong old stumps behind old walls, a grille over the keyhole while one of them lives, the key, the gate.
- Behind the gate a lit stair leads down to a room with the fourth fire bowl. Used once, it takes one home in one step. There the story says: go home, sleep, fill your bag.
- With iron and 30 health a careful player loses a third of the health and does not die (0 of 80). Who swings a stone sword without ever stepping back always dies.
- Test players go from full stores through the court to the fire room and home, alone (5 of 5) and as two (3 of 3), in about 100 seconds of player time.
- With the gate one stands at 470 points and level 7. `story-3` itself is unchanged.

## What was built

How it works: `docs/story-3-details-2.md`, "The Gate Court, and a breath (B4)".

1. **Court:** `src/story/story3/half2/court.ts`: old walls with three gaps, camp, grille, lock, leaf; Merrin's stone at the last lamp post.
2. **Duels with walls:** `src/combat/sight.ts`, `COURT_ROWS`, `scripts/duelRun.ts --court`.
3. **Fire room:** `half2/fireRoom.ts`, the stop `tor`.
4. **The Tor's top:** `half2/crown.ts`, Merrin's third camp and its stone.
5. **Words:** `half2/voicesTor.ts`: slates, stones, answers, the newest word, three hints, in both languages.
6. **Players:** `src/testing/courtRun.ts`, the bot's sight, a companion with a weapon of its own.
7. **Lab and browser:** scenarios `story-3-court`, `story-3-fire-room`, `e2e/story3Court.spec.ts`, two more signs in the German walk.

## Acceptance criteria

| AC    | Result | Where                                                                                                                                                                                                      |
| ----- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC4.0 | met    | `npm run check` and `npm run build` without warnings; pin untouched; `SAVE_FORMAT_VERSION` 10; `checkStory` clean; texts in both languages; `src/bot/fullStory.slow.test.ts` green (in `npm run affected`) |
| AC4.1 | met    | `src/combat/yard.slow.test.ts`, table below                                                                                                                                                                |
| AC4.2 | met    | `half2/court.test.ts`: lock and leaf, the rock round what lies behind, on foot from both sides                                                                                                             |
| AC4.3 | met    | `half2/court.test.ts` (road, Tor's top, a copy with B5a's four rows), `src/net/courtNet.test.ts` (guest alone, host at Lowfire)                                                                            |
| AC4.4 | met    | `src/net/courtNet.test.ts`                                                                                                                                                                                 |
| AC4.5 | met    | `half2/court.test.ts`; 470 points and level 7 also in `half2/courtWalk.slow.test.ts`                                                                                                                       |
| AC4.6 | met    | `half2/courtWalk.slow.test.ts`: 5 alone, 3 as two; saved and loaded in the fire room, sleep by night                                                                                                       |
| AC4.7 | met    | `e2e/story3Court.spec.ts` in both languages; pictures below                                                                                                                                                |

### The duels (AC4.1)

Three strong stumps, 80 duels a row, seed 1337, inner walls standing. "Plan A" is the table in `docs/story-3-half-2-plan.md`, section 2, played on open ground; it gives the loss in points of health.

| Row | Weapon, health | Player                 |  Dies | Loses (median) | Plan A: dies / loses |
| --- | -------------- | ---------------------- | ----: | -------------: | -------------------: |
| C1  | iron, 30       | careful, no food       |   0 % |      33 % (10) |             0 % / 10 |
| C2  | iron, 30       | careful, 2 cooked meat |   0 % |       27 % (8) |              4 % / 8 |
| C3  | iron, 30       | careless               |   0 % |      67 % (20) |                  0 % |
| C4  | stone, 28      | careful, no food       |   3 % |      57 % (16) |            10 % / 16 |
| C5  | stone, 28      | careful, 2 cooked meat |   0 % |      36 % (10) |             9 % / 10 |
| C6  | stone, 28      | careless               | 100 % |          100 % |                100 % |

The walls help the careful a little and the careless not at all.

### The pictures

Software WebGL, looked at by the session, by day and by night; no reference pictures were added.

| Place                    | Verdict                                                                                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Court from the last post | Good. Tall walls behind the post; the way in cannot be seen from here, slate and road lead to it. By night a black shape against the stars                     |
| Court from inside        | Good. The pale gate stands over everything, the old walls give cover at a glance, the stumps show in the gaps. Very dark by night: one brings a torch or waits |
| The shut gate            | Good. Iron stands out from the pale frame                                                                                                                      |
| The open gate            | Good. A doorway with a lintel, a lamp behind it, the keyhole on the right. By night the best sight of the place                                                |
| Stair and fire room      | Good. Warm, every step lit; bowl, patterned mouth and slate are seen at once. Merrin's stone is dim but is found by its hint                                   |
| The Tor's top            | Good. A paved corner with cold ashes under the stone, the sky behind                                                                                           |

## Decisions and deviations

- **Two pieces of heartwood in all.** The storybook says two for the court; a camp gives by its number, which would be more. New optional field `gives` of a story camp; without it nothing changes.
- **The keyhole is in the frame, not in the leaf,** so nothing of it is left hanging in the air when the leaf goes. Only the lower five cells of the leaf open.
- **The court's floor** blocks lie at y 48, feet at 49. The plan's 56 was the top of the first half's stones.
- **The fire room is 6 × 7, not 8 × 8:** B5a's sketch leaves that much west of the Hall. Room feet at 39.
- **The words that count** (stone, slate, hint) are made from `court.count`.
- **The duel's player and the bot got eyes.** Before, they struck through the walls. The bot uses this on every closed ground; the first half's runs stay green.
- **The trigger `gate-open` and the area `tor-gate-leaf`** of B3 are gone; the lock sets the flag. B3's handover says so.
- **AC4.3's copy** has B5a's four rows as dark areas in the place's sketch, each with the row's own condition.
- **The Tor's top has no lab scenario of its own:** it is a stone to read; the lab's `story-3-court` starts at the foot of the way up.
- **The grille is one more saved edit** in a world of the full story; the tests of saved worlds expect it.

### The German readers

An editor and a player, who saw only the German, and a comparer. The comparer found no fact that differs; its one question, "Seitengang" for the long aisle, is right: the aisle runs along the side. Rewritten: the slate's "einer von denen" (it was the feet that lived), hint 2 ("zugleich tot" sounded like one blow), "Nimm Eisen" (now
the sword), the keyhole's answer without a key (it sounded as if the key were in), the torches on Merrin's stone, "dort stehen, wo es steht". Kept: "Drei Alte" and the unnamed "es" and "ihnen", which are riddles in the English too, and the missing "M." on the Tor's top, as in the storybook. `docs/german-style.md` names
Dämmertür and Lange Strecke as used.

## Constants and feel values

| Value                    | Setting | Why                                         |
| ------------------------ | ------- | ------------------------------------------- |
| `HALF2.court.count`      | 3       | R16                                         |
| `HALF2.court.tier`       | 2       | R16                                         |
| `HALF2.court.wallHeight` | 2       | cover for eating, still seen over by nobody |
| `HALF2.road.stops`       | + `tor` | the plan's                                  |

None in `src/game/config.ts`.

## Review

An independent reviewer (a sub-agent that saw only the plan's section and the diff) found no blocker. The fixes are in the commit "story: the Gate Court after its review".

| No. | Severity   | Finding                                                                                                                     | Settled                                                                                                                                                                                       |
| --- | ---------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | should fix | the copy with B5a's rows had them in solid rock, so nothing of them could stand there; the room's test did not use the copy | Fixed: `src/testing/hallCopy.ts` digs the Hall out; the unit test and the guest's test use it. The rows with a `when` stay away, as in the plan: nobody is in the Hall while the gate is shut |
| 2   | should fix | "saved and loaded" compared a pose with its own copy, and the quiet minute was by day in the unsaved world                  | Fixed: through the save format and `openOld`, then a minute by night in the loaded world with all camps and dark areas                                                                        |
| 3   | should fix | `court.count` 1 was said to be allowed and has no word                                                                      | Fixed: 2 to 6                                                                                                                                                                                 |
| 4   | note       | the stone at the last lamp post stands on open land: a block a player set there stays                                       | Answered: known issue 2                                                                                                                                                                       |
| 5   | note       | the five beginnings were nearly one run, because the road ends at one place                                                 | Fixed: they begin anew 5 to 20 blocks round the wheel tower's bowl                                                                                                                            |
| 6   | note       | the pair's test did not ask whether the guest died                                                                          | Fixed: it does, and nobody dies                                                                                                                                                               |
| 7   | note       | the room is 6 × 7, not 8 × 8                                                                                                | Answered: a decision above                                                                                                                                                                    |

## The tests of this session

- `npm run check` and `npm run build`: green, no warnings.
- `npm run affected`, once, on the state before the review's fixes: 34 slow and solo unit files green; of 43 browser tests 33 green. The other 10 failed only on a warning of this container's graphics driver, because the variable `MC_CONTAINER_GPU_STALL=1` was not set; run again with it: green.
- The 23 slow unit files that `affected` leaves to the nightly, on the same state: green (the first half's and the full story's bots among them, which now fight with eyes).
- After the review's fixes: `half2/court.test.ts`, `src/net/courtNet.test.ts`, `half2/courtWalk.slow.test.ts` and `npm run check`: green.

## The nightly at the start

The issue "Nightly status" named `35f6347`, all green. A run was dispatched on `main`'s head `34430fa`: 52226086984. It is red in two browser tests that this package does not touch:

- `e2e/german.spec.ts`, "every German text fits, mouse 960 × 540 (trial)": the player stayed dead for 30 seconds.
- `e2e/helpLanguage.spec.ts`, "English with German help, mouse 960 × 540 (world)": one of three pages read the mouse's list of controls instead of the controller's.

Both were green in 8 of 8 runs here, and nothing between the two commits changes what they walk through. The likely cause is one and the same: the browser takes the pointer lock back right after the test saw it, so the game pauses. That is read from the code, not reproduced. Both are in the quarantine with the cure that would follow (`tests/quarantine.json`).

## Known issues

1. In the lab scenarios notices of earlier parts can come once more: a lab cannot set `once.` flags. A played world does not.
2. Merrin's stone at the last lamp post stands on land that the first half leaves open. Who built on exactly these two cells keeps the own block and has no stone there. The slate at the court says the same.

## For the Pi side

Nothing to do.

## Handover

- **For B4b:** `COURT_ROWS` and `playCourt` measure the court; its values are `HALF2.court`.
- **For B5a:** the Hall's mouth and what is in its wall: `docs/story-3-details-2.md`, "The Gate Court, and a breath (B4)". The Hall may begin at x 293. `src/testing/hallCopy.ts` is a rough copy of its rows. **`hall.in-1` must be off while the court stands:** with its 12, the door's 4 and somebody who comes from the Tor's top the 16 are full and the court stays empty (tried). The slate and the stone already speak of its middle room, its long aisle and the Dusk Door.
- **For the crown's stair (B6a):** not begun; the Tor's top is `half2/crown.ts`.
- **Next free ids:** actions 37, blocks 42.

## If the owner finds otherwise

| Finding                               | Value                        | What must run again                                                                                                                           |
| ------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The fight is too hard or too easy     | `HALF2.court.count`, `.tier` | `npx vite-node scripts/duelRun.ts --court`, `src/combat/yard.slow.test.ts`, `half2/values.test.ts`, `courtWalk.slow.test.ts`, `awake.test.ts` |
| The walls hide too much or too little | `HALF2.court.wallHeight`     | the same, pictures of `story-3-court`                                                                                                         |
| Too much or too little heartwood      | `gives` in `courtCamp`       | `half2/court.test.ts`, `courtWalk.slow.test.ts`                                                                                               |
| A sentence                            | `half2/voicesTor.ts`         | `half2/`, `src/text/`, `e2e/story3Court.spec.ts`, `e2e/german.spec.ts`                                                                        |
