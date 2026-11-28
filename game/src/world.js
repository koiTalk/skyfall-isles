// Skyfall Isles — the island itself: generation, block access, and the weight
// that cracks the far edge. Contract (see the header of main.js):
//   createWorld(seed) -> { cols, rows, centerCol, centerRow, get, isSolid,
//     breakBlock, placeBlock, canPlace, dangerAt, reset, update(dt, fx),
//     stress, integrity, spawn, cracks, debris }
// spawn is { x, y } in pixels for the player centre. fx(type, data) is called
// with 'crack' or 'collapse'.

import { WORLD, TILE, TUNING, B, blockById } from './config.js';
import { fbm, rng } from './random.js';

const cellKey = (col, row) => (col << 16) | row;

export function createWorld(seed) {
  const { cols, rows, centerCol, centerRow } = WORLD;
  const grid = new Uint8Array(cols * rows);
  const outer = new Map(); // placed cells beyond the safe line -> weight
  const cracks = [];
  const debris = [];

  let collapseCd = 0;
  let sandAcc = 0;

  const world = {
    cols,
    rows,
    centerCol,
    centerRow,
    seed: seed >>> 0,
    stress: 0,
    integrity: 100,
    spawn: { x: 0, y: 0 },
    cracks,
    debris,
    get,
    isSolid,
    canPlace,
    breakBlock,
    placeBlock,
    dangerAt,
    reset,
    update,
  };

  // ------------------------------------------------------------ grid
  function inside(col, row) {
    return col >= 0 && row >= 0 && col < cols && row < rows;
  }

  function get(col, row) {
    return inside(col, row) ? grid[row * cols + col] : B.AIR;
  }

  function set(col, row, id) {
    if (inside(col, row)) grid[row * cols + col] = id;
  }

  function isSolid(col, row) {
    return inside(col, row) && blockById(grid[row * cols + col]).solid;
  }

  function topSolid(col) {
    for (let row = 0; row < rows; row += 1) {
      if (isSolid(col, row)) return row;
    }
    return rows - 1;
  }

  // ------------------------------------------------------------ generation
  function plantTree(col, baseRow, r) {
    const height = 2 + Math.floor(r() * 2);
    for (let i = 0; i < height; i += 1) set(col, baseRow - i, B.EMBERWOOD);
    const crownRow = baseRow - height;
    set(col, crownRow, B.FLYLEAF);
    if (r() > 0.45) set(col - 1, crownRow, B.FLYLEAF);
    if (r() > 0.45) set(col + 1, crownRow + 1, B.FLYLEAF);
    if (r() > 0.7) set(col, crownRow - 1, B.FLYLEAF);
  }

  function buildHomeIsland(s) {
    const half = 14.5;
    const r = rng(s ^ 0x9e3779b9);
    for (let col = Math.floor(centerCol - half); col <= Math.ceil(centerCol + half); col += 1) {
      const dx = (col - centerCol) / half;
      const width = Math.sqrt(Math.max(0, 1 - dx * dx));
      if (width < 0.08) continue;

      const surface = centerRow - Math.round(width * 3.4 + (fbm(s, col * 0.21, 2.7) - 0.5) * 2.2);
      const depth = Math.round(width * 7.5 + (fbm(s + 91, col * 0.33, 8.1) - 0.3) * 3.4 + 1);

      for (let row = surface; row <= surface + depth; row += 1) {
        let id = B.CLOUDSTONE;
        if (row <= surface + 1) {
          id = B.SKYGRASS;
        } else {
          const coal = fbm(s + 17, col * 0.42, row * 0.63);
          const sand = fbm(s + 53, col * 0.36, row * 0.51);
          if (coal > 0.66) id = B.EMBERCOAL;
          else if (sand > 0.7 && width < 0.55) id = B.FALLINGSAND;
        }
        set(col, row, id);
      }

      if (width > 0.3 && width < 0.9 && r() < 0.2) plantTree(col, surface - 1, r);
    }
  }

  function buildOutcrops(s) {
    for (let i = 0; i < TUNING.goalCrystals; i += 1) {
      const r = rng(s + 977 * (i + 1));
      const side = i % 2 === 0 ? -1 : 1;
      const dist = 18 + i * 2.4 + r() * 3.5;
      const colC = Math.round(centerCol + side * dist);
      const rowC = Math.round(centerRow + (r() * 2 - 1) * 8);
      const halfW = 2.6 + r() * 1.5;
      const halfH = 1.5 + r() * 1.1;

      for (let col = Math.floor(colC - halfW); col <= Math.ceil(colC + halfW); col += 1) {
        for (let row = Math.floor(rowC - halfH); row <= Math.ceil(rowC + halfH); row += 1) {
          const d = Math.hypot((col - colC) / halfW, (row - rowC) / halfH);
          if (d > 1) continue;
          set(col, row, row <= rowC - halfH + 0.5 ? B.SKYGRASS : B.CLOUDSTONE);
        }
      }

      // the prize sits on the outcrop's crown, one tile above the ground
      const crown = topSolid(colC);
      set(colC, crown - 1, B.GLOWCRYSTAL);
    }
  }

  function reset(newSeed) {
    world.seed = newSeed >>> 0;
    grid.fill(B.AIR);
    outer.clear();
    cracks.length = 0;
    debris.length = 0;
    world.stress = 0;
    world.integrity = 100;
    collapseCd = 0;
    sandAcc = 0;

    buildHomeIsland(world.seed);
    buildOutcrops(world.seed);

    world.spawn.x = (centerCol + 0.5) * TILE;
    world.spawn.y = topSolid(centerCol) * TILE - (TUNING.bodyHeight * TILE) / 2 - 1;
  }

  // ------------------------------------------------------------ editing
  function canPlace(col, row) {
    if (!inside(col, row) || grid[row * cols + col] !== B.AIR) return false;
    return get(col - 1, row) !== B.AIR || get(col + 1, row) !== B.AIR
      || get(col, row - 1) !== B.AIR || get(col, row + 1) !== B.AIR;
  }

  function breakBlock(col, row) {
    const id = get(col, row);
    if (id === B.AIR) return B.AIR;
    set(col, row, B.AIR);
    outer.delete(cellKey(col, row));
    return id;
  }

  function placeBlock(col, row, id) {
    if (!canPlace(col, row)) return false;
    set(col, row, id);

    const overshoot = Math.abs(col - centerCol) - TUNING.safeRadius;
    if (overshoot > 0) {
      const weight = blockById(id).weight;
      outer.set(cellKey(col, row), weight);
      world.stress = Math.min(
        TUNING.maxStress,
        world.stress + weight * (TUNING.stressPerWeight + overshoot * TUNING.stressPerWeightFar),
      );
      world.integrity = Math.max(0, Math.round(100 - world.stress));
    }
    return true;
  }

  function dangerAt(col, row) {
    for (const c of cracks) {
      if (c.col === col && c.row === row) return c.progress > 0.5;
    }
    return false;
  }

  // ------------------------------------------------------------ stress
  function startCrack(fx) {
    const cells = [...outer.entries()]
      .map(([k, weight]) => ({ col: k >> 16, row: k & 0xffff, weight }))
      .sort((a, b) => Math.abs(b.col - centerCol) - Math.abs(a.col - centerCol) || b.weight - a.weight);
    if (!cells.length) return;

    const target = cells[0];
    if (cracks.some((k) => k.col === target.col && k.row === target.row)) return;
    cracks.push({ col: target.col, row: target.row, t: 0, progress: 0 });
    if (fx) fx('crack', { col: target.col, row: target.row });
  }

  function collapse(centre, fx) {
    const radius = TUNING.collapseRadius;
    let lostCrystals = false;

    for (let col = Math.floor(centre.col - radius); col <= Math.ceil(centre.col + radius); col += 1) {
      for (let row = Math.floor(centre.row - radius); row <= Math.ceil(centre.row + radius); row += 1) {
        if (Math.hypot(col - centre.col, row - centre.row) > radius) continue;
        const id = get(col, row);
        if (id === B.AIR) continue;
        if (id === B.GLOWCRYSTAL) lostCrystals = true;
        set(col, row, B.AIR);
        outer.delete(cellKey(col, row));
        if (debris.length < 240) {
          debris.push({
            x: (col + 0.5) * TILE,
            y: (row + 0.5) * TILE,
            vx: (col - centre.col) * 34 + (Math.random() * 60 - 30),
            vy: -60 - Math.random() * 120,
            size: 4 + Math.random() * 5,
            life: 1,
            id,
          });
        }
      }
    }

    world.stress = Math.max(0, world.stress - 30);
    world.integrity = Math.max(0, Math.round(100 - world.stress));
    collapseCd = TUNING.collapseCooldownMs;
    if (fx) fx('collapse', { lostCrystals });
  }

  function tickSand() {
    for (let row = rows - 2; row >= 0; row -= 1) {
      for (let col = 0; col < cols; col += 1) {
        if (grid[row * cols + col] !== B.FALLINGSAND) continue;
        if (get(col, row + 1) === B.AIR) {
          set(col, row, B.AIR);
          set(col, row + 1, B.FALLINGSAND);
        }
      }
    }
    for (let col = 0; col < cols; col += 1) {
      if (grid[(rows - 1) * cols + col] === B.FALLINGSAND) set(col, rows - 1, B.AIR);
    }
  }

  function update(dt, fx) {
    if (world.stress > 0) {
      world.stress = Math.max(0, world.stress - TUNING.stressDecay * dt);
      world.integrity = Math.max(0, Math.round(100 - world.stress));
    }
    if (collapseCd > 0) collapseCd -= dt * 1000;

    for (let i = cracks.length - 1; i >= 0; i -= 1) {
      const c = cracks[i];
      c.t += dt * 1000;
      c.progress = Math.min(1, c.t / TUNING.crackMs);
      if (c.t >= TUNING.crackMs) {
        cracks.splice(i, 1);
        collapse(c, fx);
      }
    }

    if (world.stress >= TUNING.crackStress && cracks.length === 0 && collapseCd <= 0) {
      startCrack(fx);
    }

    sandAcc += dt * 1000;
    let guard = 0;
    while (sandAcc >= TUNING.sandTickMs && guard < 4) {
      sandAcc -= TUNING.sandTickMs;
      guard += 1;
      tickSand();
    }

    for (let i = debris.length - 1; i >= 0; i -= 1) {
      const d = debris[i];
      d.vy += 1500 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt * 0.7;
      if (d.life <= 0) debris.splice(i, 1);
    }
  }

  reset(seed);
  return world;
}
