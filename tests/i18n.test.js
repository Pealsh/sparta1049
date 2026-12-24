const test = require('node:test');
const assert = require('node:assert');
const { LANGS, KEYS, make, guess } = require('../i18n.js');

test('ゲームが対応している18の言葉がそろっている', () => {
  assert.deepStrictEqual(LANGS.map(([c]) => c), ['ja', 'ko', 'en', 'zh-Hans', 'zh-Hant', 'ru', 'ar', 'de', 'es', 'fr', 'id', 'it', 'ms', 'pl', 'pt', 'th', 'tr', 'vi']);
});

test('どの言葉も、文が全部あって空がなく、差し込み記号が日本語と同じ', () => {
  const marks = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  const ja = make('ja');
  for (const [code] of LANGS) {
    const l = make(code);
    assert.strictEqual(l.count, KEYS.length, `${code} の文の数`);
    for (const k of KEYS) {
      assert.ok(l.raw(k) && l.raw(k).trim(), `${code} の ${k} が空`);
      if (k !== 'one') assert.strictEqual(marks(l.raw(k)), marks(ja.raw(k)), `${code} の ${k}`);
      if (!['ja', 'zh-Hans', 'zh-Hant'].includes(code)) assert.ok(!/[぀-ヿ一-鿿]/.test(l.raw(k)), `${code} の ${k} に日本語が残っている`);
    }
  }
});

test('大きい数字はその言葉の単位で出す', () => {
  assert.strictEqual(make('ja').short(21618535), '2,162万');
  assert.strictEqual(make('ko').short(21618535), '2,162만');
  assert.strictEqual(make('zh-Hans').short(5.6e9), '56亿');
  assert.strictEqual(make('zh-Hans').short(1.34e12), '1.34万亿');
  assert.strictEqual(make('zh-Hant').short(5.6e9), '56億');
  assert.strictEqual(make('en').short(21618535), '21.62M');
  assert.strictEqual(make('en').short(5.6e9), '5.6B');
  assert.strictEqual(make('en').short(1192), '1,192');
});

test('短い単位が無い言葉では、数字を丸めずに出す', () => {
  assert.strictEqual(make('de').short(13648), '13.648');
});

test('アラビア語は右から左で、数字は同じ字を使う', () => {
  assert.strictEqual(make('ar').rtl, true);
  assert.strictEqual(make('en').rtl, false);
  for (const [c] of LANGS) assert.match(make(c).short(21618535), /^\d/, c);
});

test('日付と増減', () => {
  assert.strictEqual(make('ja').md('2026-12-23'), '12/23');
  assert.strictEqual(make('en').md('2026-12-23'), 'Dec 23');
  assert.strictEqual(make('en').md(''), '—');
  assert.strictEqual(make('en').signed('-84300000'), '−84.3M');
  assert.strictEqual(make('en').signed(''), '');
});

test('端末の言葉から、おすすめを1つ選ぶ', () => {
  assert.strictEqual(guess(['zh-TW', 'en']), 'zh-Hant');
  assert.strictEqual(guess(['zh-CN']), 'zh-Hans');
  assert.strictEqual(guess(['pt-BR']), 'pt');
  assert.strictEqual(guess(['ja-JP']), 'ja');
  assert.strictEqual(guess(['sw', 'ko-KR']), 'ko');
  assert.strictEqual(guess([]), 'en');
});
