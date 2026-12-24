// 色の点検。文字は 4.5 以上、棒グラフは 3 以上の明暗の差をとる
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const css = fs.readFileSync(`${__dirname}/../style.css`, 'utf8');
const c = (name) => { const m = css.match(new RegExp(`--${name}:(#[0-9a-f]{6})`)); assert.ok(m, `--${name} がない`); return m[1]; };
const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('文字が読める明暗の差がある', () => {
  for (const bg of ['bg', 'up', 'up2']) for (const fg of ['fg', 'sub']) assert.ok(ratio(c(fg), c(bg)) >= 4.5, `${fg} と ${bg}: ${ratio(c(fg), c(bg)).toFixed(1)}`);
  assert.ok(ratio(c('fg'), c('on')) >= 4.5, '選択中の文字');
  assert.ok(ratio(c('bg'), c('btn')) >= 4.5, 'ボタンの文字');
  for (const bg of ['up', 'up2']) assert.ok(ratio(c('hot'), c(bg)) >= 3, `大きい数字と ${bg}`);
});

test('棒グラフと枠は背景から見分けられる', () => {
  assert.ok(ratio(c('bar'), c('up')) >= 3, ratio(c('bar'), c('up')).toFixed(1));
  for (const bg of ['bg', 'up']) assert.ok(ratio(c('neon'), c(bg)) >= 3);
});

test('箱には同じネオンの枠を使う', () => {
  const rule = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/([^{}]+)\{box-shadow:var\(--frame\)\}/);
  assert.ok(rule, '枠の決まりがない');
  for (const box of ['.panel', '.kpi', '.pod', 'dialog', '#langpop', '#langs button']) assert.ok(rule[1].split(',').some((x) => x.trim() === box), box);
});
