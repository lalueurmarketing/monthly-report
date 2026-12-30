// 2027 月報：當月廣告頁（只看行銷來源的純新客）
// 資料：
//   customers  每日匯入的判讀結果（新客、來源、品項、已約、已到、業績、成交／衍伸 deal:{d,e}）
//   ads        匯入頁「廣告花費」：{ 品牌: { rows: { 品項: { metaN, metaC, googleN, googleC, other, qMeta, qGoogle, qOther } }, budget: { metaN, metaC, google, other } } }
// 算法：CPA＝花費÷詢問；CPL＝花費÷新客；轉換率＝新客÷詢問；ROAS＝新客業績÷花費
//       北CPL／中CPL 用該地區的 Meta＋Google 花費（「其他」花費不分地區）
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + Math.round(n || 0).toLocaleString();
  const div = (a, b, f) => b ? f(a / b) : '—';
  const $m = v => money(v), pc = v => (v * 100).toFixed(1) + '%', x1 = v => v.toFixed(1);
  const BK = { '原綺': 'qi', '原渥': 'wo' };
  // 渠道圖示（通用線條圖示，不用品牌商標）：對話泡泡、搜尋、廣播喇叭
  const sv = d => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    chat: sv('<path d="M4 5h16v11H9l-4 3.5V16H4z"/>'),
    search: sv('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
    speaker: sv('<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 0 1 0 6"/><path d="M19 6.5a7.5 7.5 0 0 1 0 11"/>'),
  };
  const regionOf = store => store === '台中' ? '中' : '北';
  const SPEND = r => (r.metaN || 0) + (r.metaC || 0) + (r.googleN || 0) + (r.googleC || 0) + (r.other || 0);
  const Q = r => (r.qMeta || 0) + (r.qGoogle || 0) + (r.qOther || 0);

  function render(el, data, cfg) {
    const brands = ['原綺', '原渥'].filter(b => !data.brand || data.brand === 'all' || BK[b] === data.brand);
    const [y, m] = data.month.split('-').map(Number);
    const lastDay = Math.max(0, ...data.customers.map(c => +c.date.slice(8, 10)));
    const NEW = data.customers.filter(c => c.type === '新客' && c.major === '行銷' && !c.isPR);
    // CPA／CPL 超過標準反紅（標準在匯入頁「設定」；有花費但沒新客也反紅）
    const STD = data.adStd || cfg.adStd || {};
    const over = (v, lim) => lim && v > lim ? `<em class="over">${money(v)}</em>` : money(v);
    const CPA = (b, sp, q) => q ? over(sp / q, (STD[b] || {}).cpa) : '—';
    // 轉換率（新客 ÷ 詢問）低於標準反紅；標準＝CPA ÷ CPL（原綺 10%、原渥 15%）
    const CVR = (b, n, q, digits) => { if (!q) return '—'; const v = n / q, lim = ((STD[b] || {}).cvr || 0) / 100, t = (v * 100).toFixed(digits == null ? 1 : digits) + '%'; return lim && v < lim ? `<em class="over">${t}</em>` : t; };
    const CPL = (b, sp, n) => n ? over(sp / n, (STD[b] || {}).cpl) : sp ? '<em class="over">沒有新客</em>' : '—';
    const chOf = sub => (cfg.adChannels || []).find(ch => ch.subs.includes(sub)) || (cfg.adChannels || []).find(ch => !ch.region) || { name: '其他' };
    let h = `<div class="cs-band"><div class="cs-band-h"><span>全媒體總覽</span><small>${y}/${m}｜新客資料到 ${m}/${lastDay}${data.adsAsOf ? `｜花費更新到 ${esc(data.adsAsOf.slice(5).replace('-', '/'))}` : ''}</small></div><div class="cs-band-grid">`;
    const S = {};
    brands.forEach(b => {
      const A = (data.ads || {})[b] || { rows: {}, budget: {} }, rows = A.rows || {}, bud = A.budget || {};
      const C = NEW.filter(c => c.brand === b), cnt = C.filter(c => c.countPerson);
      const spend = Object.values(rows).reduce((s, r) => s + SPEND(r), 0), q = Object.values(rows).reduce((s, r) => s + Q(r), 0);
      const budget = (bud.metaN || 0) + (bud.metaC || 0) + (bud.google || 0) + (bud.other || 0);
      const reg = R => ({ n: cnt.filter(c => regionOf(c.store) === R).length, amt: C.filter(c => regionOf(c.store) === R).reduce((s, c) => s + (c.amount || 0), 0), d: C.filter(c => regionOf(c.store) === R).reduce((s, c) => s + ((c.deal || {}).d || 0), 0), e: C.filter(c => regionOf(c.store) === R).reduce((s, c) => s + ((c.deal || {}).e || 0), 0) });
      const N = reg('北'), Cn = reg('中'), n = N.n + Cn.n, amt = N.amt + Cn.amt;
      S[b] = { A, rows, bud, C, cnt, spend, q };
      const k = BK[b];
      h += `<div class="cs-bcard ${k}"><div class="cs-bh"><span class="brand-dot ${k}"></span>${b}｜全媒體</div>
        <div class="ad-kp">
          <div><span>花費</span><b>${money(spend)}</b><small>${budget ? `預算 ${money(budget)}｜用 ${Math.round(spend / budget * 100)}%` : '預算未填'}</small></div>
          <div><span>總詢問</span><b>${q || '—'}</b><small>CPA ${CPA(b, spend, q)}</small></div>
          <div><span>總新客</span><b>${n}</b><small>北 ${N.n}｜中 ${Cn.n}</small></div>
          <div><span>CPL</span><b>${CPL(b, spend, n)}</b><small>轉換率 ${CVR(b, n, q)}</small></div>
          <div><span>新客業績</span><b>${money(amt)}</b><small>北 ${money(N.amt)}｜中 ${money(Cn.amt)}</small></div>
          <div><span>ROAS</span><b>${div(amt, spend, x1)}</b><small>新客業績 ÷ 花費</small></div>
        </div>
        <div class="ad-deal"><span>北 成交 <b>${money(N.d)}</b>｜衍伸 <b>${money(N.e)}</b></span><span>中 成交 <b>${money(Cn.d)}</b>｜衍伸 <b>${money(Cn.e)}</b></span></div></div>`;
    });
    h += `</div></div>`;

    brands.forEach(b => {
      const { rows, bud, C, cnt } = S[b], k = BK[b];
      // ── 渠道成效：一個渠道一張卡；CPA 看合計（詢問不分地區），台北、台中左右對照 CPL、ROAS ──
      const sum = f => Object.values(rows).reduce((s, r) => s + (+r[f] || 0), 0);
      const chCard = ch => {
        const spN = ch.name === 'Meta' ? sum('metaN') : ch.name === 'Google' ? sum('googleN') : 0;
        const spC = ch.name === 'Meta' ? sum('metaC') : ch.name === 'Google' ? sum('googleC') : 0;
        const sp = ch.region ? spN + spC : sum('other');
        const qq = ch.name === 'Meta' ? sum('qMeta') : ch.name === 'Google' ? sum('qGoogle') : sum('qOther');
        const bg = ch.name === 'Meta' ? (bud.metaN || 0) + (bud.metaC || 0) : ch.name === 'Google' ? bud.google || 0 : bud.other || 0;
        const X = C.filter(c => chOf(c.sub).name === ch.name), Xn = X.filter(c => c.countPerson);
        const reg = R => ({ n: Xn.filter(c => regionOf(c.store) === R).length, amt: X.filter(c => regionOf(c.store) === R).reduce((s, c) => s + (c.amount || 0), 0) });
        const N = reg('北'), M = reg('中'), n = N.n + M.n, amt = N.amt + M.amt;
        const subs = ch.subs.length > 1 ? `<div class="ad-subs">${ch.subs.map(sb => { const y = Xn.filter(c => c.sub === sb); return `<span>${esc(sb)} <b>${y.filter(c => regionOf(c.store) === '北').length}</b>／<b>${y.filter(c => regionOf(c.store) === '中').length}</b></span>`; }).join('')}<small>新客 北／中</small></div>` : '';
        const head = `<div class="ad-ch-h"><span class="ad-ic ${ch.color || ''}">${ICON[ch.icon] || ''}</span><b>${esc(ch.label)}</b><span>${ch.spend ? `${money(sp)}${bg ? `／預算 ${money(bg)}` : ''}` : '不花錢'}</span></div>`;
        if (!ch.spend) return `<div class="ad-ch ad-ch-s">${head}<div class="ad-ch-row"><span>新客 <b>${n}</b>（北 ${N.n}｜中 ${M.n}）</span><span>新客業績 <b>${money(amt)}</b></span></div>${subs}</div>`;
        const top = `<div class="ad-ch-row"><span>詢問 <b>${qq || '—'}</b></span><span>CPA <b>${sp ? CPA(b, sp, qq) : '—'}</b></span><span>新客 <b>${n}</b></span><span>CPL <b>${sp ? CPL(b, sp, n) : '—'}</b></span><span>轉換率 <b>${CVR(b, n, qq)}</b></span><span>ROAS <b>${div(amt, sp, x1)}</b></span></div>`;
        if (!ch.region) return `<div class="ad-ch">${head}${top}<div class="ad-ch-row" style="margin-top:4px"><span>新客 北 ${N.n}｜中 ${M.n}</span><span>新客業績 北 ${money(N.amt)}｜中 ${money(M.amt)}</span><span class="na">花費不分地區</span></div>${subs}</div>`;
        const side = (R, v, spR) => `<div class="ad-reg"><div class="ad-reg-h">${R === '北' ? '台北' : '台中'}</div>
          <div class="ad-reg-k"><div><span>CPL</span><b>${CPL(b, spR, v.n)}</b></div><div><span>ROAS</span><b>${div(v.amt, spR, x1)}</b></div></div>
          <div class="ad-reg-s">花費 ${money(spR)}｜新客 ${v.n}｜業績 ${money(v.amt)}</div></div>`;
        return `<div class="ad-ch">${head}${top}<div class="ad-regs">${side('北', N, spN)}${side('中', M, spC)}</div>${subs}</div>`;
      };
      const chs = cfg.adChannels || [];
      h += `<div class="panel ad-panel"><h3><span class="sl-bn ${k}">${b}</span>｜渠道成效<small>CPA 看合計；台北、台中分開看 CPL、ROAS｜紅字＝超過標準（CPA ${money((STD[b] || {}).cpa)}、CPL ${money((STD[b] || {}).cpl)}、轉換率低於 ${(STD[b] || {}).cvr}%）</small></h3>
        <div class="ad-chs">${chs.map(chCard).join('')}</div></div>`;

      // ── 品項成效：上面切渠道（全部／Meta／Google／其他），點品項展開「渠道拆分＋來源細節＋客人」──
      const items = (cfg.items[b] || []).map(x => x.item).filter(x => !x.startsWith('（'));
      const extras = cfg.adExtraRows || [];
      const CHS = cfg.adChannels || [];
      const sel = (el.dataset['ch' + k] || '全部');
      const selCh = CHS.find(ch => ch.name === sel);
      // 這個渠道在某一列的花費（北、中、不分地區）與詢問
      const F = { Meta: ['metaN', 'metaC', null, 'qMeta'], Google: ['googleN', 'googleC', null, 'qGoogle'], 其他: [null, null, 'other', 'qOther'] };
      const chVal = (r, name) => { const [n, c, o, q] = F[name] || []; return { spN: n ? +r[n] || 0 : 0, spC: c ? +r[c] || 0 : 0, spO: o ? +r[o] || 0 : 0, q: +r[q] || 0 }; };
      const pick = r => {
        if (!selCh) return { spN: (+r.metaN || 0) + (+r.googleN || 0), spC: (+r.metaC || 0) + (+r.googleC || 0), sp: SPEND(r), q: Q(r) };
        const v = chVal(r, selCh.name); return { spN: v.spN, spC: v.spC, sp: v.spN + v.spC + v.spO, q: v.q };
      };
      const inCh = c => !selCh || chOf(c.sub).name === selCh.name;
      const CC = C.filter(inCh);
      const list = [...items, ...extras].filter(it => { const v = pick(rows[it] || {}); return v.sp || v.q || CC.some(c => c.bookedItem === it); });
      const T = { sp: 0, spN: 0, spC: 0, q: 0, nN: 0, nC: 0, amt: 0, dN: 0, eN: 0, dC: 0, eC: 0 };
      const line = it => {
        const r = rows[it] || {}, X = CC.filter(c => c.bookedItem === it), Xn = X.filter(c => c.countPerson);
        const { sp, spN, spC, q } = pick(r);
        const nN = Xn.filter(c => regionOf(c.store) === '北').length, nC = Xn.filter(c => regionOf(c.store) === '中').length, amt = X.reduce((s, c) => s + (c.amount || 0), 0);
        const dl = (R, f) => X.filter(c => regionOf(c.store) === R).reduce((s, c) => s + ((c.deal || {})[f] || 0), 0);
        const v = { sp, spN, spC, q, nN, nC, amt, dN: dl('北', 'd'), eN: dl('北', 'e'), dC: dl('中', 'd'), eC: dl('中', 'e') };
        Object.keys(T).forEach(key => T[key] += v[key]);
        const extra = extras.includes(it);
        return `<tr class="ad-clk" data-item="${esc(it)}"><td class="first">${esc(it)}${extra ? '<small class="ot-src">不分品項花費</small>' : ''} <span class="ad-arr">▸</span></td>${cols(v)}</tr>
          <tr class="ad-det" hidden><td colspan="15">${split(it)}${X.length ? detail(X) : `<div class="hint" style="font-size:12px;color:#999;margin-top:6px">${selCh ? selCh.name + ' ' : ''}沒有帶來新客</div>`}</td></tr>`;
      };
      // 渠道拆分：這個品項在各渠道、北中各花多少、帶來幾位新客（不管上面切到哪個渠道都列全部）
      const split = it => {
        const r = rows[it] || {}, X = C.filter(c => c.bookedItem === it && c.countPerson);
        const nOf = (name, R) => X.filter(c => chOf(c.sub).name === name && (!R || regionOf(c.store) === R)).length;
        const body = CHS.map(ch => {
          const v = chVal(r, ch.name), cpa = v.spN + v.spC + v.spO ? CPA(b, v.spN + v.spC + v.spO, v.q) : '—';
          if (ch.region) return [['北', v.spN], ['中', v.spC]].map(([R, spR], i) => `<tr class="${ch.name === sel ? 'on' : ''}"><td class="first">${ch.name} ${R}</td><td class="num">${spR ? money(spR) : '<span class="na">$0</span>'}</td>
            ${i === 0 ? `<td rowspan="2">${v.q || '—'}</td><td rowspan="2" class="num">${cpa}</td>` : ''}<td>${nOf(ch.name, R)}</td><td class="num">${spR ? CPL(b, spR, nOf(ch.name, R)) : '—'}</td></tr>`).join('');
          return `<tr class="${ch.name === sel ? 'on' : ''}"><td class="first">${ch.name}</td><td class="num">${v.spO ? money(v.spO) : '<span class="na">$0</span>'}</td><td>${v.q || '—'}</td><td class="num">${cpa}</td><td>${nOf(ch.name)}</td><td class="num">${v.spO ? CPL(b, v.spO, nOf(ch.name)) : '—'}</td></tr>`;
        }).join('');
        return `<div class="ad-split"><div class="ad-dt">渠道拆分</div><table class="cs-t"><tr><th class="corner">渠道</th><th>花費</th><th>詢問</th><th>CPA</th><th>新客</th><th>CPL</th></tr>${body}</table></div>`;
      };
      // 欄位分組（gs＝每組第一欄，左邊畫分隔線）：投入｜台北｜台中｜合計｜成交/衍伸｜回收
      const cols = v => `<td class="num gs">${v.sp ? money(v.sp) : '<span class="na">—</span>'}</td><td>${v.q || '<span class="na">—</span>'}</td><td class="num">${v.sp ? CPA(b, v.sp, v.q) : '—'}</td>
        <td class="gs">${v.nN}</td><td class="num">${CPL(b, v.spN, v.nN)}</td><td class="gs">${v.nC}</td><td class="num">${CPL(b, v.spC, v.nC)}</td><td class="sub gs"><b>${v.nN + v.nC}</b></td><td class="num">${CPL(b, v.sp, v.nN + v.nC)}</td><td>${CVR(b, v.nN + v.nC, v.q)}</td>
        <td class="num gs">${v.dN || v.eN ? `${money(v.dN)}<small> / ${money(v.eN)}</small>` : '<span class="na">—</span>'}</td><td class="num">${v.dC || v.eC ? `${money(v.dC)}<small> / ${money(v.eC)}</small>` : '<span class="na">—</span>'}</td><td class="num gs">${money(v.amt)}</td><td>${div(v.amt, v.sp, x1)}</td>`;
      const body = list.map(line).join('');
      const spLabel = selCh ? `${selCh.name} 花費` : '花費';
      h += `<div class="panel ad-panel"><h3><span class="sl-bn ${k}">${b}</span>｜品項成效<small>點品項看渠道拆分、來源、已約、已到、成交、衍伸｜紅字＝超過標準（CPA ${money((STD[b] || {}).cpa)}、CPL ${money((STD[b] || {}).cpl)}、轉換率低於 ${(STD[b] || {}).cvr}%）</small>
          <span class="ad-chsel">${['全部', ...CHS.map(c => c.name)].map(n => `<button data-chsel="${k}|${n}" class="${n === sel ? 'on' : ''}">${n}</button>`).join('')}</span></h3>
        ${selCh ? `<div class="ad-chnote">只看 ${esc(selCh.label)}：花費、詢問只算 ${selCh.name}；新客只算 ${selCh.subs.map(esc).join('、')} 帶來的</div>` : ''}
        <div class="cs-scroll"><table class="cs-t ad-t ad-it">
        <tr class="ad-grp"><th class="corner first" rowspan="2">品項</th><th colspan="3" class="gs">投入</th><th colspan="2" class="gs">台北</th><th colspan="2" class="gs">台中</th><th colspan="3" class="gs">合計</th><th colspan="2" class="gs">成交 / 衍伸</th><th colspan="2" class="gs">回收</th></tr>
        <tr><th class="gs">${spLabel}</th><th>詢問</th><th>CPA</th><th class="gs">新客</th><th>CPL</th><th class="gs">新客</th><th>CPL</th><th class="sub gs">新客</th><th>CPL</th><th>轉換率</th><th class="gs">北</th><th>中</th><th class="gs">新客業績</th><th>ROAS</th></tr>
        ${body || '<tr><td colspan="15" class="zero">本月還沒有花費或新客</td></tr>'}
        <tr class="tot"><td class="first">總計</td>${cols(T)}</tr></table></div></div>`;
    });

    // ── 預約轉換（行銷新客）：上面漏斗總覽，下面品項表 ──
    //   預約＝本月預約表上的行銷新客（同一人只算一次）；到店＝其中有到（遲到也算）
    //   預約率＝預約÷詢問；到店率＝到店÷預約；取消率＝（預約－到店）÷預約；轉換率＝到店÷詢問
    const P = v => Math.round(v * 100) + '%', P1 = v => (v * 100).toFixed(1) + '%';
    brands.forEach(b => {
      const { rows, C } = S[b], k = BK[b];
      const items = (cfg.items[b] || []).map(x => x.item).filter(x => !x.startsWith('（'));
      const T = { q: 0, bk: 0, ar: 0 };
      const tr = (name, q, bk, ar, tot) => `<tr${tot ? ' class="tot"' : ''}><td class="first">${name}</td><td class="gs">${q || (tot ? q : '<span class="na">—</span>')}</td><td>${bk}</td><td>${ar}</td>
        <td class="gs">${div(bk, q, P)}</td><td>${div(ar, bk, P)}</td><td>${div(bk - ar, bk, P)}</td><td class="gs ad-cvr">${CVR(b, ar, q)}</td></tr>`;
      const body = items.map(it => {
        const q = Q(rows[it] || {}), B = C.filter(c => c.bookedItem === it && c.booked), bk = B.length, ar = B.filter(c => c.arrived).length;
        T.q += q; T.bk += bk; T.ar += ar;
        return q || bk ? tr(esc(it), q, bk, ar) : '';
      }).join('');
      const funnel = `<div class="ad-fn"><div><span>詢問</span><b>${T.q.toLocaleString()}</b></div><i>預約率<br>${div(T.bk, T.q, P)}</i><div><span>預約</span><b>${T.bk}</b></div><i>到店率<br>${div(T.ar, T.bk, P)}</i><div><span>到店</span><b>${T.ar}</b></div><i>＝</i><div class="cvr"><span>轉換率</span><b>${CVR(b, T.ar, T.q)}</b></div></div>
        <div class="ad-fn-s">取消 ${T.bk - T.ar} 人（${div(T.bk - T.ar, T.bk, P)}）</div>`;
      h += `<div class="panel ad-panel"><h3><span class="sl-bn ${k}">${b}</span>｜預約轉換<small>行銷新客：詢問 → 預約 → 到店</small></h3>${funnel}<div class="cs-scroll"><table class="cs-t ad-t ad-it ad-cv">
        <tr><th class="corner first">品項</th><th class="gs">詢問</th><th>預約</th><th>到店</th><th class="gs">預約率</th><th>到店率</th><th>取消率</th><th class="gs">轉換率</th></tr>
        ${body || '<tr><td colspan="8" class="zero">本月還沒有詢問或預約</td></tr>'}${tr('總計', T.q, T.bk, T.ar, true)}</table></div>
        <div class="hint" style="font-size:11px;color:#888;margin-top:6px">預約率＝預約 ÷ 詢問｜到店率＝到店 ÷ 預約｜取消率＝（預約－到店）÷ 預約（含改約到下個月、未到）｜轉換率＝到店 ÷ 詢問</div></div>`;
    });
    el.innerHTML = h;
    el.querySelectorAll('[data-chsel]').forEach(bt => bt.onclick = () => { const [kk, n] = bt.dataset.chsel.split('|'); el.dataset['ch' + kk] = n; render(el, data, cfg); });
    el.querySelectorAll('[data-item]').forEach(tr => tr.onclick = () => {
      const d = tr.nextElementSibling; d.hidden = !d.hidden; tr.querySelector('.ad-arr').textContent = d.hidden ? '▸' : '▾';
    });
  }

  // 品項展開：來源 × 北中，已約、已到（算人數）、成交、衍伸、新客業績，下面列客人
  function detail(X) {
    const keys = [...new Set(X.map(c => `${regionOf(c.store)}-${c.sub}`))].sort();
    const rows = keys.map(key => {
      const [R, sub] = [key.slice(0, 1), key.slice(2)], x = X.filter(c => regionOf(c.store) === R && c.sub === sub);
      return `<tr><td class="first">${R}-${esc(sub)}</td><td>${x.filter(c => c.booked).length}</td><td>${x.filter(c => c.countPerson).length}</td><td class="num">${money(x.reduce((s, c) => s + ((c.deal || {}).d || 0), 0))}</td><td class="num">${money(x.reduce((s, c) => s + ((c.deal || {}).e || 0), 0))}</td><td class="num">${money(x.reduce((s, c) => s + (c.amount || 0), 0))}</td></tr>`;
    }).join('');
    const md = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
    return `<div class="ad-detail"><table class="cs-t"><tr><th class="corner">來源</th><th>已約</th><th>已到</th><th>成交</th><th>衍伸</th><th>新客業績</th></tr>${rows}</table>
      <table class="cs-t" style="margin-top:6px"><tr><th>日期</th><th>門市</th><th>客人</th><th>來源</th><th>狀態</th><th>成交</th><th>衍伸</th><th>當天業績</th></tr>
      ${X.map(c => `<tr><td>${md(c.date)}</td><td>${c.brand}${c.store}</td><td>${esc(c.name)}</td><td>${esc(c.sub)}</td><td>${c.countPerson ? '已到' : c.booked ? (c.status || '已約') : '—'}</td><td class="num">${money((c.deal || {}).d)}</td><td class="num">${money((c.deal || {}).e)}</td><td class="num">${money(c.amount)}</td></tr>`).join('')}</table></div>`;
  }

  window.MR_ADS = { render };
})();
