// data/ の CSV が正しい形かを確かめる。GPT が上げたファイルの点検にも使う。
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const A = require('../calc.js');

const dir = path.join(__dirname, '..', 'data');
const read = (f) => A.parseCSV(fs.readFileSync(path.join(dir, f), 'utf8'));
const ACT = ['id', 'name', 'power', 'max_power', 'kill', 't1', 't2', 't3', 't4', 't5', 'dead', 'collect', 'help', 'from', 'to'];
const has = (f) => fs.existsSync(path.join(dir, f));

for (const [file, days] of [['members_day.csv', 1], ['members_week.csv', 7], ['members_period.csv', 14]]) {
  test(`${file} の列・期間・撃破ポイント`, { skip: !has(file) && 'まだ届いていない' }, () => {
    const all = read(file);
    const rows = A.members(all);
    assert.ok(rows.length >= 20, '人数が少なすぎる');
    assert.strictEqual(rows.length, all.length, '人ではない行がある');
    ACT.forEach((c) => assert.ok(c in rows[0], `列 ${c} がない`));
    const span = (Date.parse(rows[0].to) - Date.parse(rows[0].from)) / 864e5 + 1;
    assert.strictEqual(span, days, '期間の日数が違う');
    assert.ok(rows.every((r) => r.from === rows[0].from && r.to === rows[0].to), '日付がそろっていない');
    assert.deepStrictEqual(rows.filter((r) => !A.killOk(r)).map((r) => r.name), [], '撃破ポイントが計算と合わない');
  });
}

test('members_snapshot.csv と kingdom_1049.csv', () => {
  const s = A.members(read('members_snapshot.csv'));
  assert.ok(s.length >= 50 && s.every((r) => /^\d+$/.test(r.power)));
  const k = read('kingdom_1049.csv').map((r) => r.key);
  ['power', 'kill', 'dead', 'collect', 't5', 't4', 't3', 't2', 't1', 'latest_kvk_kill'].forEach((x) => assert.ok(k.includes(x), x));
});

test('history/ の名簿は、ファイル名と中の日付が同じ', () => {
  const files = fs.readdirSync(path.join(dir, 'history')).filter((f) => f.endsWith('.csv'));
  assert.ok(files.length > 0);
  for (const f of files) {
    const rows = A.members(read(`history/${f}`));
    assert.ok(rows.length >= 50, `${f} の人数が少なすぎる`);
    assert.ok(rows.every((r) => `${r.as_of}.csv` === f && /^\d+$/.test(r.power)), `${f} の日付か戦力がおかしい`);
  }
});
