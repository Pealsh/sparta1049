// node --test tests/*.js
const test = require('node:test');
const assert = require('node:assert');
const A = require('../calc.js');

test('CSV を読める（BOM・改行・引用符・空行）', () => {
  const rows = A.parseCSV('﻿id,name,kill\r\n1,"a,b",10\r\n2,"say ""hi""",0\r\n\r\n');
  assert.deepStrictEqual(rows, [{ id: '1', name: 'a,b', kill: '10' }, { id: '2', name: 'say "hi"', kill: '0' }]);
});

test('先頭の # 行は読み飛ばす', () => {
  const rows = A.parseCSV('# 2026/12/09 2026/12/15\nid,name\n5,x\n');
  assert.deepStrictEqual(rows, [{ id: '5', name: 'x' }]);
});

test('ID のない行（公式の表の下の印など）は落とす', () => {
  const rows = A.members(A.parseCSV('id,name,kill\n1,a,5\n__enhanced_table_bottom_tip__,,\n,b,3\n'));
  assert.strictEqual(rows.length, 1);
});

test('日本語の単位', () => {
  assert.strictEqual(A.jp(5.8e9), '58億');
  assert.strictEqual(A.jp(110539007), '1.11億');
  assert.strictEqual(A.jp(95640282), '9,564万');
  assert.strictEqual(A.jp(12345), '1.2万');
  assert.strictEqual(A.jp(734), '734');
  assert.strictEqual(A.jp(1.3519e12), '1.35兆');
  assert.strictEqual(A.jp('x'), '0');
});

test('日付は月/日', () => {
  assert.strictEqual(A.md('2026-12-09'), '12/9');
  assert.strictEqual(A.md(''), '—');
});

test('期間の合計と動いた人数', () => {
  const s = A.sum([
    { id: '1', kill: '10', collect: '0', help: '0', dead: '2' },
    { id: '2', kill: '0', collect: '5', help: '1', dead: '0' },
    { id: '3', kill: '0', collect: '0', help: '0', dead: '0' },
  ]);
  assert.deepStrictEqual(s, { kill: 10, collect: 5, help: 1, dead: 2, active: 2 });
});

test('上位N人（0の人は出さない）', () => {
  const t = A.top([{ name: 'a', kill: '1' }, { name: 'b', kill: '9' }, { name: 'c', kill: '0' }], 'kill', 10);
  assert.deepStrictEqual(t.map((x) => x.label), ['b', 'a']);
});

test('検索と並べ替え', () => {
  const rows = [{ id: '11', name: 'Bob', kill: '5' }, { id: '22', name: 'alice', kill: '9' }, { id: '33', name: 'Carl', kill: '1' }];
  assert.deepStrictEqual(A.filterSort(rows, { q: '', key: 'kill', dir: -1 }).map((r) => r.id), ['22', '11', '33']);
  assert.deepStrictEqual(A.filterSort(rows, { q: 'AL', key: 'kill', dir: -1 }).map((r) => r.id), ['22']);
  assert.deepStrictEqual(A.filterSort(rows, { q: '33', key: 'kill', dir: -1 }).map((r) => r.id), ['33']);
  assert.deepStrictEqual(A.filterSort(rows, { q: '', key: 'name', dir: 1 }).map((r) => r.name), ['alice', 'Bob', 'Carl']);
});

test('集結ランキングは新しい週が先、週の中は順位順', () => {
  const r = A.rally([
    { week: '2026-12-08', rank: '1', name: 'x', count: '3' },
    { week: '2026-12-15', rank: '2', name: 'y', count: '5' },
    { week: '2026-12-15', rank: '1', name: 'z', count: '9' },
  ], null);
  assert.deepStrictEqual(r.weeks, ['2026-12-15', '2026-12-08']);
  assert.strictEqual(r.week, '2026-12-15');
  assert.deepStrictEqual(r.list.map((x) => x.name), ['z', 'y']);
  assert.strictEqual(A.rally([], null).list.length, 0);
});

test('撃破ポイントの式チェック', () => {
  assert.strictEqual(A.killOk({ kill: '80', t1: '0', t2: '0', t3: '0', t4: '8', t5: '0' }), true);
  assert.strictEqual(A.killOk({ kill: '81', t1: '0', t2: '0', t3: '0', t4: '8', t5: '0' }), false);
});

test('増減は符号を1つだけ付ける', () => {
  assert.strictEqual(A.signed('-84300000'), '−8,430万');
  assert.strictEqual(A.signed('152000000'), '+1.52億');
  assert.strictEqual(A.signed('0'), '±0');
  assert.strictEqual(A.signed(''), '');
  assert.strictEqual(A.signed(undefined), '');
});

test('更新の新しさ（公式が1日遅れなので2日前までは通常）', () => {
  const now = new Date('2026-12-24T21:30:00+09:00');
  assert.deepStrictEqual(A.freshness('2026-12-23', now), { days: 1, stale: false });
  assert.deepStrictEqual(A.freshness('2026-12-22', now), { days: 2, stale: false });
  assert.deepStrictEqual(A.freshness('2026-12-21', now), { days: 3, stale: true });
  assert.deepStrictEqual(A.freshness('', now), { days: null, stale: true });
});

test('日付の差は日本時間で数える', () => {
  assert.strictEqual(A.freshness('2026-12-23', new Date('2026-12-24T00:10:00+09:00')).days, 1);
});

test('今日のデータは from と to が同じ日のときだけ使う', () => {
  const row = { id: '1', name: 'a', kill: '5' };
  assert.strictEqual(A.dayRows([{ ...row, from: '2026-12-23', to: '2026-12-23' }]).length, 1);
  assert.strictEqual(A.dayRows([{ ...row, from: '2026-12-17', to: '2026-12-23' }]).length, 0);
  assert.strictEqual(A.dayRows([]).length, 0);
});

const six = (o) => ({ power: '0', kill: '0', t4: '0', t5: '0', dead: '0', collect: '0', help: '0', ...o });

test('六角グラフの大きさは1位が100。平方根で小さい差も見えるようにする', () => {
  const rows = [six({ id: '1', power: '400', kill: '9' }), six({ id: '2', power: '100', kill: '0' })];
  const s = A.scores(rows);
  assert.strictEqual(s.get('1')[0], 100);
  assert.strictEqual(s.get('2')[0], 50);
  assert.strictEqual(s.get('2')[1], 0);
});

test('全員0の項目は0のまま', () => {
  assert.deepStrictEqual(A.scores([six({ id: '1' })]).get('1'), [0, 0, 0, 0, 0, 0]);
});

test('T4・T5撃破は2つの合計', () => {
  assert.strictEqual(A.axisValue({ t4: '3', t5: '4' }, 'elite'), 7);
  assert.strictEqual(A.AXES.length, 6);
});

test('六角形の頂点は真上から時計回り', () => {
  assert.deepStrictEqual(A.hexPoint(0, 100, 50), [0, -50]);
  assert.deepStrictEqual(A.hexPoint(3, 50, 50), [0, 25]);
  assert.deepStrictEqual(A.hexPoint(1, 100, 100), [86.6, -50]);
});

test('公式評価の文字を六角グラフの点数にする', () => {
  assert.deepStrictEqual(['S', 'A', 'B', 'C', 'D', ''].map(A.gradeScore), [100, 80, 60, 40, 20, 0]);
});

test('項目ごとの順位。同じ数字は同じ順位、0の人は順位なし', () => {
  const rows = [six({ id: '1', kill: '9' }), six({ id: '2', kill: '9' }), six({ id: '3', kill: '4' }), six({ id: '4' })];
  assert.deepStrictEqual(['1', '2', '3', '4'].map((id) => A.rankOf(rows, 'kill', id)), [1, 1, 3, null]);
});

test('上位10人は本人の行も返す', () => {
  const rows = Array.from({ length: 12 }, (_, i) => six({ id: String(i), name: `n${i}`, help: String(i) }));
  const t = A.top(rows, 'help', 10);
  assert.strictEqual(t.length, 10);
  assert.strictEqual(t[0].id, '11');
});

test('住所（#以降）からページを決める', () => {
  assert.deepStrictEqual(A.route('', true), { page: 'home', sub: '', metric: 'kill' });
  assert.deepStrictEqual(A.route('#rank/week/help', true), { page: 'rank', sub: 'week', metric: 'help' });
  assert.deepStrictEqual(A.route('#king/grade', true), { page: 'king', sub: 'grade', metric: 'kill' });
});

test('下の階層が無いときは最初のもの。今日のデータが無ければ1週間', () => {
  assert.strictEqual(A.route('#rank', true).sub, 'day');
  assert.strictEqual(A.route('#rank', false).sub, 'week');
  assert.strictEqual(A.route('#list', false).sub, 'week');
  assert.strictEqual(A.route('#rank/day', false).sub, 'day');
  assert.strictEqual(A.route('#king', false).sub, 'total');
});

test('知らない住所は概要や初期値に戻す', () => {
  assert.strictEqual(A.route('#nazo/x', true).page, 'home');
  assert.strictEqual(A.route('#rank/nazo/nazo', true).sub, 'day');
  assert.strictEqual(A.route('#rank/week/nazo', true).metric, 'kill');
});

test('上位3人と残りに分ける。残りには4位からの順位が付く', () => {
  const list = Array.from({ length: 10 }, (_, i) => ({ id: String(i), label: `n${i}`, value: 100 - i }));
  const p = A.podium(list);
  assert.deepStrictEqual(p.best.map((d) => d.rank), [1, 2, 3]);
  assert.deepStrictEqual(p.rest.map((d) => d.rank), [4, 5, 6, 7, 8, 9, 10]);
  assert.strictEqual(p.rest[0].id, '3');
});

test('3人に満たないときは、いる人だけ', () => {
  assert.deepStrictEqual(A.podium([{ id: '1', label: 'a', value: 5 }]), { best: [{ id: '1', label: 'a', value: 5, rank: 1 }], rest: [] });
  assert.deepStrictEqual(A.podium([]), { best: [], rest: [] });
});

const act = (from, to, o) => six({ id: '1', from, to, ...o });
const snap = (date, ...p) => p.map((x, i) => ({ id: String(i + 1), power: String(x), as_of: date }));

test('前日比と週間比。撃破・戦死・採集は増えた数、戦力は名簿の合計の差', () => {
  const c = A.changes('2026-12-23', {
    day: [act('2026-12-23', '2026-12-23', { kill: '5', dead: '2', collect: '7' })],
    week: [act('2026-12-17', '2026-12-23', { kill: '50', dead: '20', collect: '70' })],
    snap: snap('2026-12-23', 100, 200),
    old: { '2026-12-22': snap('2026-12-22', 100, 190), '2026-12-16': snap('2026-12-16', 100, 250) },
  });
  assert.deepStrictEqual(c.kill, { d1: 5, d7: 50 });
  assert.deepStrictEqual(c.dead, { d1: 2, d7: 20 });
  assert.deepStrictEqual(c.collect, { d1: 7, d7: 70 });
  assert.deepStrictEqual(c.power, { d1: 10, d7: -50 });
});

test('ちょうど7日前が無ければ、8日前か6日前を使い、その日付を返す', () => {
  const c = A.changes('2026-12-23', { day: [], week: [], snap: snap('2026-12-23', 300), old: { '2026-12-15': snap('2026-12-15', 310) } });
  assert.deepStrictEqual(c.power, { d1: null, d7: -10, since: '2026-12-15' });
});

test('古い日の表や、無い日の分は計算しない', () => {
  const c = A.changes('2026-12-24', { day: [act('2026-12-23', '2026-12-23', { kill: '5' })], week: [act('2026-12-17', '2026-12-23', { kill: '50' })], snap: snap('2026-12-23', 300), old: {} });
  assert.deepStrictEqual(c.kill, { d1: null, d7: null });
  assert.deepStrictEqual(c.power, { d1: null, d7: null });
});

test('日付の足し引きは月や年をまたげる', () => {
  assert.strictEqual(A.addDays('2027-01-03', -7), '2026-12-27');
});

test('戦力の比べ方は、両方の日にいる人だけ。出入りした人は混ぜない', () => {
  const p = (id, power, d) => ({ id, power: String(power), as_of: d });
  const c = A.changes('2026-12-23', { day: [], week: [],
    snap: [p('1', 110, '2026-12-23'), p('new', 900, '2026-12-23')],
    old: { '2026-12-22': [p('1', 100, '2026-12-22'), p('gone', 500, '2026-12-22')] } });
  assert.strictEqual(c.power.d1, 10);
});

test('実際の名簿（12/15 と 12/23）で、同じ人どうしの差になる', () => {
  const fs = require('node:fs'); const read = (d) => A.members(A.parseCSV(fs.readFileSync(`${__dirname}/../data/history/${d}.csv`, 'utf8')));
  const c = A.changes('2026-12-23', { day: [], week: [], snap: read('2026-12-23'), old: { '2026-12-15': read('2026-12-15') } });
  assert.strictEqual(Math.round(c.power.d7 / 1e5), 193);
});
