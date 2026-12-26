# agent-office-cli

AIエージェントの働きぶりを、ターミナルのドット絵オフィスで見るCLIです。
エージェントはロボット社員になり、状態に応じてオフィスの中を歩いて移動します。外部ライブラリには依存していません。

![デモ画面](docs/demo.gif)

## 始める (Node.js 20以上)

```sh
npm link            # agent-office コマンドを使えるようにする
agent-office demo   # ダミーの7人で動きを見る
agent-office        # 実際のエージェントを見る
```

`npm link` を使わない場合は `node bin/agent-office.js demo` でも動きます。

## 状態と居場所

| 状態 | 表示 | 居場所 |
|---|---|---|
| `coding` | 実装中 | 自分の机。画面にコードが流れる |
| `running` | 実行中 | サーバーラック |
| `reading` | 調査中 | 本棚 |
| `thinking` | 思考中 | ホワイトボード |
| `waiting` | 確認待ち | 机で挙手。上部バーにも件数を表示 |
| `error` | エラー | 机で頭を抱える |
| `done` | 完了 | 喜んだあとラウンジへ |
| `idle` | 休憩中 | ラウンジ |

机の数は端末の大きさで変わります (120x40で8席)。席に収まらない人は名簿にだけ表示します。
端末が60x24より小さい時は、名簿だけの表示になります。

## Claude Code とつなぐ

```sh
agent-office hooks-config
```

表示されたJSONの `hooks` を `~/.claude/settings.json` (全プロジェクト) か `.claude/settings.json` (そのプロジェクトだけ) に追加します。
すでに `hooks` がある場合は、上書きせずイベントごとの配列に足してください。サブエージェントは別のロボットとして出勤します。

保存するのは、プロジェクト名、ツール名、ファイル名、コマンドやサブエージェントへの依頼の短い説明(コマンドに説明がなければ先頭の単語)だけです。コマンド全文やプロンプトは保存しません。保存先は手元の `~/.agent-office` です。

## ほかのエージェントとつなぐ

```sh
agent-office emit --id bot1 --name 調査係 --state reading --detail "論文を検索"
agent-office leave --id bot1
agent-office run --name builder -- npm test   # 任意のコマンドを包む
```

## AIエージェント自身が読む

```sh
agent-office status --json
```

## 操作

`Tab` で1人ずつ選んで作業内容を表示、`0` で解除、`p` で名簿の表示切替、`q` で終了。

## 表示がおかしい時

- 色が粗い: `--color true` (24bit色に対応した端末の場合)
- 色が化ける: `--color 256`
- 絵が粗い: 端末の設定で「曖昧幅文字」を半角にする
- SSH越しで重い: `--fps 8`

`npm test` でテストを実行できます。
