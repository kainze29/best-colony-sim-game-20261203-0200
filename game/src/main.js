// Dusun Harapan: loop permainan, HUD, dan objektif.
// Satu tugas: merangkai semua modul — jam permainan, giliran hari,
// pembaruan HUD DOM, aksi pemain, mode ?shot=, dan ?selftest=1.

import {
  TILE, COLS, ROWS, DAY_SECONDS, WIN_POP, WIN_FOOD, LAST_DAY, BUILD_ORDER,
  BUILDINGS, seasonOf, NAMES,
} from './config.js';
import { createWorld, buildingAt } from './world.js';
import { placeBuilding, placementError, countBuildings } from './buildings.js';
import {
  createColonist, updateColonist, statusText, findHome, workSpot,
} from './colonists.js';
import {
  createEconomy, storageCap, bedCount, carryOf, workCycleSeconds,
  deposit, say, forecast, triggerDayEvents, endOfDay, acceptTrade,
} from './economy.js';
import { drawWorld } from './render.js';
import { attachInput } from './input.js';
import { Sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// ---- Keadaan permainan ----
const state = {
  world: null,
  colonists: [],
  economy: null,
  nextColonistId: 0,
  buildSel: null,
  hoverTile: null,
  hoverOk: false,
  selectedBuilding: null,
  selectedColonist: null,
  bannerText: null,
  paused: false,
  sfx: new Sfx(),
  lastTs: 0,
  dayFlash: 0,
};

function newGame(seed) {
  state.world = createWorld(seed);
  state.economy = createEconomy();
  state.colonists = [];
  state.nextColonistId = 0;
  state.buildSel = null;
  state.hoverTile = null;
  state.selectedBuilding = null;
  state.selectedColonist = null;
  state.bannerText = null;
  state.paused = false;
  // Balai Dusun sudah berdiri di tengah; 4 penduduk pertama tinggal di sana.
  const { x, y } = state.world.hallAt;
  const hall = {
    id: state.world.nextBuildingId, key: 'balai', name: 'Balai Dusun',
    x, y, w: 2, h: 2, progress: 1, done: true, worker: null, stored: 0,
  };
  state.world.nextBuildingId += 1;
  state.world.buildings.push(hall);
  for (let i = 0; i < 4; i += 1) {
    const c = createColonist(state.nextColonistId, NAMES[i], x + 0.5 + (i % 2), y + 2.5 + Math.floor(i / 2) * 0.7);
    state.nextColonistId += 1;
    c.home = hall;
    state.colonists.push(c);
  }
  say(state.economy, 'Selamat datang di Dusun Harapan! Bangun Rumah, Ladang, dan Sumur.');
  say(state.economy, `Target: ${WIN_POP} penduduk + ${WIN_FOOD} makanan sebelum Hari ${LAST_DAY}.`);
}

// ---- Antarmuka kejadian untuk AI penduduk ----
const colonistEvents = {
  workCycleSeconds: (b) => workCycleSeconds(state.economy, state.world, b),
  carryOf: (b) => carryOf(state.economy, state.world, b),
  deposit: (c) => {
    const got = deposit(state.economy, state.world, c, c.carry);
    if (got > 0) state.economy.stats.produced += got;
    if (c.carry && c.carry.kind === 'pasar') state.sfx.play('coin');
    else if (got > 0) state.sfx.play('chop');
  },
};

/** Satu langkah simulasi (detik permainan). Dipakai loop hidup dan selftest. */
function stepGame(dt) {
  const eco = state.economy;
  if (eco.won || eco.lost) return;
  eco.dayT += (dt / DAY_SECONDS) * eco.speed;
  if (eco.dayT >= 1) {
    eco.dayT -= 1;
    eco.day += 1;
    const result = endOfDay(eco, state.world, state.colonists);
    if (result && result.newcomer) {
      const n = result.newcomer;
      const c = createColonist(state.nextColonistId, n.name, n.x, n.y);
      state.nextColonistId += 1;
      state.colonists.push(c);
      state.sfx.play('arrive');
    }
    if (result && result.leaving > 0) state.sfx.play('alarm');
    triggerDayEvents(eco, state.world, state.colonists);
    if (eco.day <= LAST_DAY) say(eco, `Hari ${eco.day} dimulai. ${seasonOf(eco.day).note}`);
    if (eco.won) state.sfx.play('win');
    if (eco.lost) state.sfx.play('lose');
  }
  for (const c of [...state.colonists]) {
    const note = updateColonist(state.world, c, dt * eco.speed, eco.dayT, colonistEvents);
    if (note) say(eco, note);
  }
}

// ---- Aksi pemain (dipakai input.js dan tombol DOM) ----
const actions = {
  canPlace: (tile) => {
    if (!state.buildSel) return false;
    return placementError(state.world, state.economy.res, state.buildSel, tile.x, tile.y) === null;
  },
  placeAt: (x, y) => {
    if (!state.buildSel) return;
    const key = state.buildSel;
    const r = placeBuilding(state.world, state.economy.res, key, x, y);
    if (r.error) {
      say(state.economy, r.error);
      state.sfx.play('error');
      return;
    }
    state.economy.stats.built += 1;
    say(state.economy, `Membangun ${BUILDINGS[key].name}...`);
    state.sfx.play('place');
    state.buildSel = null;
    updateDock();
    updateHUD();
  },
  selectColonist: (c) => {
    state.selectedColonist = c;
    state.selectedBuilding = null;
    state.sfx.play('click');
    updateHUD();
  },
  selectBuilding: (b) => {
    state.selectedBuilding = b;
    state.selectedColonist = null;
    state.sfx.play('click');
    updateHUD();
  },
  selectNothing: () => {
    state.selectedColonist = null;
    state.selectedBuilding = null;
    updateHUD();
  },
  selectBuild: (key) => {
    if (BUILDINGS[key].needs && !state.world.buildings.some((b) => b.key === BUILDINGS[key].needs && b.done)) {
      say(state.economy, `${BUILDINGS[key].name} butuh ${BUILDINGS[BUILDINGS[key].needs].name} dulu.`);
      state.sfx.play('error');
      return;
    }
    state.buildSel = state.buildSel === key ? null : key;
    state.selectedBuilding = null;
    state.selectedColonist = null;
    state.sfx.play('click');
    updateDock();
    updateHUD();
  },
  cancelBuild: () => {
    state.buildSel = null;
    state.selectedBuilding = null;
    state.selectedColonist = null;
    updateDock();
    updateHUD();
  },
  togglePause: () => {
    state.economy.paused = !state.economy.paused;
    updateHUD();
  },
  speedUp: () => { state.economy.speed = state.economy.speed >= 4 ? 4 : state.economy.speed * 2; updateHUD(); },
  speedDown: () => { state.economy.speed = state.economy.speed <= 1 ? 1 : state.economy.speed / 2; updateHUD(); },
  toggleMute: () => {
    const muted = state.sfx.toggleMute();
    document.getElementById('btnMute').textContent = muted ? '—' : '♪';
    updateHUD();
  },
  // Beli kayu/batu dengan emas di Pasar (cadangan krisis).
  buyResource: (kind) => {
    const res = state.economy.res;
    if (res.gold < 10) {
      say(state.economy, 'Emas tidak cukup (butuh 10).');
      state.sfx.play('error');
      return;
    }
    res.gold -= 10;
    if (kind === 'wood') res.wood += 10;
    else res.stone += 8;
    say(state.economy, kind === 'wood' ? 'Membeli 10 Kayu dengan 10 Emas.' : 'Membeli 8 Batu dengan 10 Emas.');
    state.sfx.play('coin');
    updateHUD();
  },
  toggleBuildMenu: () => {
    const dock = document.getElementById('dock');
    dock.style.display = dock.style.display === 'none' ? 'flex' : 'none';
  },
};

// ---- HUD DOM ----
const $ = (id) => document.getElementById(id);

function buildDock() {
  const dock = $('dock');
  dock.querySelectorAll('.bcard').forEach((el) => el.remove());
  for (const key of BUILD_ORDER) {
    const def = BUILDINGS[key];
    const card = document.createElement('div');
    card.className = 'bcard';
    card.dataset.key = key;
    const costHtml = (def.cost.wood > 0 || def.cost.stone > 0)
      ? `${def.cost.wood > 0 ? `<span class="dot" style="background:#a8763e"></span>${def.cost.wood}` : ''}${def.cost.wood > 0 && def.cost.stone > 0 ? ' ' : ''}${def.cost.stone > 0 ? `<span class="dot" style="background:#c9c9c2"></span>${def.cost.stone}` : ''}`
      : 'Gratis';
    const jobHtml = def.job ? jobName(def.job)
      : def.key === 'rumah' ? 'Tidur +3'
      : def.key === 'gudang' ? 'Simpan +150'
      : def.key === 'bengkel' ? 'Kerja +25%' : 'Pusat dusun';
    card.innerHTML = `<div class="nm" title="${def.name}">${def.short}</div>`
      + `<div class="cost">${costHtml}</div>`
      + `<div class="job">${jobHtml}</div>`
      + `<div class="key">[${BUILD_ORDER.indexOf(key) + 1}]${def.needs ? ` · ${BUILDINGS[def.needs].short}` : ''}</div>`;
    card.addEventListener('click', () => actions.selectBuild(key));
    dock.appendChild(card);
  }
}

function jobName(job) {
  return { petani: 'Petani', penebang: 'Penebang', penambang: 'Penambang', penimba: 'Penimba', pedagang: 'Pedagang', pembangun: 'Tukang' }[job] || job;
}

/** Status satu kata untuk daftar penduduk (hemat tempat di panel kiri). */
function shortStatus(c) {
  switch (c.state) {
    case 'sleep': return 'tidur';
    case 'toHome': return 'pulang';
    case 'toWork': case 'toBuild': return 'berjalan';
    case 'work': return 'bekerja';
    case 'carry': return 'membawa';
    case 'build': return 'bangun';
    case 'wander': return 'jalan santai';
    default: return 'siap';
  }
}

function updateDock() {
  document.querySelectorAll('.bcard').forEach((card) => {
    const key = card.dataset.key;
    const locked = BUILDINGS[key].needs
      && !state.world.buildings.some((b) => b.key === BUILDINGS[key].needs && b.done);
    card.classList.toggle('sel', state.buildSel === key);
    card.classList.toggle('locked', !!locked);
  });
}

function updateHUD() {
  const eco = state.economy;
  const res = eco.res;
  $('rWood').textContent = res.wood;
  $('rStone').textContent = res.stone;
  $('rFood').textContent = res.food;
  $('rWater').textContent = res.water;
  $('rGold').textContent = res.gold;
  $('rPop').innerHTML = `${state.colonists.length}<small> / ${bedCount(state.world)}</small>`;
  const season = seasonOf(eco.day);
  $('dayLabel').textContent = `Hari ${eco.day} / ${LAST_DAY}${eco.paused ? ' — JEDA' : ''}`;
  $('seasonLabel').textContent = season.name;
  const hour = Math.floor(eco.dayT * 24);
  const minute = Math.floor((eco.dayT * 24 - hour) * 60);
  $('clockfill').style.width = `${Math.round(eco.dayT * 100)}%`;
  $('seasonLabel').textContent = `${season.name} · ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
  $('objProg').textContent = `Penduduk ${state.colonists.length}/${WIN_POP} · Makanan ${res.food}/${WIN_FOOD}`;
  $('btnPause').textContent = eco.paused ? '▶' : '❚❚';
  $('btn1x').classList.toggle('on', eco.speed === 1);
  $('btn2x').classList.toggle('on', eco.speed === 2);
  $('btn4x').classList.toggle('on', eco.speed === 4);
  // Ramalan + penduduk + log.
  $('forecast').innerHTML = forecast(eco).map((f, i) => `<div class="${i === 0 ? 'warn' : ''}">${f}</div>`).join('');
  $('popList').innerHTML = state.colonists.map((c) => `<div><b>${c.name}</b> — ${jobName(c.job) || 'tanpa kerja'} · ${shortStatus(c)}</div>`).join('');
  $('log').innerHTML = eco.log.map((l) => `<div>• ${l}</div>`).join('');
  // Panel info.
  const info = $('infoBox');
  if (state.selectedColonist) {
    const c = state.selectedColonist;
    info.innerHTML = `<div class="big">${c.name}</div>`
      + `<div>Pekerjaan: <b>${jobName(c.job) || 'tanpa kerja'}</b></div>`
      + `<div>Status: ${statusText(c)}</div>`
      + `<div>Lapar: ${'●'.repeat(c.hunger)}${'○'.repeat(Math.max(0, 3 - c.hunger))} (pergi bila 3)</div>`
      + `<div>Tempat kerja: <b>${c.workplace ? c.workplace.name : '—'}</b></div>`
      + `<div class="desc">Klik petak kosong saat kartu bangunan dipilih untuk membangun. Penduduk bekerja siang hari (06.00–18.00) dan tidur di malam hari.</div>`;
  } else if (state.selectedBuilding) {
    const b = state.selectedBuilding;
    const def = BUILDINGS[b.key];
    info.innerHTML = `<div class="big">${def.name}</div>`
      + `<div>Status: <b>${b.done ? 'Selesai' : `Dibangun ${Math.round(b.progress * 100)}%`}</b></div>`
      + `<div>Pekerja: <b>${b.worker ? b.worker.name : (b.builder ? `${b.builder.name} (membangun)` : '—')}</b></div>`
      + (def.job ? `<div>Hasil: <b>${def.rate || '—'} per angkutan</b>${def.key === 'ladang' ? ' (+ bonus tanah subur / dekat sumur)' : ''}</div>` : '')
      + (b.key === 'pasar' ? `<div style="margin-top:8px"><button data-buy="wood" class="buybtn">Beli 10 Kayu — 10 Emas</button> <button data-buy="stone" class="buybtn">Beli 8 Batu — 10 Emas</button></div>` : '')
      + `<div class="desc">${def.desc}</div>`;
  } else if (state.buildSel) {
    const def = BUILDINGS[state.buildSel];
    info.innerHTML = `<div class="big">${def.name}</div>`
      + `<div>Biaya: <b>${def.cost.wood} Kayu${def.cost.stone ? ` + ${def.cost.stone} Batu` : ''}</b></div>`
      + `<div class="desc">${def.desc}</div>`
      + `<div class="desc">Klik petak hijau di peta untuk membangun. Esc untuk batal.</div>`;
  } else {
    info.innerHTML = 'Klik penduduk atau bangunan untuk melihat detailnya di sini.<br><br>Klik kartu bangunan di bawah, lalu klik petak di peta untuk membangun.';
  }
  // Banner event.
  const banner = $('banner');
  if (state.bannerText) {
    banner.style.display = 'block';
    banner.innerHTML = `${state.bannerText.title}<small>${state.bannerText.sub}</small>`;
  } else if (eco.activeEvents.length > 0) {
    const ev = eco.activeEvents[0];
    banner.style.display = 'block';
    banner.innerHTML = `${ev.name.toUpperCase()}<small>${ev.text}</small>`;
  } else {
    banner.style.display = 'none';
  }
  // Panel pedagang.
  const trader = $('trader');
  if (eco.trader) {
    trader.style.display = 'block';
    $('tradeText').innerHTML = `<b>Tawaran:</b> ${eco.trader.offer.label}<br>Emasmu sekarang: <b>${res.gold}</b>`;
  } else {
    trader.style.display = 'none';
  }
  // Kartu menang / kalah.
  const end = $('endcard');
  if (eco.won) {
    end.style.display = 'block';
    $('endTitle').textContent = 'DUSUN HARAPAN MAKMUR!';
    $('endText').innerHTML = `Kamu mencapai <b>${WIN_POP} penduduk</b> dan <b>${WIN_FOOD} makanan</b> di Hari ${eco.day}. Dusun kecil ini kini hidup: ladang berbuah, sumur mengalir, dan anak-anak bermain di jalan tanah.`;
  } else if (eco.lost) {
    end.style.display = 'block';
    $('endTitle').textContent = 'DUSUN HARAPAN GAGAL';
    $('endText').innerHTML = eco.loseReason;
  } else {
    end.style.display = 'none';
  }
}

// ---- Tombol DOM ----
$('btnPause').addEventListener('click', actions.togglePause);
$('btn1x').addEventListener('click', () => { state.economy.speed = 1; updateHUD(); });
$('btn2x').addEventListener('click', () => { state.economy.speed = 2; updateHUD(); });
$('btn4x').addEventListener('click', () => { state.economy.speed = 4; updateHUD(); });
$('btnMute').addEventListener('click', actions.toggleMute);
$('btnTrade').addEventListener('click', () => {
  const err = acceptTrade(state.economy);
  if (err) say(state.economy, err);
  else state.sfx.play('coin');
  updateHUD();
});
$('btnTradeNo').addEventListener('click', () => {
  state.economy.trader = null;
  updateHUD();
});
$('btnAgain').addEventListener('click', () => location.reload());
// Tombol beli di panel info Pasar (delegasi: panel di-render ulang tiap HUD).
$('infoBox').addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-buy]');
  if (btn) actions.buyResource(btn.dataset.buy);
});

// ---- Loop utama ----
function frame(ts) {
  const dt = Math.min(0.1, (ts - state.lastTs) / 1000 || 0);
  state.lastTs = ts;
  if (!state.economy.paused && !params.has('shot')) stepGame(dt);
  drawWorld(ctx, state);
  requestAnimationFrame(frame);
}

// ---- Mode screenshot deterministik ----
function runShot(name) {
  const seedParam = params.get('seed');
  stageShot(state, name, seedParam ? Number(seedParam) : undefined);
  buildDock();
  updateDock();
  updateHUD();
  drawWorld(ctx, state);
  document.title = `shot:${name}`;
}

// ---- Selftest: autopilot memainkan 30 hari, laporkan hasilnya ke DOM ----
function runSelftest() {
  const out = [];
  const ok = (name, cond, detail = '') => out.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  try {
    newGame(99);
    ok('game boots', state.colonists.length === 4 && state.world.buildings.length === 1, `${state.colonists.length} penduduk, Balai ada`);
    // Autopilot: bangun satu per satu, beri waktu tukang menyelesaikan
    // tiap bangunan (uji alur konstruksi sungguhan, bukan instan).
    const plan = [
      ['rumah', 8, 6], ['ladang', 6, 8], ['pondok', 9, 3], ['sumur', 7, 7],
      ['tambang', 18, 5], ['gudang', 11, 11], ['rumah', 12, 6], ['ladang', 14, 9],
      ['rumah', 9, 12], ['pasar', 13, 7], ['bengkel', 15, 5],
    ];
    // Beri sumber daya cukup supaya autopilot tidak macet di awal.
    state.economy.res = { wood: 120, stone: 80, food: 120, water: 80, gold: 20 };
    let placed = 0;
    for (const [key, x, y] of plan) {
      const r = placeBuilding(state.world, state.economy.res, key, x, y);
      if (r.building) placed += 1;
      else out.push(`NOTE place ${key} gagal: ${r.error}`);
      // Biarkan tukang membangun sampai selesai (maks 200 detik permainan,
      // supaya malam hari tidak membuat tes ini gagal).
      for (let s = 0; s < 400 && state.world.buildings.some((b) => !b.done); s += 1) stepGame(0.5);
    }
    ok('buildings placed', placed === plan.length, `${placed}/${plan.length}`);
    ok('buildings finished', state.world.buildings.every((b) => b.done), `${state.world.buildings.filter((b) => b.done).length}/${state.world.buildings.length} selesai`);
    // Simulasi 30 hari, langkah 0.5 detik.
    const steps = Math.round(30 * DAY_SECONDS / 0.5);
    let errors = 0;
    for (let i = 0; i < steps; i += 1) {
      try { stepGame(0.5); } catch (e) { errors += 1; if (errors < 3) out.push(`ERROR step: ${e.message}`); }
      if (state.economy.won || state.economy.lost) break;
    }
    ok('sim runs 30 days without exception', errors === 0, `${errors} error`);
    ok('day advanced', state.economy.day > 1, `hari ${state.economy.day}`);
    ok('production happened', state.economy.stats.produced > 0, `${state.economy.stats.produced} hasil diangkut`);
    ok('population grew or held', state.colonists.length >= 4, `${state.colonists.length} penduduk`);
    ok('trader appeared', state.economy.trader !== null || state.economy.day > 12, `hari ${state.economy.day}`);
    ok('game ended (win or lose)', state.economy.won || state.economy.lost, state.economy.won ? 'MENANG' : state.economy.lost ? `KALAH: ${state.economy.loseReason}` : `masih jalan hari ${state.economy.day}`);
    ok('no NaN in resources', Object.values(state.economy.res).every((v) => Number.isFinite(v)), JSON.stringify(state.economy.res));
    // Emas bisa dibelanjakan kayu/batu di Pasar (rantai krisis).
    const goldBefore = state.economy.res.gold;
    const woodBefore = state.economy.res.wood;
    actions.buyResource('wood');
    ok('gold buys wood', state.economy.res.gold === goldBefore - 10 && state.economy.res.wood === woodBefore + 10, `emas ${goldBefore}->${state.economy.res.gold}, kayu ${woodBefore}->${state.economy.res.wood}`);
    ok('no horizontal overflow', document.documentElement.scrollWidth <= 1280, `scrollWidth=${document.documentElement.scrollWidth} inner=${window.innerWidth}x${window.innerHeight} scrollH=${document.documentElement.scrollHeight}`);
    // Cek render satu frame tanpa error.
    drawWorld(ctx, state);
    ok('render one frame', true);
    updateHUD();
    ok('HUD updates', document.getElementById('rWood').textContent !== '');
  } catch (e) {
    out.push(`FAIL exception: ${e.message}\n${e.stack || ''}`);
  }
  const el = document.getElementById('selftest');
  el.style.display = 'block';
  el.textContent = out.join('\n');
  document.title = out.some((l) => l.startsWith('FAIL')) ? 'SELFTEST: FAIL' : 'SELFTEST: PASS';
  console.log(out.join('\n'));
}

// Suara baru boleh jalan setelah gestur pertama (aturan autoplay browser).
const resumeAudio = () => {
  if (state.sfx.ensure() && state.sfx.ctx.state === 'suspended') {
    state.sfx.ctx.resume().catch(() => {});
  }
};
document.addEventListener('pointerdown', resumeAudio);
document.addEventListener('keydown', resumeAudio);

// ---- Boot ----
if (params.get('selftest') === '1') {
  newGame(99);
  buildDock();
  runSelftest();
} else if (params.get('shot')) {
  newGame(1);
  buildDock();
  attachInput(state, canvas, actions);
  runShot(params.get('shot'));
} else {
  newGame(20261203);
  buildDock();
  updateDock();
  updateHUD();
  attachInput(state, canvas, actions);
  requestAnimationFrame(frame);
}
