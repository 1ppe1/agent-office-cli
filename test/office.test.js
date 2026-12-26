import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
process.env.AGENT_OFFICE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'office-'));
const { list, put, remove } = await import('../src/store.js');
const { handleHook, hookSettings } = await import('../src/hook.js');
const { View } = await import('../src/view.js');
const { Screen, strWidth, fit } = await import('../src/screen.js');
const bin = new URL('../bin/agent-office.js', import.meta.url).pathname;
const cli = (args, input) => spawnSync(process.execPath, [bin, ...args], { input, encoding: 'utf8' });
const base = { session_id: 's1', cwd: '/w/shop' };

test('hookで状態が変わり、終了すると本人とサブエージェントが消える', () => {
  const st = id => list().find(a => a.id === id)?.state;
  handleHook({ ...base, hook_event_name: 'SessionStart' }); assert.equal(st('s1'), 'idle');
  handleHook({ ...base, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'curl -H secret' } });
  assert.equal(st('s1'), 'running'); assert.equal(list()[0].detail, 'curl'); assert.equal(list()[0].name, 'shop');
  handleHook({ ...base, hook_event_name: 'Notification', notification_type: 'permission_prompt' }); assert.equal(st('s1'), 'waiting');
  handleHook({ ...base, agent_id: 'x', agent_type: 'Explore', hook_event_name: 'SubagentStart' }); assert.equal(st('s1/x'), 'thinking');
  handleHook({ ...base, hook_event_name: 'SessionEnd' }); assert.equal(list().length, 0);
});
test('CLI: hookは無音で必ず成功し、emit / status / leave / run が動く', () => {
  for (const s of ['broken', JSON.stringify({ ...base, hook_event_name: 'UserPromptSubmit' })]) { const r = cli(['hook'], s); assert.deepEqual([r.status, r.stdout, r.stderr], [0, '', '']); }
  assert.equal(cli(['emit', '--id', 'a', '--state', 'coding', '--detail', 'x\x1b[2Jy']).status, 0);
  const a = JSON.parse(cli(['status', '--json']).stdout); assert.equal(a.length, 2); assert.ok(!JSON.stringify(a).includes('\\u001b'));
  assert.equal(cli(['emit', '--id', 'a', '--state', 'nope']).status, 1);
  assert.equal(cli(['run', '--id', 'r', '--', process.execPath, '-e', 'process.exit(3)']).status, 3);
  assert.equal(list().find(x => x.id === 'r').state, 'error');
  for (const id of ['a', 'r', 's1']) cli(['leave', '--id', id]); assert.equal(list().length, 0);
  assert.ok(hookSettings('x').hooks.Stop[0].hooks[0].command);
});
test('画面幅が崩れず、15人いても、全員退勤しても描ける', () => {
  const mk = n => Array.from({ length: n }, (_, i) => ({ id: `a${i}`, name: `担当${i}`, state: ['coding', 'running', 'reading', 'thinking', 'waiting', 'done', 'idle', 'error'][i % 8], detail: '日本語の長い説明文がここに入ります', since: Date.now() }));
  for (const [cols, rows] of [[160, 50], [80, 24], [40, 12]]) {
    const v = new View({ cols, rows, truecolor: true, wideTerm: true });
    v.crew.sync(mk(15), true); v.frame(0.05, 1);
    for (const l of v.screen.toAnsi().trimEnd().split('\n')) assert.equal(strWidth(l.replace(/\x1b\[[\d;]*m/g, '')), cols);
    assert.ok(!/[▀▌…│●]/.test(v.screen.toAnsi()));
    if (!v.small) {
      v.crew.sync(mk(15).map((a, i) => ({ ...a, state: i % 2 ? 'running' : 'coding' }))); for (let i = 0; i < 400; i++) v.crew.update(0.05);
      for (const r of v.crew.robots.values()) if (r.shown) assert.equal(r.path.length, 0);
      v.crew.sync([]); for (let i = 0; i < 400; i++) v.crew.update(0.05); assert.equal(v.crew.robots.size, 0); v.resize(100, 30); v.crew.sync(mk(5)); v.resize(70, 24); v.frame(0.05, 2);
    }
  }
});
test('差分出力は変化がなければ空、文字幅の計算', () => {
  const s = new Screen(10, 2); s.text(0, 0, '確認a', 1, 2); assert.ok(s.flush()); assert.equal(s.flush(), ''); assert.equal(fit('確認待ち', 6), '確認..');
});
