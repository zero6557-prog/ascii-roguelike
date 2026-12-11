// The game's rules and state, with no drawing and no browser in it: the seeded
// mountain, the adventurer, the gear, the encounters, the quest and the pass
// that changes behind you. One keyboard action is one turn; the enemies move
// after it. Death ends the run, and the run reports its outcome.

import { ENEMIES, GEAR, MAP, PLAYER, TILE } from './config.js';
import { createMap, regionOf } from './map.js';
import { pickQuest } from './quest.js';
import { createRandom, randInt } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_PICKUP = 8;
export const EVENT_CLUE = 16;

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function dist(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** The mountain, the adventurer and everything in it, for one seed. */
export function createWorld(seed) {
  const quest = pickQuest(seed);
  const map = createMap(seed, quest);
  const random = createRandom(seed + 999);
  const tiles = map.tiles;
  const { width, height } = map;

  const state = {
    seed,
    quest,
    player: { x: map.start.x, y: map.start.y, hp: PLAYER.hp, maxHp: PLAYER.hp },
    gear: { rope: false, torch: 0, herb: 0, boots: false, pickaxe: false, lantern: false },
    enemies: map.enemies.map((e, i) => ({
      id: i,
      kind: e.kind,
      x: e.x,
      y: e.y,
      hp: ENEMIES[e.kind].hp,
      maxHp: ENEMIES[e.kind].hp,
      attack: ENEMIES[e.kind].attack,
      sight: ENEMIES[e.kind].sight,
      speed: ENEMIES[e.kind].speed,
      tick: 0,
      calmable: ENEMIES[e.kind].calmable,
      lair: e.lair === true,
    })),
    items: map.items.map((it) => ({ ...it })),
    start: { x: map.start.x, y: map.start.y },
    target: { x: map.target.x, y: map.target.y },
    clueStone: { x: map.clueStone.x, y: map.clueStone.y },
    questDone: false,
    clueFound: false,
    passChanged: false,
    slipping: false,
    turns: 0,
    phase: 'play',
    encounter: null,
    outcome: null,
    deathCause: null,
    visited: new Set([1]),
    log: [`Seed ${seed}. Quest: ${quest.name}. Find the clue stone.`],
  };

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= width || y >= height) return TILE.WALL;
    return tiles[y][x];
  }

  function enemyAt(x, y) {
    return state.enemies.find((e) => e.x === x && e.y === y) ?? null;
  }

  function itemAt(x, y) {
    return state.items.find((it) => it.x === x && it.y === y) ?? null;
  }

  /** Whether the player may step onto a cell (gear considered). */
  function playerCanEnter(x, y) {
    const t = tileAt(x, y);
    if (t === TILE.WALL || t === TILE.TREE) return false;
    if (t === TILE.CHASM && !state.gear.rope) return false;
    if (t === TILE.RUBBLE) return false;
    return true;
  }

  /** Whether an enemy may step onto a cell: never through chasm or rockfall. */
  function enemyCanEnter(x, y) {
    const t = tileAt(x, y);
    if (t === TILE.WALL || t === TILE.TREE || t === TILE.CHASM || t === TILE.RUBBLE) return false;
    if (enemyAt(x, y) !== null) return false;
    if (state.player.x === x && state.player.y === y) return false;
    return true;
  }

  function log(message) {
    state.log.push(message);
    if (state.log.length > 40) state.log.shift();
  }

  function die(cause) {
    state.phase = 'over';
    state.outcome = 'died';
    state.deathCause = cause;
    log(`You die -- ${cause}. The mountain keeps you.`);
  }

  /** The pass changes behind you: rockfall blocks the old way back, a goat
   *  trail opens elsewhere, and fresh wolves move in near the trailhead. */
  function passChange() {
    state.passChanged = true;
    // Rockfall on the way back: three cells of the path from the target to the
    // trailhead, chosen so the trailhead stays reachable without a pickaxe.
    const path = findPath(state.target.x, state.target.y, state.start.x, state.start.y, { chasm: state.gear.rope, rubble: state.gear.pickaxe });
    let blocked = 0;
    if (path) {
      const middle = path.slice(2, -2).filter(([x, y]) => {
        const t = tileAt(x, y);
        return t === TILE.FLOOR || t === TILE.SCREE || t === TILE.STREAM || t === TILE.TRAIL;
      });
      for (const [x, y] of middle) {
        if (blocked >= 3) break;
        tiles[y][x] = TILE.RUBBLE;
        blocked += 1;
        // The way back must stay open to a player with the rope they already
        // carry but no pickaxe: undo any rockfall that seals the only route.
        if (!reachable(state.target.x, state.target.y, state.start.x, state.start.y, { chasm: state.gear.rope, rubble: false })) {
          tiles[y][x] = TILE.FLOOR;
          blocked -= 1;
        }
      }
    }
    // A goat trail opens through the rock on a random inner border.
    const borders = [];
    for (const x of [24, 48]) for (let y = 2; y < height - 2; y += 1) if (tiles[y][x] === TILE.WALL) borders.push([x, y]);
    for (const y of [10, 20]) for (let x = 2; x < width - 2; x += 1) if (tiles[y][x] === TILE.WALL) borders.push([x, y]);
    for (let i = 0; i < 3 && borders.length > 0; i += 1) {
      const [x, y] = borders.splice(randInt(random, borders.length), 1)[0];
      tiles[y][x] = TILE.TRAIL;
    }
    // Fresh wolves near the trailhead.
    for (let i = 0; i < 2; i += 1) {
      for (let tries = 0; tries < 40; tries += 1) {
        const x = 2 + randInt(random, 12);
        const y = 2 + randInt(random, 6);
        if (tileAt(x, y) === TILE.FLOOR && enemyAt(x, y) === null && !(state.player.x === x && state.player.y === y)) {
          state.enemies.push({ id: 100 + i, kind: 'wolf', x, y, hp: ENEMIES.wolf.hp, maxHp: ENEMIES.wolf.hp, attack: ENEMIES.wolf.attack, sight: ENEMIES.wolf.sight, speed: ENEMIES.wolf.speed, tick: 0, calmable: true, lair: false });
          break;
        }
      }
    }
    log('THE PASS HAS CHANGED -- rockfall blocks the old way. A goat trail opens elsewhere.');
  }

  function completeQuest() {
    state.questDone = true;
    log(quest.doneText);
    log('Now get back to the trailhead, alive.');
    passChange();
  }

  /** Breadth-first search over the player's legal moves. `opts` says which
   *  gated terrain the search may cross: chasm with rope, rubble with a
   *  pickaxe. Returns the cell list, or null. */
  function findPath(fx, fy, tx, ty, opts = {}) {
    const seen = new Map([[`${fx},${fy}`, null]]);
    const queue = [[fx, fy]];
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      if (x === tx && y === ty) {
        const path = [];
        let at = `${tx},${ty}`;
        while (at !== null) {
          const [px, py] = at.split(',').map(Number);
          path.unshift([px, py]);
          at = seen.get(at);
        }
        return path;
      }
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        if (seen.has(`${nx},${ny}`)) continue;
        const t = tileAt(nx, ny);
        if (t === TILE.WALL || t === TILE.TREE) continue;
        if (t === TILE.CHASM && !opts.chasm) continue;
        if (t === TILE.RUBBLE && !opts.rubble) continue;
        seen.set(`${nx},${ny}`, `${x},${y}`);
        queue.push([nx, ny]);
      }
    }
    return null;
  }

  /** Is the target reachable from the start with the given terrain options? */
  function reachable(fx, fy, tx, ty, opts) {
    return findPath(fx, fy, tx, ty, opts) !== null;
  }

  function stepOnto(x, y) {
    const item = itemAt(x, y);
    if (item !== null) {
      if (item.kind === 'gear') {
        const def = GEAR[item.gear];
        if (item.gear === 'torch') state.gear.torch += def.uses;
        else if (item.gear === 'herb') state.gear.herb += def.uses;
        else state.gear[item.gear] = true;
        state.items = state.items.filter((it) => it !== item);
        log(`You take the ${def.name}. ${def.blurb}.`);
        return EVENT_PICKUP;
      }
      if (item.kind === 'clue') {
        state.clueFound = true;
        state.items = state.items.filter((it) => it !== item);
        log(`Carved in the stone: ${quest.clue}`);
        return EVENT_CLUE;
      }
      if (item.kind === 'shrine' && quest.target === 'shrine') {
        state.items = state.items.filter((it) => it !== item);
        completeQuest();
        return EVENT_QUEST;
      }
      if (item.kind === 'cursestone' && quest.target === 'cursestone') {
        state.items = state.items.filter((it) => it !== item);
        completeQuest();
        return EVENT_QUEST;
      }
    }
    return EVENT_NONE;
  }

  /** The enemies take their turn: adjacent ones strike, near ones close in,
   *  far ones (and the goats) wander. Most are slower than you (their speed
   *  is the turns between their moves), so you can outrun a chase. */
  function enemiesMove() {
    for (const enemy of [...state.enemies]) {
      if (state.phase === 'over') break;
      enemy.tick += 1;
      if (enemy.tick % enemy.speed !== 0) continue;
      const d = dist(enemy, state.player);
      if (enemy.attack > 0 && d === 1) {
        state.player.hp -= enemy.attack;
        log(`The ${ENEMIES[enemy.kind].name} hits you for ${enemy.attack}. HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}.`);
        if (state.player.hp <= 0) {
          die(`slain by a ${ENEMIES[enemy.kind].name}`);
          return EVENT_OVER;
        }
        continue;
      }
      let step = null;
      if (d <= enemy.sight && d > 1) {
        // Close in: the step that leaves it nearest you.
        let best = d;
        for (const [dx, dy] of DIRS) {
          const nx = enemy.x + dx;
          const ny = enemy.y + dy;
          if (!enemyCanEnter(nx, ny)) continue;
          const nd = Math.abs(nx - state.player.x) + Math.abs(ny - state.player.y);
          if (nd < best) {
            best = nd;
            step = [nx, ny];
          }
        }
      } else {
        // Wander one step, goats always.
        const options = DIRS.map(([dx, dy]) => [enemy.x + dx, enemy.y + dy]).filter(([nx, ny]) => enemyCanEnter(nx, ny));
        if (options.length > 0) step = options[randInt(random, options.length)];
      }
      if (step !== null) {
        enemy.x = step[0];
        enemy.y = step[1];
      }
    }
    return EVENT_NONE;
  }

  function endTurn(events) {
    state.turns += 1;
    state.visited.add(regionOf(state.player.x, state.player.y));
    if (state.phase === 'over') return events;
    if (state.questDone && state.player.x === state.start.x && state.player.y === state.start.y) {
      state.phase = 'over';
      state.outcome = 'won';
      log('You reach the trailhead with the quest done. The mountain lets you go.');
      return events | EVENT_OVER;
    }
    return events | enemiesMove();
  }

  /** Move one step. A bump into an enemy opens the encounter choice; a bump
   *  into rockfall with a pickaxe clears it. Blocked moves cost no turn. */
  function move(dx, dy) {
    if (state.phase !== 'play') return EVENT_NONE;
    if (state.slipping) {
      state.slipping = false;
      log('You slip on the scree and steady yourself.');
      return endTurn(EVENT_NONE);
    }
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    const enemy = enemyAt(nx, ny);
    if (enemy !== null) {
      if (enemy.attack === 0) {
        // A harmless goat scampers aside instead of blocking the pass.
        const aside = DIRS.map(([ax, ay]) => [enemy.x + ax, enemy.y + ay]).filter(
          ([ax, ay]) => enemyCanEnter(ax, ay) && !(ax === state.player.x && ay === state.player.y),
        );
        if (aside.length > 0) {
          const [gx, gy] = aside[randInt(random, aside.length)];
          enemy.x = gx;
          enemy.y = gy;
          log('The goat scampers aside.');
          state.player.x = nx;
          state.player.y = ny;
          return endTurn(EVENT_NONE);
        }
      }
      state.phase = 'encounter';
      state.encounter = { enemyId: enemy.id };
      log(`A ${ENEMIES[enemy.kind].name} blocks the pass!`);
      return EVENT_NONE;
    }
    const t = tileAt(nx, ny);
    if (t === TILE.WALL || t === TILE.TREE) return EVENT_NONE;
    if (t === TILE.CHASM && !state.gear.rope) {
      log('The chasm is too wide -- you need rope.');
      return EVENT_NONE;
    }
    if (t === TILE.RUBBLE) {
      if (!state.gear.pickaxe) {
        log('Rockfall blocks the way -- you need a pickaxe.');
        return EVENT_NONE;
      }
      tiles[ny][nx] = TILE.FLOOR;
      log('You clear the rockfall with your pickaxe.');
      return endTurn(EVENT_NONE);
    }
    state.player.x = nx;
    state.player.y = ny;
    let events = EVENT_NONE;
    if (t === TILE.SCREE && !state.gear.boots) state.slipping = true;
    events |= stepOnto(nx, ny);
    return endTurn(events);
  }

  /** Stand still for a turn. */
  function wait() {
    if (state.phase !== 'play') return EVENT_NONE;
    if (state.slipping) {
      state.slipping = false;
      log('You slip on the scree and steady yourself.');
    }
    return endTurn(EVENT_NONE);
  }

  /** Eat a herb outside an encounter: heal 5, cost a turn. */
  function eatHerb() {
    if (state.phase !== 'play' || state.gear.herb <= 0) return EVENT_NONE;
    state.gear.herb -= 1;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5);
    log(`You eat a herb. HP ${state.player.hp}/${state.player.maxHp}.`);
    return endTurn(EVENT_NONE);
  }

  /**
   * Answer the open encounter. Attack, torch, herb and flee each cost a turn
   * and the enemies then move; closing the menu costs nothing.
   */
  function choose(action) {
    if (state.phase !== 'encounter' || state.encounter === null) return EVENT_NONE;
    const enemy = state.enemies.find((e) => e.id === state.encounter.enemyId) ?? null;
    if (enemy === null) {
      state.phase = 'play';
      state.encounter = null;
      return EVENT_NONE;
    }
    if (action === 'close') {
      state.phase = 'play';
      state.encounter = null;
      return EVENT_NONE;
    }
    if (action === 'attack') {
      enemy.hp -= PLAYER.attack;
      log(`You strike the ${ENEMIES[enemy.kind].name} for ${PLAYER.attack}.`);
      if (enemy.hp <= 0) {
        state.enemies = state.enemies.filter((e) => e !== enemy);
        log(`You slay the ${ENEMIES[enemy.kind].name}.`);
        state.phase = 'play';
        state.encounter = null;
        if (enemy.kind === 'beast' && quest.target === 'beast') completeQuest();
        return endTurn(EVENT_NONE);
      }
      state.phase = 'play';
      state.encounter = null;
      return endTurn(EVENT_NONE);
    }
    if (action === 'torch') {
      if (state.gear.torch <= 0) return EVENT_NONE;
      state.gear.torch -= 1;
      state.enemies = state.enemies.filter((e) => e !== enemy);
      state.phase = 'play';
      state.encounter = null;
      if (enemy.kind === 'beast' && quest.target === 'beast') {
        log('The Ridge Beast flees from the flame, howling.');
        completeQuest();
      } else {
        log(`The ${ENEMIES[enemy.kind].name} flees from your torch!`);
      }
      return endTurn(EVENT_NONE);
    }
    if (action === 'herb') {
      if (state.gear.herb <= 0) return EVENT_NONE;
      state.gear.herb -= 1;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 5);
      log(`You eat a herb. HP ${state.player.hp}/${state.player.maxHp}. The ${ENEMIES[enemy.kind].name} watches.`);
      state.phase = 'play';
      state.encounter = null;
      return endTurn(EVENT_NONE);
    }
    if (action === 'flee') {
      // Step away from the enemy, to the farthest walkable neighbour.
      let best = null;
      let bestD = dist(state.player, enemy);
      for (const [dx, dy] of DIRS) {
        const nx = state.player.x + dx;
        const ny = state.player.y + dy;
        if (!playerCanEnter(nx, ny) || enemyAt(nx, ny) !== null) continue;
        const d = Math.abs(nx - enemy.x) + Math.abs(ny - enemy.y);
        if (d > bestD) {
          bestD = d;
          best = [nx, ny];
        }
      }
      if (best === null) {
        log('No way back!');
        return EVENT_NONE;
      }
      state.player.x = best[0];
      state.player.y = best[1];
      log('You fall back.');
      state.phase = 'play';
      state.encounter = null;
      return endTurn(EVENT_NONE);
    }
    return EVENT_NONE;
  }

  function reset() {
    const fresh = createWorld(seed);
    Object.assign(state, fresh.state);
    for (let y = 0; y < height; y += 1) tiles[y] = fresh.map.tiles[y].slice();
  }

  return {
    state,
    quest,
    map,
    tiles,
    tileAt,
    enemyAt,
    itemAt,
    playerCanEnter,
    findPath,
    move,
    wait,
    eatHerb,
    choose,
    reset,
  };
}
