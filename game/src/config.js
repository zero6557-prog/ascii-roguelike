// Every tuning number, name and colour in one place. The map is a fixed 72 x 30
// character grid; the renderer lays it out in a 128 x 40 character screen, so no
// rule below depends on the window size.

export const MAP = { width: 72, height: 30, regionsX: 3, regionsY: 3 };
export const REGION = { width: 24, height: 10 };

/** Region names, in region-number order (1 to 9, left to right, top to bottom). */
export const REGION_NAMES = [
  'Trailhead',
  'Pinewood Shelf',
  'Goat Meadow',
  'Whispering Stream',
  'Scree Slope',
  'Old Watchtower',
  'The Deep Hollow',
  'Chasm Crossing',
  'The High Shrine',
];

/** Terrain glyphs. Walls are '#', floor is '.', everything else is a feature. */
export const TILE = {
  WALL: '#',
  FLOOR: '.',
  SCREE: ',',
  CHASM: '=',
  STREAM: '~',
  TREE: 'T',
  RUBBLE: '*',
  TRAIL: ':',
  SHRINE: 'S',
  CLUE_STONE: 'C',
};

export const PLAYER = { glyph: '@', hp: 12, attack: 2 };

/** Gear: the glyph on the map, what it does, and the quest it gates (null: helper). */
export const GEAR = {
  rope: { glyph: 'r', name: 'Climbing Rope', blurb: 'Cross the chasm' },
  torch: { glyph: 't', name: 'Torch', blurb: 'Drive off beasts (3 uses)', uses: 3 },
  herb: { glyph: 'h', name: 'Herb Pouch', blurb: 'Heal 5 HP when eaten', uses: 1 },
  boots: { glyph: 'b', name: 'Iron Boots', blurb: 'Walk scree without slipping' },
  pickaxe: { glyph: 'p', name: 'Pickaxe', blurb: 'Clear rockfall' },
  lantern: { glyph: 'l', name: 'Lantern', blurb: 'Read the hidden carving' },
};

/** The three quests a seed can set. Each names its target, its true clue and the
 *  one piece of gear that gates it. */
export const QUESTS = {
  relic: {
    key: 'relic',
    name: 'Recover the Sun Idol',
    target: 'shrine',
    targetName: 'the Sun Idol',
    gear: 'rope',
    clue: (region) => `The Sun Idol waits in Region ${region}, beyond the chasm. Bring rope.`,
    doneText: 'You lift the Sun Idol from its shrine. It is warm as morning.',
  },
  curse: {
    key: 'curse',
    name: 'Break the Stone Curse',
    target: 'cursestone',
    targetName: 'the cursed stone',
    gear: 'pickaxe',
    clue: (region) => `The cursed stone stands in Region ${region}, sealed behind fallen rock. Bring a pickaxe.`,
    doneText: 'The stone cracks open and the curse lifts like smoke.',
  },
  beast: {
    key: 'beast',
    name: 'Drive Out the Ridge Beast',
    target: 'beast',
    targetName: 'the Ridge Beast',
    gear: 'torch',
    clue: (region) => `The Ridge Beast dens in Region ${region}. Fire drives it out. Bring a torch.`,
    doneText: 'The beast flees from the flame, howling, and does not return.',
  },
};

/** Enemies: glyph, hit points, attack, how far they notice you, how many turns
 *  pass between their moves (1: as fast as you; 2: half your speed, so you can
 *  outrun them), and whether they can be calmed with a herb. */
export const ENEMIES = {
  wolf: { glyph: 'w', name: 'wolf', hp: 4, attack: 2, sight: 8, speed: 2, calmable: true },
  goat: { glyph: 'g', name: 'goat', hp: 3, attack: 0, sight: 0, speed: 3, calmable: true },
  harpy: { glyph: 'H', name: 'harpy', hp: 4, attack: 2, sight: 9, speed: 2, calmable: false },
  troll: { glyph: 'R', name: 'rock troll', hp: 6, attack: 2, sight: 7, speed: 2, calmable: false },
  beast: { glyph: 'B', name: 'Ridge Beast', hp: 12, attack: 3, sight: 10, speed: 1, calmable: false },
};

/** How many wolves and goats wander the pass at the start of a run. */
export const WANDERERS = { wolf: 6, goat: 3 };

/** The screen's character grid: 128 columns by 40 rows of 10 x 18 px cells. */
export const SCREEN = { cols: 128, rows: 40, cellW: 10, cellH: 18 };

/** The map panel sits at these columns of the screen grid; the side panel right of it. */
export const LAYOUT = { mapX: 2, mapY: 2, panelX: 78, helpY: 37 };

export const PALETTE = {
  backdrop: '#10131a',
  panel: '#181d29',
  border: '#3a4358',
  text: '#e8e4d8',
  muted: '#8b93a3',
  gold: '#f2c94c',
  title: '#f2c94c',
  player: '#ffd94d',
  wolf: '#c98a7a',
  goat: '#b9b3a4',
  harpy: '#d98ac9',
  troll: '#b08a5a',
  beast: '#e5534b',
  wall: '#5a6274',
  floor: '#3d4457',
  scree: '#6e6a5e',
  chasm: '#7a2e2e',
  stream: '#4a7fa5',
  tree: '#5a8a4a',
  rubble: '#8a7a5a',
  trail: '#7a8a5a',
  shrine: '#f2c94c',
  clue: '#9ecfff',
  gear: '#7ee2a8',
  danger: '#e5534b',
  good: '#7ee2a8',
};

/** The monospace face the whole game is drawn in. */
export const FONT = 'ui-monospace, "Cascadia Mono", Menlo, Consolas, "Liberation Mono", monospace';

/** The seed the screenshots stage with, so every shot shows the same mountain. */
export const SHOT_SEED = 7;
