// Dusun Harapan: RNG seeded deterministik (mulberry32).
// Satu tugas: semua keacakan permainan berasal dari sini, supaya ?shot=
// dan ?selftest=1 bisa mengulang dunia yang sama persis dari satu seed.

/** RNG mulberry32: cepat, kecil, dan stabil antar browser. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ubah string menjadi seed angka 32-bit. */
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Ambil bilangan bulat [min, max] dari rng. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Ambil satu elemen acak dari array. */
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

/** Peluang p (0..1) terpenuhi atau tidak. */
export function chance(rng, p) {
  return rng() < p;
}
