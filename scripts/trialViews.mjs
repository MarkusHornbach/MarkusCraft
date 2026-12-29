// Dev tool (Trial 1h, Story 3 H7): pictures of every place of Story 3 from the player's eyes.
// Usage: npm run build && npm run preview, then
//   node scripts/trialViews.mjs <outDir> [day|night] [only,these,views | lab=<scenario>,…] [desktop|phone]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [, , out = 'views', when = 'day', only, screen] = process.argv;
/** `lab=a,b` takes the whole groups of these scenarios. */
const labs = only?.startsWith('lab=') ? only.slice(4).split(',') : undefined;
/** What a person sees at a desk or on a phone; without a word the small picture for a look in between. */
const SCREENS = {
  desktop: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};
const TIME = when === 'night' ? 0.7 : 0.2;
const TORCH = 19;
const LOG = 5;
/** The gate's front row in the world (`src/story/story3/site.ts`): views are written in work cells. */
const GATE = [123, 59];
const STEPS = 30;
const PLANKS = 9;
/** The open cells over the plates that make the count, but for one: the door stays as it is. */
const COUNT = [
  [14, 52, -3],
  [14, 52, 3],
  [11, 52, 0],
  [8, 52, 3],
];

/** name, feet [ahead, y, right], looked at [ahead, y, right], what is done first. */
const GROUPS = {
  trial: [
    ['far', [-45, 0, 2], [0, 60, 0]],
    ['near', [-16, 0, 3], [0, 57, 0]],
    ['start', [-4, 52, 0], [10, 53.6, 0]],
    ['gate-slates', [-3.5, 52, -0.6], [0, 53.2, -0.8]],
    ['gate-lamps', [-2, 52, 0], [1.2, 51, 0]],
    ['gate-lamps-inside', [0, 52, 0], [2.4, 51, 0]],
    ['gate-back', [6, 52, 0], [-4, 53.5, 0]],
    ['sketch-stone', [2, 52, 0.6], [1, 53.3, -2]],
    ['fire', [-4, 52, -1], [-4, 52.6, -6]],
    ['shed-outside', [-5, 52, -1], [-3, 53, 5]],
    ['shed-inside', [-4, 52, 4], [-2, 52.7, 6]],
    ['rock', [-14, 0, 10], ['rock']],
    ['rock-from-fire', [-8, 52, -4], ['rock']],
    ['meadow', [-3, 0, -13], ['meadow']],
    ['yard-entry', [3, 52, 0], [19, 55, 0]],
    ['yard-plates', [6, 52, -5], [11, 51, 0]],
    ['yard-panel', [13, 52, 0], [19, 56, 0]],
    ['yard-slate', [16, 52, 2], [19, 53.3, 3]],
    ['yard-well', [8, 52, 4], [5, 52.8, 5.5]],
    ['yard-stair-house', [12, 52, -3], [15, 53, -9]],
    ['wall-outside', [30, 0, -34], [30, 57, -23]],
    ['back-outside', [72, 0, 0], [60, 57, 0]],
  ],
  'trial-walk': [
    ['yard-panel-pressed', [12.6, 52, 1.5], [19, 56, 0], [], COUNT],
    ['walk-door', [16, 52, 0], [27, 53, 0]],
    ['walk-slate', [19, 52, 0], [22, 53.4, -2]],
    ['walk-window', [22, 51, 2.6], [22, 47, 4.2]],
    ['walk-window-slate', [22, 52, 1.8], [23, 52.5, 5]],
    ['walk-end-asleep', [24, 52, -0.5], [34, 52, 0.5]],
    ['walk-window-lit', [22, 51, 2.6], [22, 47, 4.2], ['window-cup']],
    ['walk-end-awake', [26, 52, -0.5], [34, 52, 0.5], ['walk-cup-1']],
    ['walk-pier', [32, 52, -0.5], [40, 53, 0], ['walk-cup-2']],
    ['cleft-from-pier', [33, 52, -0.5], [44, 42, -14]],
    ['cleft-floor', [36, 40, -8], [26, 44, -11]],
    ['cleft-up', [34, 40, -14], [34, 52, 0]],
    ['stair-head', [39, 52, 0], [41, 53.4, 0]],
    ['tower-stair', [40, 52, -1], [42, 49, -2]],
    ['tower-slit', [42, 52, -1], [50, 53.5, -1]],
  ],
  'trial-undercroft': [
    ['under-foot', [40, 35, 3], [40.5, 36, 14]],
    ['under-cup-1', [40, 35, 4.4], [40, 36, 21], ['under-cup-1']],
    ['under-run-1', [40, 35, 9], [40, 36, 21]],
    ['under-sun', [40, 35, 21], [57, 36, 21]],
    ['under-sun-up', [40, 35, 20], [40, 44, 22]],
    ['under-cup-2', [55, 35, 21], [57, 35.8, 22], ['under-cup-2']],
    ['under-back', [56, 35, 21], [40, 36, 21]],
    ['far-stair', [55, 35, 20], [55.5, 40, 12]],
    ['bunk-arrival', [58, 51, 17], [55, 53, 20]],
    ['bunk-beds', [56, 52, 20], [52, 52, 13]],
    ['bunk-beds-back', [55, 52, 10], [52, 52, 16]],
    ['bunk-signs', [57, 52, 19.5], [58, 53.2, 22]],
    ['bunk-slate', [55.5, 52, 20.5], [55, 53.2, 22]],
    ['bunk-window', [53, 52, 13.5], [40, 53, 4]],
    ['bunk-door', [55, 52, 12], [54, 53, 8]],
  ],
};
/**
 * The full story's places outside the Works (lab scenario `story-3`), in world cells: name, feet
 * (y 0: on the ground), looked at, `fed`: the bowl gets its log first.
 */
const LAND = {
  'story-3': [
    ['shore-start', [-9, 51, 13], [-9, 52, 6]],
    ['shore-from-water', [-12, 0, 19], [-9, 53, 4]],
    ['shore-slate', [-7, 51, 11], [-6, 52.5, 9]],
    ['shore-bowl', [-9, 51, 12.5], [-9, 50.5, 10]],
    ['shore-boat', [-12, 0, 15], [-18, 50, 14]],
    ['shore-boat-inside', [-16, 50, 14], [-19, 49, 14]],
    ['house-inside', [-8, 52, 5], [-12, 54, 1]],
    ['house-door', [-9, 52, 2], [-9, 52, 12]],
    ['house-behind', [-3, 0, -5], [-9, 54, 3]],
    ['shore-lone-trees', [-9, 51, 13], [3, 54, 3]],
    ['shore-bowl-fed', [-9, 51, 13], [-9, 51, 10], 'fed'],
    ['shore-fed-far', [-14, 0, 17], [-9, 52, 8], 'fed'],
    ['way-stone', [11, 0, 7], [17, 57, 6]],
    ['brow-from-below', [40, 0, 9], [55, 65, 6]],
    ['brow-slate', [55, 64, 8], [55, 65.2, 5]],
    ['seat-camp', [98, 0, -48], [109, 54, -48]],
    ['seat-stones', [102, 51, -48], [105, 52, -45]],
    ['seat-sketch', [102, 51, -48], [105, 52, -51]],
    ['seat-steps', [106, 51, -42], [109, 58, -48]],
    ['wood-edge', [-20, 0, -30], [-27, 58, -43]],
    ['gate-full-story', [119, 52, 59], [125, 53.6, 59]],
    ['shore-bowl', [-9, 51, 14], [-9, 50.5, 10]],
    ['oak-entry', [20, 67, -43], [20, 70, -54]],
    ['oak-door', [20, 67, -46], [20, 68.5, -52]],
    ['oak-stone', [22, 67, -40], [23, 68.3, -42]],
    ['tower', [130, 0, -12], [141, 56, -28]],
    ['tower-slate', [141, 0, -18], [141, 55, -22]],
    ['court-road', [244, 0, -30], [266, 56, -31]],
    ['court-front', [255, 0, -31], [262, 54, -31]],
    ['court-over', [262, 62, -16], [276, 54, -34]],
    ['broken-road', [228, 0, 4], [235, 45, 6]],
    ['broken-stone', [226, 0, 13], [229, 55, 11]],
    ['post-near', [208, 0, 31], [213, 56, 27]],
    ['road-way', [213, 0, 24], [254, 52, -18]],
    ['bunk-small-door', [180, 52, 77], [183, 53, 79.5]],
    ['bunk-inner-door', [178, 52, 71], [177, 53, 67]],
    ['bunk-door-outside', [190, 0, 79], [183, 53, 79]],
    ['cut-from-door', [186, 0, 79], [246, 64, 82]],
    ['cut-edge', [237, 0, 92], [250, 38, 94]],
    ['cut-stone', [236, 0, 90], [238, 54, 88]],
    ['cut-crane', [234, 0, 104], [247, 58, 84]],
    ['cut-ledge', [241, 0, 98], [254, 40, 92]],
    ['cut-floor', [246, 38, 97], [255, 39, 94]],
    ['cut-floor-up', [250, 38, 95], [240, 52, 88]],
    ['cut-steps', [253, 38, 95], [240, 44, 93]],
    ['wall-foot', [203, 53, 38], [199, 51, 46]],
    ['cut-store', [255, 38, 96], [258, 39, 93]],
    ['thorn-way', [-137, 0, 146], [-159, 66, 130]],
    ['thorn-entry', [-158, 62, 138], [-160, 63, 129]],
    ['thorn-chest', [-160, 62, 132], [-163, 62.5, 130]],
    ['yard-far-entry', [177, 52, 65], [183, 53, 49]],
    ['yard-far-window', [180, 52, 69], [186, 53, 41]],
    ['yard-far-over', [184, 52, 64], [179, 55, 39]],
    ['yard-far-house', [181, 52, 62], [190, 54, 59]],
    ['yard-far-back', [196, 52, 52], [181, 54, 53]],
    ['tower-turn', [165, 41, 57], [165, 40, 61]],
    ['tower-low', [165, 38, 60], [163, 36, 61]],
    ['tower-foot', [163, 35, 60], [163, 36.4, 64]],
    ['work-wood', [183, 52, 58], [179, 53, 58]],
    ['work-clay', [185, 52, 44], [185, 53, 39]],
    ['work-stone', [190, 52, 46], [195, 53, 46]],
    ['work-glass', [180, 52, 55], [179, 53, 48]],
    ['work-glass-behind', [179, 52, 43], [179, 53, 48]],
    ['work-iron', [192, 52, 44], [192, 53, 39]],
    ['asking-lever', [177, 52, 41], [175, 53, 38]],
    ['levers', [189, 52, 58], [189, 53, 63]],
    ['lever-slate', [189, 52, 60], [192, 53.5, 62]],
    ['vault-inside', [193, 52, 59], [196, 53.4, 59]],
    ['vault-hole', [195, 52, 59], [243, 52.5, 59]],
    ['vault-stone', [194, 52, 58], [196, 53.5, 57]],
    ['vault-chest', [194, 52, 60], [195, 53, 61]],
    ['back-door-outside', [204, 0, 54], [198, 53, 51]],
    ['path', [203, 0, 59], [243, 51, 59]],
    ['ring-entry', [230, 0, 59], [243, 52, 59]],
    ['ring-from-side', [240, 0, 47], [243, 51, 59]],
    ['ring-stone', [236, 0, 55], [235, 53, 52]],
    ['ring-over', [230, 66, 50], [243, 51, 59]],
    ['cellar', [245, 46, 59], [240, 47.4, 59]],
    ['cellar-out', [242, 46, 59], [250, 50, 59]],
    ['vault-door', [188, 52, 59], [192, 53.5, 59]],
  ],
  // The second half beside it, `torches`: the shaft and the tunnel are lit first.
  'story-3-delve': [
    ['delve-tower', [130, 0, -10], [141, 57, -28]],
    ['delve-front', [146, 0, -12], [141, 55, -26]],
    ['delve-bowl', [144, 0, -12], [144, 51.5, -16]],
    ['delve-slate', [141, 0, -19], [141, 55, -22]],
    ['delve-rim', [139, 54, -23], [140, 51, -28]],
    ['delve-over', [143, 55, -25], [140, 40, -29]],
    ['delve-foot-dark', [142, 21, -26], [141, 22, -33]],
    ['delve-stair', [143, 49, -26], [139, 42, -30], 'torches'],
    ['delve-lift', [139, 39, -30], [141, 37, -27], 'torches'],
    ['delve-foot', [142, 21, -26], [141, 22, -33], 'torches'],
    ['delve-foot-up', [141, 21, -31], [140, 34, -26], 'torches'],
    ['delve-gap', [141, 21, -35], [141, 18, -41], 'torches'],
    ['delve-gap-down', [142, 17, -42], [140, 20, -36], 'torches'],
    ['delve-mouth', [141, 21, -43], [141, 22, -47], 'torches'],
  ],
  // B4: the court as one comes to it; then behind the open gate, and the camp on the Tor.
  'story-3-court': [
    ['court-post', [253, 0, -16], [270, 54, -31]],
    ['court-stone', [256, 0, -14.5], [256.4, 51.4, -17]],
    ['court-open-front', [257, 0, -29], [266, 52, -31]],
    ['court-slate', [257.6, 0, -31], [260, 51.4, -31]],
    ['court-inside', [264, 49, -31], [280, 51, -31]],
    ['court-gap', [270, 49, -34], [276, 50, -29]],
    ['court-grille', [280, 49, -31], [284, 51, -30]],
    ['court-back', [282, 49, -26], [264, 51, -31]],
    ['tor-top', [315, 0, -40], [321, 90, -39]],
    ['tor-top-stone', [318.4, 90, -39], [321, 91.4, -39]],
  ],
  'story-3-fire-room': [
    ['gate-open', [278, 49, -31], [285, 51, -31]],
    ['gate-lock', [281.6, 49, -29.6], [284, 50.4, -29]],
    ['stair-top', [285, 49, -31], [287, 47, -36]],
    ['stair-landing', [286, 42, -41], [290, 42, -39]],
    ['fire-room-in', [289.5, 40, -38], [288, 39.5, -32]],
    ['fire-room', [287, 39, -31], [292, 40.6, -35]],
    ['fire-room-slate', [289.6, 39, -31], [292, 40.4, -31]],
    ['fire-room-stone', [289.6, 39, -37], [292, 40.4, -37]],
    ['fire-room-back', [291, 39, -32], [287, 40.5, -37]],
  ],
};
/** What is seen from where, at the render distance a desktop starts with. */
const FAR = {
  'story-3': [
    ['far-shore-to-brow', [-9, 51, 13], [55, 65, 5]],
    ['far-brow-to-gate', [55, 64, 7], [124, 64, 59]],
    ['far-brow-to-tower', [56, 64, 7], [109, 58, -48]],
    ['far-brow-to-shore', [55, 64, 8], [-9, 52, 10]],
    ['far-brow-around', [55, 64, 7], [124, 64, 8]],
    ['far-seat-to-brow', [108, 63, -48], [55, 64, 11]],
    ['far-seat-from-far', [80, 0, -30], [109, 58, -48]],
    ['far-brow-to-oak', [52, 64, 8], [20, 74, -54]],
    ['far-door-to-crane', [186, 0, 79], [246, 64, 82]],
    ['far-hole', [195, 52, 59], [243, 52.6, 59]],
    ['far-path', [203, 0, 59], [243, 51, 59]],
    ['far-thorn', [-110, 0, 150], [-159, 74, 130]],
  ],
  // Second half, B2 (the gallery is longer than the test's render distance): with cold cups, a torch in the hand or not; then lit, from cup to cup.
  'story-3-gallery': [
    ['gallery-mouth', [141, 21, -44], [141, 22, -50]],
    ['gallery-corner', [142, 21, -48], [150, 22, -48]],
    ['gallery-dark', [148, 21, -49], [148, 22, -60]],
    ['gallery-dark-hand', [148, 21, -49], [148, 22, -60], 'hand'],
    ['gallery-cup-hand', [149, 21, -58], [147, 20, -61], 'hand'],
  ],
  'story-3-ore': [
    ['gallery-lit', [148, 21, -49], [148, 22, -62]],
    ['gallery-cup', [149, 21, -58], [147, 20.6, -61]],
    ['gallery-niche', [147, 21, -65], [153, 21.6, -70]],
    ['gallery-end', [148, 21, -94], [148, 22, -104]],
    ['gallery-back', [148, 21, -101], [148, 22, -81]],
    ['ore-dark', [148, 21, -103], [144, 22, -114]],
    ['ore-dark-hand', [148, 21, -103], [144, 22, -114], 'hand'],
    ['ore-from-door', [148, 21, -104], [142, 22, -116], 'hall'],
    ['ore-middle', [141, 21, -112], [153, 22, -109], 'hall'],
    ['ore-camp', [139, 21, -115], [139, 21.4, -121], 'hall'],
    ['ore-stone', [139, 21, -120], [139, 22, -123], 'hall'],
    ['ore-back', [146, 21, -118], [148, 23, -104], 'hall'],
  ],
  // B5a: both mouths, dark and with the first cup lit; the room between; the end of the second half.
  'story-3-hall': [
    ['hall-mouth', [290, 39, -34], [310, 40, -34]],
    ['hall-corner', [294, 39, -34], [296, 40, -24]],
    ['hall-middle', [295, 39, -34], [314, 40, -34]],
    ['hall-aisle', [295, 39, -23], [310, 40, -23]],
    ['hall-middle-lit', [295, 39, -34], [314, 40, -34], ['hall-middle-1']],
    ['hall-aisle-lit', [294, 39, -23], [310, 40, -23], ['hall-aisle-1']],
    ['hall-from-cup', [314, 39, -34], [334, 40, -34], ['hall-middle-1']],
  ],
  'story-3-rest': [
    ['rest-words', [338, 39, -42], [341, 40, -42]],
    ['rest-plate-back', [337.6, 39, -36], [335, 40, -36]],
    ['rest-plate-on', [337.6, 39, -48], [335, 40, -48]],
    ['rest-lever', [338, 39, -20.6], [338.5, 40, -18]],
    ['rest-north', [338, 39, -45], [336, 40, -60]],
    ['rest-south', [338, 39, -30], [338, 40, -18]],
    ['rest-middle-mouth', [339, 39, -50], [320, 40, -50]],
    ['rest-aisle-mouth', [339, 39, -61], [320, 40, -61]],
    ['second-middle-lit', [335, 39, -50], [314, 40, -50], ['rest-middle-1']],
    ['last-cup', [299, 39, -50], [294, 40, -50], ['last-cup']],
    ['last-stretch', [293, 39, -50], [288, 40, -50], ['last-cup']],
    ['before-door', [290, 39, -51], [290, 40, -58], ['last-cup']],
  ],
  // B5b: the lever, the door in the beam of its shaft, the pane on the slope; then behind it.
  'story-3-dusk': [
    ['dusk-from-cup', [293, 39, -50], [289, 40, -52]],
    ['dusk-lever', [293.6, 39, -51], [293, 39.8, -48]],
    ['dusk-door', [289, 39, -51], [289, 40.4, -58]],
    ['dusk-door-near', [289, 39, -55], [289, 40.4, -58]],
    ['dusk-shaft-up', [289, 39, -56.6], [289, 44, -57.2]],
    ['dusk-slate', [289, 39, -56], [291, 40.4, -56]],
    ['dusk-pane', [286, 0, -52], [289, 54.4, -57]],
  ],
  'story-3-bar': [
    ['bar-window', [314, 46, -59], [320, 47.6, -59]],
    ['bar-window-near', [317.6, 46, -59], [324, 47, -57]],
    ['bar-window-left', [318, 46, -61], [325, 46.6, -55]],
    ['bar-window-right', [318, 46, -57], [326, 46.6, -62]],
    ['bar-stone', [317, 46, -59], [319, 46.6, -59]],
    ['bar-right', [317.6, 46, -56], [320, 47.4, -55.5]],
    ['bar-left', [317.6, 46, -62], [320, 47.4, -62.5]],
    ['bar-from-door', [311, 46, -66], [317, 47, -57]],
    ['bar-last-door', [321, 46, -52], [325, 47.4, -54]],
    ['bar-back', [317, 46, -54], [308, 47, -64]],
    ['bar-lamp', [312, 46, -60], [309, 48, -51]],
    ['bar-stair', [300, 39, -69], [309, 45, -69]],
    ['bar-corner', [289, 39, -61], [289.4, 40, -69]],
  ],
  // B6a: before the choice, and after it on the crown, down the stair and in the chamber; then the four dark places.
  'story-3-levers-end': [
    ['end-levers', [316, 46, -59], [320, 47.4, -59]],
    ['end-way-shut', [317, 46, -56], [317.5, 47, -51]],
  ],
  'story-3-open': [
    ['open-cairn', [322, 94, -40], [326, 95, -39]],
    ['open-slate', [322.6, 94, -39], [324, 94.4, -39]],
    ['open-head', [327, 94, -38], [322, 95.4, -42]],
    ['open-view-west', [322, 94, -38], [240, 60, -10]],
    ['open-landing', [322, 94, -42], [322.4, 95, -38]],
    ['open-stair-up', [326, 64, -47], [326.5, 68, -43]],
    ['open-foot', [322, 49, -50], [322.5, 50.4, -45]],
    ['open-lane', [317, 46, -53], [318, 47.4, -49]],
    ['open-last-door', [321, 46, -52], [325, 47.4, -54]],
    ['open-chamber', [325, 46, -55], [323, 46.6, -61]],
    ['open-window', [316, 46, -59], [320, 47.4, -59]],
    ['open-tor-far', [262, 0, -10], [324, 92, -40]],
    ['night-brow', [55, 64, 9], [50, 64, 20]],
    ['night-works', [108, 0, 59], [118, 54, 59]],
    ['night-stones', [236, 51, 59], [250, 52, 59]],
    ['night-tor', [254, 0, -26], [262, 52, -31]],
  ],
  // B6b: the filled chamber, the two old lamps, then the road home from post to post.
  'story-3-sealed': [
    ['sealed-window', [316, 46, -59], [320, 47.6, -59]],
    ['sealed-window-near', [318, 46, -59], [321, 47.5, -58.5]],
    ['sealed-bars', [322, 46, -52], [325, 47.4, -55]],
    ['sealed-stretch', [294, 39, -50], [288, 39, -52]],
    ['sealed-stretch-door', [289, 39, -51], [289, 40, -58]],
    ['sealed-post-c', [262, 0, -14], [254, 52, -18]],
    ['sealed-c-to-b', [252, 0, -14], [222, 56, 16]],
    ['sealed-post-b', [229, 0, 12], [222, 56, 16]],
    ['sealed-b-to-a', [221, 0, 18], [213, 57, 27]],
    ['sealed-post-a', [218, 0, 22], [213, 57, 27]],
    ['sealed-gate', [110, 0, 62], [124, 54, 59]],
    ['sealed-gate-lamps', [120, 52, 59], [125, 51, 59]],
    ['sealed-panel', [136, 52, 59], [142, 57, 59]],
    ['sealed-bunkhouse', [174, 54, 77], [178, 55, 77]],
    ['sealed-lowfire', [-2, 0, 22], [-9, 53, 8]],
    ['sealed-lowfire-post', [-9, 51, 15], [-13, 53, 12]],
  ],
};
/** Places outside the Works, in world columns. */
const COLUMNS = { rock: [118, 54, 86], meadow: [124, 53, 28] };

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

async function group(lab, views, origin = GATE, far = false) {
  const wanted = views.filter(([name]) =>
    labs ? labs.includes(lab) : !only || only.split(',').includes(name),
  );
  if (wanted.length === 0) return;
  const page = await browser.newPage(SCREENS[screen] ?? { viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  // Test mode draws 4 chunks unless told otherwise.
  if (SCREENS[screen]) {
    // The page as a player has it: test mode would keep its own size.
    await page.addInitScript(
      (renderDistance) => {
        const settings = { renderDistance, mouseSensitivity: 1, fov: 75 };
        localStorage.setItem('markuscraft.settings.v1', JSON.stringify(settings));
      },
      far ? 8 : 4,
    );
    await page.goto(`http://localhost:4173/?lab=${lab}&freeze=1`);
    await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
    const play = page.locator('.pause-screen .play-button');
    await (screen === 'phone' ? play.tap() : play.click());
    await page.waitForFunction(() => !window.__mc.getState().paused);
  } else {
    await page.goto(`http://localhost:4173/?test=1&lab=${lab}&freeze=1${far ? '&view=8' : ''}`);
    await page.waitForFunction(() => window.__mc?.isReady(), null, { timeout: 60_000 });
    await page.keyboard.press('Escape');
  }
  await page.evaluate((t) => window.__mc.setTime(t), TIME);
  for (const [name, from, to, first, blocks] of views) {
    if (first === 'fed' && !page.fed) page.fed = await page.evaluate(feedBowl, LOG);
    if (first === 'torches' && !page.torches) page.torches = await page.evaluate(lightDelve, TORCH);
    if (first === 'hall' && !page.hall) page.hall = await page.evaluate(lightHall, TORCH);
    // The second slot of the lab's bar is the torch, the first the sword.
    await page.keyboard.press(first === 'hand' ? '2' : '1');
    const cups = Array.isArray(first) ? first : undefined;
    if (!wanted.some(([w]) => w === name) && !cups) continue;
    const target =
      typeof to[0] === 'string'
        ? COLUMNS[to[0]]
        : [origin[0] + to[0] + 0.5, to[1], origin[1] + to[2] + 0.5];
    const lit = await page.evaluate(
      async ({ x, y, z, target, cups, blocks, torch, steps, time }) => {
        const mc = window.__mc;
        const done = [];
        // A place far away has no ground yet: go there first, then stand on it.
        mc.setPlayer({ x, y: y || 80, z, mode: 'fly' });
        await mc.whenIdle();
        const feet = y || mc.surfaceY(Math.floor(x), Math.floor(z)) + 1;
        for (const [cx, cy, cz] of cups) {
          mc.give(torch, 1);
          const slot = mc.getState().inventory.slots.findIndex((s) => s?.item === torch);
          mc.setPlayer({ x: cx - 0.5, y: cy - 1, z: cz - 0.5, mode: 'fly' });
          done.push(mc.submit({ kind: 'place', x: cx, y: cy, z: cz, slot }));
          mc.step(6);
        }
        for (const [bx, by, bz, id] of blocks) mc.setBlock(bx, by, bz, id);
        const [dx, dy, dz] = [target[0] - x, target[1] - (feet + 1.62), target[2] - z];
        const pose = {
          x,
          y: feet,
          z,
          yaw: Math.atan2(-dx, -dz),
          pitch: Math.atan2(dy, Math.hypot(dx, dz)),
        };
        mc.setHealth(20);
        mc.setPlayer({ ...pose, mode: 'walk' });
        mc.step(steps);
        mc.setPlayer({ ...pose, mode: 'walk' });
        mc.setTime(time);
        await mc.whenIdle();
        return done;
      },
      {
        x: origin[0] + from[0] + 0.5,
        y: from[1],
        z: origin[1] + from[2] + 0.5,
        target,
        cups: (cups ?? []).map((c) => CUPS[c]),
        blocks: (blocks ?? []).map(([a, h, r]) => [GATE[0] + a, h, GATE[1] + r, PLANKS]),
        torch: TORCH,
        steps: STEPS,
        time: TIME,
      },
    );
    for (const answer of lit) if (answer && answer.ok === false) console.log(name, answer);
    // The chapter's or the trial's panel would cover the place.
    if (await page.locator('.guide-close').isVisible()) {
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.__mc.whenIdle());
    }
    if (wanted.some(([w]) => w === name)) {
      await page.screenshot({ path: `${out}/${when}-${name}.png` });
    }
  }
  await page.close();
}

/** B2: torches as a player sets them in the ore hall. */
async function lightHall(torch) {
  const mc = window.__mc;
  for (const [x, z] of [
    ...[
      [148, -107],
      [142, -107],
      [152, -112],
    ],
    ...[
      [144, -112],
      [137, -112],
      [148, -117],
    ],
    ...[
      [141, -118],
      [152, -120],
      [137, -118],
    ],
  ])
    mc.setBlock(x, 21, z, torch);
  await mc.whenIdle();
  return true;
}

/** Torches on the lift, at the shaft's foot and in the tunnel, as a player would set them; runs in the page. */
async function lightDelve(torch) {
  const mc = window.__mc;
  mc.setPlayer({ x: 141.5, y: 37, z: -27.5, mode: 'fly' });
  await mc.whenIdle();
  for (const [x, y, z] of [
    ...[
      [142, 37, -29],
      [140, 21, -27],
      [142, 21, -30],
    ],
    ...[
      [140, 21, -35],
      [142, 21, -36],
      [140, 21, -43],
      [142, 21, -46],
      [142, 17, -40],
    ],
  ])
    mc.setBlock(x, y, z, torch);
  await mc.whenIdle();
  return true;
}

/** Puts a log into the bowl at the shore; runs in the page. */
async function feedBowl(log) {
  const mc = window.__mc;
  mc.setPlayer({ x: -8.5, y: 51, z: 13.5, mode: 'walk' });
  await mc.whenIdle();
  mc.give(log, 1);
  const slot = mc.getState().inventory.slots.findIndex((s) => s?.item === log);
  mc.submit({ kind: 'place', x: -9, y: 51, z: 10, slot });
  mc.step(30);
  return true;
}

/** The lamp cups' open cells in the world (`src/story/story3/lampWalk.ts`). */
const CUPS = Object.fromEntries(
  Object.entries({
    'walk-cup-1': [26, 53, 1],
    'walk-cup-2': [33, 53, 1],
    'window-cup': [24, 52, 3],
    'under-cup-1': [41, 36, 4],
    'under-cup-2': [57, 36, 22],
  }).map(([name, [a, y, r]]) => [name, [GATE[0] + a, y, GATE[1] + r]]),
);
/** The Quiet Hall's as its values draw them (`src/story/story3/half2/hall.ts`). */
Object.assign(CUPS, {
  'hall-middle-1': [314, 39, -33],
  'hall-aisle-1': [300, 39, -22],
  'rest-middle-1': [314, 39, -51],
  'last-cup': [294, 39, -49],
});

await Promise.all([
  ...Object.entries(GROUPS).map(([lab, views]) => group(lab, views)),
  ...Object.entries(LAND).map(([lab, views]) => group(lab, views, [0, 0])),
  ...Object.entries(FAR).map(([lab, views]) => group(lab, views, [0, 0], true)),
]);
await browser.close();
