// Boot and the screens: title, play, paused and game over. The game is
// turn-based, so a keypress is a turn and the screen is repainted after it;
// there is no animation loop.
//
// ?seed=N fixes the mountain. ?shot=start|encounter|return|end (with &seed=N)
// stages that scene instead of running the game, paints it twice and sets
// window.__shotReady for a screenshot.

import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { SHOT_SEED } from './config.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';

  function repaint() {
    renderer.draw(world, screen);
  }

  function startGame() {
    world.reset();
    screen = 'play';
    announce(`Playing. Quest: ${world.state.quest.name}.`);
    repaint();
  }

  function handleAction(action) {
    if (screen === 'title') {
      if (action === 'confirm') startGame();
      return;
    }
    if (screen === 'over') {
      if (action === 'restart' || action === 'confirm') startGame();
      return;
    }
    if (action === 'pause') {
      screen = screen === 'paused' ? 'play' : 'paused';
      announce(screen === 'paused' ? 'Paused.' : 'Playing.');
      repaint();
      return;
    }
    if (screen === 'paused') return;
    if (world.state.phase === 'encounter') {
      if (action === 'attack' || action === 'torch' || action === 'herb' || action === 'flee' || action === 'close') {
        world.choose(action);
      }
      repaint();
      return;
    }
    const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    if (moves[action] !== undefined) world.move(moves[action][0], moves[action][1]);
    else if (action === 'wait') world.wait();
    else if (action === 'herb') world.eatHerb();
    if (world.state.phase === 'over') {
      screen = 'over';
      announce(world.state.outcome === 'won' ? 'You won. The mountain lets you go.' : `You died. ${world.state.deathCause}.`);
    }
    repaint();
  }

  createInput(handleAction, () => world.state.phase === 'encounter');
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
      repaint();
    }
  });

  announce('When the Mountain Calls. Press Enter to begin.');
  repaint();
}

if (shot) runShot(shot);
else runGame();
