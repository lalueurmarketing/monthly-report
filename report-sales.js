// 2027 月報：當月業務頁
// 資料：customers（每日匯入的判讀結果）＋ settings（業務詢問數、部門目標）
// 業務新客＝新客、來源大類為「業務」、算人數（countPerson）；業績用當天業績
(function () {
  const STORES = { '原綺': ['台北', '台中'], '原渥': ['站前', '大安', '忠孝', '東門', '台中', '板橋'] };
  const BK = { '原綺': 'qi', '原渥': 'wo' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + Math.round(n || 0).toLocaleString();
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';

  // 來源寫法（例：黃潁若(原黃靜慈)、Mixx邁宇國際）對回業務名單上的名字
  function personOf(sub, cfg) {
    const s = String(sub || '');
    return (cfg.salesPeople || []).find(n => s === n || s.startsWith(n)) || s || '（未填）';
  }

  function rows(customers, cfg) {
    return customers.filter(c => c.type === '新客' && c.major === '業務' && !c.isPR).map(c => ({
      date: c.date, day: +c.date.slice(8, 10), brand: c.brand, store: c.store, name: c.name,
      person: personOf(c.sub, cfg), amount: c.amount || 0, counted: !!c.countPerson, item: c.bookedItem || '',
      why: c.countPerson ? '' : (c.previouslyPaid ? '之前已付款，不算本月人數' : '未到店也沒付款'),
    }));
  }

  function render(el, data, cfg) {
    const R = rows(data.customers, cfg);
    const S = data.settings || {};
    const inq = S.salesInquiry || {};
    const [y, m] = data.month.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const lastDay = Math.max(0, ...data.customers.map(c => +c.date.slice(8, 10)));
    const daysLeft = Math.max(0, daysInMonth - lastDay);
    const brands = ['原綺', '原渥'].filter(b => !data.brand || data.brand === 'all' || BK[b] === data.brand);
    const ok = R.filter(r => r.counted);
    const q = obj => `data-q='${esc(JSON.stringify(obj))}'`;
    const inqOf = (p, b) => (inq[p] || {})[b];
    const inqSum = b => Object.keys(inq).reduce((s, p) => s + (+((inq[p] || {})[b]) || 0), 0);

    // ── 品牌總覽 ──
    let h = `<div class="cs-band"><div class="cs-band-h"><span>業務部總覽</span><small>${esc(data.month)}｜資料到 ${lastDay} 日${S.inquiryAsOf ? `｜詢問數更新到 ${esc(S.inquiryAsOf.slice(5).replace('-', '/'))}` : ''}</small></div><div class="cs-band-grid">`;
    brands.forEach(b => {
      const k = BK[b], mine = ok.filter(r => r.brand === b), n = mine.length;
      const amt = R.filter(r => r.brand === b).reduce((s, r) => s + r.amount, 0);
      const qn = inqSum(b), t = ((S.deptTarget || {})['業務'] || {})[b];
      h += `<div class="cs-bcard ${k}"><div class="cs-bh"><span class="brand-dot ${k}"></span>${b}｜業務</div>
        <div class="sl-kp"><div><span>新客</span><b>${n}</b>${t ? `<small>/ ${t}</small>` : ''}</div><div><span>新客業績</span><b>${money(amt)}</b></div><div><span>詢問數</span><b>${qn || '—'}</b></div><div><span>轉換率</span><b>${qn ? pct(n, qn) : '—'}</b></div></div>
        ${t ? `<div class="cs-bar"><i class="${k}" style="width:${Math.min(100, n / t * 100)}%"></i></div><div class="cs-ks"><span>待追 <b>${Math.max(0, t - n)}</b></span><span>每天需 <b>${daysLeft ? Math.round(Math.max(0, t - n) / daysLeft * 10) / 10 : '—'}</b></span></div>` : '<div class="cs-ks"><span>部門目標未設，只看累計</span></div>'}
        <div class="sl-st">${STORES[b].map(s => { const c = mine.filter(r => r.store === s).length; return `<span class="${c ? '' : 'z'}">${s} <b>${c}</b></span>`; }).join('')}</div></div>`;
    });
    h += `</div></div>`;

    // ── 業務個人表（兩品牌並排）──
    h += `<div class="cs-divider">業務個人</div><div class="cs-people">`;
    brands.forEach(b => {
      const k = BK[b], st = STORES[b];
      const people = (cfg.salesPeople || []).slice();
      R.filter(r => r.brand === b && !people.includes(r.person)).forEach(r => people.includes(r.person) || people.push(r.person));
      const stat = p => {
        const mine = ok.filter(r => r.brand === b && r.person === p);
        return { p, inq: inqOf(p, b), n: mine.length, amt: R.filter(r => r.brand === b && r.person === p).reduce((s, r) => s + r.amount, 0), by: st.map(s => mine.filter(r => r.store === s).length) };
      };
      const all = people.map(stat);
      const active = all.filter(x => x.n || x.amt || x.inq).sort((a, c) => c.n - a.n || c.amt - a.amt);
      const idle = all.filter(x => !(x.n || x.amt || x.inq));
      const cell = (v, qq) => v ? `<td class="clk" ${q(qq)}>${v}</td>` : '<td class="zero">0</td>';
      const tr = x => `<tr><td class="first">${esc(x.p)}</td><td>${x.inq ?? '<span class="na">—</span>'}</td>${x.by.map((v, i) => cell(v, { brand: b, person: x.p, store: st[i] })).join('')}${cell(x.n, { brand: b, person: x.p })}<td class="num">${x.amt ? money(x.amt) : '<span class="na">—</span>'}</td><td>${x.inq ? pct(x.n, x.inq) : '—'}</td></tr>`;
      const tot = { n: ok.filter(r => r.brand === b).length, amt: R.filter(r => r.brand === b).reduce((s, r) => s + r.amount, 0), qn: inqSum(b) };
      h += `<div class="cs-person"><div class="cs-ph"><span class="cs-name sl-bn ${k}">${b}</span><span class="cs-nick">有數字 ${active.length} 位</span></div>
        <div class="cs-scroll2"><table class="cs-t cs-st"><tr><th class="corner">業務</th><th>詢問</th>${st.map(s => `<th>${s}</th>`).join('')}<th class="sub">新客</th><th>新客業績</th><th>轉換</th></tr>
        ${active.map(tr).join('') || `<tr><td colspan="${st.length + 5}" class="zero">本月還沒有業務新客</td></tr>`}
        <tr class="tot"><td class="first">合計</td><td>${tot.qn || '—'}</td>${st.map(s => `<td>${ok.filter(r => r.brand === b && r.store === s).length || ''}</td>`).join('')}<td>${tot.n}</td><td class="num">${money(tot.amt)}</td><td>${tot.qn ? pct(tot.n, tot.qn) : '—'}</td></tr></table></div>
        ${idle.length ? `<details class="sl-idle"><summary>其他 ${idle.length} 位本月 0</summary><div>${idle.map(x => esc(x.p)).join('、')}</div></details>` : ''}
        ${itemBlock(ok.filter(r => r.brand === b), k)}
        <div class="cs-detail" hidden></div></div>`;
    });
    h += `</div>`;

    // ── 每日明細 ──
    const cols = brands.flatMap(b => STORES[b].map(s => [b, s]));
    h += `<details class="cs-daily sl-daily"><summary>每日明細（點數字看是哪幾位客人）</summary><div class="cs-scroll"><table class="cs-t cs-st">
      <tr><th class="corner" rowspan="2">日期</th>${brands.map(b => `<th class="${BK[b]}" colspan="${STORES[b].length}">${b}</th>`).join('')}<th rowspan="2" class="sub">新客</th><th rowspan="2">新客業績</th></tr>
      <tr>${cols.map(([, s]) => `<th>${s}</th>`).join('')}</tr>
      ${Array.from({ length: lastDay }, (_, i) => i + 1).map(d => {
        const dd = ok.filter(r => r.day === d && brands.includes(r.brand)), amt = R.filter(r => r.day === d && brands.includes(r.brand)).reduce((s, r) => s + r.amount, 0);
        return `<tr><td class="first">${m}/${d}</td>${cols.map(([b, s]) => { const v = dd.filter(r => r.brand === b && r.store === s).length; return v ? `<td class="clk" ${q({ day: d, brand: b, store: s })}>${v}</td>` : '<td></td>'; }).join('')}<td class="sub">${dd.length || ''}</td><td class="num">${amt ? money(amt) : ''}</td></tr>`;
      }).join('')}</table></div><div class="cs-detail" hidden></div></details>`;

    const nc = R.filter(r => !r.counted && brands.includes(r.brand));
    if (nc.length) h += `<div class="cs-not"><b>不計人數：</b>${nc.map(r => `${r.day}日 ${esc(r.name)}（${r.brand}${r.store}・${esc(r.person)}・${esc(r.why)}）`).join('、')}</div>`;
    el.innerHTML = h;

    // 點數字 → 列出客人
    el.querySelectorAll('[data-q]').forEach(td => td.onclick = () => {
      const f = JSON.parse(td.dataset.q);
      const list = ok.filter(r => Object.keys(f).every(key => r[key] === f[key]));
      const box = (td.closest('.cs-person') || td.closest('.sl-daily')).querySelector('.cs-detail');
      box.hidden = false;
      box.innerHTML = `<div class="cs-dh">${esc([f.day ? `${m}/${f.day}` : '', f.brand, f.store, f.person].filter(Boolean).join('・'))}｜${list.length} 位<a href="#" class="cs-close">關閉</a></div>
        <table class="cs-t"><tr><th>日期</th><th>門市</th><th>客人</th><th>業務</th><th>預約品項</th><th>當天業績</th></tr>
        ${list.map(r => `<tr><td>${m}/${r.day}</td><td>${r.brand}${r.store}</td><td>${esc(r.name)}</td><td>${esc(r.person)}</td><td>${esc(r.item) || '—'}</td><td class="num">${money(r.amount)}</td></tr>`).join('')}</table>`;
      box.querySelector('.cs-close').onclick = e => { e.preventDefault(); box.hidden = true; };
    });
  }

  // 業務新客品項（依預約品項）
  function itemBlock(list, k) {
    if (!list.length) return '';
    const cnt = {};
    list.forEach(r => { const it = r.item || '（未判讀）'; cnt[it] = (cnt[it] || 0) + 1; });
    const arr = Object.entries(cnt).sort((a, b) => b[1] - a[1]), max = arr[0][1];
    return `<div class="sl-items"><div class="sl-ih">業務新客品項</div>${arr.map(([n, v]) => `<div class="sl-ir"><span>${esc(n)}</span><div class="track"><div style="width:${v / max * 100}%;background:var(--${k}-new)"></div></div><b>${v}</b></div>`).join('')}</div>`;
  }

  window.MR_SALES = { render, rows };
})();
