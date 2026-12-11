// The seeded mountain: nine connected regions in a 3 x 3 grid, carved from one
// 72 x 30 character map. Corridors join neighbouring regions; terrain, gear,
// the clue stone, the quest target and the wanderers are all placed by the seed.

import { MAP, REGION, TILE } from './config.js';
import { createRandom, randInt, randPick, shuffle } from './random.js';

/** Which region (1 to 9) a map cell belongs to. */
export function regionOf(x, y) {
  return Math.floor(y / REGION.height) * MAP.regionsX + Math.floor(x / REGION.width) + 1;
}

/** The cell bounds of a region, inclusive. */
export function regionBounds(region) {
  const r = region - 1;
  const col = r % MAP.regionsX;
  const row = Math.floor(r / MAP.regionsX);
  return {
    x0: col * REGION.width,
    y0: row * REGION.height,
    x1: col * REGION.width + REGION.width - 1,
    y1: row * REGION.height + REGION.height - 1,
  };
}

function key(x, y) {
  return `${x},${y}`;
}

/** A random floor cell inside a region, avoiding the cells in `taken`. */
function freeCell(random, tiles, region, taken) {
  const b = regionBounds(region);
  for (let tries = 0; tries < 200; tries += 1) {
    const x = b.x0 + 1 + randInt(random, REGION.width - 2);
    const y = b.y0 + 1 + randInt(random, REGION.height - 2);
    if (tiles[y][x] === TILE.FLOOR && !taken.has(key(x, y))) return { x, y };
  }
  return { x: b.x0 + 2, y: b.y0 + 2 };
}

function carveOpening(random, tiles, vertical, fixed, bandStart, bandEnd) {
  // A 2-wide opening in a region border, inside one region's band of it.
  const at = bandStart + 1 + randInt(random, bandEnd - bandStart - 2);
  for (let d = 0; d < 2; d += 1) {
    if (vertical) tiles[at + d][fixed] = TILE.FLOOR;
    else tiles[fixed][at + d] = TILE.FLOOR;
  }
}

/**
 * Build the mountain for a seed and its quest. Returns the tiles, the trailhead,
 * the placed items (gear, clue stone, quest target) and the starting enemies.
 */
export function createMap(seed, quest) {
  const random = createRandom(seed + 101);
  const { width, height } = MAP;
  const tiles = [];
  for (let y = 0; y < height; y += 1) tiles.push(new Array(width).fill(TILE.FLOOR));

  // The outer wall.
  for (let x = 0; x < width; x += 1) {
    tiles[0][x] = TILE.WALL;
    tiles[height - 1][x] = TILE.WALL;
  }
  for (let y = 0; y < height; y += 1) {
    tiles[y][0] = TILE.WALL;
    tiles[y][width - 1] = TILE.WALL;
  }
  // The walls between regions, with a corridor opening in every shared border.
  for (const x of [REGION.width, REGION.width * 2]) {
    for (let y = 1; y < height - 1; y += 1) tiles[y][x] = TILE.WALL;
    for (let row = 0; row < MAP.regionsY; row += 1) {
      carveOpening(random, tiles, true, x, row * REGION.height, (row + 1) * REGION.height);
    }
  }
  for (const y of [REGION.height, REGION.height * 2]) {
    for (let x = 1; x < width - 1; x += 1) tiles[y][x] = TILE.WALL;
    for (let col = 0; col < MAP.regionsX; col += 1) {
      carveOpening(random, tiles, false, y, col * REGION.width, (col + 1) * REGION.width);
    }
  }

  const taken = new Set();
  const items = [];
  const enemies = [];

  // Terrain: pines, scree and one stream, region by region.
  for (let region = 1; region <= 9; region += 1) {
    const b = regionBounds(region);
    const trees = 2 + randInt(random, 4);
    for (let i = 0; i < trees; i += 1) {
      const x = b.x0 + 2 + randInt(random, REGION.width - 4);
      const y = b.y0 + 2 + randInt(random, REGION.height - 4);
      if (tiles[y][x] === TILE.FLOOR) tiles[y][x] = TILE.TREE;
    }
    if (region >= 4 && region <= 6) {
      const cx = b.x0 + 3 + randInt(random, REGION.width - 6);
      const cy = b.y0 + 2 + randInt(random, REGION.height - 4);
      for (let dy = 0; dy < 3; dy += 1) {
        for (let dx = 0; dx < 3; dx += 1) {
          if (tiles[cy + dy][cx + dx] === TILE.FLOOR) tiles[cy + dy][cx + dx] = TILE.SCREE;
        }
      }
    }
  }
  const streamRegion = 2 + randInt(random, 5);
  {
    const b = regionBounds(streamRegion);
    const sx = b.x0 + 4 + randInt(random, REGION.width - 8);
    for (let y = b.y0 + 1; y <= b.y1 - 1; y += 1) {
      if (tiles[y][sx] === TILE.FLOOR) tiles[y][sx] = TILE.STREAM;
    }
  }

  // The trailhead, where the run starts and must end.
  const start = freeCell(random, tiles, 1, taken);
  taken.add(key(start.x, start.y));

  // The clue stone, early in the pass: it always tells the truth.
  const clueRegion = randPick(random, [2, 3]);
  const clueStone = freeCell(random, tiles, clueRegion, taken);
  taken.add(key(clueStone.x, clueStone.y));
  items.push({ kind: 'clue', x: clueStone.x, y: clueStone.y });

  // The quest target, in its far region.
  const tb = regionBounds(quest.targetRegion);
  let target;
  if (quest.target === 'shrine') {
    // A ring of chasm around the shrine: the idol is sealed on every side, and
    // only rope crosses the gap. The ring sits well inside the region so no
    // corridor or border lets the player slip past it.
    target = freeCell(random, tiles, quest.targetRegion, taken);
    const sx = Math.max(tb.x0 + 4, Math.min(tb.x1 - 4, target.x));
    const sy = Math.max(tb.y0 + 3, Math.min(tb.y1 - 3, target.y));
    target = { x: sx, y: sy };
    for (let x = sx - 3; x <= sx + 3; x += 1) {
      for (const y of [sy - 2, sy + 2]) {
        if (tiles[y][x] === TILE.FLOOR || tiles[y][x] === TILE.SCREE || tiles[y][x] === TILE.STREAM) tiles[y][x] = TILE.CHASM;
      }
    }
    for (let y = sy - 2; y <= sy + 2; y += 1) {
      for (const x of [sx - 3, sx + 3]) {
        if (tiles[y][x] === TILE.FLOOR || tiles[y][x] === TILE.SCREE || tiles[y][x] === TILE.STREAM) tiles[y][x] = TILE.CHASM;
      }
    }
  } else if (quest.target === 'cursestone') {
    target = freeCell(random, tiles, quest.targetRegion, taken);
    // Fallen rock seals the stone on all four sides: only a pickaxe clears it.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = target.x + dx;
      const ny = target.y + dy;
      if (tiles[ny][nx] === TILE.FLOOR) tiles[ny][nx] = TILE.RUBBLE;
    }
  } else {
    // The beast's lair: a clearing in its region.
    target = freeCell(random, tiles, quest.targetRegion, taken);
  }
  taken.add(key(target.x, target.y));
  items.push({ kind: quest.target, x: target.x, y: target.y });

  // Gear: the quest's gate first, then the helpers. A torch is always in the
  // pass: it is the answer to an encounter you cannot win by fighting.
  const gearSpots = [
    { gear: quest.gear, region: quest.gearRegion },
    { gear: 'herb', region: 3 },
    { gear: 'herb', region: 5 },
    { gear: 'boots', region: 5 },
    { gear: 'lantern', region: 4 },
    { gear: 'pickaxe', region: 6 },
    { gear: 'herb', region: 7 },
  ];
  if (quest.gear !== 'torch') gearSpots.push({ gear: 'torch', region: 4 });
  for (const spot of gearSpots) {
    const cell = freeCell(random, tiles, spot.region, taken);
    taken.add(key(cell.x, cell.y));
    items.push({ kind: 'gear', gear: spot.gear, x: cell.x, y: cell.y });
  }

  // Wanderers: wolves through the high regions, goats near the meadow.
  const wolfRegions = shuffle(random, [3, 4, 5, 6, 7, 8, 9]).slice(0, 6);
  for (const region of wolfRegions) {
    const cell = freeCell(random, tiles, region, taken);
    taken.add(key(cell.x, cell.y));
    enemies.push({ kind: 'wolf', x: cell.x, y: cell.y });
  }
  const goatRegions = shuffle(random, [2, 3, 4]).slice(0, 3);
  for (const region of goatRegions) {
    const cell = freeCell(random, tiles, region, taken);
    taken.add(key(cell.x, cell.y));
    enemies.push({ kind: 'goat', x: cell.x, y: cell.y });
  }
  // A harpy over the watchtower, a troll guarding the target region.
  {
    const cell = freeCell(random, tiles, 6, taken);
    taken.add(key(cell.x, cell.y));
    enemies.push({ kind: 'harpy', x: cell.x, y: cell.y });
  }
  {
    const cell = freeCell(random, tiles, quest.targetRegion, taken);
    taken.add(key(cell.x, cell.y));
    enemies.push({ kind: 'troll', x: cell.x, y: cell.y });
  }
  if (quest.target === 'beast') {
    enemies.push({ kind: 'beast', x: target.x, y: target.y, lair: true });
  }

  return { tiles, width, height, start, items, enemies, target, clueStone };
}
