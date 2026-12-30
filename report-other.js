// 2027 月報：其他來源頁（第二層：異業合作｜團購｜公司個人導客）
// 資料：
//   customers      當月判讀結果
//   history        跨月全部判讀結果（整檔活動用；接資料庫後依來源撈）
//   campaigns      活動清單（匯入頁「設定」）
//   campaignInquiry { 'YYYY-MM': { 活動id: 當月累計詢問數 } }（匯入頁「每週詢問數」）
// 有效人數：customer.effKind（N＝新客；O＝原綺舊客新療程；原渥只算 N）
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + Math.round(n || 0).toLocaleString();
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
  // 給廠商看的截圖：名字只留頭尾（王小明 → 王○明）
  const mask = n => { const s = String(n || ''); return s.length <= 1 ? s : s.length === 2 ? s[0] + '○' : s[0] + '○'.repeat(s.length - 2) + s[s.length - 1]; };
  const SUBS = [['partner', '異業合作'], ['group', '團購'], ['misc', '公司個人導客']];
  const TYPE = { partner: '異業合作', group: '團購' };

  // 客人歸到哪一檔：來源相同、品牌相符、到店日 ≥ 開始日，取開始日最晚的那檔
  function campaignOf(c, list) {
    const cands = (list || []).filter(k => k.source === c.sub && (k.brand === '兩品牌' || k.brand === c.brand) && (!k.start || k.start <= c.date));
    cands.sort((a, b) => (b.start || '').localeCompare(a.start || ''));
    return cands[0] || null;
  }
  const label = k => k.realName ? `${k.nick ? esc(k.nick) + '／' : ''}${esc(k.realName)}` : esc(k.nick || k.source);
  const inqOf = (data, id, month) => ((data.campaignInquiry || {})[month] || {})[id];

  function render(el, data, cfg) {
    const cur = el.dataset.sub || 'partner', mode = el.dataset.mode || 'month';
    const [y, m] = data.month.split('-').map(Number);
    const lastDay = Math.max(0, ...data.customers.map(c => +c.date.slice(8, 10)));
    const camps = data.campaigns || cfg.campaigns || [];
    let h = `<div class="ot-top"><div class="ot-subnav">${SUBS.map(([k, n]) => `<button data-sub="${k}" class="${k === cur ? 'on' : ''}">${n}</button>`).join('')}</div>
      ${cur !== 'misc' ? `<div class="ot-subnav ot-mode"><button data-mode="month" class="${mode === 'month' ? 'on' : ''}">本月</button><button data-mode="life" class="${mode === 'life' ? 'on' : ''}">整檔活動</button></div>` : ''}</div>`;
    if (cur !== 'misc' && mode === 'life') h += lifetime(data, camps, TYPE[cur]);
    else if (cur === 'partner') h += partner(data, cfg, camps, y, m, lastDay);
    else if (cur === 'misc') h += miscPeople(data, y, m, lastDay);
    else if (cur === 'group') h += groupBrands(data, camps, y, m, lastDay);
    else h += bySource(data, cur, camps, y, m, lastDay);
    el.innerHTML = h;
    el.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => { el.dataset.sub = b.dataset.sub; render(el, data, cfg); });
    el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { el.dataset.mode = b.dataset.mode; render(el, data, cfg); });
    el.querySelectorAll('[data-q]').forEach(td => td.onclick = () => {
      const f = JSON.parse(td.dataset.q), box = td.closest('.cs-person')?.querySelector('.cs-detail') || el.querySelector('.cs-detail');
      const list = rowsOf(data.customers, cur).filter(c => (!f.sub || c.sub === f.sub) && (!f.brand || c.brand === f.brand) && (!f.type || c.type === f.type) && (f.eff === undefined || (f.eff === '' ? !!c.effKind : c.effKind === f.eff)) && (!f.store || c.store === f.store) && (!f.counted || c.countPerson));
      box.hidden = false;
      const kk = (camps || []).find(x => x.source === f.sub);
      box.innerHTML = `<div class="cs-dh"><b>${esc([kk ? [kk.nick, kk.realName].filter(Boolean).join('／') : f.sub, f.brand + (f.store || ''), f.type, f.eff === 'O' ? '舊客新療程' : f.eff === 'N' ? '新客' : f.eff === '' ? '有效人數' : ''].filter(Boolean).join('・'))}</b>｜${list.length} 位<a href="#" class="cs-close">關閉</a></div>
        <table class="cs-t"><tr><th>日期</th><th>門市</th><th>客人</th><th>新舊</th><th>來源</th><th>預約品項</th><th>當天業績</th></tr>
        ${list.map(c => `<tr><td>${md(c.date)}</td><td>${c.brand}${c.store}</td><td>${esc(c.name)}</td><td>${c.type}</td><td>${esc(c.sub)}</td><td>${esc(c.bookedItem) || '—'}</td><td class="num">${money(c.amount)}</td></tr>`).join('')}</table>`;
      box.querySelector('.cs-close').onclick = e => { e.preventDefault(); box.hidden = true; };
    });
  }

  function rowsOf(C0, kind) {
    const C = C0.filter(c => !c.isPR);
    if (kind === 'group') return C.filter(c => c.major === '團購');
    if (kind === 'misc') return C.filter(c => c.major === '其他' && !c.partner);
    return C.filter(c => c.partner);
  }

  // ── 本月：異業合作（中租）兩個渠道各一塊，不分店，可直接截圖給廠商 ──
  function partner(data, cfg, camps, y, m, lastDay) {
    const S = data.settings || {};
    const P = rowsOf(data.customers, 'partner');
    const channels = (cfg.sources || []).filter(s => s.partner).map(s => s.sub).filter((v, i, a) => a.indexOf(v) === i);
    const one = channels.length === 1 ? ' one' : '';
    let h = `<div class="ot-shot${one}"><div class="ot-head"><div><b>中租銀角零卡 × 原渥集團</b><span>異業合作成效｜${y} 年 ${m} 月</span></div><small>資料到 ${m}/${lastDay}${S.inquiryAsOf ? `｜詢問數更新到 ${esc(S.inquiryAsOf.slice(5).replace('-', '/'))}` : ''}</small></div><div class="ot-grid${one}">`;
    channels.forEach(ch => {
      const L = P.filter(c => c.partner.channel === ch);
      const k = camps.find(x => x.source === ch && !x.closed) || camps.find(x => x.source === ch);
      const q = k ? inqOf(data, k.id, data.month) : undefined;
      h += partnerCard(ch, L, q, true);
    });
    h += `</div><div class="ot-foot">預約數＝新客預約（同一人只算一次）｜到店率＝新客到店 ÷ 預約數｜衍生業績＝體驗以外另外買的｜選中租付款比例以有包堂人數為分母｜客人姓名已遮蔽</div></div>`;
    return h + `<div class="cs-detail" hidden></div>`;
  }
  function partnerCard(title, L, q, withList) {
    const booked = L.filter(c => c.booked).length;
    const nArr = L.filter(c => c.type === '新客' && c.countPerson).length, oArr = L.filter(c => c.type !== '新客' && c.countPerson).length;
    // 類別 × 新舊客；體驗業績、衍生業績各自加總
    const kinds = ['免費體驗', '999體驗'].map(k => { const x = L.filter(c => c.countPerson && c.partner.kind === k);
      return { k, n: x.filter(c => c.type === '新客').length, o: x.filter(c => c.type !== '新客').length, exp: x.reduce((s, c) => s + c.partner.expAmount, 0), ext: x.reduce((s, c) => s + c.partner.extraAmount, 0) }; });
    const ksum = f => kinds.reduce((s, x) => s + x[f], 0);
    const pk = L.filter(c => c.partner.package).length, cl = L.filter(c => c.partner.chailease).length, arr = nArr + oArr;
    return `<div class="ot-card"><div class="ot-ch">${title}</div>
      <div class="ot-funnel">
        <div><span>詢問數</span><b>${q ?? '—'}</b></div><i>→</i>
        <div><span>預約數</span><b>${booked}</b><small>預約率 ${q ? pct(booked, q) : '—'}</small></div><i>→</i>
        <div><span>到店</span><b>${arr}</b><small>新客 ${nArr}｜舊客 ${oArr}</small></div>
      </div>
      <div class="ot-rate"><span>到店率 <b>${pct(nArr, booked)}</b></span><span>詢問轉到店 <b>${q ? pct(arr, q) : '—'}</b></span></div>
      <table class="cs-t ot-t"><tr><th>類別</th><th>新客</th><th>舊客</th><th>人數</th><th>體驗業績</th><th>衍生業績</th><th>總業績</th></tr>
        ${kinds.map(x => `<tr><td>${x.k}</td><td>${x.n}</td><td>${x.o}</td><td><b>${x.n + x.o}</b></td><td class="num">${money(x.exp)}</td><td class="num">${money(x.ext)}</td><td class="num"><b>${money(x.exp + x.ext)}</b></td></tr>`).join('')}
        <tr class="tot"><td>合計</td><td>${ksum('n')}</td><td>${ksum('o')}</td><td>${ksum('n') + ksum('o')}</td><td class="num">${money(ksum('exp'))}</td><td class="num">${money(ksum('ext'))}</td><td class="num">${money(ksum('exp') + ksum('ext'))}</td></tr></table>
      <div class="ot-kp ot-kp2"><div><span>有包堂</span><b>${pk}</b><small>佔到店 ${pct(pk, arr)}</small></div><div><span>選中租付款</span><b>${cl}</b><small>佔包堂 ${pct(cl, pk)}</small></div></div>
      ${withList && L.length ? `<details class="ot-list"><summary>客人明細（${L.length}）</summary><table class="cs-t"><tr><th>日期</th><th>客人</th><th>新舊</th><th>類別</th><th>體驗</th><th>衍生</th><th>包堂</th><th>中租</th></tr>
        ${L.map(c => `<tr><td>${md(c.date)}</td><td>${esc(mask(c.name))}</td><td>${c.type}</td><td>${c.partner.kind}</td><td class="num">${money(c.partner.expAmount)}</td><td class="num">${money(c.partner.extraAmount)}</td><td>${c.partner.package ? '✓' : ''}</td><td>${c.partner.chailease ? '✓' : ''}</td></tr>`).join('')}</table></details>` : ''}
    </div>`;
  }

  // ── 本月：公司個人導客，跟業務頁一樣兩品牌並排、依人列出各店新客，下面是導新客品項 ──
  const STORES = { '原綺': ['台北', '台中'], '原渥': ['站前', '大安', '忠孝', '東門', '台中', '板橋'] };
  function miscPeople(data, y, m, lastDay) {
    const L = rowsOf(data.customers, 'misc');
    const brands = ['原綺', '原渥'].filter(b => !data.brand || data.brand === 'all' || { '原綺': 'qi', '原渥': 'wo' }[b] === data.brand);
    const q = o => `data-q='${esc(JSON.stringify(o))}'`;
    const cell = (v, o) => v ? `<td class="clk" ${q(o)}>${v}</td>` : '<td class="zero">0</td>';
    let h = `<div class="cs-people">`;
    brands.forEach(b => {
      const k = b === '原綺' ? 'qi' : 'wo', st = STORES[b], B = L.filter(c => c.brand === b);
      const N = B.filter(c => c.type === '新客' && c.countPerson), O = B.filter(c => c.type !== '新客' && c.countPerson);
      const people = [...new Set(B.map(c => c.sub))].map(p => ({ p, n: N.filter(c => c.sub === p), o: O.filter(c => c.sub === p), amt: B.filter(c => c.sub === p && c.type === '新客').reduce((s, c) => s + (c.amount || 0), 0) }))
        .sort((a, c) => c.n.length - a.n.length || c.amt - a.amt);
      const tr = x => `<tr><td class="first">${esc(x.p)}</td>${st.map(s => cell(x.n.filter(c => c.store === s).length, { sub: x.p, brand: b, store: s, type: '新客', counted: 1 })).join('')}${cell(x.n.length, { sub: x.p, brand: b, type: '新客', counted: 1 })}<td class="num">${x.amt ? money(x.amt) : '<span class="na">—</span>'}</td>${cell(x.o.length, { sub: x.p, brand: b, type: '舊客', counted: 1 })}</tr>`;
      const cnt = {}; N.forEach(c => { const it = c.bookedItem || '（未判讀）'; cnt[it] = (cnt[it] || 0) + 1; });
      const items = Object.entries(cnt).sort((a, c) => c[1] - a[1]), max = items.length ? items[0][1] : 1;
      h += `<div class="cs-person"><div class="cs-ph"><span class="cs-name sl-bn ${k}">${b}</span><span class="cs-nick">公司個人導客｜${y}/${m}｜資料到 ${m}/${lastDay}</span></div>
        ${people.length ? `<div class="cs-scroll2"><table class="cs-t cs-st"><tr><th class="corner">來源</th>${st.map(s => `<th>${s}</th>`).join('')}<th class="sub">新客</th><th>新客業績</th><th>舊客</th></tr>
          ${people.map(tr).join('')}
          <tr class="tot"><td class="first">合計</td>${st.map(s => `<td>${N.filter(c => c.store === s).length || ''}</td>`).join('')}<td>${N.length}</td><td class="num">${money(people.reduce((s, x) => s + x.amt, 0))}</td><td>${O.length || ''}</td></tr></table></div>` : '<div class="placeholder" style="padding:24px">本月沒有公司個人導客</div>'}
        ${items.length ? `<div class="sl-items"><div class="sl-ih">導新客品項</div>${items.map(([n, v]) => `<div class="sl-ir"><span>${esc(n)}</span><div class="track"><div style="width:${v / max * 100}%;background:var(--${k}-new)"></div></div><b>${v}</b></div>`).join('')}</div>` : ''}
        <div class="cs-detail" hidden></div></div>`;
    });
    return h + `</div><div class="hint" style="margin-top:6px;font-size:11px;color:#888">點人數看是哪幾位客人｜新客業績＝這位帶來的新客當天業績</div>`;
  }

  // ── 本月：團購，原綺、原渥各一塊（跟公司個人導客同排法）──
  //   列：這個品牌本月有客人的團購＋還沒結案的團購活動；各店是有效人數
  //   原綺有效＝新客＋舊客新療程；原渥有效＝新客；業績是這個團購全部客人的當天業績
  function groupBrands(data, camps, y, m, lastDay) {
    const L = rowsOf(data.customers, 'group');
    const brands = ['原綺', '原渥'].filter(b => !data.brand || data.brand === 'all' || { '原綺': 'qi', '原渥': 'wo' }[b] === data.brand);
    const q = o => `data-q='${esc(JSON.stringify(o))}'`;
    const cell = (v, o) => v ? `<td class="clk" ${q(o)}>${v}</td>` : '<td class="zero">0</td>';
    const campOfSrc = src => (camps || []).filter(x => x.source === src).sort((a, b) => (a.closed - b.closed) || (b.start || '').localeCompare(a.start || ''))[0];
    let h = `<div class="cs-people">`;
    brands.forEach(b => {
      const k = b === '原綺' ? 'qi' : 'wo', st = STORES[b], B = L.filter(c => c.brand === b), showO = b === '原綺';
      const srcs = [...new Set(B.map(c => c.sub))];
      (camps || []).filter(x => x.type === '團購' && (x.brand === b || x.brand === '兩品牌') && (!x.closed || inqOf(data, x.id, data.month) != null)).forEach(x => { if (!srcs.includes(x.source)) srcs.push(x.source); });
      const rows = srcs.map(src => {
        const kk = campOfSrc(src), x = B.filter(c => c.sub === src), E = x.filter(c => c.effKind);
        const qv = kk ? inqOf(data, kk.id, data.month) : undefined;
        return { src, kk, q: qv, E, N: E.filter(c => c.effKind === 'N').length, O: E.filter(c => c.effKind === 'O').length, amt: x.reduce((s, c) => s + (c.amount || 0), 0) };
      }).sort((a, c) => c.E.length - a.E.length || (+c.q || 0) - (+a.q || 0));
      const name = r => r.kk ? `${label(r.kk)}<small class="ot-src">${esc(r.kk.item || '')}</small>` : esc(r.src);
      const tr = r => `<tr><td class="first">${name(r)}</td><td>${r.q ?? '<span class="na">—</span>'}</td>${st.map(s => cell(r.E.filter(c => c.store === s).length, { sub: r.src, brand: b, store: s, eff: '' })).join('')}
        ${showO ? cell(r.N, { sub: r.src, brand: b, eff: 'N' }) + cell(r.O, { sub: r.src, brand: b, eff: 'O' }) : ''}${r.E.length ? `<td class="clk sub" ${q({ sub: r.src, brand: b, eff: '' })}><b>${r.E.length}</b></td>` : '<td class="sub zero">0</td>'}<td>${r.q ? pct(r.E.length, r.q) : '—'}</td><td class="num">${r.amt ? money(r.amt) : '<span class="na">—</span>'}</td></tr>`;
      const T = { q: rows.reduce((s, r) => s + (+r.q || 0), 0), E: rows.flatMap(r => r.E), amt: rows.reduce((s, r) => s + r.amt, 0) };
      const cnt = {}; T.E.forEach(c => { const it = c.bookedItem || '（未判讀）'; cnt[it] = (cnt[it] || 0) + 1; });
      const items = Object.entries(cnt).sort((a, c) => c[1] - a[1]), max = items.length ? items[0][1] : 1;
      h += `<div class="cs-person"><div class="cs-ph"><span class="cs-name sl-bn ${k}">${b}</span><span class="cs-nick">團購｜${y}/${m}｜資料到 ${m}/${lastDay}</span></div>
        ${rows.length ? `<div class="cs-scroll2"><table class="cs-t cs-st"><tr><th class="corner">團購</th><th>本月詢問</th>${st.map(s => `<th>${s}</th>`).join('')}${showO ? '<th>新客</th><th>舊客新療程</th>' : ''}<th class="sub">有效人數</th><th>轉換率</th><th>業績</th></tr>
          ${rows.map(tr).join('')}
          <tr class="tot"><td class="first">合計</td><td>${T.q || '—'}</td>${st.map(s => `<td>${T.E.filter(c => c.store === s).length || ''}</td>`).join('')}${showO ? `<td>${T.E.filter(c => c.effKind === 'N').length}</td><td>${T.E.filter(c => c.effKind === 'O').length}</td>` : ''}<td>${T.E.length}</td><td>${T.q ? pct(T.E.length, T.q) : '—'}</td><td class="num">${money(T.amt)}</td></tr></table></div>` : '<div class="placeholder" style="padding:24px">本月沒有團購</div>'}
        ${items.length ? `<div class="sl-items"><div class="sl-ih">團購有效人數品項</div>${items.map(([n, v]) => `<div class="sl-ir"><span>${esc(n)}</span><div class="track"><div style="width:${v / max * 100}%;background:var(--${k}-new)"></div></div><b>${v}</b></div>`).join('')}</div>` : ''}
        <div class="cs-detail" hidden></div></div>`;
    });
    return h + `</div><div class="hint" style="margin-top:6px;font-size:11px;color:#888">點人數看是哪幾位客人｜有效人數：原渥看新客，原綺看新客＋舊客新療程（回診不算）｜轉換率＝有效人數 ÷ 本月詢問｜業績是這個團購全部客人的當天業績</div>`;
  }

  // ── 本月：團購、公司個人導客，依來源列出 ──
  //   團購看有效人數（原綺 新客＋舊客新療程、原渥 新客）；公司個人導客看新客、舊客
  function bySource(data, kind, camps, y, m, lastDay) {
    const L = rowsOf(data.customers, kind);
    const title = kind === 'group' ? '團購' : '公司個人導客';
    const subs = [...new Set(L.map(c => c.sub))];
    const tot = sub => L.filter(c => !sub || c.sub === sub).reduce((s, c) => s + (c.amount || 0), 0);
    const amt = (sub, b) => L.filter(c => (!sub || c.sub === sub) && c.brand === b).reduce((s, c) => s + (c.amount || 0), 0);
    const cnt = (sub, f) => { const n = L.filter(c => (!sub || c.sub === sub) && c.brand === f.brand && (f.eff ? c.effKind === f.eff : c.type === f.type && c.countPerson)).length; return n ? `<td class="clk" data-q='${esc(JSON.stringify({ sub, ...f }))}'>${n}</td>` : '<td class="zero">0</td>'; };
    const money2 = v => `<td class="num">${v ? money(v) : ''}</td>`;
    const G = kind === 'group';
    const head = G
      ? `<tr><th rowspan="2" class="corner">團購</th><th rowspan="2">本月詢問</th><th class="qi" colspan="3">原綺</th><th class="wo" colspan="2">原渥</th><th rowspan="2">有效人數</th><th rowspan="2">轉換率</th><th rowspan="2">總業績</th></tr><tr><th>新客</th><th>舊客新療程</th><th>業績</th><th>新客</th><th>業績</th></tr>`
      : `<tr><th rowspan="2" class="corner">來源</th><th class="qi" colspan="3">原綺</th><th class="wo" colspan="3">原渥</th><th rowspan="2">總業績</th></tr><tr><th>新客</th><th>舊客</th><th>業績</th><th>新客</th><th>舊客</th><th>業績</th></tr>`;
    // 團購：這個月有客人的來源，加上還沒結案的團購活動（還沒有客人也列出來看詢問）
    const campOfSrc = src => (camps || []).filter(x => x.source === src).sort((a, b) => (a.closed - b.closed) || (b.start || '').localeCompare(a.start || ''))[0];
    if (G) (camps || []).filter(k => k.type === '團購' && (!k.closed || inqOf(data, k.id, data.month) != null)).forEach(k => { if (!subs.includes(k.source)) subs.push(k.source); });
    const inqS = src => { if (!src) return subs.reduce((t, x) => t + (+inqS(x) || 0), 0); const k = campOfSrc(src); const v = k ? inqOf(data, k.id, data.month) : undefined; return v == null ? '' : v; };
    const effN = src => L.filter(c => (!src || c.sub === src) && c.effKind).length;
    const row = s => G
      ? `<td>${inqS(s) === '' ? '<span class="na">—</span>' : inqS(s)}</td>${cnt(s, { brand: '原綺', eff: 'N' })}${cnt(s, { brand: '原綺', eff: 'O' })}${money2(amt(s, '原綺'))}${cnt(s, { brand: '原渥', eff: 'N' })}${money2(amt(s, '原渥'))}<td><b>${effN(s)}</b></td><td>${inqS(s) ? pct(effN(s), inqS(s)) : '—'}</td>`
      : ['原綺', '原渥'].map(b => `${cnt(s, { brand: b, type: '新客' })}${cnt(s, { brand: b, type: '舊客' })}${money2(amt(s, b))}`).join('');
    const name = s => { const k = (camps || []).find(x => x.source === s); return k ? `${label(k)}<small class="ot-src">${esc(k.item || '')}</small>` : esc(s); };
    let h = `<div class="panel"><h3>${title}<small>${y}/${m}｜資料到 ${m}/${lastDay}</small></h3>`;
    if (!subs.length) return h + `<div class="placeholder" style="padding:30px">本月還沒有${title}的客人</div></div><div class="cs-detail" hidden></div>`;
    h += `<div class="cs-scroll"><table class="cs-t">${head}
      ${subs.map(s => `<tr><td class="first">${name(s)}</td>${row(s)}<td class="num"><b>${money(tot(s))}</b></td></tr>`).join('')}
      <tr class="tot"><td class="first">合計</td>${row('')}<td class="num">${money(tot(''))}</td></tr></table></div>
      <div class="hint" style="margin-top:6px;font-size:11px;color:#888">點人數看是哪幾位客人${G ? '｜團購只算有效人數：原渥看新客，原綺看新客＋舊客新療程（回診不算）；業績是這個來源全部客人的當天業績' : ''}</div></div>`;
    return h + `<div class="cs-detail" hidden></div>`;
  }

  // ── 整檔活動：每檔活動從開始到現在的累計，下面分月份 ──
  function lifetime(data, camps, type) {
    const H = (data.history || data.customers).filter(c => !c.isPR);
    const list = camps.filter(k => k.type === type).map(k => ({ k, L: H.filter(c => { const x = campaignOf(c, camps); return x && x.id === k.id; }) }));
    list.sort((a, b) => (a.k.closed - b.k.closed) || (b.k.start || '').localeCompare(a.k.start || ''));
    const months = new Set(Object.keys(data.campaignInquiry || {}));
    let h = `<div class="ot-life">`;
    if (!list.length) return h + `<div class="placeholder" style="padding:30px">還沒有${type}活動，請到匯入頁「設定」新增</div></div>`;
    list.forEach(({ k, L }) => {
      const ms = [...new Set([...L.map(c => c.date.slice(0, 7)), ...[...months].filter(mm => inqOf(data, k.id, mm) != null)])].sort();
      const inq = ms.reduce((s, mm) => s + (+inqOf(data, k.id, mm) || 0), 0);
      const anyInq = ms.some(mm => inqOf(data, k.id, mm) != null);
      const N = L.filter(c => c.effKind === 'N').length, O = L.filter(c => c.effKind === 'O').length, amt = L.reduce((s, c) => s + (c.amount || 0), 0);
      const showO = k.brand !== '原渥';
      const last = L.map(c => c.date).sort().pop();
      const days = {}; L.filter(c => c.effKind).forEach(c => { days[c.date] = (days[c.date] || 0) + 1; });
      h += `<div class="panel ot-camp${k.closed ? ' closed' : ''}">
        <div class="ot-ch2"><span class="ot-nm">${label(k)}</span><span class="ot-tag ${k.closed ? 'end' : 'run'}">${k.closed ? '已結案' : '進行中'}</span>
          <small>${esc(k.brand)}${k.item ? '｜' + esc(k.item) : ''}${k.start ? `｜走期 ${md(k.start)}–${k.end ? md(k.end) : ''}` : ''}${k.inviter ? `｜邀約 ${esc(k.inviter)}` : ''}</small></div>
        <div class="ot-kp ot-kp5"><div><span>詢問</span><b>${anyInq ? inq : '—'}</b></div><div><span>有效人數</span><b>${N + O}</b><small>${showO ? `新客 ${N}＋舊客新療程 ${O}` : '新客'}</small></div>
          <div><span>轉換率</span><b>${anyInq ? pct(N + O, inq) : '—'}</b></div><div><span>總業績</span><b>${money(amt)}</b></div><div><span>最後到店</span><b>${last ? md(last) : '—'}</b></div></div>
        ${ms.length ? `<table class="cs-t ot-mt"><tr><th>月份</th><th>詢問</th><th>新客</th>${showO ? '<th>舊客新療程</th>' : ''}<th>有效人數</th><th>業績</th></tr>
          ${ms.map(mm => { const x = L.filter(c => c.date.startsWith(mm)), n = x.filter(c => c.effKind === 'N').length, o = x.filter(c => c.effKind === 'O').length, q = inqOf(data, k.id, mm);
            return `<tr><td>${+mm.slice(0, 4)}/${+mm.slice(5)}</td><td>${q ?? '—'}</td><td>${n}</td>${showO ? `<td>${o}</td>` : ''}<td><b>${n + o}</b></td><td class="num">${money(x.reduce((s, c) => s + (c.amount || 0), 0))}</td></tr>`; }).join('')}</table>` : '<div class="hint" style="font-size:12px;color:#999;margin-top:8px">還沒有資料</div>'}
        ${Object.keys(days).length ? `<details class="ot-list"><summary>每日到店（有效人數）</summary><div class="ot-days">${Object.keys(days).sort().map(d => `<span>${md(d)} <b>${days[d]}</b></span>`).join('')}</div></details>` : ''}
      </div>`;
    });
    return h + `<div class="ot-foot">客人歸到哪一檔：來源寫法相同、到店日在活動開始之後；同一位團購主再開新團，就從新團開始日起改算新團。走期結束後才到店的客人照樣算原本那團，直到結案。</div></div>`;
  }

  window.MR_OTHER = { render, campaignOf };
})();
