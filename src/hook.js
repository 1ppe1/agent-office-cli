// Claude Code の hook (stdinのJSON) をオフィスの状態に変換する。
// https://code.claude.com/docs/en/hooks
import path from 'node:path';
import { put, remove, get } from './store.js';

const base = p => (p ? path.basename(String(p)) : '');

export function toolState(tool = '', input = {}) {
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) return ['coding', base(input.file_path || input.notebook_path)];
  // コマンド全文は秘密情報を含みうるので、説明か先頭の単語だけ残す
  if (/^(Bash|PowerShell)$/.test(tool)) return ['running', input.description || String(input.command || '').trim().split(/\s+/)[0]];
  if (tool === 'Read') return ['reading', base(input.file_path)];
  if (/^(Grep|Glob|WebSearch|WebFetch|LS)$/.test(tool)) return ['reading', tool];
  if (/^(Task|Agent)$/.test(tool)) return ['thinking', `委任: ${input.description || ''}`];
  if (tool === 'AskUserQuestion') return ['waiting', '質問があります'];
  if (tool === 'ExitPlanMode') return ['waiting', '計画の確認待ち'];
  return ['running', tool];
}

export function handleHook(ev) {
  const sid = ev.session_id;
  if (!sid) return;
  const sub = ev.agent_id;
  const id = sub ? `${sid}/${sub}` : sid;
  const who = { id, name: sub ? ev.agent_type || 'subagent' : base(ev.cwd) || 'claude', parent: sub ? sid : null };
  const set = (state, detail = '') => put({ ...who, state, detail });
  switch (ev.hook_event_name) {
    case 'SessionStart': return set('idle', 'セッション開始');
    case 'UserPromptSubmit': return set('thinking', '依頼を確認中');
    case 'SubagentStart': return set('thinking', '作業開始');
    case 'PreToolUse': return set(...toolState(ev.tool_name, ev.tool_input));
    case 'PostToolUse': return set('thinking', '次の手を検討中');
    case 'PostToolUseFailure': return set('error', `${ev.tool_name || 'ツール'} が失敗`);
    case 'Notification':
      if (/^(permission_prompt|elicitation_dialog|elicitation_url_dialog|agent_needs_input)$/.test(ev.notification_type)) return set('waiting', '許可・回答が必要です');
      if (ev.notification_type === 'idle_prompt' && get(id)?.state !== 'waiting') return set('idle', '次の指示待ち');
      return;
    case 'Stop': case 'SubagentStop': return set('done', '作業完了');
    case 'SessionEnd': return remove(sid);
  }
}

export function hookSettings(command) {
  const events = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PostToolUseFailure',
    'Notification', 'SubagentStart', 'SubagentStop', 'Stop', 'SessionEnd'];
  return { hooks: Object.fromEntries(events.map(e => [e, [{ hooks: [{ type: 'command', command, timeout: 5 }] }]])) };
}
