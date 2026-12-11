// The seed's one quest: which of the three it is, where its target waits, and
// where the gear that gates it is found. Every seed sets exactly one quest.

import { QUESTS } from './config.js';
import { createRandom, randInt, randPick } from './random.js';

/**
 * Pick the quest for a seed. The target region is always far from the trailhead
 * (regions 7 to 9); the gear that gates it waits in a region on the way there
 * (regions 3 to 6), so the run is a journey out and a journey back.
 */
export function pickQuest(seed) {
  const random = createRandom(seed);
  const key = randPick(random, Object.keys(QUESTS));
  const quest = QUESTS[key];
  const targetRegion = 7 + randInt(random, 3);
  let gearRegion = 3 + randInt(random, 4);
  if (gearRegion === targetRegion) gearRegion = 6;
  return {
    key,
    name: quest.name,
    target: quest.target,
    targetName: quest.targetName,
    gear: quest.gear,
    clue: quest.clue(targetRegion),
    doneText: quest.doneText,
    targetRegion,
    gearRegion,
    seed,
  };
}
