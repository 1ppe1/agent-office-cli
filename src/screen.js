// 文字セルのバッファ。前フレームとの差分だけをANSIで出力する。
export const charWidth = ch => {
  const c = ch.codePointAt(0);
  if (/\p{M}/u.test(ch)) return 0;
  return (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff)
    || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1faff) || (c >= 0x20000 && c <= 0x3fffd) ? 2 : 1;
};
export const strWidth = s => { let w = 0; for (const c of s) w += charWidth(c); return w; };
export const fit = (s, w) => {
  if (strWidth(s) <= w) return s;
  if (w < 3) return '';
  let o = '', n = 0;
  for (const c of s) { const k = charWidth(c); if (n + k > w - 2) break; o += c; n += k; }
  return o + '..';
};
const LV = [0, 95, 135, 175, 215, 255];
const near = v => (v < 48 ? 0 : v < 115 ? 1 : Math.min(5, Math.floor((v - 35) / 40)));
export function to256(c) {
  const r = c >> 16, g = c >> 8 & 255, b = c & 255, i = near(r), j = near(g), k = near(b);
  const y = Math.min(23, Math.max(0, Math.round(((r + g + b) / 3 - 8) / 10))), v = 8 + y * 10;
  const d = (a, e, f) => (a - r) ** 2 + (e - g) ** 2 + (f - b) ** 2;
  return d(v, v, v) < d(LV[i], LV[j], LV[k]) ? 232 + y : 16 + 36 * i + 6 * j + k;
}

export class Screen {
  constructor(cols, rows, { truecolor = true } = {}) {
    this.cols = cols; this.rows = rows; this.truecolor = truecolor;
    const n = cols * rows;
    this.ch = new Array(n).fill(' '); this.fg = new Int32Array(n); this.bg = new Int32Array(n);
    this.pch = new Array(n).fill(null); this.pfg = new Int32Array(n); this.pbg = new Int32Array(n);
  }
  set(x, y, ch, fg, bg) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    const i = y * this.cols + x; this.ch[i] = ch; this.fg[i] = fg; this.bg[i] = bg;
  }
  fill(x, y, w, h, bg) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, ' ', bg, bg); }
  text(x, y, s, fg, bg) {
    for (const c of s) {
      const w = charWidth(c);
      if (!w) continue;
      if (x >= 0 && x + w <= this.cols) { this.set(x, y, c, fg, bg); if (w === 2) this.set(x + 1, y, '', fg, bg); }
      x += w;
    }
    return x;
  }
  #sgr(fg, bg) {
    const f = (k, c) => (this.truecolor ? `${k};2;${c >> 16};${c >> 8 & 255};${c & 255}` : `${k};5;${to256(c)}`);
    return `\x1b[${f(38, fg)};${f(48, bg)}m`;
  }
  // 差分出力。色が目視できないほど近い変化は無視して転送量を抑える
  flush() {
    let out = '', lf = -1, lb = -1;
    const far = (a, b) => Math.abs((a >> 16) - (b >> 16)) + Math.abs((a >> 8 & 255) - (b >> 8 & 255)) + Math.abs((a & 255) - (b & 255)) > 6;
    for (let y = 0; y < this.rows; y++) {
      let at = -1;
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x, c = this.ch[i];
        // 全角文字の左右どちらかが変われば両方描き直す
        const dirty = j => this.pch[j] !== this.ch[j] || far(this.bg[j], this.pbg[j]) || (this.ch[j] !== ' ' && far(this.fg[j], this.pfg[j]));
        const wide = x + 1 < this.cols && this.ch[i + 1] === '';
        if (c === '' || !(dirty(i) || (wide && dirty(i + 1)))) continue;
        if (at !== x) out += `\x1b[${y + 1};${x + 1}H`;
        if (this.fg[i] !== lf || this.bg[i] !== lb) { out += this.#sgr(this.fg[i], this.bg[i]); lf = this.fg[i]; lb = this.bg[i]; }
        out += c; at = x + (wide ? 2 : 1);
        for (const j of wide ? [i, i + 1] : [i]) { this.pch[j] = this.ch[j]; this.pfg[j] = this.fg[j]; this.pbg[j] = this.bg[j]; }
      }
    }
    return out && `\x1b[?2026h${out}\x1b[0m\x1b[?2026l`;
  }
  // 1枚絵としての出力(カーソル移動なし。パイプやログ向き)
  toAnsi() {
    let out = '';
    for (let y = 0; y < this.rows; y++) {
      let lf = -1, lb = -1;
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x;
        if (this.fg[i] !== lf || this.bg[i] !== lb) { out += this.#sgr(this.fg[i], this.bg[i]); lf = this.fg[i]; lb = this.bg[i]; }
        out += this.ch[i];
      }
      out += '\x1b[0m\n';
    }
    return out;
  }
}
