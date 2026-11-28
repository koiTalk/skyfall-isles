// Skyfall Isles — boot, fixed-step loop, states, scoring and procedural audio.
// Module contract used here (implemented by the sibling files):
//   world.js   createWorld(seed) -> { cols, rows, centerCol, centerRow, get, isSolid,
//                breakBlock, placeBlock, canPlace, dangerAt, reset, update(dt, fx),
//                stress, integrity, spawn }
//   player.js  createPlayer(world) -> { x, y, vx, vy, onGround, tileX, tileY, pack,
//                spawn, update(dt, input, world), give(id), take(id) }
//   input.js   createInput(canvas) -> { down, hit, anyHit, hold, clicked, mouse, digit, endFrame }
//   render.js  createRenderer(canvas, game) -> { draw(dt), toWorldX, toWorldY }

import {
  GAME, VIEW, TUNING, STATES, SOUND, PALETTE, HOTBAR, blockById, B,
} from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const STEP = 1 / 60;
const MAX_STEPS = 5;

// ---------------------------------------------------------------- audio
const sound = (() => {
  let ac = null;
  let bus = null;

  function unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ac) {
      ac = new AC();
      bus = ac.createGain();
      bus.gain.value = SOUND.master;
      bus.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function play(name) {
    const spec = SOUND[name];
    if (!ac || !spec || ac.state !== 'running') return;
    const t0 = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, spec.to), t0 + spec.dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.9, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + spec.dur);
    osc.connect(gain).connect(bus);
    osc.start(t0);
    osc.stop(t0 + spec.dur + 0.03);
  }

  return { unlock, play };
})();

// ---------------------------------------------------------------- state
const game = {
  state: STATES.TITLE,
  paused: null,
  time: 0,
  clock: TUNING.clockStartMinutes,
  lives: TUNING.lives,
  distance: 0,
  blocks: 0,
  crystalsHome: 0,
  score: 0,
  integrity: 100,
  shake: 0,
  mine: null,
  placeCd: 0,
  deathMs: 0,
  deathCause: '',
  toast: '',
  toastMs: 0,
  camera: { x: 0, y: 0 },
  world: null,
  player: null,
  input: null,
  renderer: null,
  ready: false,
};

let runs = 0;

function toast(text) {
  game.toast = text;
  game.toastMs = 2600;
}

function resetRun() {
  runs += 1;
  game.world.reset(GAME.seed + runs * 7919);
  game.player.spawn();
  game.state = STATES.PLAY;
  game.time = 0;
  game.clock = TUNING.clockStartMinutes;
  game.lives = TUNING.lives;
  game.distance = 0;
  game.blocks = 0;
  game.crystalsHome = 0;
  game.score = 0;
  game.integrity = 100;
  game.shake = 0;
  game.mine = null;
  game.placeCd = 0;
  game.deathMs = 0;
  game.toastMs = 0;
  const p = game.player;
  game.camera.x = p.x - VIEW.width / 2;
  game.camera.y = p.y - VIEW.height / 2;
  clampCamera();
  toast('Mine the centre. Build out. Get back.');
}

function scoreNow() {
  const t = TUNING;
  return Math.round(
    game.crystalsHome * t.scorePerCrystal +
    game.distance * t.scorePerTileDistance +
    game.blocks * t.scorePerBlockPlaced +
    game.integrity * t.scorePerIntegrity,
  );
}

function clampCamera() {
  const w = game.world;
  const maxX = w.cols * 24 - VIEW.width;
  const maxY = w.rows * 24 - VIEW.height;
  game.camera.x = Math.max(0, Math.min(maxX, game.camera.x));
  game.camera.y = Math.max(0, Math.min(maxY, game.camera.y));
}

// ---------------------------------------------------------------- progression
function die(cause) {
  if (game.state !== STATES.PLAY) return;
  game.lives -= 1;
  game.state = STATES.DYING;
  game.deathMs = 0;
  game.deathCause = cause;
  game.shake = 11;
  game.mine = null;
  sound.play('hurt');
  if (game.lives <= 0) {
    finish(STATES.LOSE);
  }
}

function finish(state) {
  game.score = scoreNow();
  game.state = state;
  sound.play(state === STATES.WIN ? 'win' : 'lose');
}

function respawn() {
  game.player.spawn();
  game.state = STATES.PLAY;
  game.deathMs = 0;
  game.camera.x = game.player.x - VIEW.width / 2;
  game.camera.y = game.player.y - VIEW.height / 2;
  clampCamera();
}

// ---------------------------------------------------------------- play update
function reachCell(px, py) {
  const { world, player } = game;
  const col = Math.floor(px / 24);
  const row = Math.floor(py / 24);
  if (col < 0 || row < 0 || col >= world.cols || row >= world.rows) return null;
  const dx = col + 0.5 - player.x / 24;
  const dy = row + 0.5 - player.y / 24;
  if (Math.hypot(dx, dy) > TUNING.reach) return null;
  return { col, row };
}

function cursorCell() {
  if (!game.input || !game.renderer) return null;
  const wx = game.renderer.toWorldX(game.input.mouse.x);
  const wy = game.renderer.toWorldY(game.input.mouse.y);
  return reachCell(wx, wy);
}

function mineStep(dt) {
  const { world, player } = game;
  const cell = cursorCell();
  if (!game.input.hold('mine') || !cell) {
    game.mine = null;
    return;
  }
  const id = world.get(cell.col, cell.row);
  if (id === B.AIR) {
    game.mine = null;
    return;
  }
  const m = game.mine;
  if (!m || m.col !== cell.col || m.row !== cell.row) {
    game.mine = { col: cell.col, row: cell.row, t: 0 };
  }
  const block = blockById(id);
  game.mine.t += dt * 1000;
  if (game.mine.t < block.mineMs) return;

  const got = world.breakBlock(cell.col, cell.row);
  game.mine = null;
  if (got === B.AIR) return;
  player.give(got);
  sound.play('mine');
  game.shake = Math.max(game.shake, 2);
  if (block.valuable) toast('Glowcrystal in your pack — walk it home');
}

function placeStep(dt) {
  const { world, player, input } = game;
  if (game.placeCd > 0) game.placeCd -= dt;
  if (!input.hold('place') || game.placeCd > 0) return;
  const cell = cursorCell();
  if (!cell) return;
  const block = HOTBAR[game.hotbar];
  if (!block || !player.take(block.id)) {
    game.placeCd = 0.25;
    return;
  }
  if (!world.canPlace(cell.col, cell.row) || player.occupies(cell.col, cell.row)) {
    player.give(block.id);
    game.placeCd = 0.25;
    return;
  }
  world.placeBlock(cell.col, cell.row, block.id);
  game.blocks += 1;
  game.placeCd = TUNING.placeCooldownMs / 1000;
  sound.play('place');
  game.shake = Math.max(game.shake, 1.5);
}

function updatePlay(dt) {
  const { world, player, input } = game;

  const pick = input.digit;
  if (pick >= 1 && pick <= HOTBAR.length) game.hotbar = pick - 1;

  player.update(dt, input, world);

  world.update(dt, (type, data) => {
    if (type === 'crack') {
      sound.play('crack');
      game.shake = Math.max(game.shake, 4);
      toast('The edge is cracking — get back');
    } else if (type === 'collapse') {
      sound.play('collapse');
      game.shake = Math.max(game.shake, 13);
      if (data && data.lostCrystals) toast('Glowcrystals fell into the void');
    }
  });

  mineStep(dt);
  placeStep(dt);

  game.integrity = world.integrity;
  game.time += dt;
  game.clock += dt * TUNING.minutesPerSecond;

  const away = Math.abs(player.tileX - world.centerCol);
  if (away > game.distance) game.distance = away;

  // carry Glowcrystals back to the start island
  const held = player.count(B.GLOWCRYSTAL);
  if (held > 0 && player.onGround && Math.abs(player.tileX - world.centerCol) <= 3) {
    player.take(B.GLOWCRYSTAL, held);
    game.crystalsHome += held;
    sound.play('pickup');
    toast(`Glowcrystal banked ${game.crystalsHome}/${TUNING.goalCrystals}`);
    if (game.crystalsHome >= TUNING.goalCrystals) finish(STATES.WIN);
  }

  // the void takes you
  if (player.y / 24 > world.rows + 1) die('void');
  else if (player.onGround && world.dangerAt(player.tileX, player.tileY + 1)) die('edge');

  // camera
  const targetX = player.x - VIEW.width / 2;
  const targetY = player.y - VIEW.height / 2;
  const k = Math.min(1, TUNING.cameraLerp * dt);
  game.camera.x += (targetX - game.camera.x) * k;
  game.camera.y += (targetY - game.camera.y) * k;
  clampCamera();

  game.score = scoreNow();
  if (game.toastMs > 0) game.toastMs -= dt * 1000;
  input.endFrame();
}

function update(dt) {
  const { input } = game;
  game.shake = Math.max(0, game.shake - TUNING.shakeDecay * dt * 6);

  switch (game.state) {
    case STATES.TITLE: {
      if (input.anyHit() || input.clicked) {
        sound.unlock();
        resetRun();
      }
      input.endFrame();
      break;
    }
    case STATES.PLAY: {
      if (input.hit('Escape')) {
        game.paused = STATES.PLAY;
        game.state = STATES.PAUSE;
        input.endFrame();
        break;
      }
      if (input.hit('KeyR')) {
        resetRun();
        input.endFrame();
        break;
      }
      updatePlay(dt);
      break;
    }
    case STATES.PAUSE: {
      if (input.hit('Escape') || input.hit('KeyR')) {
        if (input.hit('KeyR')) resetRun();
        else game.state = STATES.PLAY;
      }
      input.endFrame();
      break;
    }
    case STATES.DYING: {
      game.deathMs += dt * 1000;
      if (game.deathMs >= TUNING.respawnMs && game.lives > 0) respawn();
      input.endFrame();
      break;
    }
    case STATES.WIN:
    case STATES.LOSE: {
      if (input.hit('KeyR') || input.clicked) resetRun();
      input.endFrame();
      break;
    }
    default:
      input.endFrame();
  }
}

// ---------------------------------------------------------------- cover
// Drawn only while world/player/renderer modules are still missing.
function drawCover(message) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.skyZenith);
  g.addColorStop(0.62, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.ellipse(VIEW.width / 2, VIEW.height * 0.72, 210, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.creamShade;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2 - 210, VIEW.height * 0.72);
  ctx.lineTo(VIEW.width / 2 + 210, VIEW.height * 0.72);
  ctx.lineTo(VIEW.width / 2 + 70, VIEW.height * 0.72 + 96);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 54px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(GAME.title, VIEW.width / 2, VIEW.height * 0.36);
  ctx.font = '15px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(message, VIEW.width / 2, VIEW.height * 0.5);
  ctx.textAlign = 'start';
}

// ---------------------------------------------------------------- loop
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;

  if (game.ready) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < MAX_STEPS) {
      update(STEP);
      acc -= STEP;
      steps += 1;
    }
    game.renderer.draw(dt);
  } else {
    drawCover('gathering the islands...');
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
(async function boot() {
  try {
    const [worldMod, playerMod, inputMod, renderMod] = await Promise.all([
      import('./world.js'),
      import('./player.js'),
      import('./input.js'),
      import('./render.js'),
    ]);
    game.world = worldMod.createWorld(GAME.seed);
    game.player = playerMod.createPlayer(game.world);
    game.input = inputMod.createInput(canvas);
    game.renderer = renderMod.createRenderer(canvas, game);
    game.hotbar = 0;
    game.player.spawn();
    game.camera.x = game.player.x - VIEW.width / 2;
    game.camera.y = game.player.y - VIEW.height / 2;
    clampCamera();
    game.ready = true;
  } catch (err) {
    console.warn('[skyfall] waiting for modules:', err && err.message);
    drawCover('gathering the islands...');
  }
})().finally(() => requestAnimationFrame(frame));

// small hook for the screenshot harness in shots.js
window.skyfall = { game, resetRun, finish, STATES };
