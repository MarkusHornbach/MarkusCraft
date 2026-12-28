// Test helper: two or more in the Bar Room of the full story, before the last choice (Story 3, second half, B6a).
import { expect } from 'vitest';
import { campBeatenFlag } from '../story/flags';
import { type Story, rehearse } from '../story/story';
import { GATE_COURT } from '../story/story3/half2/court';
import { DUSK_PASSED } from '../story/story3/half2/duskDoor';
import { BAR_SEEN } from '../story/story3/half2/voicesDoor';
import { GATE_OPEN } from '../story/story3/half2/voicesTor';
import { COURT_FLAGS } from './courtRun';
import { DAY } from './duskDoorSite';
import { type Cell, landMarker } from './landSite';
import { Rig, type RigGuest } from './netRig';

/** What is behind somebody who stands before the levers. */
export const BAR_FLAGS: readonly string[] = [
  ...COURT_FLAGS,
  ...[campBeatenFlag(GATE_COURT), GATE_OPEN, 'hall.crossed', DUSK_PASSED, BAR_SEEN],
];

/** A room whose host and guests stand between the two levers, both in reach. */
export async function barRoomOf(story: Story, time = DAY) {
  rehearse(story);
  const cell = (name: string): Cell => landMarker(name, story).from;
  const [x, y, z] = cell('bar-room.words');
  const rig = new Rig({
    ...{ story, mode: 'gathering', timeouts: false, time },
    ...{ hostChunks: 3, hostCenter: [Math.floor(x / 16), Math.floor(z / 16)] },
    storyState: { flags: new Set(BAR_FLAGS), last: [] },
  });
  const pose = { x: x - 0.2, y, z: z + 0.5, yaw: 0, pitch: 0 };
  rig.hostPose = { ...pose };
  await rig.open();
  const join = async (): Promise<RigGuest> => {
    const guest = rig.guest();
    expect(await rig.join(guest, 2000)).toBeNull();
    guest.client.setPose(pose, rig.net.nowMs, true);
    await rig.run(200);
    return guest;
  };
  return { rig, g: await join(), join, cell };
}
