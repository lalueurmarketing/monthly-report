// 2027 月報：年度總覽（品牌加總＋各店歷年表現）
// 資料：window.MR_HISTORY.brands[品牌][門市][年] = { 總業績:[12], 新客業績, 新客數, 新客單, 舊客業績, 舊客數, 舊客單, 目標, … }
//   2027 起改由 Firestore 每月結算後寫入同樣格式
// 未復盤的月份（unconfirmed，如 2026-11）：圖上用虛線，累計只算已復盤的月份
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + Math.round(n || 0).toLocaleString();
  const M = n => money(n);   // 業績一律顯示實際數字
  const sum = a => a.reduce((s, x) => s + (x || 0), 0);
  const BK = { '原綺': 'qi', '原渥': 'wo' }, COL = { '原綺': '#c04070', '原渥': '#2d5a9e' }, OLD = ['#8f8d86', '#c3c1b9'];
  const pctTxt = (a, b) => b ? Math.round((a / b - 1) * 100) : null;
  const yoyTag = v => v == null ? '<span class="na">—</span>' : `<span class="${v >= 0 ? 'up' : 'dn'}">${v >= 0 ? '▲' : '▼'}${Math.abs(v)}%</span>`;

  function render(el, H, cfg, opt) {
    const brands = ['原綺', '原渥'].filter(b => !opt.brand || opt.brand === 'all' || BK[b] === opt.brand);
    const years = [...new Set(Object.values(H.brands).flatMap(B => Object.values(B).flatMap(s => Object.keys(s))))].sort();
    const Y = opt.year || years[years.length - 1];
    const unc = new Set(H.unconfirmed || []);
    let h = `<div class="an-top"><span>年度</span>${years.slice().reverse().map(y => `<button data-year="${y}" class="${y === Y ? 'on' : ''}">${y}</button>`).join('')}<small>${esc(H.note || '')}</small></div>`;
    brands.forEach(b => { h += brandBlock(b, H.brands[b] || {}, Y, unc, el); });
    el.innerHTML = h;
    el.querySelectorAll('[data-year]').forEach(x => x.onclick = () => render(el, H, cfg, { ...opt, year: x.dataset.year }));
    el.querySelectorAll('[data-legend]').forEach(x => x.onclick = () => { const [k, y] = x.dataset.legend.split('|'); el.dataset['hide' + k + y] = el.dataset['hide' + k + y] ? '' : '1'; render(el, H, cfg, { ...opt, year: Y }); });
    bindTips(el);
    el.querySelectorAll('[data-hm]').forEach(x => x.onclick = () => { const [kk, v] = x.dataset.hm.split('|'); el.dataset['hm' + kk] = v; render(el, H, cfg, { ...opt, year: Y }); });
    // 切門市時保持展開；點選單本身不要收合
    el.querySelectorAll('[data-tbl]').forEach(x => { x.onclick = e => e.stopPropagation(); x.onchange = () => { el.dataset['tbl' + x.dataset.tbl] = x.value; el.dataset['open' + x.dataset.tbl] = '1'; render(el, H, cfg, { ...opt, year: Y }); }; });
    el.querySelectorAll('[data-mode]').forEach(x => x.onclick = e => { e.preventDefault(); e.stopPropagation(); const [kk, m] = x.dataset.mode.split('|'); el.dataset['mode' + kk] = m; el.dataset['open' + kk] = '1'; render(el, H, cfg, { ...opt, year: Y }); });
    el.querySelectorAll('[data-met]').forEach(x => { x.onclick = e => e.stopPropagation(); x.onchange = () => { el.dataset['met' + x.dataset.met] = x.value; el.dataset['open' + x.dataset.met] = '1'; render(el, H, cfg, { ...opt, year: Y }); }; });
    el.querySelectorAll('.an-met').forEach(x => x.onclick = e => { e.preventDefault(); e.stopPropagation(); });
    el.querySelectorAll('[data-open]').forEach(d => d.ontoggle = () => { el.dataset['open' + d.dataset.open] = d.open ? '1' : ''; });
  }

  // 這一年哪些月份有資料、哪些已復盤
  function monthsOf(s, Y, unc) {
    const tot = ((s[Y] || {})['總業績']) || [];
    const has = tot.map(v => v != null && v !== 0);
    const done = has.map((h, i) => h && !unc.has(`${Y}-${String(i + 1).padStart(2, '0')}`));
    return { has, done, last: has.lastIndexOf(true), lastDone: done.lastIndexOf(true) };
  }

  function brandBlock(b, B, Y, unc, el) {
    const k = BK[b], all = B['全門市'] || {}, cur = all[Y] || {}, prev = all[String(+Y - 1)] || {};
    const { done, lastDone, last } = monthsOf(all, Y, unc);
    const upto = lastDone + 1;   // 已復盤到第幾月
    const stores = Object.keys(B).filter(s => s !== '全門市');
    const pick = (o, f, n) => sum((o[f] || []).slice(0, n));
    const t = pick(cur, '總業績', upto), tp = pick(prev, '總業績', upto);
    const nn = pick(cur, '新客數', upto), nnp = pick(prev, '新客數', upto);
    const on = pick(cur, '舊客數', upto), onp = pick(prev, '舊客數', upto);
    // 目標：各店目標加總（只算已復盤月份）
    const tg = sum(stores.map(s => pick((B[s] || {})[Y] || {}, '目標', upto)));
    const ac = sum(stores.map(s => pick((B[s] || {})[Y] || {}, '總業績', upto)));
    const best = (cur['總業績'] || []).slice(0, upto).reduce((m, v, i) => v > m[0] ? [v, i] : m, [0, -1]);
    let h = `<section class="an-brand"><h2 class="an-h"><span class="sl-bn ${k}">${b}</span>｜年度總覽<small>${Y} 年${upto ? `｜1–${upto} 月已復盤` : ''}${last >= upto ? `｜${upto + 1}${last > upto ? `–${last + 1}` : ''} 月未復盤` : ''}</small></h2>
      <div class="an-kpi">
        <div><span>1–${upto} 月累計業績</span><b>${M(t)}</b><small>${yoyTag(pctTxt(t, tp))}｜去年同期 ${M(tp)}</small></div>
        <div><span>目標達成（1–${upto} 月）</span><b>${tg ? Math.round(ac / tg * 100) + '%' : '—'}</b><small>${tg ? `${M(ac)}／${M(tg)}` : '沒有目標資料'}</small></div>
        <div><span>新客數</span><b>${nn.toLocaleString()}</b><small>${yoyTag(pctTxt(nn, nnp))}｜去年同期 ${nnp.toLocaleString()}</small></div>
        <div><span>舊客數</span><b>${on.toLocaleString()}</b><small>${yoyTag(pctTxt(on, onp))}｜去年同期 ${onp.toLocaleString()}</small></div>
        <div><span>月平均業績</span><b>${upto ? M(t / upto) : '—'}</b><small>${best[1] >= 0 ? `最高 ${best[1] + 1} 月 ${M(best[0])}` : ''}</small></div>
      </div>
      <div class="panel an-chart"><h3>每月業績走勢<small>點年份可以開關</small></h3>${chart(all, Y, unc, b, el, '全門市', 1000, 250)}</div>`;

    // ── 各店歷年表現 ──
    const ys = [String(+Y - 2), String(+Y - 1), Y];
    h += `<div class="panel"><h3>各店歷年表現<small>長條＝年度業績（${Y} 是 1–${upto} 月累計，虛線框是去年同期）｜同期 YOY、${Y} 目標達成</small></h3><div class="an-stores">`;
    stores.forEach(s => {
      const S = B[s] || {};
      const tot = y => sum((((S[y] || {})['總業績']) || []));
      const same = y => sum((((S[y] || {})['總業績']) || []).slice(0, upto));
      const vals = ys.map(y => y === Y ? same(y) : tot(y)), mx = Math.max(...vals, 1);
      const yoy = pctTxt(same(Y), same(ys[1]));
      const tgS = sum((((S[Y] || {})['目標']) || []).slice(0, upto)), rate = tgS ? same(Y) / tgS : null;
      const firstMonth = y => { const a = ((S[y] || {})['總業績']) || []; const i = a.findIndex(v => v); return i; };
      const partial = y => { const i = firstMonth(y); return i > 0 ? `（${i + 1} 月開幕）` : i < 0 ? '（沒有資料）' : ''; };
      const nnS = sum((((S[Y] || {})['新客數']) || []).slice(0, upto)), nnS0 = sum((((S[ys[1]] || {})['新客數']) || []).slice(0, upto));
      h += `<div class="an-store"><div class="an-sh"><b>${esc(s)}</b>${yoyTag(yoy)}<span>${rate != null ? `達成 <b class="${rate >= 1 ? 'up' : ''}">${Math.round(rate * 100)}%</b>` : ''}</span></div>
        ${ys.map((y, i) => `<div class="an-yr"><span>${y}${y === Y ? '' : ''}</span><div class="an-bar">${y === Y ? `<u style="width:${same(ys[1]) / mx * 100}%"></u>` : ''}<i style="width:${vals[i] / mx * 100}%;background:${y === Y ? COL[b] : OLD[1 - Math.min(i, 1)]}"></i></div><em>${vals[i] ? M(vals[i]) : '—'}<small>${partial(y)}</small></em></div>`).join('')}
        <div class="an-sm">新客 ${nnS.toLocaleString()}（去年同期 ${nnS0.toLocaleString()}）</div>
        ${chart(S, Y, unc, b, el, s, 300, 90, true)}</div>`;
    });
    h += `</div></div>`;

    // ── 部門年度表現（有部門資料的年份才顯示）──
    h += deptBlock(b, k, Y, unc, el, upto);

    // ── 每月明細（可切門市）：單年明細／三年對照（選一個指標，三年並排＋YOY）──
    const tsel = el.dataset['tbl' + k] || '全門市', T = (B[tsel] || {})[Y] || {}, TP = (B[tsel] || {})[ys[1]] || {};
    const mode = el.dataset['mode' + k] || 'year', metric = el.dataset['met' + k] || '總業績';
    const tgOf = y => tsel === '全門市' ? Array.from({ length: 12 }, (_, i) => sum(stores.map(s => ((((B[s] || {})[y] || {})['目標']) || [])[i] || 0))) : ((((B[tsel] || {})[y] || {})['目標']) || []);
    const tgRow = tgOf(Y);
    const cell = (v, f) => v == null || v === 0 ? '<span class="na">—</span>' : f(v);
    const head = `<summary>每月明細 <select data-tbl="${k}">${['全門市', ...stores].map(s => `<option ${s === tsel ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <span class="an-mode"><button data-mode="${k}|year" class="${mode === 'year' ? 'on' : ''}">單年明細</button><button data-mode="${k}|cmp" class="${mode === 'cmp' ? 'on' : ''}">三年對照</button></span>
      ${mode === 'cmp' ? `<label class="an-met">指標 <select data-met="${k}">${['總業績', '新客業績', '新客數', '新客單', '舊客業績', '舊客數', '舊客單', '達成率'].map(x => `<option ${x === metric ? 'selected' : ''}>${x}</option>`).join('')}</select></label>` : ''}</summary>`;
    let body;
    if (mode === 'cmp') {
      // 每格的值：達成率＝總業績÷目標；其他直接取；累計列：金額、人數加總，客單＝業績÷人數，達成率＝合計÷合計
      const series = y => { const o = (B[tsel] || {})[y] || {};
        if (metric === '達成率') { const tg = tgOf(y); return (o['總業績'] || []).map((v, i) => v && tg[i] ? v / tg[i] : null); }
        return (o[metric] || []).map(v => v || null); };
      const S3 = ys.map(series), isMoney = !/數$|達成率/.test(metric);
      const fmt = v => v == null ? '<span class="na">—</span>' : metric === '達成率' ? Math.round(v * 100) + '%' : isMoney ? money(v) : v.toLocaleString();
      const total = y => { const o = (B[tsel] || {})[y] || {}, n = upto;
        if (metric === '達成率') { const a = sum((o['總業績'] || []).slice(0, n)), t = sum(tgOf(y).slice(0, n)); return t ? a / t : null; }
        if (metric === '新客單') { const a = sum((o['新客業績'] || []).slice(0, n)), c = sum((o['新客數'] || []).slice(0, n)); return c ? a / c : null; }
        if (metric === '舊客單') { const a = sum((o['舊客業績'] || []).slice(0, n)), c = sum((o['舊客數'] || []).slice(0, n)); return c ? a / c : null; }
        const v = sum((o[metric] || []).slice(0, n)); return v || null; };
      const diff = (a, c) => a == null || c == null ? '<span class="na">—</span>' : metric === '達成率' ? `<span class="${a >= c ? 'up' : 'dn'}">${a >= c ? '▲' : '▼'}${Math.abs(Math.round((a - c) * 100))} 點</span>` : yoyTag(pctTxt(a, c));
      body = `<tr><th class="corner">月份</th>${ys.map(y => `<th class="${y === Y ? 'an-cur' : ''}">${y}</th>`).join('')}<th>vs ${ys[1]}</th><th>vs ${ys[0]}</th></tr>
        ${Array.from({ length: 12 }, (_, i) => { if (!S3.some(a => a[i])) return ''; const un = unc.has(`${Y}-${String(i + 1).padStart(2, '0')}`);
          return `<tr><td class="first">${i + 1} 月${un ? '<small class="ot-src">未復盤</small>' : ''}</td>${S3.map((a, j) => `<td class="num${ys[j] === Y ? ' an-cur' : ''}">${fmt(a[i])}</td>`).join('')}<td>${diff(S3[2][i], S3[1][i])}</td><td>${diff(S3[2][i], S3[0][i])}</td></tr>`; }).join('')}
        <tr class="tot"><td class="first">1–${upto} 月</td>${ys.map(y => `<td class="num${y === Y ? ' an-cur' : ''}">${fmt(total(y))}</td>`).join('')}<td>${diff(total(ys[2]), total(ys[1]))}</td><td>${diff(total(ys[2]), total(ys[0]))}</td></tr>`;
    } else {
      body = `<tr><th class="corner">月份</th><th>總業績</th><th>目標</th><th>達成率</th><th>YOY</th><th>新客業績</th><th>新客數</th><th>新客單</th><th>舊客業績</th><th>舊客數</th><th>舊客單</th></tr>
      ${Array.from({ length: 12 }, (_, i) => { const v = (T['總業績'] || [])[i], tg = tgRow[i]; if (!v) return '';
        const un = unc.has(`${Y}-${String(i + 1).padStart(2, '0')}`);
        return `<tr><td class="first">${i + 1} 月${un ? '<small class="ot-src">未復盤</small>' : ''}</td><td class="num">${money(v)}</td><td class="num">${cell(tg, money)}</td><td>${tg ? Math.round(v / tg * 100) + '%' : '—'}</td><td>${yoyTag(pctTxt(v, (TP['總業績'] || [])[i]))}</td>
          <td class="num">${cell((T['新客業績'] || [])[i], money)}</td><td>${cell((T['新客數'] || [])[i], x => x)}</td><td class="num">${cell((T['新客單'] || [])[i], money)}</td><td class="num">${cell((T['舊客業績'] || [])[i], money)}</td><td>${cell((T['舊客數'] || [])[i], x => x.toLocaleString())}</td><td class="num">${cell((T['舊客單'] || [])[i], money)}</td></tr>`; }).join('')}`;
    }
    h += `<details class="panel an-tbl" data-open="${k}"${el.dataset['open' + k] ? ' open' : ''}>${head}<div class="cs-scroll"><table class="cs-t ad-t">${body}</table></div></details></section>`;
    return h;
  }

  // 折線圖：三年每月總業績；本年度未復盤的月份畫虛線
  function chart(S, Y, unc, b, el, key, W, Hh, mini) {
    const ys = [String(+Y - 2), String(+Y - 1), Y], k = BK[b];
    const hidden = y => !!el.dataset['hide' + k + key + y];
    const data = ys.map(y => (((S[y] || {})['總業績']) || []).map(v => v || null));
    const vis = data.filter((_, i) => !hidden(ys[i])).flat().filter(v => v);
    if (!vis.length) return '<div class="na" style="font-size:12px">沒有資料</div>';
    const step = mini ? 1e6 : 2e6, mx = Math.ceil(Math.max(...vis) / step) * step || step;
    const L = mini ? 4 : 54, R = W - 10, T = mini ? 6 : 10, Bt = Hh - (mini ? 14 : 20);
    const X = i => L + i * (R - L) / 11, Yv = v => Bt - v / mx * (Bt - T);
    let s = '';
    if (!mini) for (let g = 0; g <= mx; g += step) s += `<line x1="${L}" x2="${R}" y1="${Yv(g)}" y2="${Yv(g)}" stroke="#ece9e2" stroke-width=".6"/><text x="${L - 6}" y="${Yv(g) + 3.5}" font-size="10" text-anchor="end" fill="#999">${(g / 1e4).toLocaleString()}萬</text>`;
    for (let i = 0; i < 12; i++) if (!mini || i % 3 === 0 || i === 11) s += `<text x="${X(i)}" y="${Hh - (mini ? 2 : 4)}" font-size="${mini ? 8.5 : 10}" text-anchor="middle" fill="#999">${i + 1}${mini ? '' : '月'}</text>`;
    ys.forEach((y, yi) => {
      if (hidden(y)) return;
      const main = y === Y, col = main ? COL[b] : OLD[1 - Math.min(yi, 1)];
      const pts = data[yi].map((v, i) => v ? { x: X(i), y: Yv(v), un: main && unc.has(`${y}-${String(i + 1).padStart(2, '0')}`) } : null);
      for (let i = 1; i < 12; i++) { const a = pts[i - 1], c = pts[i]; if (!a || !c) continue;
        s += `<line x1="${a.x}" y1="${a.y}" x2="${c.x}" y2="${c.y}" stroke="${col}" stroke-width="${main ? (mini ? 1.8 : 2.5) : (mini ? 1 : 1.5)}"${c.un ? ' stroke-dasharray="4 3"' : ''}/>`; }
      if (main) pts.forEach(p => { if (p) s += p.un ? `<circle cx="${p.x}" cy="${p.y}" r="${mini ? 2.5 : 3.5}" fill="#fff" stroke="${col}" stroke-width="1.6"/>` : `<circle cx="${p.x}" cy="${p.y}" r="${mini ? 1.6 : 2.6}" fill="${col}"/>`; });
    });
    // 滑過去看數字：每個月一條透明感應區，旁邊浮出三年的業績
    for (let i = 0; i < 12; i++) { const x0 = i === 0 ? L : (X(i - 1) + X(i)) / 2, x1 = i === 11 ? R : (X(i) + X(i + 1)) / 2;
      s += `<rect class="an-hit" data-m="${i}" data-x="${X(i)}" x="${x0}" y="${T}" width="${x1 - x0}" height="${Bt - T}" fill="transparent"/>`; }
    s += `<line class="an-guide" x1="0" x2="0" y1="${T}" y2="${Bt}" stroke="#bbb" stroke-dasharray="3 3" visibility="hidden" pointer-events="none"/>`;
    const tipData = esc(JSON.stringify({ ys, cols: ys.map((y, yi) => y === Y ? COL[b] : OLD[1 - Math.min(yi, 1)]), data, hide: ys.map(hidden), W, unc: ys.map(y => Array.from({ length: 12 }, (_, i) => unc.has(`${y}-${String(i + 1).padStart(2, '0')}`))) }));
    const legend = mini ? '' : `<div class="an-lg">${ys.slice().reverse().map((y, i) => `<button data-legend="${k}${key}|${y}" class="${hidden(y) ? '' : 'on'}" style="${!hidden(y) && y === Y ? `background:${COL[b]};border-color:${COL[b]};color:#fff` : ''}">${y}</button>`).join('')}<small>空心點＋虛線＝未復盤</small></div>`;
    return `${legend}<div class="an-cw" data-tip="${tipData}"><svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto;display:block">${s}</svg><div class="an-tip" hidden></div></div>`;
  }


  // 部門年度表現：柱上標新客數、圖下對齊每月關鍵指標（不用滑鼠）；紅字＝沒達標或超過標準
  //   行銷：新客 vs 目標（綠＝達標、深紅＝沒達標）＋達成率、CPA、CPL、轉換率
  //   業務：新客；客服預約：預約 vs 目標＋達成率；最後是品項 × 月份熱力圖
  function deptBlock(b, k, Y, unc, el, upto) {
    const D = ((window.MR_HISTORY || {}).dept || {})[Y], d = D && D[b];
    if (!d) return '';
    const cfg = window.MR_DEFAULT_CONFIG || {}, std = (cfg.adStd || {})[b] || {};
    const unOf = i => unc.has(`${Y}-${String(i + 1).padStart(2, '0')}`);
    const arr = a => Array.from({ length: 12 }, (_, i) => (a || [])[i] || null);
    const mk = d['行銷'] || {}, ad = d.ads || {}, sl = d['業務'] || {}, cs = d.cs || {};
    const N = arr(mk['總計新客']), TG = arr(mk['目標']), CPA = arr(ad.CPA), CPL = arr(ad.CPL), SP = arr(ad['廣告花費']), Q = arr(ad['詢問數']);
    const ach = N.map((x, i) => x && TG[i] ? x / TG[i] : null), cv = N.map((x, i) => x && Q[i] ? x / Q[i] : null);
    const S = arr(sl['總計新客']), CS = arr(cs['總計']), CST = arr(cs['目標']), csA = CS.map((x, i) => x && CST[i] ? x / CST[i] : null);
    const tot = a => sum(a.slice(0, upto)), n = tot(N), tg = tot(TG), sp = tot(SP), q = tot(Q);
    const hit = N.slice(0, upto).filter((x, i) => x && TG[i] && x >= TG[i]).length, mons = N.slice(0, upto).filter(x => x).length;
    const P = v => Math.round(v * 100) + '%';
    const chart = (W, H, v, t, rows) => {
      const L = 58, R = W - 8, T = 16, rowsH = rows.length * 17, B = H - 18 - rowsH - (rows.length ? 6 : 0), cw = (R - L) / 12, X = i => L + (i + .5) * cw, bw = cw * .5;
      const my = Math.max(...v.filter(x => x), ...(t || []).filter(x => x), 1) * 1.15, Yv = x => B - x / my * (B - T);
      let s = `<line x1="${L}" x2="${R}" y1="${B}" y2="${B}" stroke="#d9d4c8" stroke-width=".8"/>`;
      v.forEach((x, i) => {
        const un = unOf(i);
        s += `<text x="${X(i)}" y="${B + 13}" font-size="11" text-anchor="middle" fill="#999">${i + 1}月${un ? '*' : ''}</text>`;
        if (!x) return;
        const ok = t && t[i] && x >= t[i];
        s += `<rect x="${X(i) - bw / 2}" y="${Yv(x)}" width="${bw}" height="${B - Yv(x)}" rx="2" fill="${t ? (ok ? '#7fb24a' : '#b4b2a9') : '#cfccc4'}" opacity="${un ? .45 : 1}"/>`;
        if (t && t[i]) s += `<line x1="${X(i) - bw / 2 - 3}" x2="${X(i) + bw / 2 + 3}" y1="${Yv(t[i])}" y2="${Yv(t[i])}" stroke="#1a1a18" stroke-width="1.8"/>`;
        s += `<text x="${X(i)}" y="${Math.min(Yv(x), t && t[i] ? Yv(t[i]) : Yv(x)) - 5}" font-size="12" font-weight="700" text-anchor="middle" fill="#1a1a18">${x.toLocaleString()}</text>`;
      });
      rows.forEach(([label, vals, fmt, bad], r) => {
        const y = B + 13 + 17 * (r + 1) + 3;
        s += `<text x="${L - 8}" y="${y}" font-size="11" text-anchor="end" fill="#888">${label}</text>`;
        vals.forEach((x, i) => { if (x == null) return; const bd = bad(x, i); s += `<text x="${X(i)}" y="${y}" font-size="11" text-anchor="middle" fill="${bd ? '#b23b3b' : '#333'}" font-weight="${bd ? 700 : 400}">${fmt(x)}</text>`; });
      });
      return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">${s}</svg>`;
    };
    const kp = items => `<div class="an-dkp">${items.map(([l, v, c]) => `<span>${l}<b class="${c || ''}">${v}</b></span>`).join('')}</div>`;
    let h = `<div class="panel an-dept"><h3>部門年度表現<small>${Y} 年｜柱上數字＝新客；黑線＝目標；綠柱＝有達標、灰柱＝沒達標；紅字＝沒達標或超過標準（CPA ${money(std.cpa)}、CPL ${money(std.cpl)}、轉換率 ${std.cvr}%）｜* 未復盤</small></h3>
      <div class="an-dc"><div class="an-dh">行銷</div>${chart(1100, 270, N, TG, [
        ['達成率', ach, P, x => x < 1], ['CPA', CPA, money, x => std.cpa && x > std.cpa], ['CPL', CPL, money, x => std.cpl && x > std.cpl], ['轉換率', cv, v => (v * 100).toFixed(1) + '%', x => std.cvr && x < std.cvr / 100]])}
      ${kp([[`新客（1–${upto} 月）`, n.toLocaleString()], ['目標', tg.toLocaleString()], ['達成率', tg ? P(n / tg) : '—', tg && n < tg ? 'dn' : ''], ['達標月數', `${hit}／${mons} 個月`], ['花費', money(sp)], ['新客業績', money(tot(arr(mk['新客業績'])))], ['平均 CPA', q ? money(sp / q) : '—', std.cpa && q && sp / q > std.cpa ? 'dn' : ''], ['平均 CPL', n ? money(sp / n) : '—', std.cpl && n && sp / n > std.cpl ? 'dn' : ''], ['轉換率', q ? (n / q * 100).toFixed(1) + '%' : '—', std.cvr && q && n / q < std.cvr / 100 ? 'dn' : '']])}</div>
      <div class="an-d2">
        <div class="an-dc"><div class="an-dh">業務<small>沒有目標，只看人數</small></div>${chart(540, 150, S, null, [])}${kp([['新客', tot(S).toLocaleString()], ['新客業績', money(tot(arr(sl['新客業績'])))]])}</div>
        <div class="an-dc"><div class="an-dh">客服預約<small>新客＋舊客新療程</small></div>${chart(540, 172, CS, CST, [['達成率', csA, P, x => x < 1]])}${kp([[`預約（1–${upto} 月）`, tot(CS).toLocaleString()], ['目標', tot(CST).toLocaleString()], ['達成率', tot(CST) ? P(tot(CS) / tot(CST)) : '—', tot(CST) && tot(CS) < tot(CST) ? 'dn' : '']])}</div>
      </div>`;
    // 品項 × 月份熱力圖
    const src = el.dataset['hm' + k] || '行銷', IT = d.items || {};
    const rows = {};
    ((src === '全部') ? ['行銷', '業務'] : [src]).forEach(s0 => Object.entries(IT[s0] || {}).forEach(([it, v]) => { rows[it] = rows[it] || Array(12).fill(0); v.forEach((x, i) => rows[it][i] += x || 0); }));
    const list = Object.entries(rows).filter(([, v]) => sum(v)).sort((a, c) => sum(c[1]) - sum(a[1]));
    const colSum = Array.from({ length: 12 }, (_, i) => sum(list.map(([, v]) => v[i])));
    const mx = Math.max(1, ...list.flatMap(([, v]) => v));
    const rgb = k === 'qi' ? '192,64,112' : '45,90,158';
    h += `<div class="an-dc"><div class="an-dh">品項 × 月份 新客數<small>顏色越深越多</small><span class="an-hmsel">${['行銷', '業務', '全部'].map(x => `<button data-hm="${k}|${x}" class="${x === src ? 'on' : ''}">${x}</button>`).join('')}</span></div>
      <div class="an-hmw"><table class="an-hm"><tr><th></th>${Array.from({ length: 12 }, (_, i) => `<th>${i + 1}月${unOf(i) ? '*' : ''}</th>`).join('')}<th>總計</th></tr>
      ${list.map(([it, v]) => `<tr><td>${esc(it)}</td>${v.map((x, i) => { const a = x / mx; return `<td style="background:rgba(${rgb},${x ? (.08 + a * .8).toFixed(2) : 0});color:${a > .5 ? '#fff' : '#333'}${unOf(i) ? ';opacity:.6' : ''}">${x || ''}</td>`; }).join('')}<td class="t">${sum(v)}</td></tr>`).join('') || '<tr><td colspan="14" class="na">沒有資料</td></tr>'}
      ${list.length ? `<tr class="hm-tot"><td>每月合計</td>${colSum.map((x, i) => `<td${unOf(i) ? ' style="opacity:.6"' : ''}>${x || ''}</td>`).join('')}<td class="t">${sum(colSum)}</td></tr>` : ''}</table></div>
      <div class="hint" style="font-size:11px;color:#999;margin-top:4px">總計含未復盤月份（* 標示）</div></div></div>`;
    return h;
  }

  function bindTips(el) {
    el.querySelectorAll('.an-cw').forEach(w => {
      const d = JSON.parse(w.dataset.tip), tip = w.querySelector('.an-tip'), guide = w.querySelector('.an-guide'), svg = w.querySelector('svg');
      const show = r => {
        const i = +r.dataset.m, rows = d.ys.map((y, j) => ({ y, v: d.data[j][i], c: d.cols[j], h: d.hide[j], un: d.unc[j][i] })).filter(x => !x.h).reverse();
        if (!rows.some(x => x.v)) { tip.hidden = true; guide.setAttribute('visibility', 'hidden'); return; }
        const cur = rows[0].v, prev = rows[1] && rows[1].v;
        tip.innerHTML = `<b>${i + 1} 月</b>` + rows.map(x => `<div><i style="background:${x.c}"></i>${x.y}<span>${x.v ? money(x.v) : '—'}${x.un ? '<small> 未復盤</small>' : ''}</span></div>`).join('')
          + (cur && prev ? `<div class="yy">比去年 ${yoyTag(pctTxt(cur, prev))}</div>` : '');
        guide.setAttribute('x1', r.dataset.x); guide.setAttribute('x2', r.dataset.x); guide.setAttribute('visibility', 'visible');
        tip.hidden = false;
        const px = +r.dataset.x / d.W * svg.clientWidth, left = px > svg.clientWidth * .6 ? px - tip.offsetWidth - 12 : px + 12;
        tip.style.left = Math.max(0, left) + 'px';
      };
      w.querySelectorAll('.an-hit').forEach(r => { r.onmouseenter = () => show(r); r.ontouchstart = () => show(r); });
      w.onmouseleave = () => { tip.hidden = true; guide.setAttribute('visibility', 'hidden'); };
    });
  }

  window.MR_ANNUAL = { render };
})();
