# Tests on real devices

The open tests only a person with a real device can judge. Passed, obsolete and "not
required" tests are in `docs/device-tests-done.md`; `docs/device-tests-2.md` is a second
open list with the same rules.

**The testing principle** (owner, 2026-11-29)

- The owner tests on a device **only when a concrete decision depends on it and progress
  is blocked** without the answer. A test that does not meet this is not added.
- Such a test must be **startable at once**: a test world, a teleport, a URL parameter
  (`docs/testing.md`), never by playing through the adventure.
- Where a feel value is open (speeds, sizes, distances, timings), the session chooses a
  conservative value, keeps it as a constant in `src/game/config.ts` and records it in its
  report. Performance is secured by bench scenarios and hard caps, not by manual runs.

**How to use it**

- Tick a box when the test is done and write what you saw after "Result:". A short note is
  enough ("ok", "too slow").
- Devices: **PC** (keyboard and mouse), **Phone** and **Tablet** (Android, Chrome,
  landscape), **controller** (a standard pad on the PC or the phone). Measured or compared
  tests use seed 1337 and the "New world" form's defaults unless the test says otherwise.
- Debug overlay: F3 on the PC, the "Debug overlay" switch in the pause menu on touch
  devices.

**How it is kept up to date** (for sessions; the root `CLAUDE.md` points here)

- A part adds a test only under the testing principle above, with an id (`LIGHT-9`,
  `TOUCH-12`, …), the part as origin (for example "9A1"), the decision it unblocks, and how
  to start it at once. Its report names the ids. Ids are never reused (the used ones are in
  `docs/device-tests-done.md`).
- From Lab 1a on, "how to start it" names the lab scenario that starts it: `?lab=<id>`,
  or Settings → "Developer tools" → world menu → "Test lab" (`src/scenarios/CLAUDE.md`).
- When the owner has ticked a test, the next session that touches this file moves it
  unchanged to "Passed" in `docs/device-tests-done.md`. A test that a later change makes
  pointless moves to "Obsolete" there, one that no longer blocks a decision to "Not
  required (no blocker)", each with one line of reason; nothing is deleted silently.
- Results the owner wrote down are never changed or removed by a session.
- Findings that led to a change are noted in the report of the part that made the change.
  Update "Last updated" below whenever the open list changes.

Last updated: Phase 9 part A planning (all open tests moved to "Not required (no
blocker)"); 2026-11-29.

---

## Open tests

None.
