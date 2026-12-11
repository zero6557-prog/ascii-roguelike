// Keyboard and pointer input. Held keys are not used: this is a turn-based
// game, so one keypress is one turn, and one-shot presses (start, pause,
// encounter answers) are handed to the loop as named actions.

export const ACTIONS = {
  up: 'up',
  down: 'down',
  left: 'left',
  right: 'right',
  wait: 'wait',
  confirm: 'confirm',
  pause: 'pause',
  restart: 'restart',
  attack: 'attack',
  torch: 'torch',
  herb: 'herb',
  flee: 'flee',
  close: 'close',
};

const MOVES = {
  ArrowUp: 'up',
  KeyW: 'up',
  KeyK: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  KeyJ: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  KeyH: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyL: 'right',
  Period: 'wait',
  Digit5: 'wait',
  Numpad5: 'wait',
};

const CONFIRM = new Set(['Enter', 'Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const ENCOUNTER = { KeyA: 'attack', KeyT: 'torch', KeyH: 'herb', KeyF: 'flee', KeyX: 'close', Escape: 'close' };

/** Listen for keys and call `onAction(action)` for each one. `isEncounter`
 *  says whether an encounter menu is open: while it is, A/T/H/F answer the
 *  encounter instead of moving, and Escape closes it instead of pausing. */
export function createInput(onAction, isEncounter) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    let action = null;
    if (isEncounter() && ENCOUNTER[event.code] !== undefined) action = ENCOUNTER[event.code];
    else if (MOVES[event.code] !== undefined) action = MOVES[event.code];
    else if (CONFIRM.has(event.code)) action = 'confirm';
    else if (PAUSE.has(event.code)) action = 'pause';
    else if (RESTART.has(event.code)) action = 'restart';
    if (action === null) return;
    event.preventDefault();
    onAction(action);
  });
}
