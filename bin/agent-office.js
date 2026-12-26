#!/usr/bin/env node
// 描画の部品は見る時だけ読み込む(hook / emit を軽く保つため)
import { parseArgs } from 'node:util';
import { spawn } from 'node:child_process';
import { constants } from 'node:os';
import { fileURLToPath } from 'node:url';
import { STATES, put, remove, list, clean } from '../src/store.js';

const HELP = `agent-office - AIエージェントのオフィスをターミナルで見る

見る:
  agent-office                     常時表示
  agent-office demo                ダミーの7人で試す
  agent-office snapshot [--demo]   1枚だけ出力 (--cols 120 --rows 40)
  agent-office status [--json]     文字だけの一覧 (AIエージェントが読む用)

知らせる:
  agent-office emit --id ID --state STATE [--name 名前] [--detail 内容]
  agent-office leave --id ID       退勤
  agent-office run --name 名前 -- コマンド...   実行中だけ出勤させる
  agent-office hook                Claude Code の hook 用 (stdinのJSONを読む)
  agent-office hooks-config        hook の設定JSONを表示

STATE: ${Object.keys(STATES).join(' ')}
表示オプション: --time day|dusk|night  --color auto|true|256  --fps 15
保存先: ~/.agent-office (環境変数 AGENT_OFFICE_HOME で変更)`;

const argv = process.argv.slice(2), cmd = argv[0] && !argv[0].startsWith('-') ? argv.shift() : 'watch';
const S = { type: 'string' }, B = { type: 'boolean' };
const truecolor = c => c === 'true' || (c !== '256' && (/truecolor|24bit/.test(process.env.COLORTERM || '') || !!process.env.WT_SESSION || /iTerm|vscode|WezTerm|ghostty/i.test(process.env.TERM_PROGRAM || '') || /kitty|direct/.test(process.env.TERM || '')));
const num = (v, d, lo, hi) => { if (v === undefined) return d; const n = Number(v); if (!Number.isFinite(n) || n < lo || n > hi) throw new Error(`数値は ${lo} から ${hi} で指定してください: ${v}`); return Math.floor(n); };

async function main() {
  if (cmd === 'hook') { // 失敗してもエージェントの作業は止めない。標準出力にも何も書かない
    try { let s = ''; for await (const c of process.stdin) s += c; const { handleHook } = await import('../src/hook.js'); handleHook(JSON.parse(s)); }
    catch (e) { if (process.env.AGENT_OFFICE_DEBUG) console.error(e); }
    return;
  }
  const cut = argv.indexOf('--'), rest = cut >= 0 ? argv.splice(cut).slice(1) : [];
  const { values: o } = parseArgs({ args: argv, options: { id: S, name: S, state: S, detail: S, time: S, color: S, cols: S, rows: S, fps: S, json: B, demo: B, help: { ...B, short: 'h' } } });
  if (o.help || cmd === 'help') return console.log(HELP);
  if (o.time && !['day', 'dusk', 'night'].includes(o.time)) throw new Error('--time は day / dusk / night のどれかです');
  switch (cmd) {
    case 'watch': case 'demo': {
      const { watch } = await import('../src/watch.js');
      const demo = cmd === 'demo' || o.demo ? (await import('../src/demo.js')).createDemo() : undefined;
      return watch({ source: demo, time: o.time, truecolor: truecolor(o.color), fps: num(o.fps, 15, 1, 60), title: demo ? 'AGENT OFFICE (デモ)' : undefined });
    }
    case 'snapshot': {
      const { View } = await import('../src/view.js');
      const v = new View({ cols: num(o.cols, process.stdout.columns || 120, 30, 500), rows: num(o.rows, Math.max(24, (process.stdout.rows || 41) - 1), 10, 200), time: o.time, truecolor: truecolor(o.color) });
      v.crew.sync(o.demo ? (await import('../src/demo.js')).createDemo()(0) : list(), true); v.frame(0, 1.3);
      return void process.stdout.write(v.screen.toAnsi());
    }
    case 'status': {
      const a = list(); if (o.json) return console.log(JSON.stringify(a, null, 2));
      if (!a.length) return console.log('出勤中のエージェントはいません');
      for (const x of a) console.log(`${x.name}\t${x.state} (${STATES[x.state].label})\t${Math.floor((Date.now() - x.since) / 1000)}秒\t${x.detail || '-'}`);
      return;
    }
    case 'emit': if (!o.id || !o.state) throw new Error('--id と --state が必要です'); put(o); return;
    case 'leave': if (!o.id) throw new Error('--id が必要です'); return remove(o.id);
    case 'hooks-config': {
      const { hookSettings } = await import('../src/hook.js'), q = s => `"${s}"`;
      return console.log(JSON.stringify(hookSettings(`${q(process.execPath)} ${q(fileURLToPath(import.meta.url))} hook`), null, 2));
    }
    case 'run': {
      if (!rest.length) throw new Error('例: agent-office run --name builder -- npm test');
      const me = { id: o.id || `run-${process.pid}`, name: o.name || rest[0], detail: o.detail || clean(rest[0]) };
      const say = (state, detail = me.detail) => { try { put({ ...me, state, detail }); } catch { /* 表示の失敗で本体を止めない */ } };
      say('running'); const beat = setInterval(() => say('running'), 60e3);
      const p = spawn(rest[0], rest.slice(1), { stdio: 'inherit' });
      for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => p.kill(s));
      p.on('error', e => { clearInterval(beat); say('error', e.code); console.error(e.message); process.exitCode = 127; });
      p.on('exit', (c, sig) => { clearInterval(beat); c === 0 ? say('done') : say('error', `終了: ${c ?? sig}`); process.exitCode = c ?? 128 + (constants.signals[sig] || 0); });
      return;
    }
    default: throw new Error(`不明なコマンド: ${cmd}\n\n${HELP}`);
  }
}
main().catch(e => { console.error(e.message); process.exit(1); });
