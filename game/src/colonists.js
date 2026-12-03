// Dusun Harapan: penduduk, pekerjaan, dan kebutuhan mereka.
// Satu tugas: penduduk bernama yang berjalan ke tempat kerja, membangun,
// memanen dengan bobot, membawa hasil pulang, lalu pulang tidur di malam hari.

import { COLS, ROWS, WORK_START, WORK_END, SHIRT_COLORS } from './config.js';
import { walkable } from './world.js';
import { buildTimeSeconds, defOf } from './buildings.js';

// Keadaan penduduk: idle, toWork, work, carry, toHome, sleep, build, toBuild.
export function createColonist(id, name, x, y) {
  return {
    id, name, x, y, // posisi dalam petak (pecahan, untuk jalan mulus)
    tx: x, ty: y, // petak tujuan
    path: [], // antrean petak dari BFS
    state: 'idle', job: null, workplace: null, home: null,
    carry: null, // 'food' | 'wood' | 'stone' | 'water' | 'gold'
    workT: 0, // detik kerja yang sudah terkumpul di siklus ini
    hunger: 0, // hari berturut-turut tanpa makan
    thirst: 0,
    speed: 2.6, // petak per detik
    shirt: SHIRT_COLORS[id % SHIRT_COLORS.length],
    log: '',
  };
}

/** Petak jalan di depan bangunan (pintu): penduduk bekerja dari sini. */
export function workSpot(world, b) {
  const spots = [
    { x: b.x + Math.floor(b.w / 2), y: b.y + b.h },
    { x: b.x + b.w, y: b.y + Math.floor(b.h / 2) },
    { x: b.x + Math.floor(b.w / 2), y: b.y - 1 },
    { x: b.x - 1, y: b.y + Math.floor(b.h / 2) },
  ];
  for (const s of spots) {
    if (s.x >= 0 && s.y >= 0 && s.x < COLS && s.y < ROWS && walkable(world, s.x, s.y)) return s;
  }
  return { x: b.x, y: b.y };
}

/** BFS: jalur petak dari (sx, sy) ke (tx, ty), menghindari air dan bangunan. */
export function findPath(world, sx, sy, tx, ty) {
  sx = Math.floor(sx); sy = Math.floor(sy);
  tx = Math.floor(tx); ty = Math.floor(ty);
  if (sx === tx && sy === ty) return [];
  const key = (x, y) => y * COLS + x;
  const prev = new Map();
  const seen = new Set([key(sx, sy)]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      const path = [];
      let k = key(tx, ty);
      let node = { x: tx, y: ty };
      while (!(node.x === sx && node.y === sy)) {
        path.unshift(node);
        node = prev.get(k);
        k = key(node.x, node.y);
      }
      return path;
    }
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + d[0];
      const ny = cur.y + d[1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (seen.has(key(nx, ny))) continue;
      // Petak tujuan boleh ditempati bangunan (titik kerja di depannya sudah
      // dipilih walkable, tapi izinkan juga sebagai tujuan akhir).
      if (!walkable(world, nx, ny) && !(nx === tx && ny === ty)) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null; // tidak ada jalan
}

/** Perintahkan penduduk berjalan ke petak tujuan. */
export function walkTo(world, c, tx, ty) {
  const path = findPath(world, c.x, c.y, tx, ty);
  if (path === null) return false;
  c.path = path;
  c.tx = tx; c.ty = ty;
  return true;
}

/** Maju selangkah di sepanjang path; true bila sudah sampai. */
export function stepAlong(c, dt) {
  if (c.path.length === 0) return true;
  const next = c.path[0];
  const cx = next.x + 0.5;
  const cy = next.y + 0.5;
  const dx = cx - c.x;
  const dy = cy - c.y;
  const dist = Math.hypot(dx, dy);
  const move = c.speed * dt;
  if (dist <= move) {
    c.x = cx; c.y = cy;
    c.path.shift();
    return c.path.length === 0;
  }
  c.x += (dx / dist) * move;
  c.y += (dy / dist) * move;
  return false;
}

/** Cari rumah (atau Balai) terdekat sebagai tempat tidur penduduk. */
export function findHome(world, c) {
  let best = null;
  let bestD = Infinity;
  for (const b of world.buildings) {
    if (!b.done) continue;
    if (b.key !== 'rumah' && b.key !== 'balai') continue;
    const d = Math.hypot(b.x + b.w / 2 - c.x, b.y + b.h / 2 - c.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}

/** Bangunan produksi yang butuh pekerja dan belum punya pekerja. */
export function openWorkplace(world) {
  for (const b of world.buildings) {
    if (!b.done) continue;
    if (b.key === 'ladang' || b.key === 'pondok' || b.key === 'tambang' || b.key === 'sumur' || b.key === 'pasar') {
      if (!b.worker) return b;
    }
  }
  return null;
}

/** Tetapkan pekerjaan ke penduduk: cari tempat kerja kosong, atau jadi pembangun. */
export function assignWork(world, c) {
  const site = world.buildings.find((b) => !b.done);
  if (site && !site.builder) {
    site.builder = c;
    c.job = 'pembangun';
    c.workplace = site;
    return;
  }
  const place = openWorkplace(world);
  if (place) {
    place.worker = c;
    c.job = place.key === 'ladang' ? 'petani'
      : place.key === 'pondok' ? 'penebang'
      : place.key === 'tambang' ? 'penambang'
      : place.key === 'sumur' ? 'penimba' : 'pedagang';
    c.workplace = place;
    return;
  }
  c.job = 'penganggur';
  c.workplace = null;
}

/** Lepaskan penduduk dari pekerjaannya (bangunan hancur / selesai dibangun). */
export function releaseWork(c) {
  if (c.workplace) {
    if (c.workplace.worker === c) c.workplace.worker = null;
    if (c.workplace.builder === c) c.workplace.builder = null;
  }
  c.workplace = null;
  c.job = null;
  c.state = 'idle';
  c.carry = null;
  c.workT = 0;
}

/** Apakah sekarang jam kerja (siang) menurut jam permainan 0..1. */
export function isWorkHour(dayT) {
  return dayT >= WORK_START && dayT < WORK_END;
}

/** Satu langkah AI penduduk. Mengembalikan kejadian yang layak dicatat log. */
export function updateColonist(world, c, dt, dayT, events) {
  const working = isWorkHour(dayT);
  if (c.state === 'sleep') {
    if (working) {
      c.state = 'idle';
      return null;
    }
    return null;
  }
  if (!working) {
    // Malam: pulang ke rumah, lalu tidur.
    if (c.state !== 'toHome' && c.state !== 'sleep') {
      const home = findHome(world, c);
      c.home = home;
      if (home) {
        const spot = workSpot(world, home);
        if (walkTo(world, c, spot.x, spot.y)) c.state = 'toHome';
        else c.state = 'sleep';
      } else {
        c.state = 'sleep';
      }
      if (c.carry) { events.deposit(c); c.carry = null; }
    }
    if (c.state === 'toHome' && stepAlong(c, dt)) c.state = 'sleep';
    return null;
  }

  // Siang hari.
  if (c.state === 'idle') {
    if (!c.job || !c.workplace) assignWork(world, c);
    if (c.job === 'penganggur') {
      // Menganggur: berjalan santai ke jalan utama lalu menunggu.
      if (c.path.length === 0 && Math.abs(c.x - 12) + Math.abs(c.y - 9) > 0.5) {
        walkTo(world, c, 12, 9);
        c.state = 'wander';
      }
      return null;
    }
    const spot = workSpot(world, c.workplace);
    if (walkTo(world, c, spot.x, spot.y)) {
      c.state = c.job === 'pembangun' ? 'toBuild' : 'toWork';
    } else {
      c.state = 'idle';
    }
    return null;
  }
  if (c.state === 'wander') {
    stepAlong(c, dt);
    return null;
  }
  if (c.state === 'toWork' || c.state === 'toBuild') {
    if (stepAlong(c, dt)) c.state = c.state === 'toBuild' ? 'build' : 'work';
    return null;
  }
  if (c.state === 'build') {
    const b = c.workplace;
    if (!b || b.done) { releaseWork(c); return 'Bangunan selesai.'; }
    c.workT += dt;
    b.progress += dt / buildTimeSeconds(defOf(b.key));
    if (b.progress >= 1) {
      b.done = true;
      releaseWork(c);
      return `Selesai: ${b.name}.`;
    }
    return null;
  }
  if (c.state === 'work') {
    const b = c.workplace;
    if (!b || !b.done) { releaseWork(c); return null; }
    c.workT += dt;
    const need = events.workCycleSeconds(b);
    if (c.workT >= need) {
      c.workT = 0;
      c.carry = events.carryOf(b);
      // Bawa hasil ke Balai (atau Gudang terdekat), lalu kembali kerja.
      const hall = world.buildings.find((x) => x.key === 'balai' && x.done)
        || world.buildings.find((x) => x.key === 'gudang' && x.done);
      if (hall) {
        const spot = workSpot(world, hall);
        if (walkTo(world, c, spot.x, spot.y)) c.state = 'carry';
        else { events.deposit(c); c.carry = null; }
      } else {
        events.deposit(c);
        c.carry = null;
      }
    }
    return null;
  }
  if (c.state === 'carry') {
    if (stepAlong(c, dt)) {
      events.deposit(c);
      c.carry = null;
      c.state = 'idle';
    }
    return null;
  }
  return null;
}

/** Status singkat untuk panel info dan daftar penduduk. */
export function statusText(c) {
  switch (c.state) {
    case 'sleep': return 'Tidur di rumah';
    case 'toHome': return 'Pulang ke rumah';
    case 'toWork': return `Menuju ${c.workplace ? c.workplace.name : 'tempat kerja'}`;
    case 'work': return `Bekerja: ${c.job}`;
    case 'carry': return `Membawa ${c.carry || 'hasil'}`;
    case 'toBuild': return 'Menuju lokasi bangun';
    case 'build': return 'Membangun...';
    case 'wander': return 'Berjalan santai';
    default: return 'Siap bekerja';
  }
}
