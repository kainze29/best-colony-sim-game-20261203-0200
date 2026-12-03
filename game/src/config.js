// Dusun Harapan: tuning, biaya bangunan, dan nama penduduk.
// Satu tugas: semua angka yang menyeimbangkan permainan tinggal di sini,
// supaya satu file yang diubah kalau laju produksi atau biaya terasa salah.

export const TILE = 34;
export const COLS = 24;
export const ROWS = 18;
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;

// Satu hari permainan = 48 detik waktu nyata pada kecepatan 1x.
export const DAY_SECONDS = 48;
// Jam kerja: 06.00 sampai 18.00; selebihnya penduduk pulang dan tidur.
export const WORK_START = 6 / 24;
export const WORK_END = 18 / 24;

// Target menang: 12 penduduk dan 200 makanan sebelum Hari 30 berakhir.
export const WIN_POP = 12;
export const WIN_FOOD = 200;
export const LAST_DAY = 30;

// Musim berputar tiap 5 hari: Hijau, Hujan, Kemarau, lalu berulang.
export const SEASON_LEN = 5;
export const SEASONS = [
  { id: 'hijau', name: 'Musim Hijau', sky: '#bfe3ff', note: 'Tanah subur, semua normal.' },
  { id: 'hujan', name: 'Musim Hujan', sky: '#a8c8e8', note: 'Air melimpah, ladang +1 makanan.' },
  { id: 'kemarau', name: 'Musim Kemarau', sky: '#ffd9a0', note: 'Air menipis, ladang layu jauh dari sumur.' },
];

export function seasonOf(day) {
  const idx = Math.floor((day - 1) / SEASON_LEN) % SEASONS.length;
  return SEASONS[idx];
}

// Terrain: 0 rumput, 1 hutan, 2 batu, 3 air, 4 subur, 5 jalan tanah.
export const T_GRASS = 0;
export const T_FOREST = 1;
export const T_STONE = 2;
export const T_WATER = 3;
export const T_FERTILE = 4;
export const T_ROAD = 5;

// Nama penduduk, dipakai berurutan saat dusun bertambah penghuni.
export const NAMES = [
  'SARI', 'BUDI', 'DEWI', 'AGUS', 'RINA', 'JOKO',
  'MAYA', 'ANDI', 'PUTRI', 'EKO', 'LESTARI', 'FAJAR',
  'SITI', 'BAMBANG', 'NINA', 'RUDI', 'AYU', 'DEDI',
];
export const SHIRT_COLORS = [
  '#d94f3d', '#3d7dd9', '#3da65a', '#d9a53d', '#8e5fd9', '#d95f8e',
  '#2fa8a0', '#c96a2e', '#5a7d2a', '#7a5a3a', '#4a6fa5', '#a03d6e',
];

// Definisi bangunan. cost: kayu/batu. job: pekerjaan yang dibuka bangunan itu.
// rate: hasil per pekerja per hari. size: petak yang ditempati (lebar x tinggi).
export const BUILDINGS = {
  balai: {
    key: 'balai', name: 'Balai Dusun', short: 'Balai', size: [2, 2],
    cost: { wood: 0, stone: 0 }, job: null, rate: 0,
    color: '#8a5a2e', roof: '#a83226',
    desc: 'Pusat dusun. Membuka Pasar. Tempat hasil dikumpulkan.',
    needs: null,
  },
  rumah: {
    key: 'rumah', name: 'Rumah', short: 'Rumah', size: [1, 1],
    cost: { wood: 8, stone: 0 }, job: null, rate: 0,
    color: '#c9a86a', roof: '#b0442c',
    desc: '+3 tempat tidur. Penduduk baru datang bila ada rumah kosong.',
    needs: null,
  },
  ladang: {
    key: 'ladang', name: 'Ladang', short: 'Ladang', size: [1, 1],
    cost: { wood: 4, stone: 0 }, job: 'petani', rate: 6,
    color: '#7a9a3a', roof: '#6b8a2f',
    desc: 'Petani menanam makanan. Butuh air; layu saat kemarau jauh dari sumur.',
    needs: null,
  },
  pondok: {
    key: 'pondok', name: 'Pondok Kayu', short: 'Pondok', size: [1, 1],
    cost: { wood: 6, stone: 2 }, job: 'penebang', rate: 5,
    color: '#7a5230', roof: '#5a3a20',
    desc: 'Penebang menghasilkan kayu. +1 bila bersebelahan dengan hutan.',
    needs: null,
  },
  tambang: {
    key: 'tambang', name: 'Tambang Batu', short: 'Tambang', size: [1, 1],
    cost: { wood: 6, stone: 4 }, job: 'penambang', rate: 4,
    color: '#8a8a92', roof: '#6a6a72',
    desc: 'Penambang menghasilkan batu. +1 bila bersebelahan dengan batu.',
    needs: null,
  },
  sumur: {
    key: 'sumur', name: 'Sumur', short: 'Sumur', size: [1, 1],
    cost: { wood: 4, stone: 2 }, job: 'penimba', rate: 8,
    color: '#9a8a6a', roof: '#4a7a9a',
    desc: 'Penimba menghasilkan air. Melindungi ladang dan rumah dari kebakaran.',
    needs: null,
  },
  gudang: {
    key: 'gudang', name: 'Gudang', short: 'Gudang', size: [1, 1],
    cost: { wood: 6, stone: 0 }, job: null, rate: 0,
    color: '#a8763e', roof: '#7a4a1e',
    desc: '+150 kapasitas simpan. Produksi berhenti bila gudang penuh.',
    needs: null,
  },
  pasar: {
    key: 'pasar', name: 'Pasar', short: 'Pasar', size: [2, 1],
    cost: { wood: 10, stone: 6 }, job: 'pedagang', rate: 6,
    color: '#b07830', roof: '#d9a53d',
    desc: 'Pedagang menukar 4 kayu + 2 batu menjadi 6 emas per hari. Emasnya bisa dibelanjakan kayu/batu di sini saat krisis.',
    needs: 'balai',
  },
  bengkel: {
    key: 'bengkel', name: 'Bengkel', short: 'Bengkel', size: [1, 1],
    cost: { wood: 8, stone: 6 }, job: null, rate: 0,
    color: '#6a5a4a', roof: '#3a3a3a',
    desc: 'Alat kerja: semua pekerja +25% lebih cepat. Butuh Pondok Kayu.',
    needs: 'pondok',
  },
};

// Urutan tombol build (1-9) di dock bawah.
export const BUILD_ORDER = ['rumah', 'ladang', 'pondok', 'tambang', 'sumur', 'gudang', 'pasar', 'bengkel'];

// Ekonomi awal dan aturan kebutuhan.
export const START_RES = { wood: 20, stone: 10, food: 40, water: 20, gold: 0 };
export const BASE_STORAGE = 100;
export const STORAGE_PER_GUDANG = 150;
export const BASE_BEDS = 4; // Balai menampung 4 penduduk pertama.
export const BEDS_PER_RUMAH = 3;
export const FOOD_PER_COLONIST_DAY = 1;
export const WATER_PER_COLONIST_DAY = 1;
export const NEWCOMER_EVERY_DAYS = 3;
export const NEWCOMER_MIN_FOOD = 30;
export const HUNGER_LIMIT = 3; // hari tanpa makan sebelum penduduk pergi.

// Jadwal event yang sudah bisa dilihat pemain sebelumnya (ramalan).
// day: hari kejadian, warn: berapa hari sebelumnya ramalan muncul.
export const EVENT_SCHEDULE = [
  { day: 6, kind: 'hama', warn: 2, name: 'Hama Ladang', text: 'Hama menyerang ladang! Hasil ladang -50% selama 2 hari.' },
  { day: 9, kind: 'kemarau', warn: 2, name: 'Musim Kemarau', text: 'Kemarau tiba: air menipis, ladang layu jauh dari sumur.' },
  { day: 12, kind: 'pedagang', warn: 1, name: 'Pedagang Keliling', text: 'Pedagang keliling datang! Tukar 10 kayu jadi 15 emas.' },
  { day: 16, kind: 'kebakaran', warn: 2, name: 'Risiko Kebakaran', text: 'Panas terik! Bangunan kayu tanpa sumur di dekatnya bisa terbakar.' },
  { day: 21, kind: 'hama', warn: 2, name: 'Hama Ladang', text: 'Hama menyerang ladang lagi! Hasil ladang -50% selama 2 hari.' },
  { day: 24, kind: 'pedagang', warn: 1, name: 'Pedagang Keliling', text: 'Pedagang keliling kembali! Tukar 8 batu jadi 12 emas.' },
];

export const TRADER_OFFERS = {
  pedagang12: { give: { wood: 10 }, get: { gold: 15 }, label: '10 Kayu -> 15 Emas' },
  pedagang24: { give: { stone: 8 }, get: { gold: 12 }, label: '8 Batu -> 12 Emas' },
};
