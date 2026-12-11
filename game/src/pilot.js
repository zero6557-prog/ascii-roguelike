// The autopilot: it plays the real game through the world's own actions, so
// the screenshot scenes are what a short game really looks like. It walks the
// shortest legal path to its goal, heals when hurt, and answers encounters
// the careful way: burn a beast, heal when weak, fight when strong, fall back
// when cornered.

import { regionOf } from './map.js';

/** The shortest legal path from the player to (tx, ty) over the tiles, gated
 *  terrain considered. Enemies on the path are met, not routed around: the
 *  pilot bumps them and answers the encounter. */
export function pathTo(world, tx, ty) {
  const { state } = world;
  const opts = { chasm: state.gear.rope, rubble: state.gear.pickaxe };
  return world.findPath(state.player.x, state.player.y, tx, ty, opts);
}

/** The nearest cell of the goal, for a goal that is a list of cells. */
function nearestCell(world, cells) {
  let best = null;
  let bestLen = Infinity;
  for (const [tx, ty] of cells) {
    const path = pathTo(world, tx, ty);
    if (path !== null && path.length < bestLen) {
      bestLen = path.length;
      best = path;
    }
  }
  return best;
}

/** One autopilot decision: play a single turn toward the run's next goal. */
export function autopilotStep(world) {
  const { state } = world;
  if (state.phase === 'over') return false;

  if (state.phase === 'encounter') {
    const enemy = state.enemies.find((e) => e.id === state.encounter.enemyId) ?? null;
    if (enemy === null) {
      world.choose('close');
      return true;
    }
    if (enemy.kind === 'beast' && state.gear.torch > 0) world.choose('torch');
    else if (state.player.hp <= 4 && state.gear.herb > 0) world.choose('herb');
    else if (state.player.hp >= 3) world.choose('attack');
    else if (state.gear.torch > 0 && enemy.kind !== 'goat') world.choose('torch');
    else world.choose('flee');
    return true;
  }

  if (state.phase !== 'play') return false;

  // Hurt and holding a herb, with nothing adjacent: eat before walking on.
  const adjacent = state.enemies.some((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1);
  if (!adjacent && state.player.hp <= 6 && state.gear.herb > 0) {
    world.eatHerb();
    return true;
  }

  // The next goal, in order: the clue, a torch, the gating gear, a herb, the
  // quest, home. The torch and the herb are the tools that keep a run alive,
  // so the pilot fetches them before the far regions.
  let path = null;
  if (!state.clueFound) {
    path = pathTo(world, state.clueStone.x, state.clueStone.y);
  }
  if (path === null && state.gear.torch === 0) {
    const torch = state.items.find((it) => it.kind === 'gear' && it.gear === 'torch');
    if (torch) path = pathTo(world, torch.x, torch.y);
  }
  if (path === null && !state.gear[state.quest.gear]) {
    const gear = state.items.find((it) => it.kind === 'gear' && it.gear === state.quest.gear);
    if (gear) path = pathTo(world, gear.x, gear.y);
  }
  if (path === null && state.gear.herb === 0) {
    const herb = state.items.find((it) => it.kind === 'gear' && it.gear === 'herb');
    if (herb) {
      const herbPath = pathTo(world, herb.x, herb.y);
      if (herbPath !== null && herbPath.length < 60) path = herbPath;
    }
  }
  if (path === null && !state.questDone) {
    if (state.quest.target === 'beast') {
      const beast = state.enemies.find((e) => e.kind === 'beast');
      if (beast) {
        const around = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => [beast.x + dx, beast.y + dy])
          .filter(([x, y]) => world.playerCanEnter(x, y));
        path = nearestCell(world, around);
      }
    } else {
      path = pathTo(world, state.target.x, state.target.y);
    }
  }
  if (path === null && state.questDone) {
    path = pathTo(world, state.start.x, state.start.y);
  }
  if (path === null || path.length < 2) {
    // Nowhere to go: if an enemy stands next to you, step into it and answer
    // the encounter instead of waiting to be mauled; else wait a turn.
    const foe = state.enemies.find((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1);
    if (foe) {
      world.move(foe.x - state.player.x, foe.y - state.player.y);
      return true;
    }
    world.wait();
    return true;
  }
  const [nx, ny] = path[1];
  world.move(nx - state.player.x, ny - state.player.y);
  return true;
}

/** Play until `done(state)` is true, or the step cap runs out. */
export function runPilot(world, done, maxSteps = 4000) {
  for (let step = 0; step < maxSteps; step += 1) {
    if (done(world.state)) return true;
    if (!autopilotStep(world)) return done(world.state);
  }
  return done(world.state);
}

/** Which region the player stands in. */
export function currentRegion(world) {
  return regionOf(world.state.player.x, world.state.player.y);
}
