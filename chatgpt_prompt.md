（毎日、ChatGPT のエージェントモードに貼り付ける文）

Rise of Kingdoms の公式ツールから王国 1049 のデータを取り、CSV ファイル6つを作って、GitHub の2つのリポジトリに上げてください。ログインを求められたら、私がログインするまで待ってください。

## 1. メンバーの表（4つ）
https://rok-game-tools-global.lilith.com/statsExport/detail?locale=en を開きます。
- 画面右上の「Data updated to YYYY/MM/DD」の日付を D とします。
- 左上の日付欄を押すと「Select Time」が出ます。開始日→終了日→Confirm の順に押して期間を選びます。開いた直後の期間は表が0件のことがあるので、必ず選び直してください。
- 表は下までスクロールして、最後の人まで全員を取ってください。数字は「1.2M」のような省略ではなく、省略されていない数字にしてください。
- 表の下にある説明の行（人ではない行）は入れないでください。
- ファイルは UTF-8 で保存し、名前の特殊な文字はそのまま残してください。名前にカンマや " が入っている人は、CSV の決まりどおり " で囲んでください。

作るファイル:
- members_day.csv … 期間 D〜D（同じ日を2回押す）。今日の1日分
- members_week.csv … 期間 Dの6日前〜D
- members_period.csv … 期間 Dの13日前〜D
- 上の3つの列は同じ: id,name,power,max_power,kill,t1,t2,t3,t4,t5,dead,collect,help,from,to
- members_snapshot.csv … 期間 D〜D。列: id,name,power,max_power,as_of（members_day.csv と同じ画面から作れます）
- history/D の日付.csv（例: history/2026-12-23.csv）… members_snapshot.csv とまったく同じ中身。前日比と週間比に使います

列の意味: id=総督ID、name=名前、power=戦力、max_power=最高戦力、kill=撃破ポイント、t1〜t5=T1〜T5の撃破数、dead=戦死、collect=資源採集量、help=同盟支援（援助）の回数、as_of/from/to=日付（2026-12-15 の形）。from と to は期間の開始日と終了日で、全部の行に同じ日付を入れてください。members_day.csv は from も to も D です。

## 2. 王国全体（1つ）
https://rok-game-tools-global.lilith.com/statsExport/total?locale=en を開きます。
- kingdom_1049.csv … 列: key,label,value,change,as_of
- 行は次の10個（key,label の順）: power,総戦力 / kill,撃破ポイント / dead,戦死 / collect,資源採集量 / t5,T5撃破 / t4,T4撃破 / t3,T3撃破 / t2,T2撃破 / t1,T1撃破 / latest_kvk_kill,直近KvKの撃破ポイント
- value は数字（5.8B なら 5800000000）。数字にマウスを乗せて省略されていない数字が出るときは、そちらを使ってください。change は増減の数字（減っていればマイナス。なければ空）、as_of は D。

## 3. 上げる前の点検
次のどちらかに当てはまったら、何も上げずに私に知らせてください。
- 表の人数が20人より少ない
- 撃破ポイント（kill）が T1×0.2 + T2×2 + T3×4 + T4×10 + T5×20 と合わない人がいる

次のどちらかに当てはまったら、members_day.csv だけ上げずに残りを上げて、そのことを知らせてください。
- 1日分（D〜D）を選べない、または1日分の表に撃破や採集の列が出ていない
- members_day.csv の撃破や採集が、members_week.csv の同じ人の数字より大きい（1日分ではなく累計が出ている）

## 4. GitHub に上げる
同じファイルを、次の2つのリポジトリの data/ フォルダ（main ブランチ）に入れてください。同じ名前のファイルがあれば上書きし、無ければ新しく作ります（members_day.csv は最初だけ新しく作ることになります）。
1. https://github.com/Pealsh/rok1049
2. https://github.com/Pealsh/sparta1049

history/ のファイルは sparta1049 の data/history/ だけに新しく足します。前の日の history/ のファイルは消さないでください。

- コミットの説明は、どちらも「データ更新 D の日付」（例: データ更新 2026-12-23）
- この6つ以外のファイルは変えない・消さない
- 片方だけ失敗したら、どちらが失敗したかを知らせる

## 5. 最後に
D の日付、4つの表の人数、2つのリポジトリに上げられたかどうかを教えてください。数分後に https://pealsh.github.io/sparta1049/ を開き、D の日付が出ているかも確かめてください。
