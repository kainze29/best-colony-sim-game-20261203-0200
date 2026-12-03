// Dusun Harapan: definisi bangunan dan rantai produksi.
// Satu tugas: apa yang bisa dibangun, berapa biayanya, apa syaratnya,
// dan berapa lama sebuah bangunan berdiri sebelum bisa dipakai.

import { BUILDINGS, T_WATER, T_FOREST, T_STONE, T_FERTILE } from './config.js';
import { buildingAt, tileAt, adjacentTo, adjacentBuilding } from './world.js';

export function defOf(key) {
  return BUILDINGS[key];
}

export function hasBuilding(world, key) {
  return world.buildings.some((b) => b.key === key && b.done);
}

export function countBuildings(world, key) {
  return world.buildings.filter((b) => b.key === key && b.done).length;
}

/** Alasan bangunan tidak bisa diletakkan di petak itu, atau null bila boleh. */
export function placementError(world, res, key, x, y) {
  const def = BUILDINGS[key];
  if (!def) return 'Bangunan tidak dikenal.';
  if (def.needs && !hasBuilding(world, def.needs)) {
    return `Butuh ${BUILDINGS[def.needs].name} dulu.`;
  }
  for (let bx = x; bx < x + def.size[0]; bx += 1) {
    for (let by = y; by < y + def.size[1]; by += 1) {
      if (bx < 0 || by < 0 || bx >= 24 || by >= 18) return 'Di luar peta.';
      const t = tileAt(world, bx, by);
      if (t === T_WATER) return 'Tidak bisa dibangun di atas air.';
      if (buildingAt(world, bx, by)) return 'Petak sudah terisi bangunan.';
    }
  }
  if (res.wood < def.cost.wood) return `Butuh ${def.cost.wood} kayu (punya ${res.wood}).`;
  if (res.stone < def.cost.stone) return `Butuh ${def.cost.stone} batu (punya ${res.stone}).`;
  return null;
}

/** Letakkan bangunan (masih konstruksi): potong biaya, kembalikan objeknya. */
export function placeBuilding(world, res, key, x, y) {
  const err = placementError(world, res, key, x, y);
  if (err) return { error: err };
  const def = BUILDINGS[key];
  res.wood -= def.cost.wood;
  res.stone -= def.cost.stone;
  const b = {
    id: world.nextBuildingId,
    key, name: def.name, x, y, w: def.size[0], h: def.size[1],
    progress: 0, done: false, worker: null, stored: 0,
  };
  world.nextBuildingId += 1;
  world.buildings.push(b);
  return { building: b };
}

/** Bonus hasil per pekerja, dari terrain di sekitar bangunan. */
export function yieldBonus(world, b) {
  const def = BUILDINGS[b.key];
  let bonus = 0;
  if (b.key === 'pondok' && adjacentTo(world, b.x, b.y, b.w, b.h, T_FOREST)) bonus += 1;
  if (b.key === 'tambang' && adjacentTo(world, b.x, b.y, b.w, b.h, T_STONE)) bonus += 1;
  if (b.key === 'ladang') {
    let fertile = 0;
    for (let bx = b.x; bx < b.x + b.w; bx += 1) {
      for (let by = b.y; by < b.y + b.h; by += 1) {
        if (tileAt(world, bx, by) === T_FERTILE) fertile += 1;
      }
    }
    if (fertile > 0) bonus += 1;
    if (adjacentBuilding(world, b.x, b.y, b.w, b.h, 'sumur')) bonus += 1;
    if (adjacentTo(world, b.x, b.y, b.w, b.h, T_WATER)) bonus += 1;
  }
  return bonus;
}

/** Lama konstruksi dalam detik permainan (makin besar makin lama). */
export function buildTimeSeconds(def) {
  return 6 + def.cost.wood + def.cost.stone;
}
