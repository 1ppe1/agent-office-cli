// 部屋の間取りと家具。端末の大きさに合わせて机の数が変わる。
import { Canvas, mix } from './canvas.js';

const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const BOOKS = [0xe4572e, 0xf3b33d, 0x3f88c5, 0x7fb069, 0xf4e8c9, 0x9b5078];
const CODE = [0x6fd38a, 0x5cc8f2, 0xf2c14e, 0xb79cf5, 0xe6e9f2];
const TIMES = {
  day:   { sky: 0x9fdcf5, cloud: 0xffffff, tint: 0xffffff, k: 0 },
  dusk:  { sky: 0xf59b62, cloud: 0xffd9a0, tint: 0x8a3b3f, k: 0.16 },
  night: { sky: 0x18224d, cloud: 0xf5efc4, tint: 0x141a45, k: 0.36 },
};
export const timeOfDay = (h = new Date().getHours()) => (h >= 6 && h < 16 ? 'day' : h >= 16 && h < 19 ? 'dusk' : 'night');
export const MIN = { w: 60, h: 44 };
const WALL = 17, PX = 17, PY = 18, LOUNGE = 18;

export class Office {
  constructor(w, h, time) {
    Object.assign(this, { w, h, T: TIMES[time] });
    const cols = Math.floor((w - LOUNGE) / PX), rows = Math.floor((h - 26) / PY);
    const py = Math.min(22, Math.floor((h - 26) / rows)); // 余った高さは机の間隔に回す
    this.aisle = cols * PX + 1; // 机の島とラウンジの間の通路
    this.top = 29; // 壁ぎわに立つ時の足元
    this.desks = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) this.desks.push({ x: 1 + c * PX, y: 38 + r * py, n: this.desks.length });
    const sw = Math.min(26, Math.round(w * 0.25)), bw = Math.min(30, Math.round(w * 0.23)), racks = Math.min(6, Math.floor(w * 0.27 / 7));
    this.shelf = { x: 2, w: sw }; this.racks = { x: w - racks * 7 - 2, n: racks };
    const mid = Math.round((this.shelf.x + sw + this.racks.x) / 2); this.board = { x: mid - (bw >> 1), w: bw };
    const spread = (x, len, n) => Array.from({ length: n }, (_, i) => ({ x: Math.round(x + len * (i + 0.5) / n), y: this.top, face: 'back' }));
    const per = len => Math.max(1, Math.floor(len / 10));
    const lx = this.lx = w - LOUNGE + 1, ly = this.ly = 32;
    this.slots = {
      desk: this.desks.map(d => ({ x: d.x + 5, y: d.y + 2, face: 'front', sit: true })),
      library: spread(this.shelf.x, sw, per(sw)), board: spread(this.board.x, bw, per(bw)), server: spread(this.racks.x, racks * 7, per(racks * 7)),
      lounge: [{ x: lx + 5, y: ly + 9, face: 'front', sit: true }, { x: lx + 12, y: ly + 9, face: 'front', sit: true }],
    };
    for (let y = ly + 29; y < h - 2; y += 15) for (const x of [lx + 4, lx + 13]) this.slots.lounge.push({ x, y, face: 'front' });
    this.door = { x: this.aisle, y: h + 12 };
    this.bg = this.#paint();
  }

  #paint() {
    const { w, h, T } = this, c = new Canvas(w, h);
    // 床と壁
    const wood = [0xd9a66f, 0xd29d66, 0xdeae79, 0xcf9860];
    for (let y = WALL; y < h; y++) for (let x = 0; x < w; x++) {
      const row = (y - WALL) >> 2, seam = (y - WALL) % 4 === 3;
      c.dot(x, y, mix(wood[Math.floor(hash(row * 9 + Math.floor((x + row * 7) / 15)) * 4)], 0x7a4a2c, seam ? 0.16 : 0));
    }
    c.rect(0, 0, w, WALL, 0x2f7f7a); c.rect(0, 0, w, 1, 0x1f5a59); c.rect(0, WALL - 2, w, 2, 0xf0e4cc); c.shade(0, WALL, w, 2, 0x3a1f1a, 0.28);
    // 窓は空いた壁にだけ付ける
    const gaps = [[this.shelf.x + this.shelf.w, this.board.x], [this.board.x + this.board.w, this.racks.x]];
    for (const [a, b] of gaps) for (let n = Math.floor((b - a) / 11), i = 0; i < n; i++) {
      const x = Math.round(a + (b - a) * (i + 0.5) / n) - 4;
      c.rect(x, 3, 9, 10, 0xf0e4cc); c.rect(x + 1, 4, 7, 8, T.sky); c.rect(x + 1, 6, 2, 1, T.cloud); c.rect(x + 5, 5, 2, 1, T.cloud); c.rect(x + 4, 4, 1, 8, 0xf0e4cc);
    }
    // 本棚
    const s = this.shelf; c.rect(s.x, 1, s.w, 18, 0x6b3f2a);
    for (let r = 0; r < 3; r++) {
      c.rect(s.x + 1, 2 + r * 5, s.w - 2, 4, 0x3f2419);
      for (let i = 0; i < s.w - 2; i++) { const v = hash(r * 41 + i * 3); if (v > 0.12) c.rect(s.x + 1 + i, 2 + r * 5 + (v < 0.45 ? 1 : 0), 1, v < 0.45 ? 3 : 4, BOOKS[Math.floor(hash(r * 7 + i * 5) * 6)]); }
    }
    // ホワイトボード
    const b = this.board; c.rect(b.x, 2, b.w, 12, 0x9ba4ad); c.rect(b.x + 1, 3, b.w - 2, 10, 0xfafaf4);
    c.rect(b.x + 3, 5, 5, 3, 0x3f88c5); c.rect(b.x + 8, 6, 3, 1, 0x555566); c.rect(b.x + 11, 5, 4, 3, 0xe4572e); c.rect(b.x + 12, 8, 1, 2, 0x555566); c.rect(b.x + 11, 10, 4, 2, 0x4fa36b);
    c.rect(b.x + 3, 10, 6, 1, 0xa0a4b8); for (let x = b.x + 17, i = 0; x < b.x + b.w - 3 && i < 4; i++) c.rect(x, 4 + i * 2, Math.min(b.x + b.w - 2 - x, 3 + Math.floor(hash(i) * 5)), 1, 0xa0a4b8);
    // サーバーラック
    for (let i = 0; i < this.racks.n; i++) { const x = this.racks.x + i * 7; c.rect(x, 2, 6, 17, 0x242a3a); c.rect(x, 2, 6, 1, 0x46506a); for (let u = 0; u < 5; u++) c.rect(x + 1, 4 + u * 3, 4, 2, 0x39435c); }
    // ラウンジ
    const { lx, ly } = this, lh = h - ly - 1;
    c.rect(lx, ly, LOUNGE - 2, lh, 0xc8553d); c.rect(lx + 1, ly + 1, LOUNGE - 4, lh - 2, 0xecd0a4); c.shade(lx + 2, ly + 2, LOUNGE - 6, lh - 4, 0xc8553d, 0.12);
    if (lh > 24) { c.rect(lx + 4, ly + 14, 9, 2, 0xa86f45); c.rect(lx + 4, ly + 16, 9, 1, 0x7a4a2c); c.rect(lx + 5, ly + 17, 1, 2, 0x5b3521); c.rect(lx + 11, ly + 17, 1, 2, 0x5b3521); c.rect(lx + 6, ly + 13, 2, 1, 0xffffff); }
    if (T.k) c.shade(0, 0, w, h, T.tint, T.k);
    return c;
  }
  #dim(c) { return this.T.k ? mix(c, this.T.tint, this.T.k * 0.7) : c; }

  // 人物との前後関係があるので毎フレーム描く家具
  sofa(c) {
    const { lx, ly } = this, D = x => this.#dim(x);
    return [{ y: ly, draw: () => { c.rect(lx + 1, ly + 1, 15, 7, D(0x2c6e8f)); c.rect(lx + 2, ly + 2, 13, 1, D(0x3f88ab)); } },
      { y: ly + 8, draw: () => { c.rect(lx + 1, ly + 7, 15, 3, D(0x3f88ab)); c.rect(lx + 1, ly + 10, 15, 1, D(0x1f506b)); c.rect(lx, ly + 4, 2, 7, D(0x255d7a)); c.rect(lx + 15, ly + 4, 2, 7, D(0x255d7a)); } }];
  }
  desk(c, d, state, t) {
    const D = x => this.#dim(x), { x, y } = d;
    c.shade(x, y + 6, 15, 1, 0x3a1f1a, 0.35);
    c.rect(x, y, 15, 2, D(0xf5dfbd)); c.rect(x, y + 2, 15, 4, D(0xb9855a)); c.rect(x, y + 2, 15, 1, D(0x8f603d));
    c.rect(x + 3, y, 5, 1, D(state ? 0xffffff : 0xcfd3dc)); // キーボード
    c.rect(x + 12, y, 1, 1, D(0x3a4052)); c.rect(x + 9, y - 6, 6, 6, 0x232838);
    const S = (i, j, k) => c.dot(x + 10 + i, y - 5 + j, k);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) S(i, j, state === 'coding' ? 0x0f1524 : 0x333b50);
    if (state === 'coding') {
      const k = Math.floor(t * 5 + d.n * 3.7);
      for (let j = 0; j < 4; j++) { const id = Math.floor(k / 4) + j, n = j === 3 ? k % 4 + 1 : 1 + Math.floor(hash(id) * 4); for (let i = 0; i < Math.min(4, n); i++) S(i, j, CODE[Math.floor(hash(id * 3 + (i >> 1)) * 5)]); }
    } else if (state === 'waiting' || state === 'error') { const on = Math.floor(t * 2) % 2; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) S(i, j, on ? (state === 'error' ? 0xf0284a : 0xff8b4a) : 0x4a1f2b); }
    if (!state && d.n % 3 === 0) c.rect(x + 1, y - 1, 2, 2, D(BOOKS[d.n % 6]));
  }
  leds(c, t, busy) {
    for (let i = 0; i < this.racks.n; i++) for (let u = 0; u < 5; u++) for (let q = 0; q < 2; q++) {
      const on = hash(i * 31 + u * 7 + q * 3 + Math.floor(t * (busy ? 8 : 1.3) + u * 0.37)) > (busy ? 0.3 : 0.6);
      c.dot(this.racks.x + i * 7 + 1 + q * 2 + (u & 1), 4 + u * 3, on ? (busy && (i + u) % 3 === 0 ? 0x5cc8f2 : 0x3fe08a) : 0x1d5a42);
    }
  }
  plant(c, x, y) { const D = k => this.#dim(k); c.rect(x + 1, y - 3, 4, 3, D(0xf0e4cc)); c.rect(x, y - 7, 6, 4, D(0x3f8f55)); c.rect(x + 1, y - 9, 3, 3, D(0x62b56a)); c.dot(x + 5, y - 8, D(0x62b56a)); }
}
