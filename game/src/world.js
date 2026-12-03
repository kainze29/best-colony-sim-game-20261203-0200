// Dusun Harapan: generasi terrain dan penempatan bangunan.
// Satu tugas: bentuk peta (rumput, hutan, batu, sungai, tanah subur, jalan)
// dan aturan mana petak boleh dibangun atau dilewati.

import {
  COLS, ROWS, T_GRASS, T_FOREST, T_STONE, T_WATER, T_FERTILE, T_ROAD,
} from './config.js';
import { mulberry32, randInt } from './random.js';

/** Buat dunia baru dari seed: terrain + daftar bangunan kosong. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(COLS * ROWS).fill(T_GRASS);
  const shade = new Float32Array(COLS * ROWS);
  for (let i = 0; i < shade.length; i += 1) shade[i] = rng();

  const at = (x, y) => tiles[y * COLS + x];
  const set = (x, y, t) => { tiles[y * COLS + x] = t; };
  const inside = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

  // Sungai: mengalir dari tepi atas ke bawah, berliku di sisi kiri peta.
  let rx = 2;
  for (let y = 0; y < ROWS; y += 1) {
    set(rx, y, T_WATER);
    if (rng() < 0.55) set(rx + 1, y, T_WATER);
    if (rng() < 0.45) rx += rng() < 0.5 ? 1 : -1;
    rx = Math.max(1, Math.min(4, rx));
  }
  // Danau kecil di kanan bawah.
  for (let y = ROWS - 4; y < ROWS - 1; y += 1) {
    for (let x = COLS - 5; x < COLS - 2; x += 1) set(x, y, T_WATER);
  }

  // Hutan: tiga rumpun di sisi kanan dan tengah.
  blob(rng, tiles, T_FOREST, 9, 3, 3);
  blob(rng, tiles, T_FOREST, 17, 12, 4);
  blob(rng, tiles, T_FOREST, 13, 3, 3);
  // Batu: dua singkapan di tengah-kanan.
  blob(rng, tiles, T_STONE, 18, 5, 2);
  blob(rng, tiles, T_STONE, 10, 13, 2);
  // Tanah subur: dua petak ladang alami dekat sungai dan tengah.
  blob(rng, tiles, T_FERTILE, 6, 8, 2);
  blob(rng, tiles, T_FERTILE, 14, 9, 2);

  // Jalan tanah: jalur horizontal tengah, dari sungai ke tepi kanan.
  const roadY = 9;
  for (let x = 4; x < COLS; x += 1) {
    if (at(x, roadY) === T_GRASS) set(x, roadY, T_ROAD);
  }
  // Jalan vertikal pendek dari balai ke jalan utama (digambar ulang di render).

  return {
    seed, tiles, shade, buildings: [], nextBuildingId: 1,
    // Petak awal Balai: dekat jalan, tengah peta.
    hallAt: { x: 10, y: 7 },
  };
}

/** Tumbuhkan gumpalan terrain acak di sekitar titik, tanpa menimpa air. */
function blob(rng, tiles, type, cx, cy, radius) {
  for (let i = 0; i < 26; i += 1) {
    const x = cx + randInt(rng, -radius, radius);
    const y = cy + randInt(rng, -radius, radius);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    const idx = y * COLS + x;
    if (tiles[idx] === T_WATER) continue;
    if (Math.abs(x - cx) + Math.abs(y - cy) <= radius + 1) tiles[idx] = type;
  }
}

export function tileAt(world, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return -1;
  return world.tiles[y * COLS + x];
}

export function shadeAt(world, x, y) {
  return world.shade[y * COLS + x];
}

/** Petak bisa dilewati pejalan kaki: bukan air dan bukan bangunan. */
export function walkable(world, x, y) {
  if (tileAt(world, x, y) === T_WATER) return false;
  return !buildingAt(world, x, y);
}

/** Bangunan yang menempati petak (x, y), atau null. */
export function buildingAt(world, x, y) {
  for (const b of world.buildings) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
  }
  return null;
}

/** Apakah petak bersebelahan (4 arah) dengan terrain tertentu. */
export function adjacentTo(world, x, y, w, h, terrain) {
  for (let bx = x - 1; bx <= x + w; bx += 1) {
    for (let by = y - 1; by <= y + h; by += 1) {
      if (bx >= x && bx < x + w && by >= y && by < y + h) continue;
      if (tileAt(world, bx, by) === terrain) return true;
    }
  }
  return false;
}

/** Apakah petak bersebelahan dengan bangunan jenis tertentu. */
export function adjacentBuilding(world, x, y, w, h, key) {
  for (let bx = x - 1; bx <= x + w; bx += 1) {
    for (let by = y - 1; by <= y + h; by += 1) {
      if (bx >= x && bx < x + w && by >= y && by < y + h) continue;
      const b = buildingAt(world, bx, by);
      if (b && b.key === key) return true;
    }
  }
  return false;
}
