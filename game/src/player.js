// Skyfall Isles — the islander: movement, tile collision and the block pack.
// Contract (see the header of main.js):
//   createPlayer(world) -> { x, y, vx, vy, onGround, facing, invuln, tileX, tileY,
//     pack, spawn(), update(dt, input, world), give(id, n), take(id, n),
//     count(id), occupies(col, row) }

import { TILE, TUNING, B } from './config.js';

const HALF_W = (TUNING.bodyWidth * TILE) / 2;
const HALF_H = (TUNING.bodyHeight * TILE) / 2;
const MAX_STEP = 7; // px of movement resolved per collision probe

const STARTER = { [B.SKYGRASS]: 6, [B.CLOUDSTONE]: 8 };

export function createPlayer(world) {
  const pack = {};
  let airTime = 0;
  let lastSeed = -1;

  const player = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    invuln: 0,
    tileX: 0,
    tileY: 0,
    pack,
    spawn,
    update,
    give,
    take,
    count,
    occupies,
  };

  function give(id, n = 1) {
    pack[id] = (pack[id] || 0) + n;
  }

  function take(id, n = 1) {
    const have = pack[id] || 0;
    if (have < n) return false;
    if (have === n) delete pack[id];
    else pack[id] = have - n;
    return true;
  }

  function count(id) {
    return pack[id] || 0;
  }

  // A cell the body only grazes is fair to build in: standing on a rim puts the feet line
  // exactly on the block below, and a strict test there refuses the one cell you want to
  // place into. The inset makes that boundary cell buildable, so edge bridging is not a
  // coin flip between two float positions of the same pose.
  const BODY_INSET = 2; // px

  function occupies(col, row) {
    return player.x + HALF_W - BODY_INSET > col * TILE
      && player.x - HALF_W + BODY_INSET < (col + 1) * TILE
      && player.y + HALF_H - BODY_INSET > row * TILE
      && player.y - HALF_H + BODY_INSET < (row + 1) * TILE;
  }

  function blockedAt(level, x, y) {
    const c0 = Math.floor((x - HALF_W) / TILE);
    const c1 = Math.floor((x + HALF_W - 0.01) / TILE);
    const r0 = Math.floor((y - HALF_H) / TILE);
    const r1 = Math.floor((y + HALF_H - 0.01) / TILE);
    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        if (level.isSolid(col, row)) return true;
      }
    }
    return false;
  }

  function moveX(level, dx) {
    let left = dx;
    while (Math.abs(left) > 0.001) {
      const step = Math.abs(left) > MAX_STEP ? Math.sign(left) * MAX_STEP : left;
      if (blockedAt(level, player.x + step, player.y)) {
        player.vx = 0;
        return;
      }
      player.x += step;
      left -= step;
    }
  }

  function moveY(level, dy) {
    let left = dy;
    while (Math.abs(left) > 0.001) {
      const step = Math.abs(left) > MAX_STEP ? Math.sign(left) * MAX_STEP : left;
      if (blockedAt(level, player.x, player.y + step)) {
        player.vy = 0;
        player.onGround = step > 0;
        return;
      }
      player.y += step;
      left -= step;
    }
  }

  function refill() {
    for (const id of Object.keys(pack)) delete pack[id];
    for (const [id, n] of Object.entries(STARTER)) pack[id] = n;
  }

  function spawn() {
    if (world.seed !== lastSeed) {
      lastSeed = world.seed;
      refill();
    }
    player.x = world.spawn.x;
    player.y = world.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    player.facing = 1;
    player.invuln = TUNING.hurtInvulnMs;
    airTime = 0;

    let guard = 0;
    while (blockedAt(world, player.x, player.y) && guard < 40) {
      player.y -= TILE;
      guard += 1;
    }
    player.tileX = Math.floor(player.x / TILE);
    player.tileY = Math.floor(player.y / TILE);
  }

  function update(dt, input, level = world) {
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt * 1000);

    const left = input.down('KeyA') || input.down('ArrowLeft');
    const right = input.down('KeyD') || input.down('ArrowRight');
    const dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (dir !== 0) player.facing = dir;

    const grip = player.onGround ? 18 : 18 * TUNING.airControl;
    const target = dir * TUNING.moveSpeed;
    player.vx += (target - player.vx) * Math.min(1, grip * dt);

    const coyote = TUNING.coyoteMs / 1000;
    const jump = input.hit('KeyW') || input.hit('ArrowUp') || input.hit('Space');
    if (jump && (player.onGround || airTime <= coyote)) {
      player.vy = -TUNING.jumpSpeed;
      player.onGround = false;
      airTime = coyote + 1;
    }

    player.vy = Math.min(TUNING.maxFallSpeed, player.vy + TUNING.gravity * dt);

    player.onGround = false;
    moveX(level, player.vx * dt);
    moveY(level, player.vy * dt);
    airTime = player.onGround ? 0 : airTime + dt;

    player.tileX = Math.floor(player.x / TILE);
    player.tileY = Math.floor(player.y / TILE);
  }

  spawn();
  return player;
}
