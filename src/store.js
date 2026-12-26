// 状態ストア: エージェントごとに1ファイル。ロック不要で、ログも肥大化しない。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';

export const STATES = {
  coding:   { label: '実装中',   color: 0x6fd38a, place: 'desk' },
  running:  { label: '実行中',   color: 0x5cc8f2, place: 'server' },
  reading:  { label: '調査中',   color: 0xf2c14e, place: 'library' },
  thinking: { label: '思考中',   color: 0xb79cf5, place: 'board' },
  waiting:  { label: '確認待ち', color: 0xff6b57, place: 'desk' },
  error:    { label: 'エラー',   color: 0xff3b5c, place: 'desk' },
  done:     { label: '完了',     color: 0xe8f0d8, place: 'lounge' },
  idle:     { label: '休憩中',   color: 0x9aa3b5, place: 'lounge' },
};

export const home = () => process.env.AGENT_OFFICE_HOME || path.join(os.homedir(), '.agent-office');
const dir = () => path.join(home(), 'agents');
const fileOf = id => path.join(dir(), createHash('sha1').update(String(id)).digest('hex').slice(0, 20) + '.json');

// 端末エスケープの混入を防ぐ
export const clean = (s, n = 80) =>
  [...String(s ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').trim()].slice(0, n).join('');

export function get(id) {
  try { return JSON.parse(fs.readFileSync(fileOf(id), 'utf8')); } catch { return null; }
}

export function put({ id, name, state, detail, parent }) {
  if (!id) throw new Error('エージェントIDが必要です');
  if (!Object.hasOwn(STATES, state)) throw new Error(`不明な状態: ${state} (使える値: ${Object.keys(STATES).join(', ')})`);
  const old = get(id), now = Date.now();
  const rec = {
    id: clean(id, 200), name: clean(name || old?.name || id, 24), state,
    detail: clean(detail), parent: parent || old?.parent || null,
    since: old?.state === state ? old.since : now, updated: now,
  };
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 });
  const f = fileOf(id), tmp = `${f}.${randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rec), { mode: 0o600 });
  fs.renameSync(tmp, f);
  return rec;
}

export function remove(id) {
  fs.rmSync(fileOf(id), { force: true });
  for (const a of list(true)) if (a.parent === id) fs.rmSync(fileOf(a.id), { force: true });
}

// 異常終了して更新が止まったエージェントは一覧から外す
const TTL = { idle: 30, done: 30 };
export function list(all = false) {
  let names; try { names = fs.readdirSync(dir()); } catch { return []; }
  const out = [];
  for (const n of names) {
    if (!n.endsWith('.json')) continue;
    try {
      const a = JSON.parse(fs.readFileSync(path.join(dir(), n), 'utf8'));
      if (!Object.hasOwn(STATES, a.state)) continue;
      if (all || Date.now() - a.updated < (TTL[a.state] ?? 180) * 60e3)
        out.push({ ...a, name: clean(a.name, 24), detail: clean(a.detail) });
    } catch { /* 書き込み・削除と競合したら次回読む */ }
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : 1));
}
