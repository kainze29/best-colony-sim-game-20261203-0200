// Dusun Harapan: mouse dan keyboard.
// Satu tugas: terjemahkan klik dan tombol menjadi aksi permainan —
// pilih bangunan, letakkan, klik penduduk, jeda, dan kecepatan waktu.

import { TILE, COLS, ROWS, BUILD_ORDER } from './config.js';
import { buildingAt } from './world.js';

/** Pasang semua listener pada canvas dan dokumen. */
export function attachInput(state, canvas, actions) {
  const toTile = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((ev.clientX - rect.left) / rect.width * COLS);
    const y = Math.floor((ev.clientY - rect.top) / rect.height * ROWS);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { x, y };
  };

  canvas.addEventListener('mousemove', (ev) => {
    state.hoverTile = toTile(ev);
    state.hoverOk = state.hoverTile ? actions.canPlace(state.hoverTile) : false;
  });
  canvas.addEventListener('mouseleave', () => {
    state.hoverTile = null;
  });
  canvas.addEventListener('click', (ev) => {
    const tile = toTile(ev);
    if (!tile) return;
    // Klik penduduk dulu (jarak setengah petak dari pusat penduduk).
    const clicked = state.colonists.find((c) => Math.hypot(c.x - (tile.x + 0.5), c.y - (tile.y + 0.5)) < 0.6);
    if (clicked && !state.buildSel) {
      actions.selectColonist(clicked);
      return;
    }
    const b = buildingAt(state.world, tile.x, tile.y);
    if (state.buildSel) {
      actions.placeAt(tile.x, tile.y);
      return;
    }
    if (b) {
      actions.selectBuilding(b);
      return;
    }
    actions.selectNothing();
  });
  canvas.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    actions.cancelBuild();
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    const k = ev.key.toLowerCase();
    if (k === ' ') {
      ev.preventDefault();
      actions.togglePause();
    } else if (k === 'escape') {
      actions.cancelBuild();
    } else if (k === '+' || k === '=') {
      actions.speedUp();
    } else if (k === '-' || k === '_') {
      actions.speedDown();
    } else if (k === 'm') {
      actions.toggleMute();
    } else if (k >= '1' && k <= '9') {
      const idx = Number(k) - 1;
      if (idx < BUILD_ORDER.length) actions.selectBuild(BUILD_ORDER[idx]);
    } else if (k === 'b') {
      actions.toggleBuildMenu();
    }
  });
}
