// 2027 月報：把資料庫讀到的資料整理成各頁要的格式（純計算，不碰 Firestore；Node 也能測）
// ctx = {
//   month: 'YYYY-MM', today: 'YYYY-MM-DD',
//   customers: [當月每位客人]（mr_daily 的 stores.*.customers 合併）,
//   allCustomers: [含之前月份]（給整檔活動用）,
//   targets: mr_targets/{月}.values, general: mr_settings/general.history,
//   ads: mr_ads/{月}, online: mr_online/{月}, weekly: { 'YYYY-MM': mr_weekly/{月} },
//   campaigns: mr_settings/campaigns.list, history: MR_HISTORY
// }
(function (root) {
  const SRC = ['行銷', '業務', '團購', '異業合作', '其他'];
  const KEY = { '原綺': 'qi', '原渥': 'wo' };
  const sum = (arr, f) => arr.reduce((s, x) => s + (f(x) || 0), 0);

  // 設定：取「生效月份 ≤ 該月」裡最新的一筆，沒有就用預設
  const ST_DEFAULT = { 'std.原綺.new': 25000, 'std.原綺.old': 15000, 'std.原渥.new': 15000, 'std.原渥.old': 3000, 'online.fee': 3833,
    'ad.原綺.cpa': 250, 'ad.原綺.cpl': 2500, 'ad.原綺.cvr': 10, 'ad.原渥.cpa': 150, 'ad.原渥.cpl': 1000, 'ad.原渥.cvr': 15 };
  function settingsFor(general, month) {
    const ks = Object.keys(general || {}).filter(k => k <= month).sort();
    return { ...ST_DEFAULT, ...(ks.length ? general[ks[ks.length - 1]] : {}) };
  }
  function adStd(st) {
    const o = {};
    ['原綺', '原渥'].forEach(b => o[b] = { cpa: st[`ad.${b}.cpa`], cpl: st[`ad.${b}.cpl`], cvr: st[`ad.${b}.cvr`] });
    return o;
  }
  const storeList = (cfg, brand) => cfg.stores.filter(s => s.brand === brand).map(s => s.store).filter((s, i, a) => a.indexOf(s) === i);

  // 這個月資料算到第幾天：本月＝最後有匯入的那天（沒有就昨天）；過去的月份＝整個月
  function daysOf(month, today, customers) {
    const [y, m] = month.split('-').map(Number), dim = new Date(y, m, 0).getDate();
    if (!today || today.slice(0, 7) > month) return { daysInMonth: dim, today: dim };
    const last = Math.max(0, ...customers.map(c => +c.date.slice(8, 10)));
    return { daysInMonth: dim, today: last || Math.max(0, +today.slice(8, 10) - 1) };
  }

  // ── 月份總表 ──
  function summary(ctx, cfg) {
    const { month, customers = [], targets = {}, history } = ctx;
    const st = settingsFor(ctx.general, month);
    const T = k => +(targets[k] || 0);
    const [y, m] = month.split('-').map(Number);
    const ads = (ctx.ads && ctx.ads.brands) || {};
    const days = (ctx.online && ctx.online.days) || {};
    const D = {
      month, ...daysOf(month, ctx.today, customers),
      ticketStd: { qi: { new: st['std.原綺.new'], old: st['std.原綺.old'] }, wo: { new: st['std.原渥.new'], old: st['std.原渥.old'] } },
      joint: (cfg.jointGroups || []).map(g => ({ name: g.name, members: g.stores.map(s => [KEY[s.slice(0, 2)], s.slice(2)]) })),
      brands: {},
    };
    ['原綺', '原渥'].forEach(b => {
      const C = customers.filter(c => c.brand === b);
      const ly = (((history || {}).brands || {})[b] || {})['全門市'];
      const lyArr = ly && ly[String(y - 1)] && ly[String(y - 1)]['總業績'];
      const A = ads[b] || { rows: {} }, rows = Object.values(A.rows || {});
      const adItems = { Meta: sum(rows, r => (+r.metaN || 0) + (+r.metaC || 0)), Google: sum(rows, r => (+r.googleN || 0) + (+r.googleC || 0)), 其他: sum(rows, r => +r.other || 0) };
      const stores = storeList(cfg, b).map(name => {
        const S = C.filter(c => c.store === name), part = side => {
          const o = {};
          SRC.forEach(x => { const X = S.filter(c => (c.type === '新客') === (side === 'new') && c.major === x); o[x] = { n: X.filter(c => c.countPerson).length, a: sum(X, c => c.amount) }; });
          return o;
        };
        const st = { name, target: T(`store.${b}${name}`), new: part('new'), old: part('old') };
        // 已復盤：業績改用會計數字，人數＝每日匯入＋調整
        const R = ctx.review && ctx.review.stores && ctx.review.stores[b + name];
        if (R) SRC.forEach(x => { if (R[x]) { st.new[x] = { n: R[x].新客.cnt, a: R[x].新客.amt }; st.old[x] = { n: R[x].舊客.cnt, a: R[x].舊客.amt }; } });
        return st;
      });
      const newP = C.filter(c => c.type === '新客' && c.countPerson);
      const csTeam = C.filter(c => c.csCredit && c.csCredit.counted && c.csCredit.team);
      const items = {};
      newP.filter(c => c.bookedItem).forEach(c => { const r = items[c.bookedItem] || (items[c.bookedItem] = Object.fromEntries(SRC.map(x => [x, 0]))); if (r[c.major] != null) r[c.major]++; });
      const csBy = kind => Object.fromEntries(SRC.map(x => [x, csTeam.filter(c => c.csCredit.kind === kind && c.major === x).length]));
      D.brands[KEY[b]] = {
        name: b, lastYear: lyArr ? +(lyArr[m - 1] || 0) : 0,
        ads: { total: adItems.Meta + adItems.Google + adItems.其他, items: adItems },
        stores,
        goals: { 行銷: [T(`dept.行銷.${b}`), ctx.review ? sum(stores, x => x.new['行銷'].n) : newP.filter(c => c.major === '行銷').length], 業務: [T(`dept.業務.${b}`), ctx.review ? sum(stores, x => x.new['業務'].n) : newP.filter(c => c.major === '業務').length], 客服: [T(`dept.客服.${b}`), csTeam.length] },
        csBySrc: { new: csBy('N'), old: csBy('O') },
        items: Object.entries(items).sort((p, q) => sum(SRC, x => q[1][x]) - sum(SRC, x => p[1][x])),
        daily: [],
      };
      if (b === '原渥') {
        const it = { '原渥官網': 0, 'SHOPLINE': 0, '蝦皮': 0 };
        Object.values(days).forEach(d => Object.keys(it).forEach(k => it[k] += +(d[k] || 0)));
        D.brands.wo.online = { total: it['原渥官網'] + it.SHOPLINE + it['蝦皮'], target: T('online.target'), platformFee: st['online.fee'], items: it };
      }
    });
    return D;
  }

  // ── 各頁共用：詢問數、目標 ──
  function pageData(ctx, cfg) {
    const { month, targets = {} } = ctx;
    const wk = (ctx.weekly || {})[month] || {};
    const st = settingsFor(ctx.general, month);
    const T = k => +(targets[k] || 0);
    const personTarget = {};
    Object.entries(targets).forEach(([k, v]) => { const m = k.match(/^cs\.(.+)\.(原綺|原渥)$/); if (m) (personTarget[m[1]] || (personTarget[m[1]] = {}))[m[2]] = +v; });
    // 各來源詢問數（客服頁）：行銷＝廣告頁詢問合計、業務＝業務詢問合計、團購／異業合作＝該品牌活動詢問合計
    const inquiry = {};
    const adsB = (ctx.ads && ctx.ads.brands) || {};
    const camps = ctx.campaigns || cfg.campaigns || [];
    ['原綺', '原渥'].forEach(b => {
      const rows = Object.values((adsB[b] || {}).rows || {});
      const q = sum(rows, r => (+r.qMeta || 0) + (+r.qGoogle || 0) + (+r.qOther || 0));
      const sales = Object.values(wk.salesInquiry || {}).map(x => x[b]).filter(v => v != null);
      const ci = wk.campaignInquiry || {}, byType = t => { const v = camps.filter(k => k.type === t && k.brand === b && ci[k.id] != null); return v.length ? sum(v, k => +ci[k.id]) : null; };
      inquiry[b] = { 行銷: rows.length ? q : null, 業務: sales.length ? sum(sales, v => +v) : null, 團購: byType('團購'), 異業合作: byType('異業合作'), 其他: null };
    });
    const campaignInquiry = {};
    Object.entries(ctx.weekly || {}).forEach(([mm, d]) => { if (d && d.campaignInquiry) campaignInquiry[mm] = d.campaignInquiry; });
    return {
      cs: { teamTarget: { '原綺': T('dept.客服.原綺'), '原渥': T('dept.客服.原渥') }, personTarget, personInquiry: wk.csInquiry || {}, inquiry, inquiryAsOf: wk.asOf || '' },
      sales: { salesInquiry: wk.salesInquiry || {}, inquiryAsOf: wk.asOf || '', deptTarget: { 業務: { '原綺': T('dept.業務.原綺'), '原渥': T('dept.業務.原渥') } } },
      other: { inquiryAsOf: wk.asOf || '' },
      campaignInquiry, campaigns: camps, adStd: adStd(st),
      ads: (ctx.ads && ctx.ads.brands) || {}, adsAsOf: (ctx.ads && ctx.ads.asOf) || '',
    };
  }

  // 整檔活動要往前讀幾個月：本月有在跑（或本月之前開始、沒結案）的活動，最早的開始月
  function monthsNeeded(month, campaigns) {
    let from = month;
    (campaigns || []).forEach(k => { if (k.start && k.start.slice(0, 7) < from && (!k.end || k.end.slice(0, 7) >= month || !k.closed)) from = k.start.slice(0, 7); });
    const out = []; let [y, m] = from.split('-').map(Number);
    while (true) { const s = `${y}-${String(m).padStart(2, '0')}`; out.push(s); if (s >= month || out.length > 12) break; m++; if (m > 12) { m = 1; y++; } }
    return out;
  }

  const API = { summary, pageData, monthsNeeded, settingsFor, SRC };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.MR_BUILD = API;
})(typeof window !== 'undefined' ? window : globalThis);
