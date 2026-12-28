// The Tor's top (B4): Merrin's third camp and its stone in a low corner of the crown; the rest of it waits for the stair of B6a.
import type { StoryPlacement } from '../../layout';
import { LAND_PALETTE } from '../palette';
import { WorksPlan, type WorkCell } from '../plan';

/** The camp's floor: level with the ledge one climbs up to from the west. */
const FLOOR = 89;
const FROM: WorkCell = [318, FLOOR, -40];
const TO: WorkCell = [320, FLOOR, -38];

export function torTopPlacement(): StoryPlacement {
  const k = new WorksPlan(
    'tor-top',
    [FROM[0] - 1, FLOOR, FROM[2]],
    [TO[0] + 1, FLOOR + 5, TO[2]],
    ',',
    [0, 0],
  );
  k.box([FROM[0], FLOOR + 1, FROM[2]], [TO[0], FLOOR + 5, TO[2]], '.');
  // A floor of old bricks round the ashes, as in the ore hall.
  k.box(FROM, TO, 's').set([FROM[0] + 1, FLOOR, FROM[2] + 1], 'c');
  const words: WorkCell = [TO[0] + 1, FLOOR + 2, -39];
  k.set([words[0], FLOOR + 1, words[2]], 'S').set(words, 'I');
  k.mark('words', words)
    .mark('all', FROM, [TO[0] + 1, FLOOR + 2, TO[2]])
    .mark('firm', [FROM[0] - 1, FLOOR + 1, FROM[2]]);
  return k.placement(k.template(LAND_PALETTE));
}
