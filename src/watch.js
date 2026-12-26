// 全画面の常時表示。端末の後始末を確実に行う。
import { View } from './view.js';
import { list } from './store.js';

// 曖昧幅文字(▀)が何桁で表示される端末かを実測する
function probeWidth(i, o) {
  return new Promise(res => {
    let buf = '';
    const end = v => { clearTimeout(to); i.off('data', on); o.write('\r\x1b[K'); res(v); };
    const on = d => { buf += d; const m = /\x1b\[\d+;(\d+)R/.exec(buf); if (m) end(+m[1] - 1); };
    const to = setTimeout(() => end(1), 400); i.on('data', on); o.write('\r▀\x1b[6n');
  });
}

export async function watch({ source = () => list(), time, truecolor, fps = 15, title }) {
  const i = process.stdin, o = process.stdout;
  if (!o.isTTY || !i.isTTY) throw new Error('常時表示には対話ターミナルが必要です。1枚だけなら agent-office snapshot、文字だけなら agent-office status を使ってください');
  i.setRawMode(true); i.resume(); i.setEncoding('utf8');
  o.write('\x1b[?1049h\x1b[?25l\x1b[?7l\x1b[2J\x1b[H');
  let closed = false;
  const close = () => { if (closed) return; closed = true; o.write('\x1b[?2026l\x1b[0m\x1b[?7h\x1b[?25h\x1b[?1049l'); try { i.setRawMode(false); } catch { /* 端末が閉じた */ } };
  process.on('exit', close);
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(0));
  o.on('error', () => process.exit(0));

  const wideTerm = (await probeWidth(i, o)) === 2;
  const v = new View({ cols: o.columns, rows: o.rows, time, truecolor, wideTerm, title });
  v.crew.sync(source(0), true);
  o.on('resize', () => { v.resize(o.columns, o.rows); o.write('\x1b[0m\x1b[2J'); });
  i.on('data', k => {
    if (k === 'q' || k === '\x03') process.exit(0);
    else if (k === '\t') v.select(1); else if (k === '\x1b[Z') v.select(-1);
    else if (k === '0') v.selected = null;
    else if (k === 'p') v.panel = !v.panel;
  });
  let last = performance.now(), poll = 0, blocked = false; const t0 = last;
  o.on('drain', () => { blocked = false; });
  const tick = () => {
    const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now; poll += dt;
    if (poll > 0.2) { v.crew.sync(source(poll)); poll = 0; }
    if (!blocked) { v.frame(dt, (now - t0) / 1000); const s = v.screen.flush(); if (s) blocked = !o.write(s); } // 回線が遅い時はコマ落ちさせる
    setTimeout(tick, Math.max(4, 1000 / fps - (performance.now() - now)));
  };
  tick();
}
