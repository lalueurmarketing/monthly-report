// 2027 月報：月底復盤（照「業績復盤工具」的規則讀會計審核過的銷售業績總表）
// 純計算，不碰 DOM／Firestore；瀏覽器是 window.MR_REVIEW，Node 用 require
(function (root) {
  const TYPES = ['新客', '舊客'];
  const FOOT = ['加總付款金額', '加總退費金額', '實收金額', '體驗+公關+贈送'];
  const txt = v => v == null ? '' : String(v).trim();
  const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const n = parseFloat(txt(v).replace(/[,\s$NT元]/g, '')); return isFinite(n) ? n : 0; };

  // 一個分頁 → 付款列＋結算列（跟復盤工具一樣找「付款方式」「付款金額」那一列當表頭）
  function parseSheet(name, rows) {
    const h = rows.findIndex(r => r && r.some(c => txt(c) === '付款方式') && r.some(c => txt(c) === '付款金額'));
    if (h < 0) return null;
    const hdr = rows[h].map(txt), ci = k => hdr.findIndex(x => x === k || x.startsWith(k));
    const C = { store: ci('付款店別'), id: ci('購買序號'), date: ci('付款日期'), type: ci('顧客類型'), cust: ci('顧客姓名'), item: hdr.findIndex(x => x.includes('名稱')), ref: ci('導客業務'), method: ci('付款方式'), amt: ci('付款金額') };
    const data = [], footer = {}; let inFoot = false;
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || [], a = txt(r[0]);
      if (FOOT.includes(a) || inFoot) { inFoot = true; if (a) { const v = r.slice(1).find(c => c !== null && c !== undefined && c !== ''); footer[a] = num(v); } continue; }
      const method = txt(r[C.method]), amt = num(r[C.amt]);
      if (!txt(r[C.id]) && !method && !amt) continue;
      data.push({ row: i + 1, store: txt(r[C.store]), id: txt(r[C.id]), date: txt(r[C.date]), type: txt(r[C.type]), cust: txt(r[C.cust]), item: txt(r[C.item]), ref: txt(r[C.ref]), method, amt, refund: method === '退費' });
    }
    return { name, data, footer, hasFooter: '實收金額' in footer };
  }

  // 一個檔案含兩間店時的歸屬（照復盤工具），units 對應到月報門市
  const SPLITS = [
    { label: '台北', needs: ['原渥SPA店', '診所東門'], units: { '原渥東門店': '原渥東門', '台北原綺': '原綺台北' },
      unitOf: (sheet, store) => sheet === '診所' ? '台北原綺' : (sheet === '產品' || sheet === '訂金') ? (store === '原渥SPA店' ? '原渥東門店' : '台北原綺') : '原渥東門店' },
    { label: '台中', needs: ['原渥台中店', '診所台中'], units: { '原渥台中店': '原渥台中', '台中原綺': '原綺台中' },
      unitOf: (sheet, store) => (sheet === '美容美體' || sheet === '產品') ? '原渥台中店' : sheet === '診所' ? '台中原綺' : (store === '診所台中' ? '台中原綺' : '原渥台中店') },
  ];

  // 一個 Excel 檔（多個分頁）→ 每列歸到月報門市＋來源＋新舊
  // classify(ref, brand) → { major, sub, known }
  function analyzeFile(fileName, sheets, cfg, classify) {
    const stores = new Set(sheets.flatMap(s => s.data.map(d => d.store)));
    const sp = SPLITS.find(x => x.needs.every(n => stores.has(n))) || null;
    const storeKey = (sheet, sys) => {
      if (sp) return sp.units[sp.unitOf(sheet, sys)];
      const s = (cfg.stores || []).find(x => x.sys === sys);
      return s ? s.brand + s.store : null;
    };
    const cells = {}, warns = [], unknown = {}, check = [];
    sheets.forEach(sh => {
      let gross = 0, refund = 0;
      sh.data.forEach(d => {
        if (d.refund) refund += d.amt; else gross += d.amt;
        const key = storeKey(sh.name, d.store);
        if (!key) { warns.push(`${fileName}／${sh.name} 第 ${d.row} 列：付款店別「${d.store || '空白'}」對不到月報門市，沒有算進去`); return; }
        const brand = key.slice(0, 2);
        const src = classify(d.ref, brand);
        if (!src.known) {
          const u = unknown[d.ref || '（空白）'] = unknown[d.ref || '（空白）'] || { brand, major: src.major, n: 0, amt: 0 };
          u.n++; u.amt += d.refund ? -d.amt : d.amt;
        }
        const t = TYPES.includes(d.type) ? d.type : null;
        if (!t) warns.push(`${fileName}／${sh.name} 第 ${d.row} 列：顧客類型「${d.type || '空白'}」不是新客／舊客，先算舊客`);
        const c = ((cells[key] = cells[key] || {})[src.major] = cells[key][src.major] || { 新客: 0, 舊客: 0 });
        c[t || '舊客'] += d.refund ? -d.amt : d.amt;
      });
      const net = gross - refund, f = sh.footer['實收金額'];
      if (sh.data.length) check.push({ file: fileName, sheet: sh.name, n: sh.data.length, gross, refund, net, footer: sh.hasFooter ? f : null, ok: sh.hasFooter ? Math.abs(net - f) < 0.5 : null });
    });
    return { cells, warns, unknown, check, split: sp ? sp.label : '' };
  }

  // 多個檔案合併
  function mergeFiles(results) {
    const cells = {}, warns = [], unknown = {}, check = [];
    results.forEach(r => {
      Object.entries(r.cells).forEach(([k, srcs]) => Object.entries(srcs).forEach(([m, v]) => { const c = ((cells[k] = cells[k] || {})[m] = cells[k][m] || { 新客: 0, 舊客: 0 }); c.新客 += v.新客; c.舊客 += v.舊客; }));
      warns.push(...r.warns); check.push(...r.check);
      Object.entries(r.unknown).forEach(([n, u]) => { const x = unknown[n] = unknown[n] || { ...u, n: 0, amt: 0 }; x.n += u.n; x.amt += u.amt; });
    });
    return { cells, warns, unknown, check };
  }

  // 每日匯入累計：門市 → 來源 → 新舊 → { amt, cnt }
  function dailyCells(customers) {
    const out = {};
    customers.forEach(c => {
      const k = c.brand + c.store, t = c.type === '新客' ? '新客' : '舊客';
      const x = (((out[k] = out[k] || {})[c.major] = out[k][c.major] || { 新客: { amt: 0, cnt: 0 }, 舊客: { amt: 0, cnt: 0 } })[t]);
      x.amt += c.amount || 0; if (c.countPerson) x.cnt++;
    });
    return out;
  }

  // 存檔用：每家店 → 來源 → 新舊 → { amt（會計）, cnt（每日人數＋調整）, adj（人數調整）}，再附各店月合計
  function buildReview(acct, daily, adj, storeKeys, majors) {
    const stores = {}, summary = {};
    storeKeys.forEach(k => {
      const S = stores[k] = {}, sum = { 總業績: 0, 新客業績: 0, 舊客業績: 0, 新客數: 0, 舊客數: 0 };
      majors.forEach(m => {
        S[m] = {};
        ['新客', '舊客'].forEach(t => {
          const amt = Math.round(((acct[k] || {})[m] || {})[t] || 0);
          const base = (((daily[k] || {})[m] || {})[t] || {}).cnt || 0;
          const a = Math.round(+(((adj[k] || {})[m] || {})[t] || 0));
          S[m][t] = { amt, cnt: base + a, adj: a };
          sum[t + '業績'] += amt; sum[t + '數'] += base + a;
        });
      });
      sum.總業績 = sum.新客業績 + sum.舊客業績;
      summary[k] = sum;
    });
    return { stores, summary };
  }

  // 年度總覽：把 2027 起的復盤結果（mr_review 各月）併進歷年資料
  function mergeIntoHistory(H, reviews, cfg) {
    const out = JSON.parse(JSON.stringify(H || { brands: {}, unconfirmed: [] }));
    out.brands = out.brands || {}; out.unconfirmed = out.unconfirmed || [];
    const byYear = {};
    (reviews || []).forEach(r => { if (r && r.month && r.summary) (byYear[r.month.slice(0, 4)] = byYear[r.month.slice(0, 4)] || []).push(r); });
    Object.entries(byYear).forEach(([Y, list]) => {
      const F = ['總業績', '新客業績', '舊客業績', '新客數', '舊客數'];
      const blank = () => Object.fromEntries(F.map(f => [f, Array(12).fill(0)]));
      list.forEach(r => {
        const mi = +r.month.slice(5, 7) - 1;
        Object.entries(r.summary).forEach(([k, s]) => {
          const b = k.slice(0, 2), st = k.slice(2);
          const B = out.brands[b] = out.brands[b] || {};
          [st, '全門市'].forEach(name => {
            const S = (B[name] = B[name] || {})[Y] = (B[name] || {})[Y] || blank();
            F.forEach(f => { S[f] = S[f] || Array(12).fill(0); S[f][mi] = (name === '全門市' ? (S[f][mi] || 0) : 0) + (s[f] || 0); });
          });
        });
        Object.values(out.brands).forEach(B => Object.values(B).forEach(S => { const y = S[Y]; if (!y) return; ['新客', '舊客'].forEach(t => { y[t + '單'] = y[t + '單'] || Array(12).fill(null); y[t + '單'][mi] = y[t + '數'][mi] ? Math.round(y[t + '業績'][mi] / y[t + '數'][mi]) : null; }); }));
      });
      // 目標：mr_targets 的門市目標（有傳進來才帶）
      list.forEach(r => { if (!r.targets) return; const mi = +r.month.slice(5, 7) - 1; Object.entries(r.targets).forEach(([k, v]) => { const S = ((out.brands[k.slice(0, 2)] || {})[k.slice(2)] || {})[Y]; if (S) { S.目標 = S.目標 || Array(12).fill(0); S.目標[mi] = v; } }); });
    });
    return out;
  }

  const API = { parseSheet, analyzeFile, mergeFiles, dailyCells, buildReview, mergeIntoHistory, SPLITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.MR_REVIEW = API;
})(typeof window !== 'undefined' ? window : globalThis);
