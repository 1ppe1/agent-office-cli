// エージェント = ロボット社員。状態に応じて歩き、作業のしぐさをする。
import { STATES } from './store.js';

export const COLORS = [0xf26b4e, 0x4aa3df, 0xf0b93a, 0x5fbf77, 0xc77ddb, 0xef7fa6, 0x3fc1b5, 0xa9c24a, 0x7f8cf0, 0xe58a3c, 0xd95d6e, 0x66b3c9];
// m:担当色 w:白 d:顔 e:目 a:腕 k:足 l:状態ランプ
const HEAD = { front: ['....ll....', '..mmmmmm..', '.mwwwwwwm.', '.mddddddm.', '.mdeddedm.', '.mddddddm.', '..wwwwww..'],
  back: ['....ll....', '..mmmmmm..', '.mwwwwwwm.', '.mwwwwwwm.', '.mwwmmwwm.', '.mwwwwwwm.', '..wwwwww..'],
  right: ['....ll....', '..mmmmmm..', '.mwwwwwwm.', '.mwwddddd.', '.mwwdeded.', '.mwwddddd.', '..wwwwww..'] };
const BODY = ['...mmmm...', '...mwwm...', '...mmmm...'];
const LEGS = [['...k..k...', '...k..k...'], ['...k..k...', '......k...'], ['...k..k...', '...k......']];
const flip = rows => rows.map(r => [...r].reverse().join(''));

export class Robot {
  constructor(id, n, p) { this.id = id; this.n = n; this.color = COLORS[n % COLORS.length]; this.x = p.x; this.y = p.y; this.path = []; this.hold = 0; this.face = 'back'; }
  go(place, slot, instant, aisle) {
    this.place = place; this.slot = slot;
    if (instant) { this.x = slot.x; this.y = slot.y; this.path = []; return; }
    // 机の後ろを横に抜け、通路を通って目的の列へ
    this.path = Math.abs(slot.y - this.y) < 1 ? [slot] : [{ x: aisle, y: this.y }, { x: aisle, y: slot.y }, slot];
  }
  update(dt) {
    let step = 30 * dt;
    while (step > 0 && this.path.length) {
      const n = this.path[0], dx = n.x - this.x, dy = n.y - this.y, d = Math.hypot(dx, dy);
      if (d > 0.1) this.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'front' : 'back';
      if (d <= step) { this.x = n.x; this.y = n.y; this.path.shift(); step -= d; } else { this.x += dx / d * step; this.y += dy / d * step; step = 0; }
    }
  }
  get seated() { return !this.path.length && !!this.slot?.sit; }
  draw(c, t) {
    const s = this.data.state, walk = this.path.length > 0, ph = t + this.n * 0.7, beat = (hz, n = 2) => Math.floor(ph * hz) % n;
    const up = !walk && (s === 'waiting' || s === 'done');
    let face = walk ? this.face : this.slot?.face || 'front', hop = 0;
    if (walk) hop = beat(8); else if (s === 'done' || s === 'waiting') hop = beat(4); else if (this.place === 'board' && beat(0.6, 4) === 0) face = 'right';
    const x = Math.round(this.x) - 5, y = Math.round(this.y) - 12 - hop;
    const eye = s === 'error' ? 0xff4d6a : s === 'waiting' ? 0xffc06b : 0x8ff5ff;
    const pal = { m: this.color, w: 0xf6f1e6, d: 0x20253a, e: ph % 3.1 < 0.12 || (s === 'idle' && !walk && this.seated) ? 0x4c7f92 : eye, k: 0x2b3044, l: STATES[s].color };
    if (!this.seated) c.shade(x + 2, Math.round(this.y) - 1, 6, 2, 0x2a1512, 0.35);
    c.art(x, y, face === 'left' ? flip(HEAD.right) : HEAD[face], pal); c.art(x, y + 7, BODY, pal);
    if (!this.seated) c.art(x, y + 10, LEGS[walk ? 1 + beat(8) : 0], pal);
    // 腕
    const a = this.color, W = 0xf6f1e6, arm = (ax, ay, h) => { c.rect(x + ax, y + ay, 1, h, a); };
    if (up) { const v = beat(6); arm(9, 1 + v, 7); c.dot(x + 9, y + v, W); if (s === 'done') { arm(0, 1 + v, 7); c.dot(x, y + v, W); } else arm(2, 7, 3); }
    else if (walk) { arm(2, 7 + beat(8), 2); arm(7, 8 - beat(8), 2); }
    else if (s === 'error') { arm(0, 3, 5); arm(9, 3, 5); }
    else if (this.place === 'library') c.rect(x + 7, y + 7, 3, 3, beat(0.5) ? 0xf3b33d : 0xe4572e);
    else if (this.place === 'board' || this.place === 'server') { arm(2, 7, 3); const v = beat(3); c.rect(x + 7, y + 7 - v, 2, 1, a); c.dot(x + 9, y + 6 - v, W); }
    else if (this.place === 'lounge') { arm(2, 7, 3); c.rect(x + 7, y + 7, 2, 2, 0xffffff); if (beat(1.5)) c.dot(x + 8, y + 5, 0xffffff); }
    else { c.dot(x + 2, y + 8 + beat(9), a); c.dot(x + 7, y + 9 - beat(9), a); }
    // 頭上のしるし
    const bx = x + 10, by = y - 1;
    if (!walk && s === 'thinking') for (let i = 0; i <= beat(2.5, 3); i++) c.dot(x + 3 + i * 2, y - 2, 0xffffff);
    if (!walk && s === 'waiting') { c.rect(bx, by - 1, 3, 7, 0xffffff); c.rect(bx + 1, by, 1, 3, 0xe0312f); c.dot(bx + 1, by + 4, 0xe0312f); }
    if (!walk && s === 'idle' && this.seated) c.dot(x + 8 + beat(1), y - 1 - beat(1), 0xffffff);
  }
}

export class Crew {
  constructor() { this.robots = new Map(); this.log = []; this.office = null; }
  // 端末の大きさが変わったら、全員を新しい間取りの席へ移す
  setOffice(o) {
    this.office = o;
    for (const r of this.robots.values()) if (r.leaving) this.robots.delete(r.id); else { r.place = null; r.shown = r.desk < o.desks.length; this.#move(r, true); }
  }
  sync(agents, instant = false) {
    const ids = new Set(agents.map(a => a.id)), o = this.office;
    for (const r of this.robots.values()) if (!ids.has(r.id) && !r.leaving) { r.leaving = true; r.data = { ...r.data, state: 'idle' }; r.go('door', o.door, false, o.aisle); this.#log(r, '退勤しました'); }
    for (const a of agents) {
      let r = this.robots.get(a.id); if (r?.leaving) { r.leaving = false; r.place = null; }
      if (!r) {
        const pick = k => { const u = new Set([...this.robots.values()].map(q => q[k])); let i = 0; while (u.has(i)) i++; return i; };
        const desk = pick('desk'); r = new Robot(a.id, pick('n'), o.door);
        Object.assign(r, { desk, data: a, fresh: true, shown: desk < o.desks.length }); // 満席なら名簿にだけ表示
        this.robots.set(a.id, r); if (!instant) this.#log(r, '出勤しました');
      }
      if (r.data.state !== a.state) { r.hold = 0; if (!instant) this.#log(r, `${STATES[a.state].label} ${a.detail}`); }
      r.data = a;
    }
    if (instant) for (const r of this.robots.values()) { r.fresh = false; this.#move(r, true); }
  }
  #log(r, text) { this.log.push({ at: new Date(), name: r.data.name, color: r.color, text }); if (this.log.length > 50) this.log.shift(); }
  #move(r, instant) {
    const place = STATES[r.data.state].place, S = this.office.slots; if (r.place === place || !r.shown) return;
    let slot;
    if (place === 'desk') slot = S.desk[r.desk];
    else {
      const used = [...this.robots.values()].filter(q => q !== r && q.place === place).map(q => q.slotNo); let n = 0; while (used.includes(n)) n++;
      r.slotNo = n; const len = S[place].length, b = S[place][n % len], k = Math.floor(n / len); slot = k ? { ...b, x: b.x + 4 * (k % 2), y: b.y + 2 * k, sit: false } : b;
    }
    r.go(place, slot, instant, this.office.aisle);
  }
  update(dt) {
    for (const r of this.robots.values()) {
      r.hold += dt;
      // 一瞬の状態変化で歩き回らないよう、少し待ってから動く
      if (!r.leaving && r.hold >= (r.fresh ? 0 : { thinking: 2.5, done: 3.5 }[r.data.state] ?? 0.5)) { this.#move(r, false); r.fresh = false; }
      r.update(dt); if (r.leaving && !r.path.length) this.robots.delete(r.id);
    }
  }
}
