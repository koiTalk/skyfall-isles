// Skyfall Isles — keyboard and mouse. Contract (see the header of main.js):
//   createInput(canvas) -> { down(code), hit(code), anyHit(), hold('mine'|'place'),
//     clicked, mouse{x, y}, digit, endFrame() }
// hit()/digit/clicked are true only until the next endFrame(); down()/hold() stay
// true while the key or button is held.

import { VIEW } from './config.js';

const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, left: false, right: false };
  const edge = { digit: 0, clicked: false };

  function point(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width) * VIEW.width;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW.height;
    mouse.x = Math.max(0, Math.min(VIEW.width - 1, x));
    mouse.y = Math.max(0, Math.min(VIEW.height - 1, y));
  }

  function onKeyDown(e) {
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    pressed.add(e.code);
    if (e.code.startsWith('Digit')) {
      const n = Number(e.code.slice(5));
      if (n >= 1 && n <= 6) edge.digit = n;
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onMouseDown(e) {
    e.preventDefault();
    point(e);
    if (e.button === 0) {
      mouse.left = true;
      edge.clicked = true;
    } else if (e.button === 2) {
      mouse.right = true;
    }
    if (canvas.focus) canvas.focus();
  }

  function onMouseUp(e) {
    if (e.button === 0) mouse.left = false;
    else if (e.button === 2) mouse.right = false;
  }

  function releaseAll() {
    held.clear();
    pressed.clear();
    mouse.left = false;
    mouse.right = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseAll);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', point);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mouseup', onMouseUp);

  return {
    mouse,
    get digit() {
      return edge.digit;
    },
    get clicked() {
      return edge.clicked;
    },
    down: (code) => held.has(code),
    hit: (code) => pressed.has(code),
    anyHit: () => pressed.size > 0,
    hold: (kind) => (kind === 'mine' ? mouse.left : mouse.right),
    endFrame() {
      pressed.clear();
      edge.digit = 0;
      edge.clicked = false;
    },
  };
}
