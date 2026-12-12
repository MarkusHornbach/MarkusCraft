import { describe, expect, it } from 'vitest';
import { Rig } from '../testing/netRig';

// Test 1c: under a stepped clock (`timeouts: false`) a silent peer is not a lost peer; the
// default keeps the heartbeat that real rooms rely on. The guest's side is the same
// option; its wall-clock behaviour is covered by the browser spec `mpHarden` AC14.2.
async function silentGuestMinute(rig: Rig): Promise<void> {
  await rig.open();
  const guest = rig.guest();
  await rig.join(guest);
  expect(rig.host.playerCount).toBe(2);
  // Only the host's frames run: no guest pings for a minute of room time.
  for (let i = 0; i < 6000; i++) {
    rig.net.advance(10);
    rig.host.update(rig.net.nowMs);
  }
}

describe('timeouts under a step clock (Test 1c AC3.1, AC3.2)', () => {
  it('the host keeps a silent guest when timeouts are off', async () => {
    const rig = new Rig({ timeouts: false });
    await silentGuestMinute(rig);
    expect(rig.host.playerCount).toBe(2);
  });

  it('with the default the host drops a silent guest', async () => {
    const rig = new Rig();
    await silentGuestMinute(rig);
    expect(rig.host.playerCount).toBe(1);
  });
});
