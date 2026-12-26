// 画面構成: オフィス + 名札 + 名簿 + 動きのログ
import { Office, timeOfDay, MIN } from './office.js';
import { Crew } from './crew.js';
import { Canvas } from './canvas.js';
import { Screen, fit, strWidth } from './screen.js';
import { STATES } from './store.js';

const C = { bar: 0x262a3b, panel: 0x1f2231, row: 0x31364c, ink: 0xf0ece0, dim: 0x9aa0b5, dark: 0x14151f, hot: 0xff6b57 };
const ago = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return s < 60 ? `${s}秒` : s < 3600 ? `${Math.floor(s / 60)}分` : `${Math.floor(s / 3600)}時間`; };

export class View {
  constructor({ cols, rows, time, truecolor, wideTerm, title = 'AGENT OFFICE' }) {
    Object.assign(this, { time, truecolor, wideTerm, title, selected: null, panel: true });
    this.crew = new Crew(); this.resize(cols, rows);
  }
  resize(cols, rows) { this.cols = cols; this.rows = rows; this.screen = new Screen(cols, rows, { truecolor: this.truecolor }); this.#layout(); }
  #layout() {
    const w0 = this.cols - 34, pw = this.panel && w0 >= MIN.w ? 34 : 0, w = this.cols - pw, h = (this.rows - 2) * 2, time = this.time || timeOfDay();
    const key = [w, h, time].join(); this.pw = pw; if (key === this.key) return; this.key = key;
    this.small = w < MIN.w || h < MIN.h; // 小さい端末では名簿だけにする
    this.office = new Office(Math.max(w, MIN.w), Math.max(h, MIN.h), time); this.canvas = new Canvas(this.office.w, this.office.h); this.crew.setOffice(this.office);
  }
  select(d) {
    const ids = [null, ...this.crew.robots.keys()], i = Math.max(0, ids.indexOf(this.selected));
    this.selected = ids[(i + d + ids.length) % ids.length];
  }

  frame(dt, t) {
    this.#layout();
    const { cols, rows, screen: S, crew, pw, office: o, canvas: c } = this, w = cols - pw, h = rows - 2;
    crew.update(dt);
    const robots = [...crew.robots.values()].filter(r => !r.leaving), wait = robots.filter(r => r.data.state === 'waiting').length;
    if (!this.small) { this.#room(c, o, t); c.blit(S, 0, 1, this.wideTerm); this.#tags(w, h); }
    S.fill(0, 0, cols, 1, C.bar);
    let x = S.text(1, 0, this.title, C.ink, C.bar); x = S.text(x + 2, 0, `${robots.length}人出勤`, C.dim, C.bar);
    if (wait) S.text(x + 2, 0, ` 確認待ち ${wait}件 `, C.dark, C.hot);
    S.text(cols - 6, 0, new Date().toTimeString().slice(0, 5), C.ink, C.bar);
    S.fill(0, rows - 1, cols, 1, C.bar); S.text(1, rows - 1, fit('Tab:選ぶ  0:解除  p:名簿  q:終了', cols - 2), C.dim, C.bar);
    if (this.small) this.#roster(0, 1, cols, h, robots); else if (pw) this.#roster(w, 1, pw, h, robots);
    if (!robots.length) { const m = fit(' まだ誰もいません。agent-office demo で動きを試せます ', w); S.text(Math.max(0, (w - strWidth(m)) >> 1), rows >> 1, m, C.dark, C.ink); }
  }

  #room(c, o, t) {
    c.px.set(o.bg.px); const all = [...this.crew.robots.values()].filter(r => r.shown);
    o.leds(c, t, all.some(r => r.data.state === 'running'));
    const at = []; for (const r of all) if (r.place === 'desk' && !r.path.length) at[r.desk] = r.data.state;
    // 足元が手前の物ほど後に描く
    const items = [...o.sofa(c), ...o.desks.map(d => ({ y: d.y + 3, draw: () => o.desk(c, d, at[d.n], t) })), ...all.map(r => ({ y: r.y + (r.seated && r.place === 'lounge' ? 0.5 : 0), draw: () => r.draw(c, t) }))];
    if (o.h > 70) items.push({ y: o.h - 2, draw: () => o.plant(c, o.lx + 6, o.h - 2) });
    items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
  }

  #tags(w, h) {
    const used = [], S = this.screen, rank = r => (r.id === this.selected ? 0 : r.data.state === 'waiting' ? 1 : 2);
    const put = (cx, y, parts, dir) => {
      const len = parts.reduce((n, p) => n + strWidth(p[0]), 0); if (len > w) return;
      const x = Math.max(0, Math.min(w - len, Math.round(cx - len / 2)));
      for (let k = 0; k < 4; k++, y += dir) if (y >= 0 && y < h && !used.some(u => u.y === y && x < u.x + u.w && u.x < x + len)) {
        used.push({ x, y, w: len }); let q = x; for (const [s, f, b] of parts) q = S.text(q, y + 1, s, f, b); return;
      }
    };
    const all = [...this.crew.robots.values()].filter(r => r.shown && r.y < this.office.h + 2).sort((a, b) => rank(a) - rank(b));
    for (const r of all) { // 名札。机にいる時は机の前板に付く
      const on = r.id === this.selected, atDesk = r.seated && r.place === 'desk', st = STATES[r.data.state];
      put(atDesk ? r.x + 2.5 : r.x, atDesk ? (r.y + 2) >> 1 : Math.round(r.y / 2), [[' ', C.dark, st.color], [` ${fit(r.data.name, 11)} `, on ? C.dark : C.ink, on ? C.ink : C.dark]], 1);
    }
    for (const r of all) if (r.data.detail && !r.path.length && (r.id === this.selected || r.data.state === 'waiting' || r.data.state === 'error'))
      put(r.x, Math.floor((r.y - 18) / 2), [[` ${fit(r.data.detail, 34)} `, C.dark, 0xfffaf0]], -1);
  }

  #roster(x, y, w, h, robots) {
    const S = this.screen, now = Date.now(), order = Object.keys(STATES), first = s => (s === 'waiting' ? -2 : s === 'error' ? -1 : order.indexOf(s));
    S.fill(x, y, w, h, C.panel);
    const logH = Math.min(9, Math.floor(h / 4)), room = Math.floor((h - logH - 3) / 2);
    S.text(x + 1, y, '名簿', C.dim, C.panel);
    robots.sort((a, b) => first(a.data.state) - first(b.data.state) || a.desk - b.desk);
    const shown = robots.length > room ? room - 1 : robots.length;
    robots.slice(0, shown).forEach((r, i) => {
      const yy = y + 1 + i * 2, st = STATES[r.data.state], bg = r.id === this.selected ? C.row : C.panel;
      S.fill(x, yy, w, 2, bg); S.fill(x, yy, 1, 2, r.color);
      const tail = `${st.label} ${ago(now - r.data.since)}`, tx = x + w - 1 - strWidth(tail);
      S.text(x + 2, yy, fit(r.data.name, tx - x - 3), C.ink, bg);
      S.text(tx, yy, tail, st.color, bg);
      S.text(x + 2, yy + 1, fit(r.data.detail || '-', w - 3), C.dim, bg);
    });
    if (shown < robots.length) S.text(x + 2, y + 1 + shown * 2, `ほか${robots.length - shown}人`, C.dim, C.panel);
    const ly = y + h - logH; S.text(x + 1, ly - 1, '最近の動き', C.dim, C.panel);
    this.crew.log.slice(-logH).reverse().forEach((l, i) => {
      const e = S.text(x + 1, ly + i, l.at.toTimeString().slice(0, 5) + ' ', C.dim, C.panel);
      const f = S.text(e, ly + i, fit(l.name, 11) + ' ', l.color, C.panel); S.text(f, ly + i, fit(l.text, x + w - 1 - f), C.ink, C.panel);
    });
  }
}
