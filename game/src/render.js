// Dusun Harapan: menggambar peta, bangunan, dan penduduk ke canvas.
// Satu tugas: semua yang terlihat di atas peta (bukan HUD DOM) digambar di sini.

import { TILE, COLS, ROWS, T_GRASS, T_FOREST, T_STONE, T_WATER, T_FERTILE, T_ROAD, seasonOf } from './config.js';
import { tileAt, shadeAt, buildingAt } from './world.js';
import { defOf } from './buildings.js';
import { statusText } from './colonists.js';

const TILE_COLORS = {
  [T_GRASS]: '#79b34a',
  [T_FOREST]: '#4a7a33',
  [T_STONE]: '#9a9a8a',
  [T_WATER]: '#4a90c9',
  [T_FERTILE]: '#a8894a',
  [T_ROAD]: '#b99a6a',
};

/** Gambar seluruh peta untuk satu frame. */
export function drawWorld(ctx, state) {
  const { world, economy } = state;
  const season = seasonOf(economy.day);
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  drawTerrain(ctx, world, season);
  drawBuildings(ctx, state);
  drawColonists(ctx, state);
  drawGhost(ctx, state);
  drawSelection(ctx, state);
  drawNight(ctx, state);
}

/** Terrain: petak berwarna dengan variasi halus + pohon, batu, air. */
function drawTerrain(ctx, world, season) {
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const t = tileAt(world, x, y);
      const s = shadeAt(world, x, y);
      let base = TILE_COLORS[t];
      // Musim kemarau menguningkan rumput; hujan menggelapkannya.
      if (t === T_GRASS && season.id === 'kemarau') base = '#a8a04a';
      if (t === T_GRASS && season.id === 'hujan') base = '#5f9a3f';
      ctx.fillStyle = shadeColor(base, (s - 0.5) * 14);
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      if (t === T_FOREST) drawTree(ctx, x * TILE + TILE / 2, y * TILE + TILE / 2, s);
      if (t === T_STONE) drawRock(ctx, x * TILE + TILE / 2, y * TILE + TILE / 2, s);
      if (t === T_WATER) drawWater(ctx, x * TILE, y * TILE, s, world);
      if (t === T_FERTILE) drawFurrows(ctx, x * TILE, y * TILE);
      if (t === T_ROAD) {
        ctx.fillStyle = 'rgba(90, 70, 40, 0.35)';
        ctx.fillRect(x * TILE + 4, y * TILE + TILE / 2 - 2, TILE - 8, 4);
      }
    }
  }
  // Garis grid tipis supaya petak terbaca.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x += 1) {
    ctx.moveTo(x * TILE + 0.5, 0);
    ctx.lineTo(x * TILE + 0.5, ROWS * TILE);
  }
  for (let y = 0; y <= ROWS; y += 1) {
    ctx.moveTo(0, y * TILE + 0.5);
    ctx.lineTo(COLS * TILE, y * TILE + 0.5);
  }
  ctx.stroke();
}

function shadeColor(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawTree(ctx, cx, cy, s) {
  ctx.fillStyle = '#6a4a26';
  ctx.fillRect(cx - 2, cy + 2, 4, 8);
  ctx.fillStyle = s > 0.5 ? '#2f5a22' : '#3a6a28';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a8a35';
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 5, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, cx, cy, s) {
  ctx.fillStyle = s > 0.5 ? '#7a7a72' : '#8f8f85';
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy + 6);
  ctx.lineTo(cx - 4, cy - 7);
  ctx.lineTo(cx + 5, cy - 6);
  ctx.lineTo(cx + 9, cy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(cx - 4, cy - 5, 4, 3);
}

function drawWater(ctx, x, y, s, world) {
  // Kilau air: garis terang yang posisinya bergantung pada shade petak.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  const off = Math.floor(s * 10);
  ctx.fillRect(x + 4 + off, y + 8, 14, 2);
  ctx.fillRect(x + 10 - off, y + 20, 12, 2);
}

function drawFurrows(ctx, x, y) {
  ctx.strokeStyle = 'rgba(90, 60, 20, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 1; i <= 3; i += 1) {
    const yy = y + i * 8;
    ctx.moveTo(x + 4, yy);
    ctx.lineTo(x + TILE - 4, yy);
  }
  ctx.stroke();
  // Tunas hijau di atas alur.
  ctx.fillStyle = '#5a8a2a';
  for (let i = 0; i < 5; i += 1) {
    ctx.fillRect(x + 6 + i * 6, y + 6 + (i % 2) * 12, 2, 5);
  }
}

/** Bangunan: bentuk dan warna yang tujuannya terbaca sekilas. */
function drawBuildings(ctx, state) {
  const { world } = state;
  for (const b of world.buildings) {
    const def = defOf(b.key);
    const px = b.x * TILE;
    const py = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    // Bayangan.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(px + 3, py + h - 4, w, 5);
    if (!b.done) {
      // Lokasi konstruksi: perancah + progress bar.
      ctx.fillStyle = '#c9b088';
      ctx.fillRect(px + 3, py + 3, w - 6, h - 6);
      ctx.strokeStyle = '#7a5a30';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, w - 6, h - 6);
      ctx.beginPath();
      ctx.moveTo(px + 3, py + 3);
      ctx.lineTo(px + w - 3, py + h - 3);
      ctx.moveTo(px + w - 3, py + 3);
      ctx.lineTo(px + 3, py + h - 3);
      ctx.stroke();
      drawBar(ctx, px + 2, py - 7, w - 4, 5, b.progress, '#ffd23d');
      return;
    }
    ctx.fillStyle = def.color;
    ctx.fillRect(px + 2, py + 4, w - 4, h - 6);
    // Atap segitiga untuk bangunan beratap; ladang digambar sebagai tanaman.
    if (b.key === 'ladang') {
      drawField(ctx, px, py, w, h, state);
    } else if (b.key === 'sumur') {
      drawWell(ctx, px, py, w, h);
    } else if (b.key === 'tambang') {
      drawMine(ctx, px, py, w, h);
    } else {
      ctx.fillStyle = def.roof;
      ctx.beginPath();
      ctx.moveTo(px, py + 10);
      ctx.lineTo(px + w / 2, py - 2);
      ctx.lineTo(px + w, py + 10);
      ctx.closePath();
      ctx.fill();
      // Pintu + jendela.
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(px + w / 2 - 4, py + h - 12, 8, 10);
      ctx.fillStyle = '#ffe9a0';
      ctx.fillRect(px + 4, py + 12, 6, 6);
      ctx.fillRect(px + w - 10, py + 12, 6, 6);
    }
    if (b.key === 'pasar') drawMarket(ctx, px, py, w, h);
    if (b.key === 'bengkel') drawWorkshop(ctx, px, py, w, h);
    // Tanda pekerja ada (titik hijau) atau lowong (tanda tanya).
    if (b.worker) {
      ctx.fillStyle = '#2fae4a';
      ctx.beginPath();
      ctx.arc(px + w - 6, py + 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Label nama bangunan kecil di bawah atap.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.short.toUpperCase(), px + w / 2, py + h - 1);
  }
}

function drawField(ctx, px, py, w, h, state) {
  const season = seasonOf(state.economy.day);
  const dry = season.id === 'kemarau';
  ctx.fillStyle = dry ? '#b0a04a' : '#6a9a2f';
  ctx.fillRect(px + 2, py + 4, w - 4, h - 6);
  ctx.fillStyle = dry ? '#8a7a30' : '#4a7a1e';
  for (let i = 0; i < 4; i += 1) {
    const x = px + 7 + i * 7;
    ctx.beginPath();
    ctx.arc(x, py + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.economy.hamaDays > 0) {
    // Hama: titik-titik gelap bergerak di ladang.
    ctx.fillStyle = '#2a1a0a';
    for (let i = 0; i < 3; i += 1) {
      ctx.fillRect(px + 6 + i * 9, py + 8 + (i % 2) * 12, 3, 3);
    }
  }
}

function drawWell(ctx, px, py, w, h) {
  ctx.fillStyle = '#7a7a72';
  ctx.beginPath();
  ctx.arc(px + w / 2, py + h / 2 + 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a5a7a';
  ctx.beginPath();
  ctx.arc(px + w / 2, py + h / 2 + 2, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 4);
  ctx.lineTo(px + 4, py + h - 8);
  ctx.moveTo(px + w - 4, py + 4);
  ctx.lineTo(px + w - 4, py + h - 8);
  ctx.stroke();
  ctx.fillStyle = '#a83226';
  ctx.fillRect(px + 2, py, w - 4, 5);
}

function drawMine(ctx, px, py, w, h) {
  ctx.fillStyle = '#5a5a62';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + h - 2);
  ctx.lineTo(px + w / 2, py + 6);
  ctx.lineTo(px + w - 4, py + h - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(px + w / 2, py + h - 6, 5, Math.PI, 0);
  ctx.fill();
}

function drawMarket(ctx, px, py, w, h) {
  // Kanopi pasar bergaris.
  ctx.fillStyle = '#d9a53d';
  ctx.fillRect(px + 2, py + 2, w - 4, 7);
  ctx.fillStyle = '#a83226';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(px + 4 + i * 16, py + 2, 8, 7);
  ctx.fillStyle = '#ffe9a0';
  ctx.fillRect(px + 6, py + 16, 10, 6);
  ctx.fillRect(px + w - 18, py + 16, 10, 6);
}

function drawWorkshop(ctx, px, py, w, h) {
  ctx.fillStyle = '#d9d9d9';
  ctx.fillRect(px + w / 2 - 7, py + 8, 14, 3);
  ctx.fillRect(px + w / 2 - 2, py + 4, 4, 12);
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath();
  ctx.arc(px + w - 8, py + 8, 3, 0, Math.PI * 2);
  ctx.fill();
}

/** Penduduk: sosok kecil + nama + ikon bawaan + bar kerja. */
function drawColonists(ctx, state) {
  const { colonists } = state;
  ctx.textAlign = 'center';
  for (const c of colonists) {
    const px = c.x * TILE;
    const py = c.y * TILE;
    // Bayangan.
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(px, py + 9, 7, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Badan (baju warna penduduk) + kepala.
    const bob = c.state === 'work' || c.state === 'build'
      ? Math.sin(performance.now() / 180 + c.id) * 1.5 : 0;
    ctx.fillStyle = c.shirt;
    ctx.fillRect(px - 5, py - 2 + bob, 10, 9);
    ctx.fillStyle = '#f2c89a';
    ctx.beginPath();
    ctx.arc(px, py - 6 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1a0a';
    ctx.beginPath();
    ctx.arc(px, py - 8 + bob, 5, Math.PI, 0);
    ctx.fill();
    // Ikon bawaan di atas kepala.
    if (c.carry) {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      const label = carryIcon(c.carry);
      ctx.strokeText(label, px, py - 24);
      ctx.fillText(label, px, py - 24);
    }
    // Nama penduduk, selalu terbaca.
    ctx.font = 'bold 10px sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(c.name, px, py - 13);
    ctx.fillStyle = c.state === 'sleep' ? '#9ab' : '#fff';
    ctx.fillText(c.name, px, py - 13);
    // Bar kerja saat membangun / bekerja.
    if ((c.state === 'work' || c.state === 'build') && c.workplace) {
      const need = c.state === 'build' ? 1 : 8;
      const frac = c.state === 'build' ? c.workplace.progress : Math.min(1, c.workT / need);
      drawBar(ctx, px - 10, py + 11, 20, 4, frac, '#ffd23d');
    }
    // Tanda tidur.
    if (c.state === 'sleep') {
      ctx.font = 'bold 10px sans-serif';
      ctx.fillStyle = '#cfe8ff';
      ctx.fillText('z z', px + 10, py - 12);
    }
  }
}

function carryIcon(carry) {
  if (typeof carry === 'string') {
    return { food: 'MAKAN', wood: 'KAYU', stone: 'BATU', water: 'AIR', gold: 'EMAS' }[carry] || 'HASIL';
  }
  return { ladang: 'GANDUM', pondok: 'KAYU', tambang: 'BATU', sumur: 'AIR', pasar: 'EMAS' }[carry.kind] || 'HASIL';
}

/** Ghost bangunan yang dipilih, hijau bila boleh, merah bila tidak. */
function drawGhost(ctx, state) {
  if (!state.buildSel || !state.hoverTile) return;
  const def = defOf(state.buildSel);
  const { x, y } = state.hoverTile;
  const ok = state.hoverOk;
  ctx.fillStyle = ok ? 'rgba(60, 200, 90, 0.45)' : 'rgba(220, 60, 40, 0.45)';
  ctx.fillRect(x * TILE + 1, y * TILE + 1, def.size[0] * TILE - 2, def.size[1] * TILE - 2);
  ctx.strokeStyle = ok ? '#2fae4a' : '#d93a2a';
  ctx.lineWidth = 2;
  ctx.strokeRect(x * TILE + 1, y * TILE + 1, def.size[0] * TILE - 2, def.size[1] * TILE - 2);
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = ok ? '#1a6a2a' : '#8a1a0a';
  ctx.fillText(def.name.toUpperCase(), (x + def.size[0] / 2) * TILE, y * TILE - 4);
}

/** Sorotan petak / bangunan yang dipilih. */
function drawSelection(ctx, state) {
  if (state.selectedBuilding) {
    const b = state.selectedBuilding;
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 3;
    ctx.strokeRect(b.x * TILE - 2, b.y * TILE - 2, b.w * TILE + 4, b.h * TILE + 4);
  }
  if (state.selectedColonist) {
    const c = state.selectedColonist;
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x * TILE, c.y * TILE, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.hoverTile && !state.buildSel) {
    const { x, y } = state.hoverTile;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
  }
}

/** Gelap malam: layar membiru saat penduduk tidur. */
function drawNight(ctx, state) {
  const t = state.economy.dayT;
  // 0 = tengah malam, 1 = tengah hari.
  const daylight = Math.max(0, Math.sin((t - 0.25) * Math.PI * 2) * 0.5 + 0.5);
  const dark = Math.max(0, 0.32 - daylight * 0.32);
  if (dark > 0.01) {
    ctx.fillStyle = `rgba(10, 20, 60, ${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  }
}

function drawBar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * Math.min(1, frac)), h);
}

/** Teks status penduduk untuk panel info (dipakai main.js). */
export function colonistStatus(c) {
  return statusText(c);
}
