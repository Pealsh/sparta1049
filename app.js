// 1049王国 — 画面。data/ の CSV を読んで描く。計算とページの階層は calc.js、言葉は i18n.js。
(function () {
  'use strict';
  const C = window.Calc;
  const { N, parseCSV, members, sum, top, podium, filterSort, rally, freshness, dayRows, addDays, changes, AXES, axisValue, scores, hexPoint, gradeScore, rankOf, TREE, METRICS, route } = C;
  const { LANGS, make, guess } = window.I18n;
  let L = make('ja'); // 今の言葉。setLang() で替わる
  const t = (k, v) => L.t(k, v);
  const $ = (s) => document.querySelector(s);
  const fillEl = (e, attrs, kids) => {
    Object.entries(attrs).forEach(([k, v]) => { if (v !== null && v !== undefined) e.setAttribute(k, v); });
    e.append(...kids.flat().filter((k) => k !== null && k !== ''));
    return e;
  };
  const h = (tag, attrs = {}, ...kids) => fillEl(document.createElement(tag), attrs, kids);
  const sv = (tag, attrs = {}, ...kids) => fillEl(document.createElementNS('http://www.w3.org/2000/svg', tag), attrs, kids);
  const btn = (attrs, fn, ...kids) => { const b = h('button', { type: 'button', ...attrs }, ...kids); b.addEventListener('click', fn); return b; };
  // 動きの量。端末で「視差効果を減らす」がオンなら控えめ（すべる動きなし）。メニューのボタンで変えられる
  const saved = (k, v) => { try { if (v) localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } };
  let calm = (saved('motion') || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'calm' : 'full')) === 'calm';
  function motionButtons() {
    document.documentElement.dataset.motion = calm ? 'calm' : 'full';
    document.querySelectorAll('.motion').forEach((b) => { b.textContent = t(calm ? 'motion0' : 'motion1'); });
  }
  const full = (v) => L.full(v);
  const say = (f, v) => (f === 'help' ? t('times', { n: L.short(v) }) : L.short(v));
  const range = (r) => (!r ? '' : r.from === r.to ? t('one', { d: L.md(r.to) }) : L.md(r.from) + (L.cjk ? '〜' : ' – ') + L.md(r.to));
  const topN = (k, n) => `${t(k)}${L.cjk ? ' ' : ' – '}${t('top', { n })}`;
  const note = (t) => h('p', { class: 'note' }, t);
  const panel = (title, ...kids) => h('section', { class: 'panel' }, h('h2', {}, title), ...kids);
  const failed = () => h('div', { class: 'panel' }, note(t('fail')));

  // 通信が切れたら2回まで読み直す。ファイルが無い（404）ときは空のまま進む
  async function load(name) {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(`data/${name}.csv?v=${Date.now()}`, { cache: 'no-store' });
        if (r.ok) return parseCSV(await r.text());
        if (r.status === 404) return [];
      } catch (e) { /* 下で待ってから読み直す */ }
      await new Promise((ok) => setTimeout(ok, 300 * (i + 1)));
    }
    return [];
  }

  // 「2,162万」を、数字と小さい単位に分ける
  function num(text, raw) {
    const m = String(text).match(/^(\u200e?[+−±]?\d(?:[\d.,’\u00a0\u202f]*\d)?)(.*)$/) || [null, text, ''];
    return h('span', { class: 'n', title: raw === undefined ? null : full(raw) }, m[1], m[2] ? h('small', {}, m[2]) : '');
  }

  // ---------- 動き ----------
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  const move = (el, frames, ms = 280, opt = {}) => { if (el) el.animate(frames, { duration: ms, easing: EASE, fill: 'backwards', ...opt }); };
  // 選択中の面を、書き直す前の場所から新しい場所へすべらせる。控えめのときはその場で明るくする
  function slide(sel, redraw) {
    const spot = () => { const e = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length); return e && { e, r: e.getBoundingClientRect() }; };
    const a = spot(); redraw(); const b = spot();
    if (!a || !b || (a.r.x === b.r.x && a.r.y === b.r.y)) return;
    const from = calm ? { opacity: 0 } : { transform: `translate(${a.r.x - b.r.x}px,${a.r.y - b.r.y}px) scale(${a.r.width / b.r.width},${a.r.height / b.r.height})` };
    move(b.e, [from, calm ? { opacity: 1 } : { transform: 'none' }], 320, { pseudoElement: '::before' });
  }
  const lengths = (root) => [...root.querySelectorAll('.fill')].map((f) => +f.style.getPropertyValue('--p'));
  // 棒を、前の長さ（無ければ0）から新しい長さへ伸び縮みさせる。上位3人の枠は1位から順に出す
  function grow(root, before = []) {
    root.querySelectorAll('.pod').forEach((e, i) => enter(e, 0, 16, i * 70));
    root.querySelectorAll('.bars').forEach((ol) => [...ol.children].forEach((li, i) => {
      const f = li.querySelector('.fill'); const n = li.querySelector('.n'); const now = +f.style.getPropertyValue('--p') || 0.001;
      const ratio = (before[i] || 0) / now; const delay = Math.min(i, 12) * 22;
      move(f, [{ transform: `scaleX(${ratio})` }, { transform: 'none' }], 460, { delay });
      move(li.querySelector('.nm'), [{ opacity: 0 }, { opacity: 1 }], 240, { delay });
      // 数字は棒の先についていく（スマホでは棒の上にあるので動かさない）
      const beside = getComputedStyle(n.parentElement).display !== 'contents';
      move(n, [{ transform: beside ? `translateX(${f.offsetWidth * (ratio - 1) * (L.rtl ? -1 : 1)}px)` : 'none' }, { transform: 'none' }], 460, { delay });
      move(n, [{ opacity: 0 }, { opacity: 1 }], 240, { delay });
    }));
  }
  const enter = (el, x, y, delay = 0) => { x *= L.rtl ? -1 : 1; move(el, [{ opacity: 0, transform: calm ? 'none' : `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], 320, { delay }); };

  // ---------- グラフ ----------
  function bars(list, { f = '', plain = false, rest = false, tap = null, can = () => true } = {}) {
    if (!list.length) return note(t('none'));
    const max = Math.max(...list.map((d) => d.value)) || 1;
    return h('ol', { class: `bars${plain ? ' plain' : ''}${rest ? ' rest' : ''}${tap ? ' tap' : ''}` }, list.map((d, i) => h('li', {},
      h('span', { class: 'rk' }, String(d.rank || i + 1)),
      tap && can(d.id) ? btn({ class: 'cover nm' }, () => tap(d.id), h('bdi', {}, d.label)) : h('bdi', { class: 'nm' }, d.label),
      h('span', { class: 'run' }, h('span', { class: 'fill', style: `--p:${(d.value / max).toFixed(4)}` }), num(say(f, d.value), d.value)))));
  }
  const short = (list, f) => (list.length ? h('ol', { class: 'list' }, list.map((d, i) => h('li', {},
    h('span', { class: 'rk' }, String(i + 1)), h('bdi', { class: 'nm' }, d.label), num(say(f, d.value), d.value)))) : note(t('none')));

  // 六角グラフ。中心から1回だけ広がる
  function radar(labels, texts, vals, label, rings = [25, 50, 75, 100]) {
    const pts = (v) => v.map((x, i) => hexPoint(i, x, 100).join(',')).join(' ');
    const at = [[0, -130, 'middle'], [100, -62, 'start'], [100, 52, 'start'], [0, 122, 'middle'], [-100, 52, 'end'], [-100, -62, 'end']];
    const shape = sv('polygon', { class: 'shape' }); const dots = vals.map(() => sv('circle', { r: 4.5 }));
    const paint = (k) => {
      const v = vals.map((x) => x * k); shape.setAttribute('points', pts(v));
      dots.forEach((d, i) => { const p = hexPoint(i, v[i], 100); d.setAttribute('cx', p[0]); d.setAttribute('cy', p[1]); });
    };
    paint(0);
    {
      let t0 = null;
      const step = (t) => { t0 = t0 === null ? t : t0; const p = Math.min(1, (t - t0) / 420); paint(1 - (1 - p) ** 3); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    return sv('svg', { class: 'radar', viewBox: '-200 -148 400 294', role: 'img', 'aria-label': label },
      rings.map((v) => sv('polygon', { class: `ring${v === 100 ? ' out' : ''}`, points: pts(Array(6).fill(v)) })),
      labels.map((_, i) => { const p = hexPoint(i, 100, 100); return sv('line', { class: 'spoke', x1: 0, y1: 0, x2: p[0], y2: p[1] }); }),
      shape, dots, labels.map((l, i) => sv('text', { x: at[i][0], y: at[i][1], 'text-anchor': at[i][2] }, l, sv('tspan', { class: 'val', x: at[i][0], dy: 19 }, texts[i]))));
  }
  function personRadar(rows, r) {
    const texts = AXES.map(([k]) => say(k, axisValue(r, k)));
    return radar(AXES.map(([, l]) => t(l)), texts, scores(rows).get(r.id), `${r.name}: ${AXES.map(([, l], i) => `${t(l)} ${texts[i]}`).join(', ')}`);
  }

  // 名前を押したときに出る、1人の詳しい記録
  function openPerson(rows, id) {
    const r = rows.find((x) => x.id === id); if (!r) return;
    const d = $('#person');
    d.replaceChildren(
      h('div', { class: 'bar' }, h('div', {}, h('h2', { id: 'person-name' }, h('bdi', {}, r.name)), h('p', { class: 'note' }, h('bdi', {}, range(r)), '\u3000', h('bdi', {}, `ID ${r.id}`))), btn({ class: 'close' }, () => d.close(), t('close'))),
      personRadar(rows, r),
      h('ul', { class: 'facts' }, AXES.map(([k, l]) => { const p = rankOf(rows, k, id); const v = axisValue(r, k); return h('li', {}, h('span', {}, t(l)), num(say(k, v), v), h('span', {}, p ? t('pos', { n: p }) : '—')); })));
    d.showModal(); d.scrollTop = 0;
  }

  // ---------- ページ ----------
  let D; let hasDay = false; let metric = 'kill';
  const ROWS = () => ({ day: D.day, week: D.week, period: D.period });

  // アクティブ人数のカード
  const active = (n, all) => h('div', { class: 'kpi' }, h('span', {}, t('active')), h('span', { class: 'n' }, full(n), h('small', {}, ` / ${t('people', { n: full(all) })}`)));

  // 今日の1位から3位。1位だけ大きい枠で、六角グラフも出す
  const pods = (best, rows, f) => h('ol', { class: 'pods' }, best.map((d) => h('li', { class: `pod${d.rank === 1 ? ' first' : ''}` },
    h('div', {}, note(t('pos', { n: d.rank })), btn({ class: 'cover who' }, () => openPerson(rows, d.id), h('bdi', {}, d.label)), num(say(f, d.value), d.value)),
    d.rank === 1 ? personRadar(rows, rows.find((r) => r.id === d.id)) : '')));

  // 数字のカードと、押した項目の1位から10位。wide は右に残り3項目も並べる（ランキングのページ）
  function board(rows, sub, wide) {
    const s = sum(rows); const tap = (id) => openPerson(rows, id);
    const box = h('div', { class: 'grid' });
    const choose = (f, focus) => {
      metric = f;
      if (wide) { history.replaceState(null, '', `#rank/${sub}/${f}`); menu(route(location.hash, hasDay)); }
      const before = lengths(box);
      slide('.kpi[aria-pressed="true"]', draw);
      grow(box, before); enter($('#big'), 20, 0);
      box.querySelectorAll('.swap').forEach((e, i) => enter(e, -16, 0, i * 40));
      if (focus) { const e = $('#big'); const y = e.getBoundingClientRect().top; e.focus({ preventScroll: true }); if (y < 0 || y > innerHeight * 0.7) e.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }
    };
    const draw = () => {
      const list = top(rows, metric, 10); const name = h('h2', { id: 'big', tabindex: '-1' }, topN(metric, 10));
      const { best, rest } = podium(list); const split = sub === 'day' && best.length > 0;
      const main = !split ? h('section', { class: 'panel' }, name, bars(list, { f: metric, tap }))
        : rest.length ? h('div', { class: 'panel' }, bars(rest, { f: metric, tap, rest: true })) : '';
      box.replaceChildren(
        h('div', { class: 'kpis' }, METRICS.map((f) => btn({ class: 'kpi', 'aria-pressed': String(f === metric), 'data-f': f }, () => { choose(f); $(`.kpi[data-f="${f}"]`).focus({ preventScroll: true }); }, h('span', {}, t(f)), num(say(f, s[f]), s[f]))), active(s.active, rows.length)),
        ...(split ? [name, pods(best, rows, metric)] : []),
        !wide ? main : h('div', { class: 'grid rank' }, main,
          h('div', { class: 'side' }, METRICS.filter((f) => f !== metric).map((f) => h('section', { class: 'panel swap' },
            h('h2', {}, btn({ class: 'cover', 'aria-label': topN(f, 10) }, () => choose(f, true), t(f)), h('i', {}, t('more10'))), short(top(rows, f, 3), f))))));
    };
    draw();
    return box;
  }

  function home() {
    const power = D.king.find((r) => r.key === 'power'); const w = D.week; const s = sum(w); const day = D.day;
    const card = (f) => {
      const x = top(w, f, 1)[0]; if (!x) return panel(t(f), note(t('none')));
      return h('section', { class: 'panel hero-card' }, note(`${t(f)}${L.cjk ? ' ' : ' – '}${t('pos', { n: 1 })}`), btn({ class: 'cover who' }, () => openPerson(w, x.id), h('bdi', {}, x.label)), num(say(f, x.value), x.value), personRadar(w, w.find((r) => r.id === x.id)));
    };
    const head = (text, date, href) => h('div', { class: 'head' }, h('h2', {}, text, ' ', h('bdi', { class: 'note' }, date)), h('a', { href }, t('see')));
    return h('div', { class: 'grid' },
      h('div', { class: 'banner' }, h('img', { src: 'img/hero.jpg', width: 2400, height: 1500, alt: '' }),
        h('div', {}, h('b', {}, t('kname')), h('p', {}, h('span', {}, `${t('allpower')} ${power ? L.short(power.value) : '—'}`), h('span', {}, `${t('list')} ${t('people', { n: full(D.snap.length) })}`)), h('a', { class: 'btn', href: '#list' }, t('find')))),
      head(title('rank', 'day'), day.length ? range(day[0]) : '', '#rank/day'),
      day.length ? board(day, 'day', false) : h('div', { class: 'panel' }, note(t('soon'))),
      w.length ? [head(title('rank', 'week'), range(w[0]), '#rank/week'),
        h('div', { class: 'kpis' }, METRICS.map((f) => h('a', { class: 'kpi', href: `#rank/week/${f}` }, h('span', {}, t(f)), num(say(f, s[f]), s[f]))), active(s.active, w.length)),
        h('div', { class: 'grid heroes' }, card('kill'), card('collect'), card('help'))] : failed());
  }

  function waiting() {
    return h('div', { class: 'panel wait' }, h('h2', {}, t('soon')), h('a', { class: 'btn', href: '#rank/week' }, title('rank', 'week')));
  }

  function rankPage(sub) {
    if (sub === 'power') {
      if (!D.snap.length) return failed();
      const w = D.week; const inWeek = new Set(w.map((r) => r.id));
      return panel(topN('power', 20), bars(top(D.snap, 'power', 20), { tap: (id) => openPerson(w, id), can: (id) => inWeek.has(id) }));
    }
    if (sub === 'rally') return rallyPage();
    const rows = ROWS()[sub];
    if (!rows.length) return sub === 'day' ? waiting() : failed();
    return board(rows, sub, true);
  }

  let week = null;
  function rallyPage() {
    const r = rally(D.rally, week);
    if (!r.weeks.length) return h('div', { class: 'panel wait' }, h('h2', {}, t('rally0')));
    const sel = h('select', { 'aria-label': t('week') }, r.weeks.map((w) => h('option', { value: w, selected: w === r.week ? '' : null }, t('weekto', { d: L.md(w) }))));
    sel.addEventListener('change', () => { week = sel.value; $('#view').replaceChildren(rallyPage()); });
    return panel(t('rally'), h('div', { class: 'tools' }, sel), bars(r.list.map((x) => ({ label: x.name, value: N(x.count), rank: x.rank })), { f: 'help' }));
  }

  const COLS = ['name', 'power', 'kill', 't5', 't4', 'dead', 'collect', 'help'];
  const colName = (k) => (k === 't5' || k === 't4' ? t('tk', { t: k.toUpperCase() }) : t(k));
  const FIRST = 30; // 最初に出す人数。残りはボタンで開く
  const st = { key: 'power', dir: -1, q: '' };
  function listPage(sub) {
    const rows = ROWS()[sub];
    if (!rows.length) return sub === 'day' ? waiting() : failed();
    let open = false;
    const q = h('input', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), value: st.q });
    const sel = h('select', { class: 'sorter', 'aria-label': t('rank') }, COLS.slice(1).map((k) => h('option', { value: k }, `${colName(k)} ↓`)));
    const count = h('p', { class: 'note', 'aria-live': 'polite' }); const body = h('div');
    const sort = (k) => { st.dir = st.key === k ? -st.dir : (k === 'name' ? 1 : -1); st.key = k; draw(); body.querySelector(`[data-k="${k}"] button`).focus({ preventScroll: true }); };
    function draw() {
      const list = filterSort(rows, st); const shown = st.key === 'name' ? 'power' : st.key;
      sel.value = shown; count.textContent = `${full(list.length)} / ${t('people', { n: full(rows.length) })}`;
      if (!list.length) { body.replaceChildren(note(t('nohit'))); return; }
      body.replaceChildren(h('table', {},
        h('thead', {}, h('tr', {}, h('th', { class: 'l' }), COLS.map((k) => h('th', { 'data-k': k, class: k === 'name' ? 'l' : null, 'aria-sort': k === st.key ? (st.dir < 0 ? 'descending' : 'ascending') : null }, btn({}, () => sort(k), h('span', {}, colName(k))))))),
        h('tbody', {}, list.slice(0, open ? undefined : FIRST).map((r, i) => {
          const tr = h('tr', {}, h('td', { class: 'keep rk' }, String(i + 1)), COLS.map((k) => (k === 'name'
            ? h('td', { class: 'keep l' }, h('button', { type: 'button', class: 'cover' }, h('bdi', {}, r.name)))
            : h('td', { class: `${k === shown ? 'keep' : ''}${N(r[k]) ? '' : ' zero'}`, title: full(r[k]) }, ...num(L.short(r[k])).childNodes))));
          tr.addEventListener('click', () => openPerson(rows, r.id));
          return tr;
        }))), !open && list.length > FIRST ? btn({ class: 'more' }, () => { open = true; draw(); }, t('rest', { n: list.length - FIRST })) : '');
    }
    q.addEventListener('input', () => { st.q = q.value; draw(); });
    sel.addEventListener('change', () => { st.key = sel.value; st.dir = -1; draw(); });
    draw();
    return h('div', { class: 'panel' }, h('div', { class: 'tools' }, q, sel, count), body);
  }

  function kingPage(sub) {
    const get = (k) => D.king.find((r) => r.key === k);
    if (sub === 'grade') {
      if (D.grades.length !== 6) return failed();
      const g = D.grades; const name = (r) => t({ development: 'dev', power: 'power', tech: 'tech', activity: 'act', kills: 's_kill', deaths: 'dead' }[r.axis]);
      return panel(t('grade'), radar(g.map(name), g.map((r) => r.grade), g.map((r) => gradeScore(r.grade)), `${t('grade')}: ${g.map((r) => `${name(r)} ${r.grade}`).join(', ')}`, [20, 40, 60, 80, 100]), h('p', { class: 'note', style: 'text-align:center' }, t('outer')));
    }
    if (!D.king.length) return failed();
    const diff = changes(D.king[0].as_of, D);
    const cmp = (k, v, since) => h('span', {}, t(k), since ? h('bdi', {}, ` (${L.md(since)})`) : '', ' ', v === null ? '—' : h('b', { title: full(v) }, L.signed(v)));
    return h('div', { class: 'grid two' },
      panel(t('king'), h('dl', { class: 'ledger' }, [['power', 'allpower'], ['kill', 'kill'], ['dead', 'dead'], ['collect', 'collect'], ['latest_kvk_kill', 'kvk']].filter(([k]) => get(k)).map(([k, l]) => {
        const r = get(k); const c = diff[k];
        return h('div', {}, h('dt', {}, t(l)), h('dd', {}, num(L.short(r.value), r.value)), c ? h('dd', { class: 'cmp' }, cmp('d1', c.d1), cmp('d7', c.d7, c.since)) : '');
      })), note(t('h_diff'))),
      panel(t('tiers'), bars(['t5', 't4', 't3', 't2', 't1'].map(get).filter(Boolean).map((r) => ({ label: r.key.toUpperCase(), value: N(r.value) })), { plain: true })));
  }

  // ---------- メニュー ----------
  const title = (page, sub) => (page === 'home' ? t('home') : page === 'king' ? t(sub) : t('ttl', { s: t(sub), p: t(page) }));
  const link = (page, sub) => `#${page}${sub ? `/${sub}` : ''}${page === 'rank' && ['day', 'week', 'period'].includes(sub) ? `/${metric}` : ''}`;
  function menu(r) {
    const sub = (page) => TREE[page].map((k) => h('a', { href: link(page, k), 'aria-current': page === r.page && k === r.sub ? 'page' : null }, t(k)));
    $('#tree').replaceChildren(...Object.entries(TREE).map(([p, subs]) => h('li', {},
      h('a', { href: `#${p}`, class: p === r.page ? 'on' : null, 'aria-current': p === r.page && !subs.length ? 'page' : null }, t(p)),
      subs.length ? h('ul', {}, sub(p).map((a) => h('li', {}, a))) : '')));
    $('#subs').replaceChildren(...sub(r.page));
  }

  let last = null;
  function show(moved) {
    const r = route(location.hash, hasDay); metric = r.metric;
    const pages = Object.keys(TREE); const subAt = (x) => TREE[x.page].indexOf(x.sub);
    if ($('#person').open) $('#person').close();
    // 広い画面は左のメニュー、狭い画面は下と上のメニューの面を動かす
    slide('#tree [aria-current="page"]', () => slide('#subs [aria-current="page"]', () => slide('#tree>li>a.on:not([aria-current])', () => menu(r))));
    $('#title').textContent = title(r.page, r.sub);
    document.title = `${$('#title').textContent} - ${t('kname')}`;
    const rows = ROWS()[r.sub];
    const at = (d) => t('asof', { d: L.md(d) }); const latest = D.snap[0] && D.snap[0].as_of;
    const asOf = !latest ? '' : at(latest) + (freshness(latest).stale ? ` (${t('stale')})` : '');
    $('#updated').textContent = asOf;
    $('#date').textContent = rows ? range(rows[0]) : r.sub === 'power' ? asOf : r.page === 'king' && D.king[0] && r.sub === 'total' ? `${at(D.king[0].as_of)}${L.cjk ? '　' : '. '}${t('top1200')}` : r.page === 'home' ? asOf : '';
    $('#view').replaceChildren(r.page === 'home' ? home() : r.page === 'rank' ? rankPage(r.sub) : r.page === 'list' ? listPage(r.sub) : kingPage(r.sub));
    // 右の項目へ進むと右から、左へ戻ると左から入る。大分類が変わるときは下から
    if (moved && last) {
      const same = last.page === r.page; const dir = Math.sign(same ? subAt(r) - subAt(last) : pages.indexOf(r.page) - pages.indexOf(last.page));
      enter($('#view'), same ? dir * 28 : 0, same ? 0 : 20); enter($('.top'), same ? dir * 12 : 0, 0);
    }
    grow($('#view')); last = r;
    if (moved) { scrollTo(0, 0); $('#title').focus({ preventScroll: true }); }
    const cur = $('#subs [aria-current]'); if (cur && cur.offsetParent) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  // ---------- 言葉 ----------
  // 日本語の書体に無い字は、えらんだ言葉のぶんだけ読み込む
  const FONT = { ko: 'Noto Sans KR', 'zh-Hans': 'Noto Sans SC', 'zh-Hant': 'Noto Sans TC', ar: 'Noto Sans Arabic', th: 'Noto Sans Thai' };
  function setLang(code) {
    L = make(code); saved('1049-lang', code);
    const root = document.documentElement; root.lang = code; root.dir = L.rtl ? 'rtl' : 'ltr';
    if (code === 'ja') root.style.removeProperty('--font');
    else {
      const font = FONT[code] || 'Noto Sans'; const id = `font-${code}`;
      if (!document.getElementById(id)) document.head.append(h('link', { id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}:wght@400;700&display=swap` }));
      root.style.setProperty('--font', `"${font}","Noto Sans","BIZ UDPGothic",system-ui,sans-serif`);
    }
    document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
    $('#lang').setAttribute('aria-label', t('pick')); $('#lang').title = t('pick');
    document.querySelectorAll('#langpop button').forEach((b) => (b.lang === code ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    motionButtons();
    last = null; if (D) show(false);
  }
  // 右上の地球儀。押すと言葉の一覧が開き、外を押すか Esc で閉じる
  function langMenu() {
    const b = $('#lang'); const list = $('#langpop');
    const open = (on) => {
      list.hidden = !on; b.setAttribute('aria-expanded', String(on));
      if (!on) return;
      const now = list.querySelector('[aria-current]');
      if (now) list.scrollTop = now.offsetTop - (list.clientHeight - now.offsetHeight) / 2;
      enter(list, 0, -8);
    };
    list.append(...LANGS.map(([c, name]) => h('li', {}, btn({ lang: c }, () => { setLang(c); open(false); b.focus(); }, name))));
    b.addEventListener('click', () => open(list.hidden));
    document.addEventListener('click', (e) => { if (!list.hidden && !e.target.closest('#lang,#langpop')) open(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !list.hidden) { open(false); b.focus(); } });
  }
  // 最初の1回だけ出る、言葉をえらぶ画面
  function gate() {
    const g = $('#gate'); const near = guess(navigator.languages);
    $('#gate-title').textContent = make(near).t('pick'); $('#gate-title').lang = near;
    $('#langs').append(...LANGS.map(([c, name]) => h('li', {}, btn({ lang: c, class: c === near ? 'near' : null }, () => {
      setLang(c); g.hidden = true; delete document.body.dataset.gate; move($('main'), [{ opacity: 0 }, { opacity: 1 }], 320); $('#title').focus({ preventScroll: true });
    }, name))));
    g.hidden = false; document.body.dataset.gate = '';
  }

  async function main() {
    langMenu();
    document.querySelectorAll('.motion').forEach((b) => b.addEventListener('click', () => { calm = !calm; saved('motion', calm ? 'calm' : 'full'); motionButtons(); }));
    $('#person').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
    motionButtons();
    const mine = saved('1049-lang');
    if (LANGS.some(([c]) => c === mine)) setLang(mine); else gate();
    delete document.body.dataset.wait;
    const [day, wk, period, snap, king, grades, ral] = await Promise.all(
      ['members_day', 'members_week', 'members_period', 'members_snapshot', 'kingdom_1049', 'kingdom_grades_1049', 'rally'].map(load));
    D = { day: dayRows(day), week: members(wk), period: members(period), snap: members(snap), king, grades, rally: ral };
    hasDay = D.day.length > 0;
    // 前日比・週間比に使う、前の日の名簿。無い日は空のまま
    const latest = (D.snap[0] || {}).as_of; D.old = {};
    const past = async (n) => { const d = addDays(latest, n); D.old[d] = members(await load(`history/${d}`)); return D.old[d].length; };
    if (latest) await Promise.all([past(-1), past(-7).then((ok) => ok || past(-8)).then((ok) => ok || past(-6))]);
    addEventListener('hashchange', () => show(true));
    show(false);
  }
  main();
})();
