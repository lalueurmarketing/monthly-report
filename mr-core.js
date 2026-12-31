// 2027 月報：每日資料判讀核心（瀏覽器與 Node 共用，不依賴任何套件）
// 輸入：預約表、今日報表審核（都先轉成二維陣列）、門市日報文字（選填）
// 輸出：客人明細、門市彙總、異常清單
(function (root) {
  'use strict';

  // ───────── 小工具 ─────────
  const pad = n => String(n).padStart(2, '0');
  const norm = s => String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(/＠/g, '@')
    .replace(/（/g, '(').replace(/）/g, ')').toUpperCase();
  const num = v => {
    if (typeof v === 'number') return v;
    const s = String(v == null ? '' : v).replace(/[,$\s]/g, '');
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  };
  function normPhone(v) {
    let s = String(v == null ? '' : v).replace(/\D/g, '');
    if (s.length === 9 && s[0] === '9') s = '0' + s;
    return s;
  }
  // 各種日期寫法 → YYYY-MM-DD
  function normDate(v, year) {
    if (v == null || v === '') return '';
    if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
    const s = String(v).trim();
    let m = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
    if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = s.match(/^(\d{1,2})\s*[\/月]\s*(\d{1,2})/);
    if (m && year) return `${year}-${pad(m[1])}-${pad(m[2])}`;
    return '';
  }

  // ───────── 讀檔 ─────────
  // 在二維陣列中找到含有指定欄名的表頭列，回傳物件陣列
  function rowsFromAoa(aoa, mustHave) {
    const h = aoa.findIndex(r => (r || []).some(c => String(c).trim() === mustHave));
    if (h < 0) return [];
    const head = aoa[h].map(c => String(c == null ? '' : c).trim());
    const out = [];
    for (let i = h + 1; i < aoa.length; i++) {
      const r = aoa[i] || [];
      if (!r.some(c => c !== '' && c != null)) continue;
      const o = {};
      head.forEach((k, j) => { if (k) o[k] = r[j] == null ? '' : r[j]; });
      out.push(o);
    }
    return out;
  }

  function parseReservation(aoa) {
    return rowsFromAoa(aoa, '預約序號').map(o => ({
      id: String(o['預約序號']),
      brandSys: String(o['客戶類型'] || ''),
      name: String(o['姓名'] || '').trim(),
      phone: normPhone(o['手機']),
      courseType: String(o['課程類型'] || ''),
      courseForm: String(o['課程型態'] || '').trim(),
      course: String(o['預約課程'] || ''),
      type: String(o['新客舊客'] || '').trim(),
      dept: String(o['來源部門'] || '').trim(),
      sourcePerson: String(o['來源人員'] || '').trim(),
      sysStore: String(o['分店'] || '').trim(),
      date: normDate(o['預約日期']),
      time: String(o['預約時段'] || ''),
      status: String(o['出席狀態'] || '').trim(),
      cancelReason: String(o['取消原因'] || ''),
      note: String(o['美容師備註'] || ''),
      // 客服＝原經手人（建立預約的人）；沒有時才看經手人
      cs: String(o['原經手人'] || o['經手人'] || '').trim(),
    })).filter(r => r.name || r.phone);
  }

  // sheets: { 分頁名稱: 二維陣列 }
  function parseAudit(sheets) {
    const rows = [], summaries = [];
    for (const [sheetName, aoa] of Object.entries(sheets)) {
      const sm = {};
      aoa.forEach(r => {
        for (let j = 0; j + 1 < (r || []).length; j += 2) {
          const k = String(r[j] || '').trim();
          if (['新客總數', '舊客總數', '新客總額', '舊客總額'].includes(k)) sm[k] = num(r[j + 1]);
        }
      });
      summaries.push({ sysStore: sheetName, ...sm });
      rowsFromAoa(aoa, '顧客姓名').forEach(o => rows.push({
        sysStore: sheetName,
        name: String(o['顧客姓名'] || '').trim(),
        type: String(o['顧客類別'] || '').trim(),
        phone: normPhone(o['顧客電話']),
        date: normDate(o['付款日期']),
        product: String(o['課程/產品名稱'] || '').trim(),
        source: String(o['導客業務'] || '').trim(),
        seller: String(o['銷售人員'] || '').trim(),
        payMethod: String(o['付款方式'] || '').trim(),
        amount: num(o['付款金額']),
        note: String(o['備註'] || ''),
      }));
      // 退費：付款方式寫「退費」→ 金額一律算負的（扣業績）
      rows.forEach(r => { if (/退費/.test(r.payMethod)) { r.refund = true; r.amount = -Math.abs(r.amount); } });
    }
    return { rows, summaries };
  }

  // 門市日報文字：日期, 門市, 客別, 姓名, 電話, 小計, 導客業務, 操作(有/無)
  function parseDaily(text, year) {
    const out = [], errors = [];
    String(text || '').split(/\r?\n/).forEach((line, i) => {
      if (!line.trim() || line.trim().startsWith('#')) return;
      const c = line.split(/\t|,|，/).map(s => s.trim());
      if (c.length < 8) { errors.push({ line: i + 1, msg: `欄位不足 8 個：${line}` }); return; }
      out.push({
        line: i + 1, date: normDate(c[0], year), storeText: c[1], type: c[2], name: c[3],
        phone: normPhone(c[4]), amount: num(c[5]), source: c[6], operated: /^(有|Y|是)/i.test(c[7]),
        // 中租客人才有：體驗業績, 衍生業績, 包堂（有／無）；中租分期改看審核表付款方式（第 12 欄寫「有」才強制算有）
        partner: c.length >= 11 ? { exp: num(c[8]), extra: num(c[9]), package: /^(有|Y|是)/i.test(c[10]), chailease: c.length >= 12 && /^(有|Y|是)/i.test(c[11]) } : null,
      });
    });
    return { rows: out, errors };
  }

  // ───────── 對照 ─────────
  function storeOf(sys, cfg) {
    const s = cfg.stores.find(x => norm(x.sys) === norm(sys));
    return s || null;
  }
  function storeFromDaily(text, cfg) {
    const sys = cfg.storeAliases[String(text).trim()] || text;
    return storeOf(sys, cfg);
  }

  function classifySource(person, dept, cfg) {
    const p = norm(person);
    if (!p) return { person: '', sub: '（空白）', major: '其他', known: false };
    const hit = cfg.sources.find(s => norm(s.name) === p || (s.alias || []).some(a => norm(a) === p));
    if (hit) return { person, sub: hit.sub, major: hit.major, partner: !!hit.partner, known: true };
    if (/^團購/.test(person)) return { person, sub: person, major: '團購', known: true };
    if (cfg.salesPeople.some(n => norm(n) === p)) return { person, sub: person, major: '業務', known: true };
    const d = String(dept || '');
    if (cfg.stores.some(x => norm(x.sys) === norm(d))) return { person, sub: person, major: '其他', known: true };
    if (/行銷/.test(d)) return { person, sub: '其他', major: '行銷', known: false };
    if (/業務/.test(d)) return { person, sub: person, major: '業務', known: false };
    return { person, sub: person, major: '其他', known: false };
  }

  // 回傳品名符合的所有品項（依關鍵字長度由長到短）
  function matchItems(name, brand, cfg) {
    const list = (cfg.items[brand] || []);
    const n = norm(name);
    const hits = [];
    list.forEach(it => {
      let best = 0;
      it.kw.forEach(k => { if (k && n.includes(norm(k)) && k.length > best) best = k.length; });
      if (best) hits.push({ item: it.item, len: best });
    });
    hits.sort((a, b) => b.len - a.len);
    return hits.map(h => h.item);
  }

  const ARRIVED = ['已到', '遲到'];

  // ───────── 主判讀 ─────────
  function analyze(input, cfg) {
    const { reservations = [], audit = { rows: [], summaries: [] }, daily = { rows: [], errors: [] } } = input;
    // 日期：以審核表付款日期為準，其次預約日期
    const dateCount = {};
    audit.rows.forEach(r => r.date && (dateCount[r.date] = (dateCount[r.date] || 0) + 3));
    reservations.forEach(r => r.date && (dateCount[r.date] = (dateCount[r.date] || 0) + 1));
    const date = input.date || Object.entries(dateCount).sort((a, b) => b[1] - a[1]).map(x => x[0])[0] || '';
    const year = date.slice(0, 4);

    const issues = [];
    const add = (level, who, msg) => issues.push({ level, who, msg });

    const ignoreKw = cfg.resvIgnoreNoteKeywords || [];
    const ignored = reservations.filter(r => r.date === date && ignoreKw.some(k => (r.note || '').includes(k)));
    const resv = reservations.filter(r => r.date === date && !ignored.includes(r));
    ignored.forEach(r => add('info', r.name, `預約備註「${(r.note || '').replace(/\s+/g, ' ').trim()}」：員工卡位，不算人數也不核對`));
    resv.filter(r => !storeOf(r.sysStore, cfg)).forEach(r => add('err', r.name, `預約表分店「${r.sysStore}」不在門市對照表`));
    audit.rows.filter(r => !storeOf(r.sysStore, cfg)).forEach(r => add('err', r.name, `審核表分頁「${r.sysStore}」不在門市對照表`));
    audit.rows.filter(r => r.date && r.date !== date).forEach(r => add('warn', r.name, `審核表付款日期 ${r.date} 不是 ${date}`));
    daily.errors.forEach(e => add('err', `日報第 ${e.line} 行`, e.msg));

    // 依電話把三份資料併成一位客人（沒有電話時用姓名）
    const people = new Map();
    const keyOf = (phone, name) => phone || ('姓名:' + name);
    const get = (phone, name) => {
      const k = keyOf(phone, name);
      if (!people.has(k)) people.set(k, { key: k, phone, name, resv: [], audit: [], daily: [] });
      const p = people.get(k);
      if (!p.name && name) p.name = name;
      return p;
    };
    resv.forEach(r => get(r.phone, r.name).resv.push(r));
    audit.rows.forEach(r => get(r.phone, r.name).audit.push(r));
    daily.rows.forEach(r => get(r.phone, r.name).daily.push(r));

    // 有交日報的門市（用來判斷「預約表已到但日報沒有」）
    const dailyStores = new Set(daily.rows.map(d => { const s = storeFromDaily(d.storeText, cfg); return s ? s.brand + s.store : ''; }));

    for (const [k, p] of [...people]) {
      if (p.resv.length || p.daily.length || !p.audit.length) continue;
      const nm = p.audit[0].name;
      const hit = [...people.values()].find(q => q !== p && q.resv.length && !q.audit.length
        && q.resv.some(r => r.name === nm || (nm && (r.note || '').includes(nm))));
      if (hit) {
        hit.audit.push(...p.audit);
        hit.aliasName = nm;
        people.delete(k);
      }
    }

    // 同一支電話同一天在兩個品牌都有預約或日報（例如原渥做體雕、原綺打肉毒）→ 拆成兩位分開算
    const brandOfSys = sys => (storeOf(sys, cfg) || {}).brand;
    const brandOfDaily = d => (storeFromDaily(d.storeText, cfg) || {}).brand;
    const units = [];
    for (const p of people.values()) {
      const brands = [...new Set([...p.resv.map(r => brandOfSys(r.sysStore)), ...p.daily.map(brandOfDaily)].filter(Boolean))];
      if (brands.length <= 1) { units.push(p); continue; }
      const groups = brands.map(b => ({ ...p, key: p.key + '|' + b, brandHint: b, resv: p.resv.filter(r => brandOfSys(r.sysStore) === b), daily: p.daily.filter(d => brandOfDaily(d) === b), audit: [] }));
      p.audit.forEach(r => {
        const g = groups.find(x => x.brandHint === brandOfSys(r.sysStore))
          || groups.find(x => matchItems(r.product, x.brandHint, cfg).length) || groups[0];
        g.audit.push(r);
      });
      units.push(...groups);
    }

    const customers = [];
    for (const p of units) {
      const arrivedRec = p.resv.find(r => ARRIVED.includes(r.status));
      const main = arrivedRec || p.resv.find(r => r.status !== '改約' && r.status !== '取消' && r.status !== '非當天取消') || p.resv[0] || null;
      const d = p.daily[0] || null;
      const a0 = p.audit[0] || null;

      // 門市：預約表 → 日報 → 審核表（審核表有時會把原綺的帳掛在原渥，所以放最後）
      const st = (main && storeOf(main.sysStore, cfg)) || (d && storeFromDaily(d.storeText, cfg)) || (a0 && storeOf(a0.sysStore, cfg)) || null;
      const brand = st ? st.brand : '';

      // 新舊客：預約表為準（集團共用 CRM，審核表的舊客不可靠）
      let type, typeFrom;
      if (main) { type = main.type === '新客' ? '新客' : '舊客'; typeFrom = '預約表'; }
      else if (d) { type = d.type === '新客' ? '新客' : '舊客'; typeFrom = '日報'; }
      else { type = a0 && a0.type === '新客' ? '新客' : '舊客'; typeFrom = '審核表'; }

      // 來源：預約表為準
      let src;
      if (main) src = classifySource(main.sourcePerson, main.dept, cfg);
      else if (d) src = classifySource(d.source, '', cfg);
      else src = classifySource(a0 ? a0.source : '', '', cfg);
      // 原綺：來源人員不在名單、又不是行銷／業務部門 → 視為諮詢師／個人導客，歸「其他」不跳提醒
      if (!src.known && brand === '原綺' && src.major === '其他' && src.person) src = { ...src, known: true };

      const amount = p.audit.reduce((s, r) => s + r.amount, 0);
      const operated = d ? d.operated : null;
      // 只付款（線上或現場）沒操作的舊客，門市不會放進給 Claude 的日報截圖：
      // 該店有日報、日報沒有這位、審核表有付款 → 算業績不算人數
      const payOnly = type === '舊客' && !d && amount > 0 && !!st && dailyStores.has(st.brand + st.store);
      const arrived = (!!arrivedRec && !payOnly) || operated === true;
      const statusText = arrivedRec ? arrivedRec.status
        : p.resv.length ? (p.resv.every(r => r.status === '改約') ? '改約' : p.resv.map(r => r.status || '未到').join('/'))
          : '無預約';

      const c = {
        key: p.key, date, name: p.name, phone: p.phone, brand, store: st ? st.store : '', region: st ? st.region : '',
        type, typeFrom, source: src, amount, arrived, operated, status: statusText,
        cs: main ? main.cs : '', bookedCourse: main ? main.course : '',
        bookedItem: null, purchases: [], countPerson: false, previouslyPaid: false,
        csArrival: false, booked: false, partner: null,
        hasResv: p.resv.length > 0, hasDaily: !!d, hasAudit: p.audit.length > 0,
      };
      if (p.aliasName && p.aliasName !== p.name) {
        c.name = `${p.name}（${p.aliasName}）`;
        add('info', c.name, `審核表上的「${p.aliasName}」電話和預約表不同，依預約備註比對為同一人`);
      }
      const who = `${c.name}${c.store ? '（' + c.store + '）' : ''}`;

      // 公關：日報／預約表／審核表任一處掛公關 → 不算人數；有付費時，業績依預約表的新舊客歸類（沒有預約表算舊客）
      c.isPR = [main && main.type, main && main.courseForm, d && d.type, a0 && a0.type].some(t => t === '公關');
      if (c.isPR) { c.type = type = (main && main.type === '新客') ? '新客' : '舊客'; c.typeFrom += '（公關）'; }

      // ── 人數規則 ──
      c.refundOnly = !main && !d && p.audit.length > 0 && p.audit.every(r => r.refund);
      if (c.refundOnly) {
        c.countPerson = false;
        add('info', who, `退費 $${Math.abs(amount).toLocaleString()}（${a0.sysStore}）：扣${type}業績，不算來客`);
      } else if (c.isPR) {
        c.countPerson = false;
        if (amount > 0) add('info', who, `公關客有付費 $${amount.toLocaleString()}：依${main ? '預約表' : '預設'}算${type}業績，不算人數`);
      } else if (type === '新客') {
        if (d && d.type === '舊客' && main && main.type === '新客' && amount === 0) {
          // 預約表新客、日報舊客、今天沒付款 → 之前已付款，不算本月新客人數，但到店算給客服
          c.previouslyPaid = true;
          add('warn', who, `預約表是新客，日報寫舊客且今天沒付款：視為之前已付款，不算本月新客人數；到店仍算給客服 ${c.cs || '（無經手人）'}`);
        } else if (arrived || amount > 0) {
          c.countPerson = true;
        }
      } else {
        c.countPerson = arrived; // 舊客：有到店或有操作才算人數；匯款買產品不算人數
      }
      // 客服到店：預約表上有到店，算給原經手人
      //   N＝新客；O＝舊客體驗新療程（課程類型「新課程」，回診不算）
      c.csArrival = !!(main && main.type === '新客' && arrivedRec && !c.isPR);
      const kind = !arrivedRec || c.isPR ? null
        : arrivedRec.type === '新客' ? 'N'
          : (arrivedRec.courseType === '新課程' && !/回診/.test(arrivedRec.course) ? 'O' : null);
      // 活動有效人數（團購、異業合作）：品牌規則同客服（原渥只算新客；原綺新客＋舊客新療程）
      const effKind = c.type === '新客' && c.countPerson && !c.isPR ? 'N' : kind === 'O' ? 'O' : null;
      const bk = (cfg.csKindsByBrand || {})[brand];
      c.effKind = effKind && (!bk || bk.includes(effKind)) ? effKind : null;
      if (kind && arrivedRec.cs) {
        const p = (cfg.csPeople || []).find(x => x.name === arrivedRec.cs);
        let counted = !!p, why = p ? '' : '不在客服名單';
        const brandKinds = (cfg.csKindsByBrand || {})[brand];
        if (p && brandKinds && !brandKinds.includes(kind)) { counted = false; why = `${brand}只算${brandKinds.map(k => k === 'N' ? '新客' : '舊客新療程').join('＋')}`; }
        else if (p && !p.team) {
          if (p.brand && p.brand !== brand) { counted = false; why = `只算${p.brand}`; }
          else if (p.majors && !p.majors.includes(src.major)) { counted = false; why = `只算${p.majors.join('、')}來源`; }
          else if (p.kinds && !p.kinds.includes(kind)) { counted = false; why = kind === 'O' ? '舊客新療程不算' : '新客不算'; }
        }
        c.csCredit = { person: arrivedRec.cs, kind, counted, team: !!(p && p.team), support: p && !p.team ? p.support : '', why };
      } else c.csCredit = null;
      // 已約：預約表上當天的新客（改約到更早日期的不算，已在前面算過）
      if (p.resv.some(r => r.type === '新客')) {
        const onlyMoved = p.resv.every(r => r.status === '改約');
        let movedEarlier = false;
        if (onlyMoved) {
          const m = p.resv.map(r => (r.cancelReason.match(/(\d{4}-\d{2}-\d{2})\s*\d{1,2}:\d{2}\s*$/) || [])[1]).filter(Boolean);
          movedEarlier = m.length > 0 && m.every(x => x < date);
          const sameDay = m.some(x => x === date);
          if (sameDay) add('warn', who, '預約表顯示改約到同一天，但新的那筆預約不在表中：請確認有沒有到店');
        }
        c.booked = !movedEarlier && !c.isPR;
      }

      // ── 品項、成交／衍伸 ──
      if (type === '新客' && main) {
        let hits = matchItems(main.course, brand, cfg);
        // 預約課程只寫「諮詢」之類對不到時，看預約備註（例：諮詢音波+雷射 → 音波）
        if (!hits.length && main.note) {
          hits = matchItems(main.note, brand, cfg).filter(x => x !== '（不歸品項）');
          if (hits.length) add('info', who, `預約課程「${main.course}」，依預約備註算「${hits[0]}」`);
        }
        c.bookedItem = hits[0] || null;
        if (!c.bookedItem) add('warn', who, `預約課程「${main.course}」對不到品項，備註也看不出來：請確認是哪個品項（或在品名對照表補關鍵字）`);
      }
      c.purchases = p.audit.map(r => {
        const items = matchItems(r.product, brand, cfg);
        let deal = null;
        if (type === '新客' && !r.refund) {   // 退費不分成交／衍伸，只扣總業績。兩品牌都算：買到預約的品項＝成交（原渥多半是體驗），其他＝衍伸
          deal = c.bookedItem && items.includes(c.bookedItem) ? '成交' : '衍伸';
          if (!items.length) add('warn', who, `購買品名「${r.product}」對不到品項（先算衍伸）`);
        }
        if (deal === '成交' && brand === '原渥' && r.amount >= (cfg.woDealCheckAmount || 5000))
          add('info', who, `原渥新客成交 $${r.amount.toLocaleString()}（${r.product}）金額偏高，確認是體驗還是直接買整套；整套的話請改成衍伸`);
        return { product: r.product, amount: r.amount, payMethod: r.payMethod, sysStore: r.sysStore, item: items[0] || null, items, deal };
      });

      // ── 異業合作（中租）──
      if (src.partner) {
        const courseRows = p.audit.filter(r => { const m = r.product.match(/(\d+)\s*堂/); return m && +m[1] >= 2 && !/^(單堂|體驗)/.test(r.product); });
        const expAmount = p.audit.filter(r => !courseRows.includes(r)).reduce((s, r) => s + r.amount, 0);
        c.partner = {
          channel: src.sub,
          kind: expAmount > 0 ? '999體驗' : '免費體驗',
          expAmount,
          extraAmount: amount - expAmount,
          package: courseRows.length > 0,
          chailease: p.audit.some(r => /中租/.test(r.payMethod)),
        };
        // 日報整理時有判定（體驗／衍生／包堂／中租分期）→ 以日報為準
        if (d && d.partner) {
          const P = d.partner, A = c.partner;
          if (amount && Math.round(P.exp + P.extra) !== Math.round(amount)) add('warn', who, `中租：日報體驗＋衍生 $${(P.exp + P.extra).toLocaleString()}，審核表 $${amount.toLocaleString()}，請確認`);
          Object.assign(A, { expAmount: P.exp, extraAmount: P.extra, kind: P.exp > 0 ? '999體驗' : '免費體驗', package: P.package, chailease: A.chailease || P.chailease });
        }
      }

      // ── 核對 ──
      const wrongBook = st && p.audit.filter(r => { const x = storeOf(r.sysStore, cfg); return x && x.brand !== st.brand; });
      if (wrongBook && wrongBook.length) add('info', who, `審核表把 $${wrongBook.reduce((s, r) => s + r.amount, 0).toLocaleString()} 掛在「${wrongBook[0].sysStore}」，依${main ? '預約表' : '日報'}算${st.brand}${st.store}`);
      if (!main && !d && a0 && !c.refundOnly && !payOnly) add('warn', who, `只出現在審核表（${a0.sysStore}），沒有預約表和日報：門市和新舊客先照審核表判斷，請確認`);
      if (!src.known) add('warn', who, `來源人員「${src.person || '空白'}」不在來源對照表，暫歸「${src.major}」`);
      if (main && d) {
        if (main.type === '新客' && d.type !== '新客' && !c.previouslyPaid) add('warn', who, `新舊客不一致：預約表 ${main.type}、日報 ${d.type}`);
        if (main.type !== '新客' && d.type === '新客') add('warn', who, `新舊客不一致：預約表 ${main.type}、日報 ${d.type}（以預約表為準）`);
        const ds = classifySource(d.source, '', cfg);
        if (ds.sub !== src.sub && String(d.source || '').trim() !== String(main.sourcePerson || '').trim()) add('warn', who, `導客來源不一致：預約表「${main.sourcePerson}」、日報「${d.source}」（以預約表為準）`);
      }
      if (main && a0) {
        if (main.type === '新客' && a0.type !== '新客') add('info', who, `審核表標「${a0.type}」（集團共用 CRM），依預約表算新客；若是客服掛錯請更正預約表`);
        const as = classifySource(a0.source, '', cfg);
        if (as.sub !== src.sub && String(a0.source || '').trim() !== String(main.sourcePerson || '').trim()) add('warn', who, `導客來源不一致：預約表「${main.sourcePerson}」、審核表「${a0.source}」（以預約表為準）`);
      }
      if (d && p.audit.length && Math.round(d.amount) !== Math.round(amount)) add('err', who, `金額不一致：日報 $${d.amount.toLocaleString()}、審核表 $${amount.toLocaleString()}`);
      if (d && !p.audit.length && d.amount > 0) add('err', who, `日報有金額 $${d.amount.toLocaleString()}，審核表沒有這位客人`);
      if (!p.resv.length && d) {
        if (c.isPR) add('info', who, amount > 0 ? `公關／員工體驗：不算人數，有付費 $${amount.toLocaleString()} 算業績` : '公關／員工體驗：不算人數、沒有業績');
        else add('info', who, type === '新客' ? '無預約紀錄（匯款或臨時到店）：新客算人數＋業績' : (c.countPerson ? '無預約紀錄，但日報有操作：舊客算人數＋業績' : '無預約紀錄、沒有操作：舊客只算業績，不算人數'));
      }
      if (payOnly && !c.refundOnly) add('info', who, `日報沒有這位（只付款沒操作）：算業績 $${amount.toLocaleString()}，不算人數`);
      else if (arrivedRec && !d && !c.isPR && st && dailyStores.has(st.brand + st.store)) add('warn', who, '預約表已到，但日報沒有這位客人');
      if (d && d.operated && p.resv.length && !arrivedRec) add('warn', who, `日報有操作，但預約表狀態是「${statusText}」`);

      customers.push(c);
    }

    // 審核表本身的總額，對照用
    const auditTotal = audit.rows.filter(r => !r.date || r.date === date).reduce((s, r) => s + r.amount, 0);
    const reportTotal = customers.reduce((s, c) => s + c.amount, 0);
    if (Math.round(auditTotal) !== Math.round(reportTotal)) add('err', '全部', `業績合計不符：審核表 $${auditTotal}、判讀結果 $${reportTotal}`);

    const order = { err: 0, warn: 1, info: 2 };
    issues.sort((a, b) => order[a.level] - order[b.level]);
    return { date, year, customers, summary: summarize(customers), issues, auditSummaries: audit.summaries };
  }

  // ───────── 門市彙總（預覽中手動改勾選後也會重算）─────────
  function summarize(customers) {
    const MAJORS = ['行銷', '業務', '團購', '異業合作', '其他'];
    const summary = {};
    customers.forEach(c => {
      const k = c.brand + '｜' + c.store;
      if (!summary[k]) {
        summary[k] = { brand: c.brand, store: c.store, newCount: 0, newAmount: 0, oldCount: 0, oldAmount: 0, booked: 0, csArrival: 0, csArrivalO: 0, csSupport: 0, bySource: {} };
        MAJORS.forEach(m => summary[k].bySource[m] = { newCount: 0, newAmount: 0, oldCount: 0, oldAmount: 0 });
      }
      const s = summary[k], b = s.bySource[c.source.major] || (s.bySource[c.source.major] = { newCount: 0, newAmount: 0, oldCount: 0, oldAmount: 0 });
      if (c.type === '新客') { s.newAmount += c.amount; b.newAmount += c.amount; if (c.countPerson) { s.newCount++; b.newCount++; } }
      else { s.oldAmount += c.amount; b.oldAmount += c.amount; if (c.countPerson) { s.oldCount++; b.oldCount++; } }
      if (c.booked) s.booked++;
      const cc = c.csCredit;
      if (cc && cc.counted) {
        if (cc.team && cc.kind === 'N') s.csArrival++;
        else if (cc.team && cc.kind === 'O') s.csArrivalO++;
        else if (!cc.team) s.csSupport++;
      }
    });
    return Object.values(summary);
  }

  // 客服個人到店（N 新客／O 舊客新療程），含不計入的原因
  function csByPerson(customers) {
    const m = {};
    customers.forEach(c => {
      const cc = c.csCredit; if (!cc) return;
      const p = m[cc.person] || (m[cc.person] = { person: cc.person, team: cc.team, support: cc.support, N: 0, O: 0, notCounted: [] });
      if (cc.counted) p[cc.kind]++;
      else p.notCounted.push(`${c.name}（${cc.kind}，${cc.why}）`);
    });
    return Object.values(m).sort((a, b) => (b.team - a.team) || a.person.localeCompare(b.person));
  }

  // 存進資料庫的格式（月報各頁讀的就是這個）：不含電話；成交／衍伸依匯入頁最後的選擇加總
  function toRecord(c) {
    const purchases = (c.purchases || []).map(p => ({ product: p.product, amount: p.amount, item: p.item || null, deal: p.deal || null }));
    const deal = { d: 0, e: 0 };
    purchases.forEach(p => { if (p.deal === '成交') deal.d += p.amount; else if (p.deal === '衍伸') deal.e += p.amount; });
    return {
      date: c.date, brand: c.brand, store: c.store, region: c.region || '', name: c.name, type: c.type, isPR: !!c.isPR,
      major: c.source ? c.source.major : c.major, sub: c.source ? c.source.sub : c.sub,
      status: c.status || '', arrived: !!c.arrived, booked: !!c.booked, countPerson: !!c.countPerson, previouslyPaid: !!c.previouslyPaid,
      amount: c.amount || 0, bookedItem: c.bookedItem || null, cs: c.cs || '', csCredit: c.csCredit || null,
      effKind: c.effKind || null, partner: c.partner || null, deal, purchases,
    };
  }

  // 匯入後手動修改一位客人（客服、來源、新舊、算人數）時，重算客服到店和活動有效人數
  function recalcRecord(c, cfg) {
    const kind = c.isPR ? null : (c.csCredit && c.csCredit.kind) || (c.arrived && c.type === '新客' ? 'N' : null);
    const bk = (cfg.csKindsByBrand || {})[c.brand];
    const eff = c.type === '新客' && c.countPerson && !c.isPR ? 'N' : kind === 'O' ? 'O' : null;
    c.effKind = eff && (!bk || bk.includes(eff)) ? eff : null;
    if (!kind || !c.cs) { c.csCredit = null; return c; }
    const p = (cfg.csPeople || []).find(x => x.name === c.cs);
    let counted = !!p, why = p ? '' : '不在客服名單';
    if (p && bk && !bk.includes(kind)) { counted = false; why = `${c.brand}只算${bk.map(k => k === 'N' ? '新客' : '舊客新療程').join('＋')}`; }
    else if (p && !p.team) {
      if (p.brand && p.brand !== c.brand) { counted = false; why = `只算${p.brand}`; }
      else if (p.majors && !p.majors.includes(c.major)) { counted = false; why = `只算${p.majors.join('、')}來源`; }
      else if (p.kinds && !p.kinds.includes(kind)) { counted = false; why = kind === 'O' ? '舊客新療程不算' : '新客不算'; }
    }
    c.csCredit = { person: c.cs, kind, counted, team: !!(p && p.team), support: p && !p.team ? p.support : '', why };
    return c;
  }

  const MR = { recalcRecord, normPhone, normDate, parseReservation, parseAudit, parseDaily, classifySource, matchItems, analyze, summarize, csByPerson, toRecord };
  if (typeof module !== 'undefined' && module.exports) module.exports = MR;
  else root.MR = MR;
})(typeof window !== 'undefined' ? window : globalThis);
