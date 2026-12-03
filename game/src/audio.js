// Dusun Harapan: suara sintesis WebAudio, tanpa file audio.
// Satu tugas: bunyi tebang, bangun, koin, alarm, dan klik — semua dibuat
// dari osilator, supaya game tetap tanpa network dan tanpa aset audio.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Buat AudioContext saat gestur pertama (browser melarang sebelum itu). */
  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  /** Satu nada pendek: frekuensi, durasi, jenis gelombang, volume. */
  tone(freq, dur, type, vol, when = 0) {
    if (this.muted || !this.ensure()) return;
    // Sebelum gestur pengguna, konteks ditahan browser: diam saja, jangan
    // spam peringatan autoplay di console.
    if (this.ctx.state !== 'running') return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio gagal (headless): game tetap jalan tanpa suara.
    }
  }

  /** Derau pendek untuk tebang / tambang: buffer noise + filter. */
  noise(dur, vol) {
    if (this.muted || !this.ensure()) return;
    if (this.ctx.state !== 'running') return;
    try {
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const gain = this.ctx.createGain();
      gain.gain.value = vol;
      src.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
    } catch {
      // abaikan
    }
  }

  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'chop': this.noise(0.12, 0.25); break;
      case 'build': this.tone(140, 0.15, 'triangle', 0.3); this.tone(90, 0.2, 'sine', 0.25, 0.08); break;
      case 'coin': this.tone(880, 0.1, 'sine', 0.25); this.tone(1320, 0.18, 'sine', 0.25, 0.09); break;
      case 'place': this.tone(520, 0.08, 'square', 0.12); break;
      case 'error': this.tone(180, 0.18, 'sawtooth', 0.15); break;
      case 'alarm': this.tone(660, 0.15, 'sawtooth', 0.2); this.tone(440, 0.15, 'sawtooth', 0.2, 0.18); break;
      case 'arrive': this.tone(523, 0.12, 'sine', 0.2); this.tone(659, 0.12, 'sine', 0.2, 0.12); this.tone(784, 0.2, 'sine', 0.2, 0.24); break;
      case 'click': this.tone(700, 0.05, 'square', 0.08); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.25, i * 0.15)); break;
      case 'lose': [400, 350, 300, 220].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.22, i * 0.18)); break;
      default: break;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
