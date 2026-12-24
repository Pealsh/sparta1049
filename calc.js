// 1049王国 — 計算だけ。画面は app.js、テストは tests/。
(function (root) {
  'use strict';

  const N = (v) => { const n = +v; return Number.isFinite(n) ? n : 0; };

  function parseCSV(text) {
    text = String(text).replace(/^﻿/, '');
    const out = []; let row = []; let cell = ''; let q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); out.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); out.push(row); }
    const lines = out.filter((r) => !(r.length === 1 && r[0].trim() === '') && !String(r[0]).startsWith('#'));
    if (!lines.length) return [];
    const head = lines[0].map((h) => h.trim());
    return lines.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] === undefined ? '' : r[i]])));
  }

  const members = (rows) => rows.filter((r) => /^\d+$/.test(String(r.id || '').trim()));

  function jp(n, u = ['万', '億', '兆']) {
    n = N(n);
    const a = Math.abs(n);
    const t = (x, d) => (+x.toFixed(d)).toLocaleString('ja-JP');
    if (a >= 1e12) return t(n / 1e12, 2) + u[2];
    if (a >= 1e8) return t(n / 1e8, a >= 1e10 ? 0 : 2) + u[1];
    if (a >= 1e4) return t(n / 1e4, a >= 1e6 ? 0 : 1) + u[0];
    return n.toLocaleString('ja-JP');
  }

  function md(s) { const m = String(s || '').match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/); return m ? `${+m[2]}/${+m[3]}` : '—'; }

  function sum(rows) {
    const s = { kill: 0, collect: 0, help: 0, dead: 0, active: 0 };
    rows.forEach((r) => {
      s.kill += N(r.kill); s.collect += N(r.collect); s.help += N(r.help); s.dead += N(r.dead);
      if (N(r.kill) > 0 || N(r.collect) > 0 || N(r.help) > 0) s.active += 1;
    });
    return s;
  }

  const top = (rows, f, n) => rows.slice().sort((a, b) => N(b[f]) - N(a[f])).filter((r) => N(r[f]) > 0)
    .slice(0, n).map((r) => ({ id: r.id, label: r.name, value: N(r[f]) }));

  // 並べた10人を、別枠の上位3人と残りに分ける
  function podium(list) {
    const all = list.map((d, i) => ({ ...d, rank: i + 1 }));
    return { best: all.slice(0, 3), rest: all.slice(3) };
  }

  function filterSort(rows, st) {
    const q = String(st.q || '').trim().toLowerCase();
    const list = q ? rows.filter((r) => String(r.name).toLowerCase().includes(q) || String(r.id).includes(q)) : rows.slice();
    list.sort((a, b) => st.key === 'name'
      ? st.dir * String(a.name).localeCompare(String(b.name), 'ja', { sensitivity: 'base' })
      : st.dir * (N(a[st.key]) - N(b[st.key])));
    return list;
  }

  function rally(rows, want) {
    const weeks = [...new Set(rows.map((r) => r.week).filter(Boolean))].sort().reverse();
    const week = weeks.includes(want) ? want : (weeks[0] || null);
    const list = rows.filter((r) => r.week === week).sort((a, b) => N(a.rank) - N(b.rank));
    return { weeks, week, list };
  }

  const killOk = (r) => Math.abs(N(r.t1) * 0.2 + N(r.t2) * 2 + N(r.t3) * 4 + N(r.t4) * 10 + N(r.t5) * 20 - N(r.kill)) < 1;

  // 増減。プラスもマイナスも符号は1つ。空なら空のまま
  function signed(v, fmt = jp) {
    if (v === undefined || v === null || String(v).trim() === '') return '';
    const n = N(v);
    if (n === 0) return '±0';
    return (n > 0 ? '+' : '−') + fmt(Math.abs(n));
  }

  // 公式ツールは1日遅れ。3日以上前なら「更新待ち」
  function freshness(date, now) {
    const t = Date.parse(String(date || '') + 'T00:00:00Z');
    if (Number.isNaN(t)) return { days: null, stale: true };
    const jst = Math.floor(((now || new Date()).getTime() + 9 * 36e5) / 864e5);
    const days = jst - t / 864e5;
    return { days, stale: days > 2 };
  }

  // 1日分の表だけを通す（週の表が間違って置かれても「今日」と出さない）
  const dayRows = (rows) => members(rows).filter((r) => r.from && r.from === r.to);

  // ---------- 前日比・週間比 ----------
  const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  // 王国全体の公式の数字は「56億」のように丸めてあり、引き算できない。名簿の人の数字から出す。
  // 出入りした人を混ぜると大きくずれるので、戦力は両方の日にいる人だけで比べる。
  // old は { 日付: その日の名簿 }。7日前が無ければ8日前か6日前で比べ、since に日付を入れる
  function changes(date, { day, week, snap, old }) {
    const one = day.length && day[0].to === date ? sum(day) : null;
    const seven = week.length && week[0].to === date && week[0].from === addDays(date, -6) ? sum(week) : null;
    const now = snap.length && snap[0].as_of === date;
    const same = (rows) => { const was = new Map(rows.map((r) => [r.id, N(r.power)])); return snap.reduce((s, r) => (was.has(r.id) ? s + N(r.power) - was.get(r.id) : s), 0); };
    const at = (n) => { const d = addDays(date, n); return now && old[d] && old[d].length ? { d, diff: same(old[d]) } : null; };
    const w = at(-7) || at(-8) || at(-6); const y = at(-1);
    const power = { d1: y && y.diff, d7: w && w.diff };
    if (w && w.d !== addDays(date, -7)) power.since = w.d;
    const grown = (k) => ({ d1: one && one[k], d7: seven && seven[k] });
    return { power, kill: grown('kill'), dead: grown('dead'), collect: grown('collect') };
  }

  // ---------- 六角グラフ ----------
  const AXES = [['power', 'power'], ['kill', 's_kill'], ['elite', 's_elite'], ['dead', 'dead'], ['collect', 's_collect'], ['help', 's_help']] /* 項目, 文の名前 */;
  const axisValue = (r, k) => (k === 'elite' ? N(r.t4) + N(r.t5) : N(r[k]));

  // 6つの軸の大きさ。その項目の1位を100とする。
  // 一部の人だけ桁違いに大きいので、平方根をとって普通の人の形も見えるようにする
  function scores(rows) {
    const max = AXES.map(([k]) => Math.max(0, ...rows.map((r) => axisValue(r, k))));
    return new Map(rows.map((r) => [r.id, AXES.map(([k], i) => (max[i] ? Math.round(1000 * Math.sqrt(axisValue(r, k) / max[i])) / 10 : 0))]));
  }

  function hexPoint(i, score, r) {
    const a = (i * 60 - 90) * Math.PI / 180;
    const d = r * score / 100;
    return [Math.round(Math.cos(a) * d * 100) / 100 + 0, Math.round(Math.sin(a) * d * 100) / 100 + 0];
  }
  const gradeScore = (g) => ({ S: 100, A: 80, B: 60, C: 40, D: 20 }[g] || 0);

  function rankOf(rows, k, id) {
    const me = rows.find((r) => r.id === id); const v = me ? axisValue(me, k) : 0;
    return v > 0 ? 1 + rows.filter((r) => axisValue(r, k) > v).length : null;
  }

  // ---------- ページの階層 ----------
  const TREE = { home: [], rank: ['day', 'week', 'period', 'power', 'rally'], list: ['day', 'week', 'period'], king: ['total', 'grade'] };
  const METRICS = ['kill', 'collect', 'help', 'dead'];
  function route(hash, hasDay) {
    const [p, s, m] = String(hash || '').replace(/^#/, '').split('/');
    const page = Object.hasOwn(TREE, p) ? p : 'home';
    const keys = TREE[page];
    const first = keys[0] === 'day' && !hasDay ? 'week' : keys[0] || '';
    return { page, sub: keys.includes(s) ? s : first, metric: METRICS.includes(m) ? m : 'kill' };
  }

  const api = { N, parseCSV, members, jp, md, sum, top, podium, filterSort, rally, killOk, signed, freshness, dayRows, addDays, changes, AXES, axisValue, scores, hexPoint, gradeScore, rankOf, TREE, METRICS, route };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
