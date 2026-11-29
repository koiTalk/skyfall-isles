// Skyfall Isles — everything the player sees: sky, world tiles, actor, HUD, screens.
// Contract (matches the header of main.js):
//   createRenderer(canvas, game) -> { draw(dt), toWorldX(px), toWorldY(py) }
// Reads game.{state, camera, world, player, input, score, distance, blocks, lives,
//   integrity, clock, toast, toastMs, shake, mine, hotbar, crystalsHome, deathCause}
// Reads world.{cols, rows, centerCol, get, cracks, debris}. cracks entries are
//   { col, row, progress }, debris entries are { x, y, size, life, id }.

import {
  GAME, VIEW, TILE, PALETTE, B, HOTBAR, STATES, CONTROLS, TUNING, blockById,
} from './config.js';
import { hash, rng } from './random.js';

// ---------------------------------------------------------------- helpers
function font(size, weight = 600) {
  return `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
}

function label(ctx, text, x, y, size, color, align = 'left', tracking = '1.4px') {
  ctx.save();
  ctx.font = font(size, 600);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if ('letterSpacing' in ctx) ctx.letterSpacing = tracking;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(minutes) {
  const total = Math.floor(minutes) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

// ---------------------------------------------------------------- tile art
function paintTile(block, variant) {
  const a = block.art;
  const c = document.createElement('canvas');
  c.width = TILE;
  c.height = TILE;
  const g = c.getContext('2d');
  const r = rng(hash(block.key) + variant * 7919);

  const shade = (x, y, w, h, col, alpha = 1) => {
    g.globalAlpha = alpha;
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
    g.globalAlpha = 1;
  };

  switch (a.kind) {
    case 'grass': {
      shade(0, 0, TILE, TILE, a.base);
      shade(0, 0, TILE, 9, a.cap);
      shade(0, 9, TILE, 2, a.shade, 0.35);
      for (let i = 0; i < 8; i += 1) {
        const x = Math.floor(r() * (TILE - 3));
        shade(x, 8 + Math.floor(r() * 3), 2 + (i % 2), 3 + Math.floor(r() * 4), a.cap, 0.9);
      }
      for (let i = 0; i < 6; i += 1) {
        shade(Math.floor(r() * (TILE - 3)), 10 + Math.floor(r() * 12), 2, 2, r() > 0.5 ? a.light : a.shade, 0.55);
      }
      shade(0, TILE - 3, TILE, 3, a.shade, 0.75);
      break;
    }
    case 'stone': {
      shade(0, 0, TILE, TILE, a.base);
      for (let i = 0; i < 5; i += 1) {
        const w = 5 + Math.floor(r() * 8);
        const h = 4 + Math.floor(r() * 6);
        shade(Math.floor(r() * (TILE - w)), Math.floor(r() * (TILE - h)), w, h, a.light, 0.5);
      }
      for (let i = 0; i < 4; i += 1) {
        shade(Math.floor(r() * (TILE - 6)), Math.floor(r() * (TILE - 5)), 6, 4, a.shade, 0.4);
      }
      for (let i = 0; i < 5; i += 1) {
        shade(Math.floor(r() * (TILE - 2)), Math.floor(r() * (TILE - 2)), 2, 2, a.fleck, 0.5);
      }
      break;
    }
    case 'wood': {
      shade(0, 0, TILE, TILE, a.base);
      for (let i = 0; i < 3; i += 1) {
        const x = 3 + i * 7 + Math.floor(r() * 2);
        shade(x, 0, 2, TILE, a.shade, 0.55);
        shade(x + 1, 1 + Math.floor(r() * 5), 1, TILE - 4, a.light, 0.45);
      }
      g.globalAlpha = 0.75;
      g.strokeStyle = a.ring;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(TILE * 0.42, TILE * 0.66, 4, 6, 0, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
      break;
    }
    case 'crystal': {
      g.clearRect(0, 0, TILE, TILE);
      g.fillStyle = a.base;
      g.beginPath();
      g.moveTo(TILE / 2, 1);
      g.lineTo(TILE - 3, TILE / 2);
      g.lineTo(TILE / 2, TILE - 2);
      g.lineTo(3, TILE / 2);
      g.closePath();
      g.fill();
      g.fillStyle = a.shade;
      g.globalAlpha = 0.65;
      g.beginPath();
      g.moveTo(TILE / 2, 1);
      g.lineTo(TILE / 2, TILE - 2);
      g.lineTo(3, TILE / 2);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = a.light;
      g.beginPath();
      g.moveTo(TILE / 2, 3);
      g.lineTo(TILE - 6, TILE / 2 - 2);
      g.lineTo(TILE / 2, TILE / 2);
      g.closePath();
      g.fill();
      g.fillStyle = a.glow;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.arc(TILE / 2, TILE / 2 + 2, 2.4, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      break;
    }
    case 'sand': {
      shade(0, 0, TILE, TILE, a.base);
      for (let i = 0; i < 14; i += 1) {
        shade(Math.floor(r() * (TILE - 2)), Math.floor(r() * (TILE - 2)), 1 + (i % 2), 1, a.fleck, 0.5);
      }
      g.globalAlpha = 0.3;
      g.strokeStyle = a.shade;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, 15);
      g.bezierCurveTo(6, 12, 12, 18, TILE, 14);
      g.stroke();
      g.globalAlpha = 1;
      shade(0, TILE - 3, TILE, 3, a.shade, 0.5);
      break;
    }
    case 'coal': {
      shade(0, 0, TILE, TILE, a.base);
      for (let i = 0; i < 4; i += 1) {
        g.globalAlpha = 0.85;
        g.strokeStyle = i % 2 ? a.light : a.fleck;
        g.lineWidth = 1.4;
        g.beginPath();
        const x = 3 + Math.floor(r() * (TILE - 8));
        g.moveTo(x, 2 + r() * 4);
        g.lineTo(x + 3, TILE / 2);
        g.lineTo(x - 2 + r() * 4, TILE - 3);
        g.stroke();
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 4; i += 1) {
        shade(Math.floor(r() * (TILE - 3)), Math.floor(r() * (TILE - 3)), 3, 2, a.shade, 0.6);
      }
      break;
    }
    case 'leaf': {
      g.clearRect(0, 0, TILE, TILE);
      for (let i = 0; i < 3; i += 1) {
        const x = 4 + Math.floor(r() * 12);
        const y = 4 + Math.floor(r() * 12);
        g.fillStyle = i === 1 ? a.light : a.base;
        g.globalAlpha = 0.95;
        g.beginPath();
        g.ellipse(x, y, 5, 3.4, r() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 0.5;
      g.strokeStyle = a.shade;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(3, TILE - 4);
      g.lineTo(TILE - 5, 5);
      g.stroke();
      g.globalAlpha = 1;
      break;
    }
    default:
      break;
  }

  if (a.kind !== 'leaf' && a.kind !== 'crystal') {
    const lit = g.createLinearGradient(0, 0, 0, TILE);
    lit.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    lit.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    lit.addColorStop(1, 'rgba(20, 32, 46, 0.18)');
    g.fillStyle = lit;
    g.fillRect(0, 0, TILE, TILE);
    g.strokeStyle = 'rgba(43, 58, 69, 0.14)';
    g.strokeRect(0.5, 0.5, TILE - 1, TILE - 1);
  }
  return c;
}

function buildArt() {
  const art = [];
  for (let id = 0; id <= B.FLYLEAF; id += 1) {
    const block = blockById(id);
    if (id === B.AIR) {
      art[id] = [];
      continue;
    }
    art[id] = [0, 1, 2].map((v) => paintTile(block, v));
  }
  return art;
}

// ---------------------------------------------------------------- clouds
const CLOUDS = Array.from({ length: 16 }, (_, i) => {
  const r = rng(i * 977 + 31);
  return {
    x: r() * 2700,
    y: 20 + r() * 380,
    scale: 0.55 + r() * 1.15,
    alpha: 0.14 + r() * 0.26,
    depth: i % 2 ? 0.16 : 0.3,
  };
});

// ---------------------------------------------------------------- renderer
export function createRenderer(canvas, game) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const art = buildArt();
  let t = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(VIEW.width * dpr);
    canvas.height = Math.round(VIEW.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function toWorldX(px) {
    return px + game.camera.x;
  }

  function toWorldY(py) {
    return py + game.camera.y;
  }

  // -------------------------------------------------------------- sky
  function drawSky(camX, camY) {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, PALETTE.skyZenith);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const sunX = VIEW.width * 0.78 - camX * 0.02;
    const sunY = VIEW.height * 0.16 - camY * 0.02;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(253, 249, 239, 0.85)');
    glow.addColorStop(0.35, 'rgba(247, 171, 95, 0.22)');
    glow.addColorStop(1, 'rgba(247, 171, 95, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    for (const cloud of CLOUDS) {
      const span = 2700;
      const x = ((cloud.x - camX * cloud.depth + t * 6) % span + span) % span - 260;
      const y = cloud.y - camY * cloud.depth * 0.5;
      if (y < -120 || y > VIEW.height + 120) continue;
      ctx.fillStyle = `rgba(253, 249, 239, ${cloud.alpha})`;
      const s = cloud.scale;
      ctx.beginPath();
      ctx.ellipse(x, y, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 52 * s, y - 10 * s, 44 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 48 * s, y - 4 * s, 38 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawVoid(camY) {
    const world = game.world;
    const top = world.rows * TILE - camY;
    if (top > VIEW.height) return;
    const y0 = Math.max(0, top);
    const grad = ctx.createLinearGradient(0, y0, 0, VIEW.height + 160);
    grad.addColorStop(0, 'rgba(93, 127, 160, 0)');
    grad.addColorStop(0.35, PALETTE.voidTop);
    grad.addColorStop(1, PALETTE.voidDeep);
    ctx.fillStyle = grad;
    ctx.fillRect(0, y0, VIEW.width, VIEW.height - y0);
  }

  // -------------------------------------------------------------- world
  function drawTiles(camX, camY) {
    const world = game.world;
    const c0 = Math.max(0, Math.floor(camX / TILE));
    const c1 = Math.min(world.cols - 1, Math.floor((camX + VIEW.width) / TILE));
    const r0 = Math.max(0, Math.floor(camY / TILE));
    const r1 = Math.min(world.rows - 1, Math.floor((camY + VIEW.height) / TILE));

    // Glowcrystals throw light on the tiles around them
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        if (world.get(col, row) !== B.GLOWCRYSTAL) continue;
        const gx = col * TILE + TILE / 2 - camX;
        const gy = row * TILE + TILE / 2 - camY;
        const halo = ctx.createRadialGradient(gx, gy, 2, gx, gy, 44);
        halo.addColorStop(0, `rgba(247, 171, 95, ${0.42 + pulse * 0.16})`);
        halo.addColorStop(1, 'rgba(247, 171, 95, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(gx - 44, gy - 44, 88, 88);
      }
    }

    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        const id = world.get(col, row);
        if (id === B.AIR) continue;
        const set = art[id];
        if (!set || !set.length) continue;
        const img = set[(col * 7 + row * 13) % set.length];
        ctx.drawImage(img, Math.round(col * TILE - camX), Math.round(row * TILE - camY));
      }
    }

  }

  function drawCracks(camX, camY) {
    const cracks = game.world.cracks || [];
    for (const c of cracks) {
      const p = Math.max(0, Math.min(1, c.progress));
      const x = c.col * TILE - camX;
      const y = c.row * TILE - camY;
      if (x < -TILE || y < -TILE || x > VIEW.width || y > VIEW.height) continue;
      if (p > 0.55) {
        ctx.globalAlpha = (p - 0.55) * 0.9;
        ctx.fillStyle = PALETTE.ember;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.globalAlpha = 1;
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, TILE, TILE);
      ctx.clip();
      ctx.strokeStyle = `rgba(43, 58, 69, ${0.2 + p * 0.3})`;
      ctx.lineWidth = 0.7 + p * 0.6;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 2);
      ctx.lineTo(x + 11, y + 9);
      ctx.lineTo(x + 6, y + 15);
      ctx.lineTo(x + 15, y + TILE - 2);
      ctx.moveTo(x + 11, y + 9);
      ctx.lineTo(x + TILE - 3, y + 6);
      ctx.stroke();
      ctx.restore();
      if (p > 0.7) {
        ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 26);
        ctx.fillStyle = PALETTE.emberLight;
        ctx.fillRect(x + 2, y + 4, 3, 3);
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawDebris(camX, camY) {
    const bits = game.world.debris || [];
    for (const d of bits) {
      const x = d.x - camX;
      const y = d.y - camY;
      if (x < -40 || y < -40 || x > VIEW.width + 40 || y > VIEW.height + 40) continue;
      const block = blockById(d.id);
      ctx.globalAlpha = Math.max(0, Math.min(1, d.life));
      ctx.fillStyle = (block.art && block.art.base) || PALETTE.creamShade;
      const s = d.size || 6;
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
  }

  // -------------------------------------------------------------- actor
  function drawPlayer(camX, camY) {
    const p = game.player;
    if (!p) return;
    if (p.invuln > 0 && Math.floor(t * 18) % 2 === 0) return;

    const px = p.x - camX;
    const py = p.y - camY;
    const w = 16;
    const h = 42;
    const left = px - w / 2;
    const top = py - h / 2;
    const walk = Math.sin(p.x * 0.16);
    const airborne = !p.onGround;

    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PALETTE.voidDeep;
    ctx.beginPath();
    ctx.ellipse(px, py + h / 2 - 2, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // pack
    ctx.fillStyle = PALETTE.blueDeep;
    roundRect(ctx, left + (p.facing > 0 ? -3 : w - 3), top + 16, 8, 13, 3);
    ctx.fill();

    // legs
    ctx.fillStyle = PALETTE.blueDeep;
    const swing = airborne ? 2 : walk * 3;
    ctx.fillRect(left + 3, top + 30 + Math.max(0, swing), 4, 10 - Math.abs(swing));
    ctx.fillRect(left + 9, top + 30 + Math.max(0, -swing), 4, 10 - Math.abs(swing));

    // body
    ctx.fillStyle = PALETTE.cream;
    roundRect(ctx, left + 1, top + 15, w - 2, 17, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.fillRect(left + 1, top + 21, w - 2, 3);

    // head
    ctx.fillStyle = PALETTE.creamLight;
    roundRect(ctx, left + 2, top + 2, w - 4, 14, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberShade;
    ctx.fillRect(left + 1, top + 1, w - 2, 4);

    // eyes
    ctx.fillStyle = PALETTE.ink;
    const eyeY = top + 9;
    if (p.facing > 0) {
      ctx.fillRect(left + 8, eyeY, 2, 3);
      ctx.fillRect(left + 12, eyeY, 2, 3);
    } else {
      ctx.fillRect(left + 3, eyeY, 2, 3);
      ctx.fillRect(left + 7, eyeY, 2, 3);
    }

    // pickaxe swing
    if (game.mine) {
      const b = blockById(game.world.get(game.mine.col, game.mine.row));
      const prog = Math.min(1, game.mine.t / Math.max(1, b.mineMs));
      const armX = left + (p.facing > 0 ? w - 2 : 0);
      const angle = -0.9 + prog * 1.5 + Math.sin(t * 22) * 0.12;
      ctx.save();
      ctx.translate(armX, top + 19);
      ctx.rotate(angle * (p.facing > 0 ? 1 : -1));
      ctx.fillStyle = PALETTE.creamShade;
      ctx.fillRect(0, -1.5, 13, 3);
      ctx.fillStyle = PALETTE.blueDeep;
      ctx.fillRect(11, -5, 5, 10);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCursors(camX, camY) {
    const input = game.input;
    if (!input) return;
    const wx = input.mouse.x + camX;
    const wy = input.mouse.y + camY;
    const col = Math.floor(wx / TILE);
    const row = Math.floor(wy / TILE);
    const world = game.world;
    const p = game.player;
    if (!p) return;
    const dist = Math.hypot(col + 0.5 - p.x / TILE, row + 0.5 - p.y / TILE);
    if (col < 0 || row < 0 || col >= world.cols || row >= world.rows) return;
    const reachable = dist <= TUNING.reach;
    const x = col * TILE - camX;
    const y = row * TILE - camY;

    ctx.strokeStyle = reachable ? 'rgba(253, 249, 239, 0.85)' : 'rgba(232, 121, 46, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);

    if (game.mine && game.mine.col === col && game.mine.row === row) {
      const b = blockById(world.get(col, row));
      const prog = Math.min(1, game.mine.t / Math.max(1, b.mineMs));
      ctx.strokeStyle = PALETTE.ember;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + TILE / 2, y + TILE / 2, TILE * 0.62, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
      ctx.stroke();
    }
  }

  // -------------------------------------------------------------- HUD
  function drawHud() {
    const x = 16;
    const y = 16;
    const w = 360;
    const h = 172;

    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    label(ctx, 'SCORE', x + 18, y + 30, 11, 'rgba(253, 249, 239, 0.68)');
    ctx.font = font(38, 700);
    ctx.fillStyle = PALETTE.creamLight;
    ctx.fillText(String(game.score).padStart(4, '0'), x + 16, y + 70);

    label(ctx, 'SKY CLOCK', x + w - 18, y + 30, 11, 'rgba(253, 249, 239, 0.68)', 'right');
    ctx.font = font(24, 700);
    ctx.fillStyle = PALETTE.emberLight;
    ctx.textAlign = 'right';
    ctx.fillText(clockText(game.clock), x + w - 16, y + 62);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(253, 249, 239, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 16, y + 82);
    ctx.lineTo(x + w - 16, y + 82);
    ctx.stroke();

    const carried = game.player ? game.player.count(B.GLOWCRYSTAL) : 0;
    const stocked = game.player
      ? HOTBAR.reduce((n, b) => n + game.player.count(b.id), 0)
      : 0;

    label(ctx, 'DISTANCE', x + 18, y + 102, 10, 'rgba(253, 249, 239, 0.6)');
    ctx.font = font(17, 700);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(`${game.distance} m`, x + 18, y + 124);

    label(ctx, 'BLOCKS', x + 100, y + 102, 10, 'rgba(253, 249, 239, 0.6)');
    ctx.font = font(17, 700);
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(String(stocked), x + 100, y + 124);

    label(ctx, 'CRYSTALS', x + 182, y + 102, 10, 'rgba(253, 249, 239, 0.6)');
    ctx.font = font(17, 700);
    ctx.fillStyle = PALETTE.emberLight;
    ctx.fillText(`${carried}/${TUNING.goalCrystals}`, x + 182, y + 124);

    label(ctx, 'LIVES', x + 268, y + 102, 10, 'rgba(253, 249, 239, 0.6)');
    for (let i = 0; i < TUNING.lives; i += 1) {
      const hx = x + 274 + i * 20;
      const hy = y + 118;
      ctx.fillStyle = i < game.lives ? PALETTE.ember : 'rgba(253, 249, 239, 0.22)';
      ctx.beginPath();
      ctx.moveTo(hx, hy - 6);
      ctx.lineTo(hx + 7, hy);
      ctx.lineTo(hx, hy + 6);
      ctx.lineTo(hx - 7, hy);
      ctx.closePath();
      ctx.fill();
    }

    const barX = x + 18;
    const barY = y + 146;
    const barW = w - 36;
    const value = Math.max(0, Math.min(100, game.integrity));
    label(ctx, 'ISLAND INTEGRITY', barX, barY - 6, 10, 'rgba(253, 249, 239, 0.6)');
    ctx.fillStyle = 'rgba(10, 20, 32, 0.55)';
    roundRect(ctx, barX, barY, barW, 12, 6);
    ctx.fill();
    const fillW = (barW * value) / 100;
    if (fillW > 0.5) {
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, PALETTE.ember);
      grad.addColorStop(1, PALETTE.creamLight);
      ctx.fillStyle = grad;
      roundRect(ctx, barX, barY, fillW, 12, 6);
      ctx.fill();
    }
  }

  function drawHotbar() {
    if (!game.player) return;
    const slot = 44;
    const gap = 6;
    const total = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    const x0 = VIEW.width / 2 - total / 2;
    const y0 = VIEW.height - slot - 14;

    // a solid strip keeps empty slots legible over bright Cloudstone
    ctx.fillStyle = 'rgba(20, 32, 46, 0.5)';
    roundRect(ctx, x0 - 10, y0 - 10, total + 20, slot + 20, 12);
    ctx.fill();

    HOTBAR.forEach((block, i) => {
      const sx = x0 + i * (slot + gap);
      const active = game.hotbar === i;
      ctx.fillStyle = active ? 'rgba(20, 32, 46, 0.88)' : 'rgba(20, 32, 46, 0.74)';
      roundRect(ctx, sx, y0, slot, slot, 8);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.emberLight : PALETTE.panelEdge;
      ctx.lineWidth = active ? 2.5 : 1;
      ctx.stroke();

      const img = art[block.id][0];
      ctx.globalAlpha = game.player.count(block.id) > 0 ? 1 : 0.28;
      ctx.drawImage(img, sx + 8, y0 + 5, 27, 27);
      ctx.globalAlpha = 1;

      label(ctx, String(block.hotbar), sx + 5, y0 + 14, 10, 'rgba(253, 249, 239, 0.62)');
      const stock = game.player.count(block.id);
      label(ctx, String(stock), sx + slot - 5, y0 + slot - 5, 12,
        stock > 0 ? PALETTE.creamLight : 'rgba(253, 249, 239, 0.4)', 'right', '0px');
    });

    const current = HOTBAR[game.hotbar];
    if (current) {
      const name = current.name.toUpperCase();
      ctx.font = font(12, 600);
      const chip = ctx.measureText(name).width + 24;
      ctx.fillStyle = 'rgba(20, 32, 46, 0.52)';
      roundRect(ctx, VIEW.width / 2 - chip / 2, y0 - 32, chip, 22, 7);
      ctx.fill();
      label(ctx, name, VIEW.width / 2, y0 - 16, 12, 'rgba(253, 249, 239, 0.92)', 'center');
    }
  }

  function drawToast() {
    if (!game.toast || game.toastMs <= 0) return;
    const fade = Math.min(1, game.toastMs / 500);
    ctx.globalAlpha = fade;
    ctx.font = font(15, 600);
    const w = ctx.measureText(game.toast).width + 34;
    ctx.fillStyle = 'rgba(20, 32, 46, 0.72)';
    roundRect(ctx, VIEW.width / 2 - w / 2, 204, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.creamLight;
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, VIEW.width / 2, 226);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------- screens
  function drawTitle() {
    ctx.fillStyle = 'rgba(20, 32, 46, 0.24)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // extra veil behind the headline so island detail and tree trunks stay quiet
    const veil = ctx.createLinearGradient(0, 0, 0, 300);
    veil.addColorStop(0, 'rgba(20, 32, 46, 0.6)');
    veil.addColorStop(0.6, 'rgba(20, 32, 46, 0.36)');
    veil.addColorStop(1, 'rgba(20, 32, 46, 0)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, VIEW.width, 300);

    ctx.textAlign = 'center';
    ctx.font = font(64, 700);
    ctx.fillStyle = PALETTE.creamLight;
    ctx.fillText(GAME.title, VIEW.width / 2, 168);
    ctx.font = font(16, 600);
    ctx.fillStyle = 'rgba(253, 249, 239, 0.78)';
    ctx.fillText(GAME.tagline, VIEW.width / 2, 196);

    ctx.fillStyle = 'rgba(20, 32, 46, 0.74)';
    roundRect(ctx, VIEW.width / 2 - 190, 226, 380, 168, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    CONTROLS.forEach(([keys, action], i) => {
      const y = 258 + i * 25;
      label(ctx, keys, VIEW.width / 2 - 166, y, 13, PALETTE.emberLight, 'left', '0.4px');
      label(ctx, action, VIEW.width / 2 - 46, y, 13, PALETTE.cream, 'left', '0.2px');
    });

    const prompt = 'PRESS ANY KEY OR CLICK TO START';
    ctx.font = font(14, 600);
    const pill = ctx.measureText(prompt).width + 44;
    ctx.fillStyle = `rgba(20, 32, 46, ${0.62 + 0.16 * Math.sin(t * 3.4)})`;
    roundRect(ctx, VIEW.width / 2 - pill / 2, 414, pill, 34, 9);
    ctx.fill();
    label(ctx, prompt, VIEW.width / 2, 436, 14, PALETTE.creamLight, 'center');

    ctx.font = font(13, 600);
    ctx.fillStyle = 'rgba(43, 58, 69, 0.7)';
    ctx.fillText('bridge out to the Glowcrystals — the far edge cannot hold you', VIEW.width / 2, 466);
    ctx.textAlign = 'left';
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(20, 32, 46, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.font = font(48, 700);
    ctx.fillStyle = PALETTE.creamLight;
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 12);
    ctx.font = font(15, 600);
    ctx.fillStyle = 'rgba(253, 249, 239, 0.8)';
    ctx.fillText('Esc to keep playing  ·  R to restart', VIEW.width / 2, VIEW.height / 2 + 24);
    ctx.textAlign = 'left';
  }

  function drawEnd(won) {
    ctx.fillStyle = won ? 'rgba(20, 32, 46, 0.66)' : 'rgba(28, 22, 30, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(20, 32, 46, 0.55)';
    roundRect(ctx, VIEW.width / 2 - 268, 148, 536, 292, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = font(50, 700);
    ctx.fillStyle = won ? PALETTE.emberLight : PALETTE.cream;
    ctx.fillText(won ? 'ISLAND HELD' : 'THE EDGE WON', VIEW.width / 2, 196);

    ctx.font = font(15, 600);
    ctx.fillStyle = 'rgba(253, 249, 239, 0.82)';
    ctx.fillText(
      won ? 'every Glowcrystal is home and the rubble held' : game.deathCause === 'void'
        ? 'you stepped past the last block and the sky took you'
        : 'the collapsing edge went out from under you',
      VIEW.width / 2,
      228,
    );

    ctx.font = font(13, 600);
    ctx.fillStyle = 'rgba(253, 249, 239, 0.6)';
    ctx.fillText('FINAL SCORE', VIEW.width / 2, 268);
    ctx.font = font(56, 700);
    ctx.fillStyle = PALETTE.creamLight;
    ctx.fillText(String(game.score), VIEW.width / 2, 318);

    ctx.font = font(14, 600);
    ctx.fillStyle = 'rgba(253, 249, 239, 0.8)';
    ctx.fillText(
      `${game.crystalsHome}/${TUNING.goalCrystals} Glowcrystals  ·  ${game.distance} m out  ·  ${game.blocks} blocks placed  ·  ${clockText(game.clock)}`,
      VIEW.width / 2,
      348,
    );

    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 3.4);
    label(ctx, 'PRESS R OR CLICK TO FLY AGAIN', VIEW.width / 2, 412, 14, PALETTE.emberLight, 'center');
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  // -------------------------------------------------------------- frame
  function draw(dt) {
    const state = game.state;
    if (state !== STATES.PAUSE) t += dt;

    let camX = game.camera.x;
    let camY = game.camera.y;

    if (state === STATES.TITLE) {
      const world = game.world;
      camX = (world.centerCol * TILE) - VIEW.width / 2 + Math.sin(t * 0.18) * 40;
      camY = (world.centerRow * TILE) - VIEW.height / 2 + Math.cos(t * 0.14) * 18;
    }

    if (game.shake > 0.1) {
      camX += (Math.random() * 2 - 1) * game.shake;
      camY += (Math.random() * 2 - 1) * game.shake;
    }

    drawSky(camX, camY);
    drawVoid(camY);
    drawTiles(camX, camY);
    drawCracks(camX, camY);
    drawDebris(camX, camY);
    if (game.player && state !== STATES.TITLE) drawPlayer(camX, camY);

    switch (state) {
      case STATES.TITLE:
        drawTitle();
        break;
      case STATES.PLAY:
      case STATES.DYING:
        drawCursors(camX, camY);
        drawHud();
        drawHotbar();
        drawToast();
        if (state === STATES.DYING) {
          ctx.fillStyle = `rgba(232, 121, 46, ${0.12 + 0.1 * Math.sin(t * 18)})`;
          ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        }
        break;
      case STATES.PAUSE:
        drawHud();
        drawHotbar();
        drawPause();
        break;
      case STATES.WIN:
      case STATES.LOSE:
        drawEnd(state === STATES.WIN);
        break;
      default:
        break;
    }
  }

  return { draw, toWorldX, toWorldY };
}
