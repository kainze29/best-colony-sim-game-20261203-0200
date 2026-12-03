// Dusun Harapan: staging deterministik untuk screenshot (?shot=).
// Satu tugas: susun dusun ke dalam frame yang dibutuhkan tiap screenshot,
// memakai aturan permainan yang sama (bukan gambar tempelan), supaya setiap
// shot adalah keadaan nyata yang bisa dicapai saat bermain.

import { createWorld } from './world.js';
import { placeBuilding } from './buildings.js';
import { createColonist, workSpot } from './colonists.js';
import { createEconomy, say } from './economy.js';

const SHOT_SEEDS = { start: 7, cover: 11, build: 5, event: 3 };

/** Dunia segar dengan sumber daya cukup untuk menata shot. */
function freshState(state, seed, day, dayT) {
  state.world = createWorld(seed);
  state.economy = createEconomy();
  state.economy.day = day;
  state.economy.dayT = dayT;
  state.economy.res = { wood: 90, stone: 60, food: 140, water: 80, gold: 25 };
  state.colonists = [];
  state.nextColonistId = 0;
  state.buildSel = null;
  state.hoverTile = null;
  state.selectedBuilding = null;
  state.selectedColonist = null;
  state.bannerText = null;
  state.paused = true; // shot diam: tidak ada animasi waktu berjalan
  return state;
}

/** Letakkan bangunan jadi (atau setengah jadi) di petak; geser bila terhalang. */
function putBuilding(state, key, x, y, done = true, progress = 1) {
  for (let dy = 0; dy < 4; dy += 1) {
    for (let dx = 0; dx < 4; dx += 1) {
      const r = placeBuilding(state.world, state.economy.res, key, x + dx, y + dy);
      if (r.building) {
        r.building.done = done;
        r.building.progress = progress;
        return r.building;
      }
    }
  }
  return null;
}

/** Tambah penduduk bernama di dekat bangunan, lalu beri pekerjaan. */
function addWorker(state, name, building) {
  const c = createColonist(state.nextColonistId, name, 12, 9);
  state.nextColonistId += 1;
  state.colonists.push(c);
  if (building) {
    building.worker = c;
    c.job = building.key === 'ladang' ? 'petani'
      : building.key === 'pondok' ? 'penebang'
      : building.key === 'tambang' ? 'penambang'
      : building.key === 'sumur' ? 'penimba' : 'pedagang';
    c.workplace = building;
    const spot = workSpot(state.world, building);
    c.x = spot.x + 0.5;
    c.y = spot.y + 0.5;
    c.state = 'work';
    c.workT = 3 + (state.nextColonistId % 4);
  }
  return c;
}

/** Dua penduduk membawa hasil pulang ke Balai (ikon bawaan terlihat). */
function addCarriers(state, hall, specs) {
  const spots = [
    { x: hall.x + 6.5, y: hall.y + 3.5 },
    { x: hall.x - 2.5, y: hall.y + 5.5 },
  ];
  specs.forEach(([name, kind], i) => {
    const c = createColonist(state.nextColonistId, name, 12, 9);
    state.nextColonistId += 1;
    state.colonists.push(c);
    c.carry = { kind, amount: 6 };
    c.state = 'carry';
    c.job = kind === 'ladang' ? 'petani' : 'penebang';
    c.x = spots[i].x;
    c.y = spots[i].y;
  });
}

/** Balai selalu ada di tengah, di petak awal dunia. */
function putHall(state) {
  const { x, y } = state.world.hallAt;
  const hall = putBuilding(state, 'balai', x, y, true, 1);
  return hall;
}

/**
 * Susun scene bernama ke dalam state. Nama shot:
 * start: Hari 1, Balai + 4 penduduk pertama, tanah kosong siap dibangun.
 * cover: Hari 12 Kemarau, 8 penduduk bekerja, dusun lengkap, menu bangun terbuka.
 * build: Hari 4, ghost Pasar + menu bangun terbuka + biaya terlihat.
 * event: Hari 12, Pedagang Keliling datang dengan tawaran tukar.
 */
export function stageShot(state, name, seedOverride) {
  const seed = seedOverride ?? SHOT_SEEDS[name] ?? 1;
  if (name === 'start') {
    freshState(state, seed, 1, 0.32);
    const hall = putHall(state);
    addWorker(state, 'SARI', null);
    addWorker(state, 'BUDI', null);
    addWorker(state, 'DEWI', null);
    addWorker(state, 'AGUS', null);
    // Empat penduduk pertama berdiri menyebar di sekitar Balai, siap bekerja.
    state.colonists.forEach((c, i) => {
      c.x = hall.x - 1 + (i % 2) * 3 + 0.5;
      c.y = hall.y + 2.5 + Math.floor(i / 2) * 1.2;
      c.state = 'idle';
    });
    state.buildSel = 'rumah';
    state.hoverTile = { x: 8, y: 6 };
    state.hoverOk = true;
    say(state.economy, 'Selamat datang di Dusun Harapan! Bangun Rumah pertama untuk penduduk baru.');
    return;
  }

  if (name === 'build') {
    freshState(state, seed, 4, 0.4);
    const hall = putHall(state);
    const rumah = putBuilding(state, 'rumah', 8, 6);
    const ladang = putBuilding(state, 'ladang', 6, 8);
    const pondok = putBuilding(state, 'pondok', 9, 3);
    addWorker(state, 'SARI', ladang);
    addWorker(state, 'BUDI', pondok);
    addWorker(state, 'DEWI', null);
    addWorker(state, 'AGUS', null);
    addWorker(state, 'RINA', null);
    state.colonists[2].x = hall.x + 0.5; state.colonists[2].y = hall.y + 2.5;
    state.colonists[3].x = hall.x + 2.5; state.colonists[3].y = hall.y + 2.5;
    state.colonists[4].x = rumah.x + 0.5; state.colonists[4].y = rumah.y + 1.5;
    state.buildSel = 'pasar';
    state.hoverTile = { x: 13, y: 7 };
    state.hoverOk = true;
    say(state.economy, 'Pasar butuh Balai (sudah ada). Letakkan di petak hijau!');
    return;
  }

  if (name === 'event') {
    freshState(state, seed, 12, 0.5);
    const hall = putHall(state);
    putBuilding(state, 'rumah', 8, 6);
    putBuilding(state, 'rumah', 12, 6);
    const ladang = putBuilding(state, 'ladang', 6, 8);
    const pondok = putBuilding(state, 'pondok', 9, 3);
    const sumur = putBuilding(state, 'sumur', 7, 7);
    const pasar = putBuilding(state, 'pasar', 13, 7);
    addWorker(state, 'SARI', ladang);
    addWorker(state, 'BUDI', pondok);
    addWorker(state, 'DEWI', sumur);
    addWorker(state, 'AGUS', pasar);
    addWorker(state, 'RINA', null);
    addWorker(state, 'JOKO', null);
    state.colonists[4].x = hall.x + 0.5; state.colonists[4].y = hall.y + 2.5;
    state.colonists[5].x = hall.x + 2.5; state.colonists[5].y = hall.y + 2.5;
    state.economy.trader = {
      offer: { give: { wood: 10 }, get: { gold: 15 }, label: '10 Kayu -> 15 Emas' },
      daysLeft: 1, day: 12,
    };
    state.bannerText = { title: 'PEDAGANG KELILING DATANG', sub: 'Tawaran tukar hari ini saja: 10 Kayu menjadi 15 Emas.' };
    say(state.economy, 'Pedagang keliling datang! Tukar 10 kayu jadi 15 emas.');
    return;
  }

  // cover (default): Hari 12, Musim Kemarau, dusun paling lengkap.
  freshState(state, seed, 12, 0.45);
  const hall = putHall(state);
  putBuilding(state, 'rumah', 8, 6);
  putBuilding(state, 'rumah', 12, 6);
  putBuilding(state, 'rumah', 9, 11);
  const ladang1 = putBuilding(state, 'ladang', 6, 8);
  const ladang2 = putBuilding(state, 'ladang', 14, 9);
  const pondok = putBuilding(state, 'pondok', 9, 3);
  const tambang = putBuilding(state, 'tambang', 18, 5);
  const sumur = putBuilding(state, 'sumur', 7, 7);
  const gudang = putBuilding(state, 'gudang', 11, 11);
  const pasar = putBuilding(state, 'pasar', 13, 7);
  // Satu rumah masih dibangun: tukang terlihat bekerja dengan progress bar.
  const rumahBaru = putBuilding(state, 'rumah', 15, 11, false, 0.55);
  addWorker(state, 'SARI', ladang1);
  addWorker(state, 'BUDI', pondok);
  addWorker(state, 'DEWI', ladang2);
  addWorker(state, 'AGUS', tambang);
  addWorker(state, 'RINA', sumur);
  addWorker(state, 'JOKO', pasar);
  addCarriers(state, hall, [['MAYA', 'ladang'], ['ANDI', 'pondok']]);
  if (rumahBaru) {
    const c = createColonist(state.nextColonistId, 'PUTRI', 12, 9);
    state.nextColonistId += 1;
    state.colonists.push(c);
    rumahBaru.builder = c;
    c.job = 'pembangun';
    c.workplace = rumahBaru;
    const spot = workSpot(state.world, rumahBaru);
    c.x = spot.x + 0.5;
    c.y = spot.y + 0.5;
    c.state = 'build';
    c.workT = 2;
  }
  state.economy.res = { wood: 42, stone: 26, food: 118, water: 34, gold: 18 };
  state.buildSel = 'ladang';
  state.hoverTile = { x: 15, y: 8 };
  state.hoverOk = true;
  state.bannerText = { title: 'MUSIM KEMARAU — HARI 12', sub: 'Air menipis! Ladang jauh dari sumur layu. Kebakaran mengancam Hari 16.' };
  say(state.economy, 'Kemarau: air menipis, ladang jauh dari sumur layu.');
  say(state.economy, 'PUTRI membangun Rumah baru di selatan dusun.');
}
