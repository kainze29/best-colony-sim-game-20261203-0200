// Dusun Harapan: ekonomi, musim, event, dan pedagang.
// Satu tugas: angka sumber daya naik-turun, siapa makan dan minum apa,
// kapan penduduk baru datang, dan event yang pemain bisa lihat sebelumnya.

import {
  START_RES, BASE_STORAGE, STORAGE_PER_GUDANG, BASE_BEDS, BEDS_PER_RUMAH,
  FOOD_PER_COLONIST_DAY, WATER_PER_COLONIST_DAY, NEWCOMER_EVERY_DAYS,
  NEWCOMER_MIN_FOOD, HUNGER_LIMIT, EVENT_SCHEDULE, TRADER_OFFERS,
  WIN_POP, WIN_FOOD, LAST_DAY, seasonOf,
} from './config.js';
import { countBuildings, yieldBonus } from './buildings.js';
import { NAMES } from './config.js';

export function createEconomy() {
  return {
    res: { ...START_RES },
    day: 1,
    dayT: 6 / 24, // mulai pagi Hari 1
    speed: 1,
    paused: false,
    storageCap: BASE_STORAGE,
    activeEvents: [], // {kind, name, text, daysLeft}
    warned: new Set(), // event yang ramalannya sudah ditampilkan
    trader: null, // {offer, label, daysLeft}
    log: [],
    won: false,
    lost: false,
    loseReason: '',
    newcomerIn: NEWCOMER_EVERY_DAYS,
    hamaDays: 0,
    stats: { produced: 0, consumed: 0, built: 0 },
  };
}

/** Kapasitas simpan dari Gudang yang sudah berdiri. */
export function storageCap(world) {
  return BASE_STORAGE + countBuildings(world, 'gudang') * STORAGE_PER_GUDANG;
}

/** Jumlah tempat tidur: Balai 4 + 3 per Rumah. */
export function bedCount(world) {
  return BASE_BEDS + countBuildings(world, 'rumah') * BEDS_PER_RUMAH;
}

/** Hasil satu siklus kerja (satu kali angkut) dari bangunan itu. */
export function carryOf(economy, world, b) {
  const season = seasonOf(economy.day);
  const bonus = yieldBonus(world, b);
  let rate = 0;
  if (b.key === 'ladang') {
    rate = 6 + bonus;
    if (season.id === 'hujan') rate += 1;
    if (season.id === 'kemarau' && !nearWater(world, b)) rate = Math.max(1, Math.floor(rate / 2));
    if (economy.hamaDays > 0) rate = Math.max(1, Math.floor(rate / 2));
  } else if (b.key === 'pondok') {
    rate = 5 + bonus;
  } else if (b.key === 'tambang') {
    rate = 4 + bonus;
  } else if (b.key === 'sumur') {
    rate = 8;
    if (season.id === 'kemarau') rate = 4;
    if (season.id === 'hujan') rate = 12;
  } else if (b.key === 'pasar') {
    rate = 0; // pasar menukar, bukan memanen: ditangani di deposit
  }
  return { kind: b.key, amount: rate };
}

/** Ladang dekat sumur atau sungai? */
export function nearWater(world, b) {
  for (let bx = b.x - 1; bx <= b.x + b.w; bx += 1) {
    for (let by = b.y - 1; by <= b.y + b.h; by += 1) {
      if (bx >= b.x && bx < b.x + b.w && by >= b.y && by < b.y + b.h) continue;
      if (bx < 0 || by < 0 || bx >= 24 || by >= 18) continue;
      if (world.tiles[by * 24 + bx] === 3) return true;
      const other = world.buildings.find((o) => o.key === 'sumur' && o.done
        && bx >= o.x && bx < o.x + o.w && by >= o.y && by < o.y + o.h);
      if (other) return true;
    }
  }
  return false;
}

/** Berapa detik satu siklus kerja (makin cepat bila ada Bengkel). */
export function workCycleSeconds(economy, world, b) {
  const hasBengkel = countBuildings(world, 'bengkel') > 0;
  const base = b.key === 'pasar' ? 10 : 8;
  return hasBengkel ? base * 0.8 : base;
}

/** Simpan hasil angkutan ke lumbung; tiap barang dibatasi kapasitasnya sendiri. */
export function deposit(economy, world, c, carry) {
  const cap = storageCap(world);
  const res = economy.res;
  const add = (key, amount) => {
    if (key === 'gold') { res.gold += amount; return amount; }
    const room = Math.max(0, cap - res[key]);
    const put = Math.min(amount, room);
    res[key] += put;
    return put;
  };
  if (!carry) return 0;
  if (carry.kind === 'ladang') return add('food', carry.amount);
  if (carry.kind === 'pondok') return add('wood', carry.amount);
  if (carry.kind === 'tambang') return add('stone', carry.amount);
  if (carry.kind === 'sumur') return add('water', carry.amount);
  if (carry.kind === 'pasar') {
    // Pasar menukar 4 kayu + 2 batu menjadi 6 emas.
    if (res.wood >= 4 && res.stone >= 2) {
      res.wood -= 4; res.stone -= 2;
      res.gold += 6;
      economy.stats.produced += 6;
      return 6;
    }
    return 0;
  }
  return 0;
}

/** Catat pesan ke log dusun (maksimal 6, terbaru di atas). */
export function say(economy, text) {
  economy.log.unshift(text);
  if (economy.log.length > 6) economy.log.length = 6;
}

/** Ramalan yang tampil di panel kiri: event 2 hari ke depan + musim berikut. */
export function forecast(economy) {
  const out = [];
  for (const ev of EVENT_SCHEDULE) {
    const diff = ev.day - economy.day;
    if (diff > 0 && diff <= ev.warn) {
      out.push(`Hari ${ev.day}: ${ev.name} datang!`);
    }
  }
  const nextSeasonDay = Math.floor((economy.day - 1) / 5) * 5 + 6;
  const next = seasonOf(nextSeasonDay);
  out.push(`Hari ${nextSeasonDay}: ${next.name} dimulai.`);
  return out;
}

/** Picu event yang jatuh pada hari ini. */
export function triggerDayEvents(economy, world, colonists) {
  const today = EVENT_SCHEDULE.filter((ev) => ev.day === economy.day);
  for (const ev of today) {
    if (ev.kind === 'hama') {
      economy.hamaDays = 2;
      economy.activeEvents.push({ kind: 'hama', name: ev.name, text: ev.text, daysLeft: 2 });
      say(economy, `Hama menyerang ladang! Hasil ladang separuh selama 2 hari.`);
    } else if (ev.kind === 'pedagang') {
      const offerKey = economy.day === 12 ? 'pedagang12' : 'pedagang24';
      economy.trader = { offer: TRADER_OFFERS[offerKey], daysLeft: 1, day: economy.day };
      say(economy, `Pedagang keliling datang: ${TRADER_OFFERS[offerKey].label}.`);
    } else if (ev.kind === 'kebakaran') {
      // Bangunan kayu tanpa sumur dalam radius 3 petak bisa terbakar.
      const wooden = world.buildings.filter((b) => b.done && (b.key === 'rumah' || b.key === 'pondok' || b.key === 'gudang' || b.key === 'pasar'));
      const unprotected = wooden.filter((b) => !world.buildings.some((o) => o.key === 'sumur' && o.done
        && Math.abs(o.x - b.x) <= 3 && Math.abs(o.y - b.y) <= 3));
      if (unprotected.length > 0) {
        const victim = unprotected[0];
        world.buildings = world.buildings.filter((b) => b !== victim);
        for (const c of colonists) {
          if (c.workplace === victim) { c.workplace = null; c.job = null; c.state = 'idle'; }
        }
        say(economy, `Kebakaran! ${victim.name} hangus karena tak ada sumur di dekatnya.`);
        economy.activeEvents.push({ kind: 'kebakaran', name: ev.name, text: `${victim.name} terbakar.`, daysLeft: 1 });
      } else {
        say(economy, `Panas terik berlalu: semua bangunan kayu terlindungi sumur.`);
      }
    } else if (ev.kind === 'kemarau') {
      say(economy, `Musim Kemarau tiba. Air menipis, ladang jauh dari air layu.`);
    }
  }
}

/** Akhir hari: makan/minum, kelaparan, pendatang baru, cek menang/kalah. */
export function endOfDay(economy, world, colonists) {
  const res = economy.res;
  const pop = colonists.length;
  // Makan dan minum.
  const eat = Math.min(res.food, pop * FOOD_PER_COLONIST_DAY);
  const drink = Math.min(res.water, pop * WATER_PER_COLONIST_DAY);
  res.food -= eat;
  res.water -= drink;
  economy.stats.consumed += eat + drink;
  let fedAll = eat >= pop * FOOD_PER_COLONIST_DAY;
  let wateredAll = drink >= pop * WATER_PER_COLONIST_DAY;
  for (const c of colonists) {
    if (!fedAll) c.hunger += 1;
    else c.hunger = 0;
    if (!wateredAll) c.thirst += 1;
    else c.thirst = 0;
  }
  // Yang kelaparan 3 hari berturut-turut pergi dari dusun.
  const leaving = colonists.filter((c) => c.hunger >= HUNGER_LIMIT);
  for (const c of leaving) {
    say(economy, `${c.name} pergi dari dusun karena kelaparan.`);
    const i = colonists.indexOf(c);
    if (i >= 0) colonists.splice(i, 1);
    if (c.workplace) {
      if (c.workplace.worker === c) c.workplace.worker = null;
      if (c.workplace.builder === c) c.workplace.builder = null;
    }
  }
  // Hama berkurang sehari.
  if (economy.hamaDays > 0) economy.hamaDays -= 1;
  economy.activeEvents = economy.activeEvents.filter((e) => {
    e.daysLeft -= 1;
    return e.daysLeft > 0;
  });
  if (economy.trader) {
    economy.trader.daysLeft -= 1;
    if (economy.trader.daysLeft <= 0) {
      say(economy, 'Pedagang keliling pergi tanpa berdagang.');
      economy.trader = null;
    }
  }
  // Pendatang baru: tiap 3 hari bila ada rumah kosong dan makanan cukup.
  economy.newcomerIn -= 1;
  if (economy.newcomerIn <= 0) {
    economy.newcomerIn = NEWCOMER_EVERY_DAYS;
    const beds = bedCount(world);
    if (colonists.length < beds && res.food >= NEWCOMER_MIN_FOOD) {
      const used = new Set(colonists.map((c) => c.name));
      const name = NAMES.find((n) => !used.has(n)) || `WARGA ${colonists.length + 1}`;
      const hall = world.buildings.find((b) => b.key === 'balai');
      say(economy, `${name} datang dan menetap di Dusun Harapan!`);
      // Kembalikan data pendatang; main.js yang membuat objek penduduknya.
      return { newcomer: { name, x: hall ? hall.x + 1 : 12, y: hall ? hall.y + 1 : 9 } };
    }
    if (colonists.length >= beds) say(economy, 'Pendatang menunggu: tidak ada rumah kosong.');
  }
  // Menang / kalah.
  if (colonists.length >= WIN_POP && res.food >= WIN_FOOD) {
    economy.won = true;
  } else if (colonists.length === 0) {
    economy.lost = true;
    economy.loseReason = 'Semua penduduk pergi. Dusun Harapan kosong.';
  } else if (world.buildings.filter((b) => b.done).length === 0) {
    economy.lost = true;
    economy.loseReason = 'Semua bangunan hancur.';
  } else if (economy.day >= LAST_DAY && !economy.won) {
    economy.lost = true;
    economy.loseReason = `Hari ${LAST_DAY} lewat tanpa mencapai target.`;
  }
  return { fedAll, wateredAll, leaving: leaving.length };
}

/** Terima tawaran pedagang: potong barang, tambah emas. */
export function acceptTrade(economy) {
  if (!economy.trader) return 'Tidak ada pedagang.';
  const offer = economy.trader.offer;
  const res = economy.res;
  for (const [k, v] of Object.entries(offer.give)) {
    if (res[k] < v) return 'Barang tidak cukup untuk berdagang.';
  }
  for (const [k, v] of Object.entries(offer.give)) res[k] -= v;
  for (const [k, v] of Object.entries(offer.get)) res[k] += v;
  say(economy, `Berdagang: ${offer.label}. Emas bertambah!`);
  economy.trader = null;
  return null;
}
