// 2027 月報：當月客服頁
// 資料：customers（每日匯入的判讀結果，每位客人一筆，含 csCredit）＋ settings（目標、詢問數）
(function () {
  const STORES = { '原綺': ['台北', '台中'], '原渥': ['站前', '大安', '忠孝', '東門', '台中', '板橋'] };
  const SRC = ['行銷', '業務', '團購', '異業合作', '其他'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const rateCls = (a, b) => !b ? '' : a / b >= 0.9 ? 'good' : a / b >= 0.6 ? 'mid' : 'bad';

  // 一筆到店紀錄：誰、哪天、哪個品牌門市、哪個來源、N 或 O
  function arrivals(customers) {
    return customers.filter(c => c.csCredit).map(c => ({
      date: c.date, day: +c.date.slice(8, 10), brand: c.brand, store: c.store, major: c.major, sub: c.sub,
      kind: c.csCredit.kind, person: c.csCredit.person, counted: c.csCredit.counted, team: c.csCredit.team,
      support: c.csCredit.support, why: c.csCredit.why, name: c.name, type: c.type, amount: c.amount, item: c.bookedItem,
    }));
  }

  function render(el, data, cfg) {
    const A = arrivals(data.customers);
    const counted = A.filter(a => a.counted);
    const S = data.settings || {};
    const [y, m] = data.month.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const lastDay = Math.max(0, ...data.customers.map(c => +c.date.slice(8, 10)));

    // ── 團隊總覽（灰底帶，原綺、原渥各一張卡：目標進度＋新客來源轉換）──
    const tt = S.teamTarget || {};
    const teamProg = { '原綺': counted.filter(a => a.team && a.brand === '原綺').length, '原渥': counted.filter(a => a.team && a.brand === '原渥').length };
    let h = `<div class="cs-band"><div class="cs-band-h"><span>客服部團隊總覽</span><small>${esc(data.month)}｜資料到 ${lastDay} 日</small></div><div class="cs-band-grid">`;
    ['原綺', '原渥'].forEach(b => {
      const k = b === '原綺' ? 'qi' : 'wo', t = tt[b] || 0, n = teamProg[b], inq = (S.inquiry || {})[b] || {};
      h += `<div class="cs-bcard ${k}">
        <div class="cs-bh"><span class="brand-dot ${k}"></span>${b}<small>${b === '原綺' ? 'N＋O' : 'N'}</small></div>
        <div class="cs-big"><b>${n}</b><span>/ ${t || '—'}</span><em class="${rateCls(n, t)}">${pct(n, t)}</em></div>
        <div class="cs-bar"><i class="${k}" style="width:${t ? Math.min(100, n / t * 100) : 0}%"></i></div>
        ${(() => { let qn = 0, qo = 0, any = false; (cfg.csPeople || []).filter(p => p.team).forEach(p => { const q = ((S.personInquiry || {})[p.name] || {})[b]; if (q) { any = true; qn += q.new || 0; qo += q.old || 0; } });
          return `<div class="cs-sub"><span>客服詢問 ${any ? `新 <b>${qn}</b>／舊 <b>${qo}</b>` : '<b>未填</b>'}</span><span>轉換 <b>${any && qn + qo ? pct(n, qn + qo) : '—'}</b></span>${S.inquiryAsOf ? `<span>詢問數累計到 ${esc(S.inquiryAsOf.slice(5))}</span>` : ''}</div>`; })()}
        <div class="cs-sub"><span>月追 <b>${t ? Math.max(0, t - n) : '—'}</b></span><span>剩 ${daysInMonth - lastDay} 天</span><span>每天需 <b>${t && daysInMonth > lastDay ? Math.ceil(Math.max(0, t - n) / (daysInMonth - lastDay)) : '—'}</b></span></div>
        <table class="cs-t cs-src"><tr><th>新客來源</th><th title="由當月廣告、業務、團購、異業合作頁帶入">詢問數*</th><th>到店</th><th>轉換率</th></tr>
        ${SRC.map(src => { const c = counted.filter(a => a.team && a.brand === b && a.major === src && a.kind === 'N').length; const q = inq[src]; return `<tr><td>${src}</td><td>${q == null ? '<span class="na">未填</span>' : q}</td><td>${c}</td><td>${q ? pct(c, q) : '—'}</td></tr>`; }).join('')}
        </table></div>`;
    });
    h += `</div></div><div class="cs-divider">個人</div><div class="cs-people">`;

    // ── 個人 ──
    const people = (cfg.csPeople || []).slice().sort((a, b) => b.team - a.team);
    people.forEach(p => {
      const mine = A.filter(a => a.person === p.name);
      const ok = mine.filter(a => a.counted);
      const tgt = ((S.personTarget || {})[p.name]) || {};
      const prog = { '原綺': ok.filter(a => a.brand === '原綺').length, '原渥': ok.filter(a => a.brand === '原渥').length };
      const inq = ((S.personInquiry || {})[p.name]) || {};
      h += `<div class="cs-person" data-person="${esc(p.name)}">
        <div class="cs-ph"><span class="cs-name">${esc(p.name)}</span>${p.nick ? `<span class="cs-nick">${esc(p.nick)}</span>` : ''}
          ${p.team ? '' : `<span class="pill-s">${esc(p.support)}・只算${esc(p.brand)}${esc(p.majors.join(''))}${p.kinds.includes('O') ? '（N＋O）' : '（N）'}・不計團隊</span>`}</div>
        <div class="cs-kpis">${['原綺', '原渥'].map(b => {
          const k = b === '原綺' ? 'qi' : 'wo', t = tgt[b], n = prog[b], q = inq[b];
          const qn = q ? (q.new || 0) + (q.old || 0) : 0;
          return `<div class="cs-kpi ${k}"><div class="cs-kh"><span class="brand-dot ${k}"></span>${b}</div>
            <div class="cs-kn"><b>${n}</b><span>/ ${t ?? '—'}</span><em class="${rateCls(n, t)}">${t ? pct(n, t) : ''}</em></div>
            <div class="cs-bar"><i class="${k}" style="width:${t ? Math.min(100, n / t * 100) : 0}%"></i></div>
            <div class="cs-ks"><span>月追 <b>${t != null ? Math.max(0, t - n) : '—'}</b></span></div>
            <div class="cs-inq">
              <div><span>新客詢問</span><b>${q ? q.new ?? 0 : '—'}</b></div>
              <div><span>舊客詢問</span><b>${q ? q.old ?? 0 : '—'}</b></div>
              <div><span>詢問合計</span><b>${q ? qn : '—'}</b></div>
              <div><span>轉換率</span><b>${qn ? pct(n, qn) : '—'}</b></div>
            </div>${q ? '' : '<div class="cs-inq-na">詢問數未填（匯入頁「每週詢問數」）</div>'}</div>`;
        }).join('')}</div>
        ${srcTable(ok, p.name)}
        ${daily(mine, p.name, daysInMonth, lastDay)}
        ${mine.some(a => !a.counted) ? `<div class="cs-not"><b>不計入：</b>${mine.filter(a => !a.counted).map(a => `${a.day}日 ${esc(a.name)}（${a.brand}${a.store}・${a.kind}・${esc(a.why)}）`).join('、')}</div>` : ''}
        <div class="cs-detail" hidden></div>
      </div>`;
    });
    h += `</div>`;
    el.innerHTML = h;

    // 點數字 → 顯示是哪幾位客人
    el.querySelectorAll('[data-q]').forEach(td => td.onclick = () => {
      const q = JSON.parse(td.dataset.q);
      const box = td.closest('.cs-person').querySelector('.cs-detail');
      const list = A.filter(a => a.person === q.p && a.counted && (!q.b || a.brand === q.b) && (!q.s || a.store === q.s) && (!q.m || a.major === q.m) && (!q.k || a.kind === q.k) && (!q.d || a.day === q.d));
      box.hidden = false;
      box.innerHTML = `<div class="cs-dh"><b>${esc(q.label)}</b>｜${list.length} 位<a href="#" class="cs-close">關閉</a></div>
        <table class="cs-t"><tr><th>日期</th><th>門市</th><th>客人</th><th>N/O</th><th>來源</th><th>預約品項</th><th class="num">當天業績</th></tr>
        ${list.sort((a, b) => a.date.localeCompare(b.date)).map(a => `<tr><td>${a.date.slice(5)}</td><td>${a.brand}${a.store}</td><td>${esc(a.name)}</td><td>${a.kind}</td><td>${esc(a.sub)}<span class="pill-s">${a.major}</span></td><td>${esc(a.item || '')}</td><td class="num">$${Math.round(a.amount).toLocaleString()}</td></tr>`).join('')}</table>`;
      box.querySelector('.cs-close').onclick = e => { e.preventDefault(); box.hidden = true; };
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  // 欄位：原綺 台北N 台北O 台中N 台中O 小計｜原渥 六店 N 小計（個人表與每日明細共用）
  const COLS = [
    ...STORES['原綺'].flatMap(s => ['N', 'O'].map(k => ({ b: '原綺', s, k }))), { b: '原綺', total: true },
    ...STORES['原渥'].map(s => ({ b: '原渥', s, k: 'N' })), { b: '原渥', total: true },
  ];
  const colHead = (corner) => `<tr><th rowspan="2" class="first corner">${corner}</th><th colspan="5" class="qi">原綺</th><th colspan="7" class="wo">原渥（N）</th><th rowspan="2" class="all">合計</th></tr>
    <tr>${COLS.map(c => c.total ? '<th class="sub">小計</th>' : `<th>${c.s}${c.b === '原綺' ? `<small>${c.k}</small>` : ''}</th>`).join('')}</tr>`;
  const pick = (list, c) => list.filter(a => a.brand === c.b && (c.total || (a.store === c.s && a.kind === c.k)));
  const cellOf = (list, q, cls = '') => list.length
    ? `<td class="clk ${cls}" data-q='${JSON.stringify(q)}'>${list.length}</td>` : `<td class="zero ${cls}"></td>`;

  function srcTable(ok, person) {
    let h = `<div class="cs-scroll2"><table class="cs-t cs-st">${colHead('到店<br>來源')}`;
    [...SRC, '合計'].forEach(src => {
      const rows = ok.filter(a => src === '合計' || a.major === src);
      h += `<tr class="${src === '合計' ? 'tot' : ''}"><td class="first">${src}</td>
        ${COLS.map(c => cellOf(pick(rows, c), { p: person, b: c.b, s: c.total ? null : c.s, k: c.total ? null : c.k, m: src === '合計' ? null : src, label: `${c.b}${c.total ? '小計' : c.s + c.k}｜${src}` }, c.total ? 'sub' : '')).join('')}
        ${cellOf(rows, { p: person, m: src === '合計' ? null : src, label: `全部｜${src}` }, 'all')}</tr>`;
    });
    return h + '</table></div>';
  }

  // 每日明細：每天一列，欄位和個人表一樣
  function daily(mine, person, daysInMonth, lastDay) {
    const ok = mine.filter(a => a.counted);
    let h = `<details class="cs-daily"><summary>每日明細（點數字看是哪幾位客人）</summary><div class="cs-scroll"><table class="cs-t cs-st">${colHead('日期')}`;
    for (let d = 1; d <= Math.max(lastDay, 1); d++) {
      const day = ok.filter(a => a.day === d);
      h += `<tr class="${day.length ? '' : 'empty'}"><td class="first">${d}</td>
        ${COLS.map(c => cellOf(pick(day, c), { p: person, b: c.b, s: c.total ? null : c.s, k: c.total ? null : c.k, d, label: `${d} 日｜${c.b}${c.total ? '小計' : c.s + c.k}` }, c.total ? 'sub' : '')).join('')}
        ${cellOf(day, { p: person, d, label: `${d} 日全部` }, 'all')}</tr>`;
    }
    return h + `</table></div></details>`;
  }

  window.MR_CS = { render };
})();
