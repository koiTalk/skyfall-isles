// Skyfall Isles — the four screenshot scenes, built deterministically from the
// real game so the images are honest renders, not mock-ups.
//   createShots(game, canvas) -> { scenes, apply(id), restore(), snapshot(id, quality) }
// apply() freezes the simulation (world/player updates become no-ops) so a scene
// holds still long enough to capture; restore() returns the game to normal.

import { GAME, VIEW, TILE, TUNING, STATES, B } from './config.js';

export const SCENES = [
  {
    id: 'title',
    file: '1-title.jpg',
    label: 'Title screen',
    caption: 'Skyfall Isles title card over the home island.',
  },
  {
    id: 'bridge',
    file: '2-bridge.jpg',
    label: 'Building out mid-bridge',
    caption: 'A plank bridge reaching past the safe line, Glowcrystals in the pack, HUD live.',
  },
  {
    id: 'crack',
    file: '3-crack.jpg',
    label: 'The edge is cracking',
    caption: 'Stress has cracked the bridge tip and the island integrity bar is nearly empty.',
  },
  {
    id: 'win',
    file: '4-win.jpg',
    label: 'Island held',
    caption: 'Six Glowcrystals banked and the end screen with the final score.',
  },
];

export function createShots(game, canvas) {
  let saved = null;

  function freeze() {
    if (saved) return;
    saved = { world: game.world.update, player: game.player.update };
    game.world.update = () => {};
    game.player.update = () => {};
  }

  function restore() {
    if (!saved) return;
    game.world.update = saved.world;
    game.player.update = saved.player;
    saved = null;
  }

  function reset() {
    restore();
    game.world.reset(GAME.seed);
    for (const key of Object.keys(game.player.pack)) delete game.player.pack[key];
    game.player.spawn();
    game.mine = null;
    game.placeCd = 0;
    game.shake = 0;
    game.toast = '';
    game.toastMs = 0;
    game.crystalsHome = 0;
    game.lives = TUNING.lives;
    game.blocks = 0;
    game.distance = 0;
    game.clock = TUNING.clockStartMinutes;
    game.score = 0;
    freeze();
  }

  // rightmost solid column of the home island and the surface row there
  function islandEdge() {
    const world = game.world;
    let col = world.centerCol;
    for (let c = world.centerCol; c <= world.centerCol + 15; c += 1) {
      for (let row = world.centerRow - 5; row <= world.centerRow + 7; row += 1) {
        if (world.isSolid(c, row)) {
          col = c;
          break;
        }
      }
    }
    let row = world.centerRow - 5;
    while (row < world.rows - 1 && !world.isSolid(col, row)) row += 1;
    return { col, row };
  }

  function layBridge(from, count, id) {
    for (let i = 1; i <= count; i += 1) game.world.placeBlock(from.col + i, from.row, id);
    return { col: from.col + count, row: from.row };
  }

  function standOn(col, row) {
    game.player.x = (col + 0.5) * TILE;
    game.player.y = row * TILE - (TUNING.bodyHeight * TILE) / 2 - 1;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.onGround = true;
    game.player.facing = 1;
    game.player.invuln = 0;
    game.player.tileX = col;
    game.player.tileY = row - 1;
  }

  function frameCamera() {
    game.camera.x = Math.max(0, Math.min(game.world.cols * TILE - VIEW.width, game.player.x - VIEW.width / 2));
    game.camera.y = Math.max(0, Math.min(game.world.rows * TILE - VIEW.height, game.player.y - VIEW.height / 2));
  }

  function setHud({ clock, lives, blocks, distance, crystalsHome = 0, toast = '' }) {
    game.clock = clock;
    game.lives = lives;
    game.blocks = blocks;
    game.distance = distance;
    game.crystalsHome = crystalsHome;
    game.integrity = game.world.integrity;
    // same formula the game scores with, so the frozen frame shows real numbers
    game.score = Math.round(
      crystalsHome * TUNING.scorePerCrystal
      + distance * TUNING.scorePerTileDistance
      + blocks * TUNING.scorePerBlockPlaced
      + game.integrity * TUNING.scorePerIntegrity,
    );
    game.toast = toast;
    game.toastMs = toast ? 4000 : 0;
  }

  const builders = {
    title() {
      reset();
      game.state = STATES.TITLE;
    },

    bridge() {
      reset();
      const edge = islandEdge();
      const tip = layBridge(edge, 9, B.CLOUDSTONE);
      standOn(tip.col - 2, tip.row);
      frameCamera();
      game.player.give(B.CLOUDSTONE, 8);
      game.player.give(B.SKYGRASS, 4);
      game.player.give(B.GLOWCRYSTAL, 2);
      game.player.invuln = 0;
      game.hotbar = 1;
      setHud({
        clock: TUNING.clockStartMinutes + 12,
        lives: 3,
        blocks: 9,
        distance: Math.abs(tip.col - game.world.centerCol),
        toast: 'Two Glowcrystals in your pack — get them home',
      });
      game.state = STATES.PLAY;
    },

    crack() {
      reset();
      const edge = islandEdge();
      const tip = layBridge(edge, 12, B.CLOUDSTONE);
      standOn(tip.col - 3, tip.row);
      frameCamera();

      game.world.stress = 84;
      game.world.integrity = 16;
      const crackAt = { col: tip.col, row: tip.row };
      game.world.cracks.push({ col: crackAt.col, row: crackAt.row, t: TUNING.crackMs * 0.92, progress: 0.92 });
      game.world.cracks.push({ col: crackAt.col - 1, row: crackAt.row, t: TUNING.crackMs * 0.6, progress: 0.6 });

      game.player.give(B.CLOUDSTONE, 3);
      game.hotbar = 1;
      setHud({
        clock: TUNING.clockStartMinutes + 19,
        lives: 1,
        blocks: 12,
        distance: Math.abs(tip.col - game.world.centerCol),
        toast: 'The edge is cracking — get back to the island',
      });
      game.state = STATES.PLAY;
    },

    win() {
      reset();
      const edge = islandEdge();
      const tip = layBridge(edge, 5, B.CLOUDSTONE);
      standOn(tip.col - 4, tip.row);
      frameCamera();
      game.world.stress = 38;
      game.world.integrity = 62;

      setHud({
        clock: TUNING.clockStartMinutes + 41,
        lives: 2,
        blocks: 5,
        distance: Math.abs(tip.col - game.world.centerCol),
        crystalsHome: TUNING.goalCrystals,
      });
      game.deathCause = '';
      game.state = STATES.WIN;
    },
  };

  function apply(id) {
    const build = builders[id];
    if (!build) throw new Error(`unknown shot scene: ${id}`);
    build();
    game.renderer.draw(1 / 60);
  }

  function snapshot(id, quality = 0.92) {
    apply(id);
    return canvas.toDataURL('image/jpeg', quality);
  }

  return { scenes: SCENES, apply, restore, snapshot };
}
