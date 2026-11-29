# Tests on real devices: done

Tests from `docs/device-tests.md` and `docs/device-tests-2.md` that the owner has ticked
("Passed"), that no longer need doing ("Obsolete"), or that block no decision ("Not
required (no blocker)", Phase 9 part A planning). Every entry was moved here unchanged,
with what the owner wrote after "Result:". Ids are never reused. The open tests, the
testing principle and how the files are kept up to date are in `docs/device-tests.md`.

---

## Passed

### 1. Performance (decides about Web Workers, Phase 4 part C)

- [x] **PERF-8** (6E) After Phase 6 part E is deployed: run the performance test on PC,
      phone and tablet and submit the issues. The suite now has thirteen scenarios: the
      new one, "four players", has three simulated players (Ember, Moss and Plum) walk in
      front of you and place and break blocks, played inside the page without any network.
      Is it green on the phone, and do the three figures walk and swing their arms smoothly
      while you watch? _PC, Phone, Tablet._ Result: passed (owner, 2026-11-21)

### 10. Multiplayer (Phase 6)

All on the Pi's preview build of the part's pull request (GitHub Pages has no multiplayer),
with every device in the home Wi-Fi (not a guest network). Open the world menu, then
**Settings → Network test**, on both devices of a pair at the same time. Paste the text of
**Copy result** after "Result:", or note candidate pair, round trip and throughput.

- [x] **NET-1** (6A) PC and phone: each shows "Signaling: Connected" and its test code;
      press **Connect** next to the other device on one of them. Both show a candidate
      pair, a round trip, a throughput and "Direct connection OK". _PC, Phone._ Result:
      passed (2026-11-20, build a7b0df5, Chrome 157 on Windows and on Android). Two runs
      with STUN on: candidate pair host → host over the global IPv6 address, round trip
      6.0 ms and 5.5 ms (median of 20), throughput 6.00 MB/s and 8.59 MB/s, "Direct
      connection OK".
- [x] **NET-2** (6A) The same for phone and tablet, and for tablet and PC. _Phone, Tablet,
      PC._ Result: passed (2026-11-20, build a7b0df5). Tablet and PC with STUN on: host →
      host over IPv6, round trip 6.0 ms, throughput 5.97 MB/s, "Direct connection OK".
      Phone and tablet: passed (owner, no numbers recorded).
- [x] **NET-3** (6A) The pairs of NET-1 and NET-2 with **Use STUN: off** on both devices
      (press it, wait for "Connected", connect again): does it still connect? Which
      candidate pair is used now? Result:
      passed (2026-11-20, build a7b0df5). PC and phone with STUN off: still host → host
      over IPv6, round trip 5.8 ms, throughput 4.65 MB/s, "Direct connection OK". Tablet
      and PC, phone and tablet: passed (owner, no numbers recorded). STUN is not needed on
      this home network; it stays as a safety net for devices without IPv6.
- [x] **NET-4** (6A) With all three devices on the network test: each lists the other two
      under "Others testing now" within a few seconds, and "Discovery" says "On". Result:
      passed (2026-11-20): PC, phone and tablet each listed the other two, "Discovery"
      showed "On".

The tests of Part B use a **Creative** world made on the PR preview (worlds are stored per
site, so the preview starts with an empty world list). The host opens it with **Pause →
Open to others**; the others join from **Join a world** on the world menu. Type a name
there on every device first.

- [x] **NET-5** (6B) Open a Creative world on the PC and press **Open to others**. On phone
      and tablet the world appears under **Open worlds at home** within a few seconds;
      press **Join** on both. Build together for ten minutes: do edits of every player
      appear on the others at once (within a second)? Does anything ever differ between
      the devices (a block missing or in the wrong place)? Result: passed (owner, 2026-11-21)
- [x] **NET-6** (6B) Join with the room code typed on the phone (try lower case and a
      space in the middle), and once with the join link (**Copy join link** on the host,
      send it to the tablet, open it there: the world menu shows "Join world CODE").
      Result: passed (owner, 2026-11-21)
- [x] **NET-7** (6B) The other players' figures and name tags: is every name readable
      from a few blocks? Do the figures move smoothly when their players walk, jump and
      fly, and turn their head when they look up or down? At night (wait for it, or open
      the world at night): does a figure in the dark look dark, and lit next to a torch?
      Result: passed (owner, 2026-11-21)
- [x] **NET-8** (6B) Host on the tablet; phone and PC join. Lock the tablet's screen for a
      few seconds: what do the others see ("Connection lost. Reconnecting…", then back, or
      "Lost the connection to the host.")? Does the tablet show the hint "The world closes
      for everyone if this screen locks…" in its pause menu while hosting? Result: passed (owner, 2026-11-21)
- [x] **NET-9** (6B) PC as host, phone as guest. Minimise the host's browser on the PC for a
      minute: can the phone go on building, and do its edits appear on the PC when it is
      back? Does the time of day go on? Result: passed (owner, 2026-11-21)
- [x] **NET-10** (6B) Turn Wi-Fi off on a guest phone for 5 s and on again: does the phone
      show "Connection lost. Reconnecting…" and then play on with its bar as before? And
      for 30 s: does it return to the world list with "Lost the connection to the host."?
      Result: passed (owner, 2026-11-21)
- [x] **NET-11** (6B) With a controller only (no mouse, keyboard or touch): join a listed
      world from the world menu (D-pad to **Join**, A), play, press Start, choose **Leave
      world**. Result: passed (owner, 2026-11-21)
- [x] **NET-12** (6B) Four players (PC host, phone, tablet and a second browser window or
      device): the frame rate on the phone with three figures in view (F3 overlay, or the
      feel compared with single-player). Result: passed (owner, 2026-11-21)

The tests of Part C use a **Gathering** world made on the PR preview, opened to others
like a Creative world (**Pause → Open to others**). They need two players at least; the
host can be any device.

- [x] **NET-13** (6C) Two players gather in a Gathering world for ten minutes: break logs,
      dirt and stone, craft planks, a workbench and a pickaxe, place a furnace and smelt
      something. Does a break ever fail or start over although the button was held (the
      cracks run full and nothing happens, or begin again)? Does the guest's break take as
      long as the host's for the same block and tool? Do the items always land with the
      player who broke the block? Result: passed (owner, 2026-11-21)
- [x] **NET-14** (6C) The guest builds up a bar of items and walks somewhere, then **Leave
      world**, and joins again: are the items and the place back? Then the host chooses
      **Save and back to worlds**, opens the world again and **Open to others**; the guest
      joins the new room: items and place still there? Result: passed (owner, 2026-11-21)
- [x] **NET-15** (6C) Two players about 300 blocks apart (one of them walks there): both
      break blocks and craft at a workbench next to themselves. Does everything work for the one far from the host? Result: passed (owner, 2026-11-21)
- [x] **NET-16** (6C) A guest places torches on stone in a dark place and breaks some of
      the stones under them: do the torches and their light look the same on every device,
      and does a broken torch land in the guest's bag? Result: passed (owner, 2026-11-21)

The tests of Part D are about the player figure that replaced the coloured boxes of Part B,
and about **Settings → Your player** (name and look). NET-17 to NET-19 belong to Part E.

- [x] **NET-20** (6D) Look at the eight looks under **Your player** and as figures of
      other players a few blocks away. Are they clearly different from each other, do
      they look good, and does any of them remind you of a figure from another game? Two
      players choose the same look: do the belt colour and the stripe on the name tag
      keep them apart? Result: passed (owner, 2026-11-21)
- [x] **NET-21** (6D) Watch another player's figure while that player walks, runs into a
      wall, jumps, flies, stands and looks around (does the body follow the head
      naturally?), looks up and down, breaks a block in Gathering (the arm swings all the
      time) and places blocks (one swing each). Is anything jerky or odd? Result: passed (owner, 2026-11-21)
- [x] **NET-22** (6D) **Your player** with the mouse, by touch on phone and tablet, and with
      the controller: choose a look and type a name. Does the preview turn smoothly, is
      every look button easy to hit, is the choice still there after a reload? Result: passed (owner, 2026-11-21)
- [x] **NET-23** (6D) During a room, change look and name in the settings of the pause
      menu: do the others see the new figure, name tag and player list entry within a
      second? Result: passed (owner, 2026-11-21)
- [x] **NET-24** (6D) Frame rate on the phone with three animated figures in view (four
      players), compared with single-player and, if you remember them, with the box
      figures of Part B (F3 overlay, or the feel). Result: passed (owner, 2026-11-21)
- [x] **NET-25** (6D) At night: is a figure in a dark place dark, lit next to a torch, and
      is its name tag readable? Result: passed (owner, 2026-11-21)

The tests of Part E use the Pi's preview of Part E's pull request, like the tests before.

- [x] **NET-17** (6E) The network lines of the debug overlay (F3 on the PC, the "Debug
      overlay" switch in the pause menu on touch devices) on host and guest while two or
      three players build: do "Room", "Round trip", "Link", "Signaling" and "Traffic" show
      sensible values (a round trip of a few milliseconds, "direct (host → host)" or "via
      STUN", traffic that rises while players move)? Note the round trip and the traffic
      with three players. _PC, Phone._ Result: passed (owner, 2026-11-21)
- [x] **NET-18** (6E) The performance test with the new scenario "four players" on PC,
      phone and tablet: see **PERF-8** in section 1 (the issues are the result here too).
      Result: passed (owner, 2026-11-21)
- [x] **NET-19** (6E, optional) A second browser as guest: Firefox on the PC (or on the
      phone) joins a world hosted in Chrome. Does it join, build and see the figures like
      Chrome? A failure to join with "This browser generates the world differently…" is a
      finding worth noting. Result: passed (owner, 2026-11-21)

---

## Obsolete

Tests that no longer need doing, with the reason.

- (1) "Deployment: set Settings → Pages → Source to GitHub Actions once." Reason: a
  one-time setup step, not a test; it is described in `README.md`.
- (2A) "Frame rate at render distance 5 and 8 on the phone." Reason: merged into PERF-1
  and PERF-2.
- (3A) "Frame rate and hitches – this decides whether Part D (Web Workers) is started."
  Reason: Phase 3 part D was never started; the question is now Phase 4 part C and is
  answered by PERF-1 and PERF-2.
- **PERF-1** (4A) "FPS standing, walking, flying fast, at render distance 5 and at 8, on
  the version before light. Does the picture stutter when new terrain appears?" Never
  filled in. Reason: light is merged and deployed, so the baseline before light can no
  longer be measured; the performance test judges each run by its own numbers instead.
- **PERF-2** (4A) "The same test with light, plus 'Chunk work: avg, max' and 'Frames: … in
  10 s, … long' from the overlay." Never filled in. Reason: these numbers are taken by the
  performance test (PERF-4), on the same route on every device.
- **TORCH-5** (4B) "Give the device to a child in a Gathering world at dusk without
  explaining anything: do they find "Torch" in the recipe list, understand that coal is
  needed, and use torches?" Never filled in. Reason: Dropped 2026-11-16: no tests with
  children.
- **CRAFT-1** (3C) "Can a child reach the wooden pickaxe without help, told only "break a
  tree and look into the bag"? Do they find the "Crafting" tab, understand the green rows,
  put the workbench down and stand next to it?" Never filled in. Reason: Dropped
  2026-11-16: no tests with children.
- **CRAFT-3** (3C) "The list reorders after every craft (what can be made moves up).
  Helpful or confusing?" Never filled in. Reason: polishing session 1 keeps the list in
  table order; CRAFT-12 asks about the fixed order.
- **CRAFT-8** (3C) "Holding "Craft", by mouse and by finger: four per second. Too fast for
  the player?" Never filled in. Reason: polishing session 1 delays the first repeat to
  half a second; CRAFT-13 asks about the new timing.
- [ ] **PERF-3** (1) PC only: 60 FPS at render distance 8 on a mid-range laptop? Try 16 as
      well (render distance 16 is not part of the performance test; use the debug overlay,
      F3). Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **MOVE-1** (1) Feel of movement: walking and sprint speed, jump height, air control,
      swimming and climbing out of water, fly speed. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **LOOK-1** (1) Look of the textures, and of the sky at sunrise and sunset. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **LOOK-2** (3A) Rocky hills: is the change from grass to rock natural? Are the black
      nuggets of coal ore easy to spot from some blocks away? Is the blue-grey clay in a
      lake recognisable? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **MOUSE-1** (1, 3A) "Click to play" captures the mouse, Esc opens the pause menu,
      "Click to continue" resumes. The mouse sensitivity slider works. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **MOUSE-2** (2A) `?touch=1` on the computer shows the touch controls; they react to
      real touches only, not to the mouse. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-1** (2A) Start: tapping the play button shows the controls. No button is cut
      off or hidden behind the system bars or a camera notch. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-2** (2A) Feel of the stick: does the thumb find it, is the dead zone right,
      is the travel right, does sprinting at full push happen when intended? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-3** (2A) Look sensitivity: is a comfortable drag enough to turn around? Which
      "Touch sensitivity" feels right (it can become the default)? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-4** (2A) Reachability: break, place, up and down with the right thumb while
      the left thumb is on the stick; fly and menu at the top. Too small, too close, wrong
      place? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-5** (2A) Three fingers: walk with the stick, turn with one finger and break
      with another. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-6** (2A) Holding break or place repeats four times a second (Creative).
      Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-7** (2A) Block bar: tapping a slot selects it; no block is broken by the
      tap. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-8** (2A, 3A) Fullscreen: a tap on a play button hides the address bar. After
      "Exit fullscreen" in the menu, "Tap to continue" does not enter fullscreen again; the
      "Fullscreen" button still does. Does the rotate overlay flash when fullscreen starts
      (it should not)? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-9** (2A) Rotate overlay: turning the device upright shows "Please rotate
      your device to landscape."; turning back shows the menu. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-10** (2A) Gestures that must do nothing during play: pinch (no zoom), pull
      down from the top edge (no reload), swipes from the edges, a long press on the view
      or a button (no menu, no text selection). Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **TOUCH-11** (2A, 4A) The menu by touch: sliders can be dragged (Brightness too),
      the debug switch toggles, "Copy link to this world" works. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-1** (3A) Worlds survive: build something, pause, wait for "Saved", close the
      browser completely, reopen: the world is in the list and the building is there.
      Repeat after a restart of the device. _PC, Phone, Tablet._ Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-2** (3A) Closing without pausing: build, close the tab right away, reopen: at
      most the last few seconds are missing. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-3** (3A) The "New world" form with the on-screen keyboard: the name field
      stays visible, typing works, "Create and play" can be reached. Does the rotate
      overlay appear while the keyboard is open? _Phone, Tablet._ Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-4** (3A) The world list: the world played last is on top and selected. On the
      phone the list scrolls with a finger; a tap selects a row. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-5** (3A) "Delete" asks "Delete this world for ever?"; "Keep" keeps it. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-6** (3A) Two tabs: the world that is open in the first tab cannot be played
      in the second ("This world is open in another tab."). Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-7** (3A) "Copy link to this world": the link opens the form with the seed;
      the new world has the same terrain, without the buildings. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-8** (3A) A private window: the game either saves until the window is closed
      or says "Worlds cannot be saved in this browser window." Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-9** (3B, 3C) A Gathering world keeps its inventory, tools, workbench and
      furnace after "back to worlds" and a restart of the browser. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **SAVE-10** (3B, 3C) Worlds from earlier versions open with what was built and
      gathered. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-1** (3B) The mode choice in the "New world" form: is it clear what Gathering
      and Creative mean? The list names the mode of each world. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-2** (3B, 3C) Break times with the mouse: leaves 0.25 s, sand and dirt 0.6 s,
      a log 2 s, stone 3 s by hand; 1.5 s, 0.75 s and under 0.4 s with a wooden, stone and
      iron pickaxe. Fun or tedious? Does the first pickaxe feel like a reward? Is a log by
      hand too long? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-3** (3B) Break times by finger: is it comfortable to hold the break button
      for three seconds while the other thumb looks around? A short tap breaks nothing.
      _Phone, Tablet._ Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-4** (3B) Cracks and progress bar: are the cracks visible on dark blocks and
      in the evening? Is the small bar under the crosshair noticed? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-5** (3B) Pickup notice ("+1 Dirt"): readable on the phone, gone soon enough?
      Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-6** (3B) "Inventory full": is it understood why the block no longer breaks?
      Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-7** (3B) The inventory with the mouse: `E` opens it; click a stack, then
      another slot: move, merge, swap; the bin throws away. Closing returns to the game
      with the mouse captured. `Esc` closes too but usually shows the pause menu: is that
      acceptable? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-8** (3B) The inventory on the phone: are the slots large enough for a finger,
      is everything on screen, are the counts readable? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-9** (3B) The bag button: is the symbol recognised, is its place good? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **GATH-10** (3B) Creative as before: flying, instant breaking, unlimited blocks; the
      inventory key shows all blocks and they can be put into the bar. Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-2** (3C) Is the recipe list understood without reading: icons, "2 / 3" in
      red, the greyed rows, "Needs a workbench nearby", that the list scrolls? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-4** (3C) "Needs a pickaxe": is the hint noticed before the three seconds are
      spent? Should stone without a pickaxe not break at all instead? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-5** (3C) Is coal findable (dark specks in bare rock on hills)? If not: is it
      discovered that the furnace turns two logs into coal? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-6** (3C) Is iron findable? It lies deep and needs a stone pickaxe: is
      digging the shaft fun or tedious, and does one get out again? (With light the shaft
      is dark at the sides; torches come with Phase 4 part B.) Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-7** (3C) The furnace's two seconds: does the bar feel like "it is cooking"?
      Is it understood that closing the bag cancels it and that holding goes on? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-9** (3C) The recipe list on the phone: are tabs, rows and buttons easy to
      hit, does scrolling work without crafting something, is the text readable? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-10** (3C) The icons: are pickaxe, axe and shovel told apart in the bar on
      the phone, and wood, stone and iron by colour? Do workbench and furnace look like
      what they are once placed? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **CRAFT-11** (3C) Building blocks: are stone bricks, glass, bricks and the iron
      block worth their recipes? Result:
      Reason: Dropped by the owner, 2026-11-22.
- [ ] **PROG-3** (8A1) The controller reaches the Tasks tab with RB (from Crafting) and
      scrolls it with the right stick; B closes the inventory. Is it clear that nothing in
      the tab can be selected? _PC or Phone, controller._ Result:
      Reason: Polish 2 makes the open task rows selectable (the tracked task); PROG-9
      replaces it.
- [ ] **PROG-5** (8A1) A locked recipe row ("Level 3" or "Task: Mine 32 coal" instead of
      "Craft"): is it clear why it cannot be made and what to do about it? _PC._ Result:
      Reason: Fix Adventure 1 moved the torch's unlock to "Make 16 coal", so the example
      "Task: Mine 32 coal" no longer exists; PROG-12 asks the same question.
- [ ] **RADAR-3** (8B1) The circle: are coal and iron told apart at a glance, are the hints
      readable, is it in the way anywhere (PC top right; phone below the bag)? _PC, Phone._
      Result:
      Reason: Phase 8 part B2b made the circle larger (setting "Radar circle size",
      default Medium) and added places; PLACE-1 and PLACE-5 replace it.
- [ ] **RADAR-5** (8B1) The Map tab with mouse, touch and controller: readable on the
      phone, the terrain recognisable (lake, hills), the legend clear? _PC, Phone,
      controller._ Result:
      Reason: Phase 8 part B2b makes the Map tab fill the screen (on the phone the tabs
      move beside the map); PLACE-6 replaces it.

---

## Not required (no blocker)

Moved here unchanged from both open lists by the Phase 9 part A planning session
(2026-11-29). Reason for every entry below: by the owner's testing principle
(2026-11-29) the owner tests on a device only when a concrete decision depends on it and
progress is blocked; none of these tests blocks a decision (performance is secured by the
bench scenarios and caps; the `perf-run` issues up to #37 are green, Web Workers "not
needed"). A test may be taken back into an open list only when it meets that rule.
Results the owner wrote are kept as they were.

### 1. Performance (decides about Web Workers, Phase 4 part C)

Performance is measured by the game itself: the **performance test** plays fixed scenarios
(standing, walking, flying, building; at render distance 5 and 8) in a throwaway world,
judges them with traffic lights and hands the numbers over as a pre-filled GitHub issue.
Nothing has to be read off the debug overlay any more.

**What decides about Part C (Web Workers):** the line "Web Workers (Part C): recommended /
borderline / not needed" of the **phone's** run (PERF-4), together with your own
impression while watching it (PERF-5). Runs on the computer and the tablet are recorded
for comparison; their line reads "decided on phones and tablets" on the computer.

Once, before the first run:

- The label `perf-run` must exist in the repository (Issues → Labels). It does: it was
  created before Part P was built. Without it the issues would arrive without a label and
  be found by their title "Performance run: …" only.
- The browser must be logged in to GitHub: log in once in Chrome on the phone and on the
  tablet. Otherwise GitHub shows its login page first; the pre-filled text usually
  survives that, and "Copy result" is the way out if it does not (paste the text into a
  new issue by hand).
- Bookmark `https://markushornbach.github.io/MarkusCraft/?bench=1` on each device.

- [ ] **PERF-4** (4P) Run the performance test (world menu → "Performance test", or the
      bookmark `…/?bench=1`) with the charger in and other apps closed, and leave the
      device alone for about four minutes. On the result screen press "Open GitHub issue"
      and submit it. The issue is public; the result screen shows its exact text under
      "Show text" before anything leaves the device. _PC, Phone, Tablet._
      Result: (issue numbers)
- [ ] **PERF-5** (4P) Watch one run on the phone: does what you see match the lights (a
      visible stutter where a light is red, smooth where it is green; does terrain appear
      late in the flying scenario where "Loading" is yellow or red)? This checks the
      thresholds against a person's eye. Result:
- [ ] **PERF-6** (4E) After Part E is deployed: run the performance test again on the phone
      and the tablet and submit the issues. Is `edit` at render distance 5 green or yellow
      now (it was red in #13, #15 and #16)? _Phone, Tablet._
      Result: (issue numbers)
- [ ] **PERF-7** (4B) After Part B is deployed: run the performance test once more on the
      phone (and the tablet if you like) and submit the issue. The suite now has eleven
      scenarios: the new one, "torches at night", places and breaks a row of torches at
      midnight and then flies past them. Is it green, and does placing the torches look
      smooth while you watch? _Phone, Tablet._
      Result: (issue numbers)

### 2. Light (Phase 4 part A)

- [ ] **LIGHT-1** (4A) An old world opens as it was, now with light. _PC, Phone._ Result:
- [ ] **LIGHT-2** (4A) Dig a tunnel sideways into a hill by day. Does it get dark evenly?
      Is it too dark to find the way back (there are no torches yet)? Result:
- [ ] **LIGHT-3** (4A) The Brightness slider on the phone, indoors and outside in
      daylight: is the range enough at both ends? Which position do you like? Result:
- [ ] **LIGHT-4** (4A) Build a small house with a door opening and a glass window. Is the
      inside pleasantly dim or just murky? Does light fall in through the window? Result:
- [ ] **LIGHT-5** (4A) Under trees and at the shore: does the shade look natural? Result:
- [ ] **LIGHT-6** (4A) Diving: is clay still easy to find in shallow water? Is the bottom
      of a deep lake too dark? Result:
- [ ] **LIGHT-7** (4A) Anything flickering, or stripes along straight lines every 16
      blocks? Light through walls or closed corners, black or sparkling faces? Result:
- [ ] **LIGHT-8** (4A) Break and place blocks quickly at a tunnel mouth: does it still
      feel immediate? _Phone._ Result:

### 2b. Torches and the night (Phase 4 part B)

- [ ] **NIGHT-1** (4B) A night on the phone at the default Brightness: is it "dark, but I
      can walk", or a black screen? Then move the Brightness slider: which position do you
      like at night? Tell me the position; it can become the default. _Phone._ Result:
- [ ] **TORCH-1** (4B) Place torches at night and in a tunnel: is the lit area large
      enough to be useful (about 13 blocks)? Is the warm tint pleasant or too orange? Do
      stone and grass still look like themselves? Result:
- [ ] **TORCH-2** (4B) Place a torch with the phone: is there a hitch? Place ten in a row
      along a tunnel. _Phone._ Result:
- [ ] **TORCH-3** (4B) Break a torch with a finger, and aim past a torch at the wall
      behind it: does the crosshair go where you expect? _Phone._ Result:
- [ ] **TORCH-4** (4B) Break the block under a torch: is it understood that the torch
      comes along (it goes into the inventory in a Gathering world)? Result:
- [ ] **TORCH-6** (4B) Dig for iron with torches (as in CRAFT-6): is mining
      more fun now? Result:
- [ ] **TORCH-7** (4B) A torch under water, a torch on glass and on leaves: does anything
      look broken? (A torch in the top layer of a shallow lake stands in a small square well:
      its cell holds no water; see the Part B report.) Result:
- [ ] **TORCH-8** (4B) The inventory opens with the bag button on the phone in a Creative
      world and stays open (it used to be possible that the same tap closed it again).
      _Phone._ Result:

### 3. Movement and look of the world

- [ ] **EDIT-1** (4E) Build and break blocks along a chunk border (the debug overlay shows
      the chunk you stand in; walk until the number changes). Since Part E the chunk on the
      other side of the border gets its new mesh a frame or two later: do you see a
      flicker, a hole for a moment, or shading that jumps late? _Phone, PC._ Result:

### 4. World options (Phase 7 part A)

New worlds choose "Terrain" (Flat, Balanced, Hilly) and "Trees" (None, Few, Normal, Many)
in the "New world" form; the defaults are Balanced and Few. "None" is for Creative only.
"Collide with leaves" is a switch on the settings page (off by default).

- [ ] **GEN-1** (7A) Create three worlds with seed 1337: Flat, Balanced and Hilly (Trees:
      Few). Fly around each for a minute. Does each look like its name: Flat gentle lowland
      with small hills, Balanced mostly plains with a few lower hills, Hilly like the old
      worlds with mountains and bare rock? Is there still enough water (lakes, shores) in
      all three? _PC, Phone._ Result:
- [ ] **GEN-2** (7A) A Gathering world with the defaults (Balanced, Few): is wood within
      easy reach of the start point (a few steps, not a long search)? Walking around: do
      you see forests and groves with open meadows between them, rather than single trees
      everywhere? Try Normal and Many too: is the difference clear? Result:
- [ ] **GEN-3** (7A) The "New world" form on the phone in landscape: can you reach the
      Terrain and Trees rows and "Create and play" by scrolling, and is nothing covered?
      Then with the controller on the PC or the phone: does the frame move into both rows,
      does A select, and is "None" skipped while Gathering is chosen? Is the hint "No trees
      only in Creative: Gathering needs wood." understood? _Phone, PC._ Result:
- [ ] **GEN-4** (7A) From a PR preview on the Pi: host a world created with Hilly and None
      (Creative), and join it from a second device whose own worlds are Classic. Does the
      guest see the same hills and no trees, and does the world list of the guest stay
      unchanged afterwards? _PC, Phone._ Result:
- [ ] **LEAF-1** (7A) With "Collide with leaves" off (the default): walk into a tree, jump
      onto a canopy, stand above one. Does passing through the leaves feel right, or do you
      miss standing on tree tops? Turn the setting on: are leaves solid again at once?
      Result:
- [ ] **LEAF-2** (7A) Inside a canopy the view is full of leaves. How does it look on the
      PC and the phone: confusing, fine, or nice? Should a later phase add an effect for the
      view inside leaves (darker, a tint), or a "slow down in leaves"? Result:

### 8. Crafting and tools

- [ ] **CRAFT-12** (P1) The recipe list keeps one fixed order; what can be made is green
      and counted on the tab ("Crafting 3"). PC, Phone: are the craftable rows found,
      also those further down (furnace rows, torch)? Is the number on the tab noticed and
      understood? Result:
- [ ] **CRAFT-13** (P1) Holding "Craft" now makes the first item after half a second, then
      four per second. By mouse (PC) and by finger (Phone): does a short press still feel
      immediate? Does scrolling the list on the phone, starting on a "Craft" button, never
      craft? Result:
- [ ] **CRAFT-14** (FA1) With the mouse (PC) and with a finger (Phone), smelt several
      items in a row (coal from logs at a furnace): the "Craft" button stays where it is,
      with the bar filling it. Is it clear that the furnace is busy, and that a press during
      the bar does nothing? _PC, Phone._ Result:

### 9. Controller (Phase 5)

A controller with the common layout (two sticks, A/B/X/Y, bumpers, triggers, D-pad,
Start). Press any button once after connecting it: browsers report a controller only
after a press. The buttons are listed in the pause menu while the controller is in use.

- [ ] **PAD-1** (5A) PC, Chrome, controller by USB: "Controller connected" appears after
      the first press (and that press does nothing). Play a few minutes: walk, look,
      break, place, change the slot, open the inventory, pause. _PC._ Result:
- [ ] **PAD-2** (5A) The same on the phone and the tablet, Chrome, controller by
      Bluetooth. _Phone, Tablet._ Result:
- [ ] **PAD-3** (5A) Phone: B during play (flies down, does nothing while walking) and in
      the menus (goes back) never leaves the page. The phone's back gesture opens the pause
      menu in play and goes back one page in the menus; on the world list it leaves the
      game. _Phone._ Result:
- [ ] **PAD-4** (5A) Look with the right stick: is the dead zone right (no creeping, fine
      aiming possible)? Is the speed right, and the speed-up when holding fully sideways?
      Which "Controller sensitivity" feels best (it can become the default)? Is "Invert
      controller look" needed? Result:
- [ ] **PAD-5** (5A) Lay the controller down for a minute during play: nothing moves or
      turns by itself. Result:
- [ ] **PAD-6** (5A) Switching: controller → finger on the screen → controller on the phone;
      controller → mouse click → controller on the PC. Does the switch happen when expected,
      and never by itself (e.g. a bumped mouse)? _PC, Phone._ Result:
- [ ] **PAD-7** (5A) Switch the controller off during play: the game pauses with
      "Controller disconnected". Switch it on, press a button, press A on "continue": play
      goes on. Result:
- [ ] **PAD-8** (5A) The whole menu flow without touching the screen or the mouse: create a
      world, play, pause, change Brightness, back to the worlds, play the world again. Is
      the white frame always visible and where you expect it after each press? Result:
- [ ] **PAD-9** (5A) "Fullscreen" in the pause menu, chosen with the controller: does the
      browser go fullscreen, or does it say "Fullscreen is not available"? _Phone._ Result:
- [ ] **PAD-10** (5A) Start the performance test with A and cancel it with B. _PC or
      Tablet._ Result:
- [ ] **PAD-11** (5A, optional) Firefox and Edge on the PC: is the controller reported, or
      does "This controller is not supported" show? _PC._ Result:
- [ ] **PAD-12** (5A) The button pictures in the pause menu and the bar at the bottom of the
      menus ("A Select, B Back"): readable from the sofa, understood without explanation?
      Result:
- [ ] **PAD-13** (5B) Inventory in a Gathering world, controller only: Y opens it with the
      frame on the selected bar slot. Move a stack (A on it, then A on another slot), merge
      two stacks of the same item, swap two, throw one into the bin. B puts a picked stack
      down first, then closes; Y closes at once. Does the frame always go where you expect
      in the grid, along the bar and to the bin? On the phone: is the bar at the bottom
      readable and nothing hidden under it? _PC, Phone._ Result:
- [ ] **PAD-14** (5B) Crafting tab with the controller: RB opens it, LB goes back. Hold A on
      "Craft": the first item after half a second, then four a second; letting go stops.
      A furnace recipe shows its bar; Y closes and cancels it. Scroll the list with the right
      stick, also to recipes that cannot be made yet. Does the frame stay on "Craft" after a
      craft, and go somewhere sensible when the button disappears? _PC, Phone._ Result:
- [ ] **PAD-15** (5B) Creative palette with the controller: A on a block puts it into the
      selected bar slot; A on a bar slot first and then on a block puts it into that slot.
      Is the frame easy to follow over the many blocks? Result:
- [ ] **PAD-16** (FIX) Phone, Chrome, controller by Bluetooth: pause, then press B ten
      times in a row on the pause menu (play, pause with Start, B again), also right after
      breaking a block in a crowded spot. Each B continues the game once and never pauses it
      again by itself. Then, in play, B followed about a second later by the phone's back
      gesture: the gesture pauses. _Phone._ Result:
- [ ] **PAD-17** (FA1) With the controller, smelt coal several times in a row: the frame
      stays on "Craft" during and after each smelt; A again makes the next one; holding A
      keeps the furnace going. _PC, Phone._ Result:

### 10. Progression (Phase 8 part A)

An Adventure world (the mode that was called Gathering) has a task book: the third tab
"Tasks" of the inventory, levels that unlock recipes, and a notice at the top for every
finished task, chapter and level.

- [ ] **PROG-1** (8A1) Play a fresh Adventure world (seed 1337, the form's defaults)
      through the whole book on the PC, as you would play it. Note the minutes per chapter
      (the F3 row "Progress" says which chapter is open) and the total. The goal bot
      estimates 32 minutes in total (chapters about 4, 5, 8, 7 and 8); your times calibrate
      its "human factor". Were any tasks boring, too long or unclear? _PC._ Result:
- [ ] **PROG-2** (8A1) The Tasks tab on the phone: level, XP bar, "Next level", the open
      chapter's tasks with their counts. Readable at arm's length? Does it scroll with a
      finger where needed? _Phone._ Result:
- [ ] **PROG-4** (8A1) The notices ("Task done: …", "Chapter done: …", "Level 3 · Unlocked:
      …", "First find: Coal ore …"): noticed, but not annoying? Do they ever hide something
      you need to see? _PC, Phone._ Result:
- [ ] **PROG-6** (8A2) Two players on two devices (PC and phone) in a fresh Adventure world
      of the PC, opened to others on the PR preview: finish chapter 1 together (one mines
      logs, the other makes planks). Both see "Task done: … (name) · +10 XP" for every task,
      "Chapter done: First wood" and their own "Level 2 · Unlocked: …"; both Tasks tabs show
      the same counts. Does it feel like one shared book? _PC, Phone._ Result:
- [ ] **PROG-7** (8A2) In that room the phone's player leaves ("Leave world") and joins
      again: its level, XP bar and the recipes it unlocked are as before; the book is where
      the room left it. Then the PC saves and goes back to the worlds, opens the world again
      and opens it to others: the phone's player still has its level. _PC, Phone._ Result:
- [ ] **PROG-8** (P2) The task tracker on the phone ("Mine 32 logs 0 / 32", top left,
      below the menu button): readable at arm's length, never in the way of a button, the
      bar or the notice at the top? In a room, do "Anna joined" and the other room notices
      sit below it without crowding the corner? _Phone._ Result:
- [ ] **PROG-9** (P2) Choosing the tracked task in the Tasks tab: a click on a row (PC), a
      tap (phone), and with the controller D-pad down from the tab, then A. The row shows
      "Tracked" and the tracker follows; choosing the tracked row again hides the tracker,
      any row shows it again. Is it clear that the rows can be chosen and which one is
      tracked? Done rows ("✓") cannot be chosen. _PC, Phone, controller._ Result:
- [ ] **PROG-10** (P2) In a room of two each player tracks a different task: each sees
      its own tracker, both counts follow the shared book. One leaves and joins again, and
      the host saves, goes back to the worlds and opens the room again: each still tracks
      its own task. _PC, Phone._ Result:
- [ ] **PROG-11** (FA1) A fresh Adventure world (seed 1337, the form's defaults) on the PC,
      played from chapter 3: before "Make 16 coal" is done the torch row says "Task: Make 16
      coal"; finishing it shows "Unlocked: Torch". Then "Mine 32 coal" with torches. Was any
      task before the torch too dark to do comfortably, by day or at night? Did it feel
      unfair that the torches made and placed in chapter 3 did not count for chapter 4's
      torch tasks? _PC._ Result:
- [ ] **PROG-12** (FA1) A locked recipe row ("Level 3" or "Task: Make 16 coal" instead of
      "Craft"): is it clear why it cannot be made and what to do about it? (Replaces
      PROG-5.) _PC._ Result:

### 11. Radar (Phase 8 part B1)

An Adventure player who has finished task 8 "Climb to height 64" gets the radar: a circle
at the top right (on the phone below the bag button) and a fourth inventory tab "Map". It
shows the nearest coal veins (dark dots) and iron veins (tan diamonds) and how far up or
down they are ("5↓", "↑", "="). The settings page switches the circle ("Radar circle").

- [ ] **RADAR-1** (8B1) Performance test on the phone: compare the new `radar` row with the
      `walk` row (frame time and lights). _Phone._ Result:
- [ ] **RADAR-2** (8B1) On the phone in an Adventure world with the radar: the F3 row "Radar"
      while walking and turning (scan and draw times). Does the game feel as smooth with the
      circle on as with it off? _Phone._ Result:
- [ ] **RADAR-4** (8B1) Finding ore with the radar (seed 1337, the form's defaults, from
      task 12 on): do the hints lead to coal and iron without making it trivial? How long
      did "Mine 20 iron ore" take compared with before? _PC._ Result:
- [ ] **RADAR-6** (8B1) Tracking "Mine 20 iron ore" makes the circle show iron only: is that
      understandable, or confusing? _PC._ Result:
- [ ] **RADAR-7** (8B1) Walk on the surface away from the start point until the circle shows
      an arrow on its rim for a kind (no vein of it within 48 blocks): is it clear where to
      go? _PC._ Result:

### 12. Caves and places (Phase 8 part B2)

New worlds (both modes) get generator 3: the world list says "· Caves". Tunnels wind
through the underground; some open on dry land and slope down to iron depth, deep ones
connect chambers. A few ravines cut down from the surface. A mine shaft with a log frame,
plank stairs and torches leads down to a chamber at about height 12; one lies 24–64
blocks from the start point of every new world (seed 1337 with the form's defaults: about
24 blocks north-east of the start point). Older worlds keep
their terrain.

- [ ] **CAVE-1** (8B2a) Performance test on the phone: the new `caves` row against `walk`
      (frame time, lights). _Phone._ Result:
- [ ] **CAVE-2** (8B2a) A new Adventure world: follow an entrance tunnel down to iron depth
      with torches and back up. Is it easy to find the way, too dark, too bright? _PC,
      Phone._ Result:
- [ ] **CAVE-3** (8B2a) Walk the surface of a new world: do cave mouths and ravines look
      natural? Any hole beside water, floating tree, odd edge? _PC._ Result:
- [ ] **CAVE-4** (8B2a) The mine shaft near the start point: found without the radar?
      Stairs easy to walk down and up (touch and controller too)? Is the torch light
      enough? _PC, Phone, controller._ Result:
- [ ] **CAVE-5** (8B2a) "Mine 20 iron ore" in a new world: how long, compared with RADAR-4?
      Did the caves or the shaft make it more fun, or too easy? _PC._ Result:
- [ ] **CAVE-6** (8B2a) A room in a new world: does the guest see the same caves and shaft?
      _PC + Phone._ Result:

In a world with caves the radar also shows the nearest mine shafts (light brown hollow
squares, "Shaft") and cave entrances (grey downward triangles, "Cave"), with arrows on the
rim for those up to 192 blocks away. The Map tab fills the screen (on the phone the tabs
sit beside the map); the settings page has "Radar circle size" (Small, Medium, Large).

- [ ] **PLACE-1** (8B2b) The circle with shaft and cave symbols: told apart from coal and
      iron at a glance? Too crowded? _PC, Phone._ Result:
- [ ] **PLACE-2** (8B2b) The Map tab's legend with four rows on the phone: readable? _Phone._
      Result:
- [ ] **PLACE-3** (8B2b) Follow the radar from the start point to the nearest cave entrance
      and down to iron: does it lead there? _PC._ Result:
- [ ] **PLACE-4** (8B2b) The rim arrow of a shaft far away (up to 192 blocks): clear where
      to go? _PC._ Result:
- [ ] **PLACE-5** (8B2b) "Radar circle size": is Medium a good default? Does Large hide too
      much of the view? On the phone it never covers a button (on small phones Large stays
      at Medium's size): ok? _PC, Phone._ Result:
- [ ] **PLACE-6** (8B2b) The Map tab filling the screen with mouse, touch and controller:
      big enough now, the terrain recognisable, the legend clear? On the phone the tabs move
      beside the map: still easy to switch tabs? _PC, Phone, controller._ Result:

### 13. Chests (Phase 8 part B3)

The chest is made at a workbench from 8 planks once "Mine 64 stone" is done (in Creative
it is in the palette). Right click, the touch button "place" or the controller's place
trigger on a chest opens it; building against a chest means aiming at another block. The
screen shows the chest's 27 slots, the inventory and the bar: choose a slot, then another
to move a stack; choose a slot twice quickly (or press X on the controller) to move it to
the other side; "Take all" empties the chest. Breaking a chest puts it and everything in it
into the inventory, or is refused if not everything fits. Chapter 3 has a new task "Store
32 stone in a chest".

- [ ] **CHEST-1** (8B3a2) Open a chest, move items in and out with clicks and double clicks,
      "Take all": does it feel quick and clear? _PC._ Result:
- [ ] **CHEST-2** (8B3a2) The chest screen at the phone's size: slots and counts readable,
      taps hit the slot meant, does a double tap work without moving a wrong stack? _Phone._
      Result:
- [ ] **CHEST-3** (8B3a2) Open with the place trigger, walk the D-pad through both grids,
      move with A, A and X: is the focus path sensible? _Controller._ Result:
- [ ] **CHEST-4** (8B3a2) Two players, one chest: both move items; does "Also open: …" show
      on both screens; does anything disappear or double? _PC + Phone._ Result:
- [ ] **CHEST-5** (8B3a2) A guest joins a world with filled chests: are the contents the
      same? _PC + Phone._ Result:
- [ ] **CHEST-6** (8B3a2) Break a filled chest: does everything arrive in the inventory?
      With a full inventory the break is refused: does the text say why? _PC._ Result:
- [ ] **CHEST-7** (8B3a2) An old world (made before this part) that is past chapter 3 opens
      in its chapter; one still in chapter 3 gets the new task. _PC._ Result:
- [ ] **CHEST-8** (8B3a2) Task 21 "Store 32 stone in a chest": is it clear what to do (that
      the place input opens a chest)? _PC, Phone._ Result:

### 14. Loot (Phase 8 part B3b)

New worlds use generator 4: generator 3's caves and mine shafts, plus one chest in the
stone-brick chamber at the bottom of every mine shaft, in the corner opposite the stairs.
The shaft near the spawn (about 25–30 blocks away) holds a small starter chest (torches,
coal, a few sticks, planks); every other shaft holds a richer one (torches, coal, iron
ingots, glass, bricks, stone bricks, rarely an iron block). Once taken, loot never comes
back. The radar shows a loot chest as an amber square with a dark band ("Chest" in the
Map tab's legend) while it still holds items. On any chest, a line under the crosshair says
how to open it. Older worlds keep their generator and have no loot.

- [ ] **LOOT-1** (8B3b) A new Adventure world: find the chest in the shaft near the spawn. Is
      the starter loot worth the short trip? Is it clear it is a chest? _PC._ Result:
- [ ] **LOOT-2** (8B3b) After task 8, follow the radar's Chest symbol to a far shaft. Is the
      rich loot worth the walk? Does the book still feel paced (nothing skipped)? _PC._
      Result:
- [ ] **LOOT-3** (8B3b) On the circle and the map, can you tell Chest from Shaft at a
      glance? Does the chest disappear after "Take all" and stay when one stack is left?
      _PC, Phone._ Result:
- [ ] **LOOT-4** (8B3b) A room: both open the same untouched loot chest and the guest takes
      one stack. Do both see the same rest? Does a third player who joins later see it too?
      _PC + Phone._ Result:
- [ ] **LOOT-5** (8B3b) The hint under the crosshair on a chest ("Right click: Open",
      "Place: Open", the LT glyph): is it readable, does it help, is it in the way? _PC,
      Phone, controller._ Result:
- [ ] **LOOT-6** (8B3b) An emptied loot chest stays empty after leaving and reopening the
      world. _PC._ Result:
- [ ] **LOOT-7** (8B3b) An old world (generator 3) opens unchanged, without loot chests. A new
      one shows "· Caves · Loot" in the world list. _PC._ Result:
