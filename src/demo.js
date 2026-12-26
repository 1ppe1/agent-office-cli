const TEAM = ['planner', 'frontend', 'backend', 'tester', 'reviewer', 'researcher', 'docs'];
const WORK = {
  coding: ['checkout.tsx を編集', 'api/orders.ts を編集', 'schema.sql を編集', 'README.md を編集'],
  running: ['テストを実行', 'ビルドを実行', '型チェックを実行'],
  reading: ['auth.ts を確認', 'APIの仕様を調査', '過去のIssueを検索'],
  thinking: ['設計を検討中', '原因を切り分け中'], waiting: ['本番DBの変更を許可しますか?', 'npm install を許可しますか?'],
  error: ['テストが2件失敗'], done: ['PRを作成しました'], idle: ['次の指示待ち'],
};
const NEXT = {
  coding: ['running', 'running', 'reading', 'waiting', 'thinking'], running: ['coding', 'coding', 'error', 'done', 'thinking'], reading: ['thinking', 'coding', 'coding'],
  thinking: ['coding', 'reading', 'coding'], waiting: ['running', 'coding'], error: ['coding', 'reading'], done: ['idle'], idle: ['thinking', 'reading'],
};
const START = ['thinking', 'coding', 'running', 'waiting', 'reading', 'idle', 'coding'];
export function createDemo(rand = Math.random) {
  const pick = a => a[Math.floor(rand() * a.length)];
  const team = TEAM.map((name, i) => ({ id: name, name, state: START[i], detail: WORK[START[i]][i % WORK[START[i]].length], since: Date.now() - i * 13e3, next: 4 + rand() * 10 }));
  return dt => {
    for (const a of team) if ((a.next -= dt) <= 0) { a.state = pick(NEXT[a.state]); a.detail = pick(WORK[a.state]); a.since = Date.now(); a.next = a.state === 'done' ? 6 : 7 + rand() * 10; }
    return team.map(({ next, ...a }) => a);
  };
}
