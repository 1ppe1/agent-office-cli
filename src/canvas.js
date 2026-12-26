// ドット絵用のキャンバス。1セルに縦2ドット (▀) を割り当てるので、ドットは正方形になる。
export const mix = (a, b, k) => {
  const f = s => Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * k);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
export class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.px = new Int32Array(w * h); }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = c; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c); }
  shade(x, y, w, h, c, k) {
    x = Math.round(x); y = Math.round(y);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) { const o = j * this.w + i; this.px[o] = mix(this.px[o], c, k); }
  }
  // 文字の絵。パレットにない文字は透明
  art(x, y, rows, pal) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (pal[r[i]] !== undefined) this.dot(x + i, y + j, pal[r[i]]); }); }
  blit(S, X, Y, wideTerm) {
    for (let y = 0; y + 1 < this.h; y += 2) for (let x = 0; x < this.w; x++) {
      const a = this.px[y * this.w + x], b = this.px[(y + 1) * this.w + x];
      // ▀ が全角幅になる端末では背景色だけで描く (縦の細かさは半分になる)
      if (a === b || wideTerm) S.set(X + x, Y + (y >> 1), ' ', a, a === b ? a : mix(a, b, 0.5));
      else S.set(X + x, Y + (y >> 1), '▀', a, b);
    }
  }
}
