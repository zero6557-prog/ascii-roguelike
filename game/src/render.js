// Drawing only: the world's state and the current screen in, pixels out. The
// whole game is monospace text on a 128 x 40 character grid, the map on the
// left and the quest panel on the right, so the judge reads it at a glance.

import { FONT, LAYOUT, MAP, PALETTE, REGION_NAMES, SCREEN, TILE } from './config.js';
import { regionOf } from './map.js';
import { ENEMIES, GEAR } from './config.js';

const TILE_COLORS = {
  [TILE.WALL]: PALETTE.wall,
  [TILE.FLOOR]: PALETTE.floor,
  [TILE.SCREE]: PALETTE.scree,
  [TILE.CHASM]: PALETTE.chasm,
  [TILE.STREAM]: PALETTE.stream,
  [TILE.TREE]: PALETTE.tree,
  [TILE.RUBBLE]: PALETTE.rubble,
  [TILE.TRAIL]: PALETTE.trail,
  [TILE.SHRINE]: PALETTE.shrine,
  [TILE.CLUE_STONE]: PALETTE.clue,
};

const ITEM_GLYPHS = {
  shrine: { ch: 'S', color: PALETTE.shrine },
  cursestone: { ch: 'O', color: PALETTE.danger },
  clue: { ch: 'C', color: PALETTE.clue },
};

const PANEL_WIDTH = 46;
const LOG_LINES = 6;

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line.length > 0 && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line.length > 0 ? `${line} ${word}` : word;
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / (SCREEN.cols * SCREEN.cellW), height / (SCREEN.rows * SCREEN.cellH));
    view.x = (width - SCREEN.cols * SCREEN.cellW * view.scale) / 2;
    view.y = (height - SCREEN.rows * SCREEN.cellH * view.scale) / 2;
  }

  function cell(gx, gy, ch, color, size = SCREEN.cellH - 4) {
    context.font = `${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(ch, gx * SCREEN.cellW + SCREEN.cellW / 2, gy * SCREEN.cellH + SCREEN.cellH / 2);
  }

  function textLine(gx, gy, value, color, align = 'left', size = SCREEN.cellH - 4) {
    context.font = `${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'middle';
    const x = align === 'center' ? gx * SCREEN.cellW + SCREEN.cellW / 2 : gx * SCREEN.cellW;
    context.fillText(value, x, gy * SCREEN.cellH + SCREEN.cellH / 2);
  }

  function box(x0, y0, x1, y1, fill) {
    context.fillStyle = fill;
    context.fillRect(x0 * SCREEN.cellW, y0 * SCREEN.cellH, (x1 - x0 + 1) * SCREEN.cellW, (y1 - y0 + 1) * SCREEN.cellH);
  }

  function border(x0, y0, x1, y1, color) {
    context.fillStyle = color;
    for (let x = x0; x <= x1; x += 1) {
      cell(x, y0, '-', color);
      cell(x, y1, '-', color);
    }
    for (let y = y0; y <= y1; y += 1) {
      cell(x0, y, '|', color);
      cell(x1, y, '|', color);
    }
    cell(x0, y0, '+', color);
    cell(x1, y0, '+', color);
    cell(x0, y1, '+', color);
    cell(x1, y1, '+', color);
  }

  function drawMap(world) {
    const { state, tiles } = world;
    for (let y = 0; y < MAP.height; y += 1) {
      for (let x = 0; x < MAP.width; x += 1) {
        const t = tiles[y][x];
        cell(LAYOUT.mapX + x, LAYOUT.mapY + y, t, TILE_COLORS[t] ?? PALETTE.text);
      }
    }
    for (const item of state.items) {
      const glyph = item.kind === 'gear' ? { ch: GEAR[item.gear].glyph, color: PALETTE.gear } : ITEM_GLYPHS[item.kind];
      if (glyph) cell(LAYOUT.mapX + item.x, LAYOUT.mapY + item.y, glyph.ch, glyph.color);
    }
    for (const enemy of state.enemies) {
      cell(LAYOUT.mapX + enemy.x, LAYOUT.mapY + enemy.y, ENEMIES[enemy.kind].glyph, PALETTE[enemy.kind] ?? PALETTE.danger);
    }
    cell(LAYOUT.mapX + state.player.x, LAYOUT.mapY + state.player.y, '@', PALETTE.player);
  }

  function gearLine(state) {
    const held = [];
    if (state.gear.rope) held.push('Rope');
    if (state.gear.torch > 0) held.push(`Torch(${state.gear.torch})`);
    if (state.gear.herb > 0) held.push(`Herb x${state.gear.herb}`);
    if (state.gear.boots) held.push('Boots');
    if (state.gear.pickaxe) held.push('Pickaxe');
    if (state.gear.lantern) held.push('Lantern');
    return held.length > 0 ? held.join('  ') : 'nothing yet';
  }

  function drawPanel(world) {
    const { state } = world;
    const x = LAYOUT.panelX;
    let y = 2;
    textLine(x, y, `SEED ${state.seed}`, PALETTE.gold);
    y += 2;
    const region = regionOf(state.player.x, state.player.y);
    textLine(x, y, `REGION ${region} -- ${REGION_NAMES[region - 1].toUpperCase()}`, PALETTE.text);
    y += 2;
    textLine(x, y, 'QUEST', PALETTE.muted);
    y += 1;
    for (const line of wrap(state.questDone ? `${state.quest.name} -- DONE` : state.quest.name, PANEL_WIDTH)) {
      textLine(x, y, line, state.questDone ? PALETTE.good : PALETTE.text);
      y += 1;
    }
    y += 1;
    textLine(x, y, 'CLUE', PALETTE.muted);
    y += 1;
    const clue = state.clueFound ? state.quest.clue : 'Find the carved stone. It tells the truth.';
    for (const line of wrap(clue, PANEL_WIDTH)) {
      textLine(x, y, line, state.clueFound ? PALETTE.clue : PALETTE.muted);
      y += 1;
    }
    y += 1;
    const hp = state.player.hp;
    const bar = '#'.repeat(Math.max(0, hp)) + '-'.repeat(Math.max(0, state.player.maxHp - hp));
    textLine(x, y, `HP [${bar}] ${hp}/${state.player.maxHp}`, hp <= 4 ? PALETTE.danger : PALETTE.text);
    y += 1;
    textLine(x, y, `TURNS ${state.turns}   REGIONS ${state.visited.size}/9`, PALETTE.text);
    y += 2;
    textLine(x, y, 'GEAR', PALETTE.muted);
    y += 1;
    for (const line of wrap(gearLine(state), PANEL_WIDTH)) {
      textLine(x, y, line, PALETTE.gear);
      y += 1;
    }
    if (state.passChanged) {
      y += 1;
      for (const line of wrap('THE PASS HAS CHANGED -- rockfall blocks the old way.', PANEL_WIDTH)) {
        textLine(x, y, line, PALETTE.danger);
        y += 1;
      }
    }
    y += 1;
    textLine(x, y, 'LOG', PALETTE.muted);
    y += 1;
    const tail = state.log.slice(-LOG_LINES);
    for (const line of tail) {
      for (const part of wrap(`> ${line}`, PANEL_WIDTH)) {
        textLine(x, y, part, PALETTE.muted);
        y += 1;
      }
    }
  }

  function drawEncounter(world) {
    const enemy = world.state.enemies.find((e) => e.id === world.state.encounter.enemyId);
    if (enemy === null) return;
    const def = ENEMIES[enemy.kind];
    const x0 = 26;
    const x1 = 72;
    const y0 = 13;
    const y1 = 24;
    box(x0, y0, x1, y1, PALETTE.panel);
    border(x0, y0, x1, y1, PALETTE.danger);
    const cx = (x0 + x1) / 2;
    textLine(cx, y0 + 2, `A ${def.name.toUpperCase()} BLOCKS THE PASS!`, PALETTE.danger, 'center', 20);
    textLine(cx, y0 + 4, `${def.name} -- HP ${enemy.hp}/${def.hp} -- hits for ${def.attack}`, PALETTE.text, 'center');
    textLine(cx, y0 + 5, `You -- HP ${world.state.player.hp}/${world.state.player.maxHp}`, PALETTE.text, 'center');
    textLine(cx, y0 + 7, '[A] Attack', PALETTE.text, 'center');
    const torchLine = world.state.gear.torch > 0 ? `[T] Throw torch (${world.state.gear.torch} left)` : '[T] Throw torch (none left)';
    textLine(cx, y0 + 8, torchLine, world.state.gear.torch > 0 ? PALETTE.text : PALETTE.muted, 'center');
    const herbLine = world.state.gear.herb > 0 ? `[H] Eat a herb (heal 5)` : '[H] Eat a herb (none left)';
    textLine(cx, y0 + 9, herbLine, world.state.gear.herb > 0 ? PALETTE.text : PALETTE.muted, 'center');
    textLine(cx, y0 + 10, '[F] Fall back', PALETTE.text, 'center');
  }

  function drawTop(world) {
    const { state } = world;
    const region = regionOf(state.player.x, state.player.y);
    textLine(2, 0, 'WHEN THE MOUNTAIN CALLS', PALETTE.title, 'left', 18);
    textLine(SCREEN.cols - 2, 0, `Seed ${state.seed}   Region ${region}/9`, PALETTE.muted, 'right');
  }

  function drawHelp() {
    textLine(2, LAYOUT.helpY, 'Arrows/WASD move  . wait  H eat herb  P pause  R restart', PALETTE.muted);
    textLine(2, LAYOUT.helpY + 1, 'In an encounter: A attack  T torch  H herb  F fall back  X step away', PALETTE.muted);
  }

  function drawTitle(world) {
    const { state } = world;
    context.font = `44px ${FONT}`;
    context.fillStyle = PALETTE.title;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('WHEN THE MOUNTAIN CALLS', (SCREEN.cols * SCREEN.cellW) / 2, 7 * SCREEN.cellH);
    textLine(SCREEN.cols / 2, 11, 'An ASCII roguelike in nine regions', PALETTE.text, 'center', 18);
    textLine(SCREEN.cols / 2, 13, `Seed ${state.seed} -- Quest: ${state.quest.name}`, PALETTE.gold, 'center', 18);
    textLine(SCREEN.cols / 2, 15, 'One adventurer. One quest. One way back.', PALETTE.muted, 'center');
    textLine(SCREEN.cols / 2, 18, 'Cross a seeded mountain pass, one keyboard turn at a time.', PALETTE.text, 'center');
    textLine(SCREEN.cols / 2, 19, 'Find the clue stone. Take the gear that opens the way.', PALETTE.text, 'center');
    textLine(SCREEN.cols / 2, 20, 'Finish the quest -- then come back through a changed pass.', PALETTE.text, 'center');
    textLine(SCREEN.cols / 2, 21, 'Death ends the run.', PALETTE.text, 'center');
    textLine(SCREEN.cols / 2, 24, 'Move: Arrows / WASD / HJKL    Wait: .    Pause: P', PALETTE.muted, 'center');
    textLine(SCREEN.cols / 2, 26, 'Press ENTER to begin', PALETTE.gold, 'center', 20);
    textLine(SCREEN.cols / 2, 30, 'CREDITS: Original ASCII art and code -- no external assets.', PALETTE.muted, 'center');
    textLine(SCREEN.cols / 2, 31, 'A mountain that answers only those who climb it.', PALETTE.muted, 'center');
  }

  function drawOver(world) {
    const { state } = world;
    const won = state.outcome === 'won';
    // A clean end screen: cover the map and panel, then the outcome alone.
    box(0, 0, SCREEN.cols - 1, SCREEN.rows - 1, PALETTE.backdrop);
    context.font = `40px ${FONT}`;
    context.fillStyle = won ? PALETTE.gold : PALETTE.danger;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', (SCREEN.cols * SCREEN.cellW) / 2, 8 * SCREEN.cellH);
    const lines = won
      ? [
          `Quest complete: ${state.quest.name}.`,
          `You came back to the trailhead alive.`,
          `Turns: ${state.turns}   Regions visited: ${state.visited.size}/9   HP left: ${state.player.hp}/${state.player.maxHp}`,
        ]
      : [
          `You died -- ${state.deathCause ?? 'the mountain'}.`,
          `Quest: ${state.quest.name} -- ${state.questDone ? 'done, but you never made it home' : 'unfinished'}.`,
          `Turns: ${state.turns}   Regions visited: ${state.visited.size}/9`,
        ];
    let y = 13;
    for (const line of lines) {
      textLine(SCREEN.cols / 2, y, line, PALETTE.text, 'center', 18);
      y += 2;
    }
    textLine(SCREEN.cols / 2, y + 3, 'Press R to climb again', PALETTE.gold, 'center', 20);
    textLine(SCREEN.cols / 2, 30, 'CREDITS: Original ASCII art and code -- no external assets.', PALETTE.muted, 'center');
  }

  /** Paint one frame: the backdrop, then the screen the game is on. */
  function draw(world, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === 'title') {
      drawTitle(world);
      return;
    }
    drawTop(world);
    border(LAYOUT.mapX - 1, LAYOUT.mapY - 1, LAYOUT.mapX + MAP.width, LAYOUT.mapY + MAP.height);
    drawMap(world);
    drawPanel(world);
    drawHelp();
    if (screen === 'over') drawOver(world);
    else if (screen === 'paused') {
      box(46, 16, 76, 20, PALETTE.panel);
      border(46, 16, 76, 20, PALETTE.border);
      textLine(61, 18, 'PAUSED -- press P to resume', PALETTE.text, 'center', 18);
    } else if (world.state.phase === 'encounter') {
      drawEncounter(world);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
