// The screenshot scenes behind ?shot=start|encounter|return|end. Each one plays
// the real rules forward from a fresh world with the autopilot, so the frame
// is what a short game really looks like and the same seed always gives the
// same frame.

import { autopilotStep, runPilot } from './pilot.js';

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title screen. encounter: a wolf blocks the pass and the choice
 * is open. return: the quest is done, the pass has changed, and the player
 * is on the way back. end: the run is over, won.
 */
export function stageShot(name, world) {
  if (name === 'encounter') {
    // Walk until a wolf (or any enemy) blocks the way and the choice opens.
    runPilot(world, (state) => state.phase === 'encounter', 600);
    if (world.state.phase !== 'encounter') {
      // No encounter on the road: step into the nearest wolf on purpose.
      const wolf = world.state.enemies.find((e) => e.kind === 'wolf');
      if (wolf) {
        runPilot(world, (state) => state.phase === 'encounter', 1200);
      }
    }
    return { screen: 'play' };
  }
  if (name === 'return') {
    runPilot(world, (state) => state.questDone && state.passChanged, 3000);
    // A few steps back through the changed pass, so the rockfall shows.
    let steps = 0;
    while (world.state.phase === 'play' && steps < 4) {
      if (!autopilotStep(world)) break;
      steps += 1;
    }
    return { screen: 'play' };
  }
  if (name === 'end') {
    runPilot(world, (state) => state.phase === 'over', 4000);
    return { screen: 'over' };
  }
  return { screen: 'title' };
}
