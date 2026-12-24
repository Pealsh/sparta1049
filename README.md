# 1049王国 戦士の記録

Rise of Kingdoms 王国1049の戦績ページ。`data/` の CSV を差し替えると、開き直したときに新しい数字になります。

- 毎日: ChatGPT に `chatgpt_prompt.md` の文を送る。GPT が CSV を作り、`rok1049` とこのリポジトリの両方の `data/` に上げる
- 前日比・週間比: `data/history/日付.csv`（その日の `members_snapshot.csv` の写し）を使う。無い日は「—」になる
- 毎週: 集結ランキングの画像を ChatGPT に送り、両方の `data/rally.csv`（列: week,rank,name,count）に行を足してもらう
- 手元で見る: `node preview.mjs` を動かして http://localhost:8049 を開く
- 言葉: 18種類。文は `i18n.js` にある。文を足すときは全部の言葉に足す（足りないと点検で分かる）
- 点検: `node --test tests/*.js`（データの形と撃破ポイントの計算も調べる）
- 写真: メトロポリタン美術館の公開画像（CC0）を加工。出典のリンクはページの一番下
