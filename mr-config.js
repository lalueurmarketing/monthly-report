// 2027 月報：預設對照表（與「2027月報 對照表」Sheet 同步）
// 之後會改成存在 Firestore mr_settings，在匯入頁「規則設定」編輯。
(function (root) {
  const MR_DEFAULT_CONFIG = {
    // 系統分店（審核表分頁名稱、預約表「分店」）→ 月報門市
    // 活動清單（團購、異業合作）：之後在匯入頁「設定」編輯，存在 Firestore；這裡是初始值
    //   source＝預約表上的來源寫法；客人到店日在 start 之後、來源相同就歸這一檔（同來源有新一檔就改算新的）
    //   closed＝結案（不再列進每週詢問數）
    campaigns: [
      { id: 'c-zz-vip', type: '異業合作', brand: '兩品牌', inviter: '', nick: '中租VIP', realName: '', start: '2026-12-01', end: '2027-02-28', item: '', source: '中租VIP', closed: false },
      { id: 'c-0301', type: '團購', brand: '原綺', inviter: '瑋瑋', nick: 'EE', realName: '賴妍棠', start: '2026-03-01', end: '2026-03-07', item: '超玩美電波', source: '團購活動-賴妍棠', closed: true },
      { id: 'c-0409', type: '團購', brand: '原渥', inviter: 'TRACY', nick: 'Katie', realName: '于凱卉', start: '2026-04-09', end: '2026-04-23', item: '體雕/小香肩', source: '團購活動-于凱卉', closed: false },
      { id: 'c-1203', type: '團購', brand: '原渥', inviter: '朱咩', nick: '理萱', realName: '李姿萱', start: '2026-12-03', end: '2026-12-31', item: '小香肩', source: '團購活動-李姿萱', closed: false },
      { id: 'c-1208', type: '團購', brand: '原綺', inviter: 'TRACY', nick: '', realName: '李佳穎', start: '2026-12-08', end: '2026-12-22', item: '唇', source: '團購活動-李佳穎', closed: false },
    ],
    // 當月廣告：新客來源對到哪個廣告渠道（花費在匯入頁「廣告花費」填）
    adChannels: [
      { name: 'Meta', label: 'Meta（FB/IG/LINE@）', subs: ['META(FB)', 'META(IG)', 'META(LINE@)'], spend: true, region: true, icon: 'chat', color: 'blue' },
      { name: 'Google', label: 'Google（官網/SEO）', subs: ['GOOGLE官網'], spend: true, region: true, icon: 'search', color: 'amber' },
      // 其他：官方帳號（LINE@/IG/FB/Threads）＋YT、Dcard 等，有花費但不分地區
      { name: '其他', label: '其他（LINE@/官方IG/FB/Threads/YT/Dcard）', subs: ['LINE@', '官方IG', '官方FB粉絲團', 'Threads', '其他'], spend: true, region: false, icon: 'speaker', color: 'purple' },
    ],
    // 不分品項的廣告花費（只填花費，算進月花費）
    adExtraRows: ['品牌/脆', 'LINE@', '口碑', 'SEO'],
    // 廣告後台活動名稱 → 月報品項（後台寫法跟月報不同時加在這裡）
    // 原渥新客的「成交」通常是體驗金額；單筆成交超過這個金額會提醒確認（可能是直接買整套）
    woDealCheckAmount: 5000,
    // CPA／CPL／轉換率 標準（CPA、CPL 超過反紅，轉換率低於反紅；之後可在匯入頁「設定」依生效月份修改）
    adStd: { '原綺': { cpa: 250, cpl: 2500, cvr: 10 }, '原渥': { cpa: 150, cpl: 1000, cvr: 15 } },   // cvr＝轉換率標準（%），低於反紅
    adItemAlias: { '五官精雕': '6D五官/外三點' },

    // 共同目標：兩店各有店目標，達不達標合起來看（共同目標＝兩店目標相加）
    jointGroups: [
      { name: '台北', stores: ['原綺台北', '原渥東門'] },
      { name: '台中', stores: ['原綺台中', '原渥台中'] },
    ],
    stores: [
      { sys: '原渥站前店', brand: '原渥', store: '站前', region: '北' },
      { sys: '原渥大安店', brand: '原渥', store: '大安', region: '北' },
      { sys: '原渥忠孝店', brand: '原渥', store: '忠孝', region: '北' },
      { sys: '原渥板橋店', brand: '原渥', store: '板橋', region: '北' },
      { sys: '原渥SPA店', brand: '原渥', store: '東門', region: '北' },
      { sys: '原渥台中店', brand: '原渥', store: '台中', region: '中' },
      { sys: '診所東門', brand: '原綺', store: '台北', region: '北' },
      { sys: '診所東門(除毛)', brand: '原綺', store: '台北', region: '北' },
      { sys: '原渥東門店', brand: '原綺', store: '台北', region: '北' },
      { sys: '診所台中', brand: '原綺', store: '台中', region: '中' },
    ],
    // 日報上的門市寫法 → 系統分店
    storeAliases: { '館前': '原渥站前店', '站前': '原渥站前店', '大安': '原渥大安店', '忠孝': '原渥忠孝店', '板橋': '原渥板橋店', '東門': '原渥SPA店', '台中': '原渥台中店', '台中原綺': '診所台中', '台北原綺': '診所東門' },

    // 來源對照：預約表「來源人員」→ 廣告頁子來源、月份總表大類
    sources: [
      { name: 'META(FB)', alias: [], sub: 'META(FB)', major: '行銷' },
      { name: 'META', alias: [], sub: 'META(FB)', major: '行銷' },
      { name: 'META(IG)', alias: [], sub: 'META(IG)', major: '行銷' },
      { name: 'META(LINE@)', alias: [], sub: 'META(LINE@)', major: '行銷' },
      { name: 'GOOGLE官網', alias: ['GOOGLE', 'META(GOOGLE)'], sub: 'GOOGLE官網', major: '行銷' },
      { name: 'Line@', alias: ['LINE'], sub: 'LINE@', major: '行銷' },
      { name: '官方IG', alias: ['IG'], sub: '官方IG', major: '行銷' },
      { name: '官方FB粉絲團', alias: ['FB', '官方FB'], sub: '官方FB粉絲團', major: '行銷' },
      { name: 'Threads', alias: [], sub: 'Threads', major: '行銷' },
      { name: '廣告行銷', alias: [], sub: '其他', major: '行銷' },
      { name: 'LINE LAP', alias: [], sub: '其他', major: '行銷' },
      { name: 'DCARD', alias: [], sub: '其他', major: '行銷' },
      { name: '電話預約', alias: [], sub: '其他', major: '行銷' },
      { name: '官方YT', alias: [], sub: '其他', major: '行銷' },
      { name: '中租VIP', alias: [], sub: '中租VIP', major: '異業合作', partner: true },
      { name: '公司', alias: [], sub: '公司', major: '其他' },
      { name: '白婕瑜', alias: [], sub: '白婕瑜', major: '其他' },
      { name: '蔡亞衫', alias: ['蔡亞杉'], sub: '蔡亞衫', major: '其他' },
      { name: '韓適宇', alias: [], sub: '韓適宇', major: '其他' },
      { name: '柯孟君', alias: [], sub: '柯孟君', major: '其他' },
      { name: '邱家榆', alias: [], sub: '邱家榆', major: '其他' },
      { name: 'Mixx邁宇國際', alias: ['Mixx邁宇'], sub: 'Mixx邁宇國際', major: '業務' },
      { name: '傅亭瑀', alias: ['傅亭瑪'], sub: '傅亭瑀', major: '業務' },
      { name: '黃潁若(原黃靜慈)', alias: ['黃潁若', '黃靜慈', '黃潁若(黃靜慈)'], sub: '黃潁若', major: '業務' },
    ],
    // 預約表「美容師備註」含這些字 → 員工卡位，整筆不算
    resvIgnoreNoteKeywords: ['面談', '卡位'],

    // 外圍業務名單（來源人員是這些人 → 大類「業務」）
    salesPeople: ['林珈伊', '許立芬', '許幸華', '朱珈瑩', '黃莉心', '賴妍棠', '呂妍芯', '沈奕涵', '李宜樺', '黃柏瑋', '謝采慈', '陳育伶', '黃潁若', '陳盈年', '傅亭瑀', 'Mixx邁宇國際'],
    // 客服名單（預約表「原經手人」）
    // team：算進客服部團隊績效。brand／majors／kinds：支援人員只在這些條件下才算（N＝新客，O＝舊客體驗新療程）
    // 各品牌客服到店算哪些：原渥只算新客（N）；原綺算新客＋舊客體驗新療程（O，回診不算）
    csKindsByBrand: { '原渥': ['N'], '原綺': ['N', 'O'] },
    csPeople: [
      { name: '陳薇如', nick: 'Tracy', team: true },
      { name: '吳維君', nick: 'Fiona', team: true },
      { name: '曾宥蓁', nick: 'Chloe', team: true },
      { name: '陳暄穎', nick: 'Sabrina', team: true },
      { name: '李貞儀', team: false, support: '櫃檯支援', brand: '原綺', majors: ['行銷'], kinds: ['N', 'O'] },
      { name: '龍筠淇', team: false, support: '櫃檯支援', brand: '原渥', majors: ['行銷'], kinds: ['N'] },
    ],

    // 品名對照：品名含任一關鍵字就歸到該品項；同時符合多個時，有預約的那個算成交
    items: {
      '原綺': [
        { item: '嘟嘟唇', kw: ['嘟嘟唇', '玻尿酸'] },
        { item: '6D五官/外三點', kw: ['五官', '外三點', '鼻基底', '填充', '玻尿酸'] },
        { item: '肉毒', kw: ['肉毒'] },
        { item: '鼻雕', kw: ['鼻雕', '鼻線'] },
        { item: '埋線', kw: ['埋線'] },
        { item: '熊貓針', kw: ['熊貓', '膠原蛋白'] },
        { item: '喬雅露/麗珠蘭', kw: ['喬雅露', '喬雅登', '喬亞登', '麗珠蘭', '水光針'] },
        { item: '皮秒', kw: ['皮秒', '蜂巢'] },
        { item: '無雙/電波', kw: ['無雙', '電波'] },
        { item: '超玩美電波/人中', kw: ['超玩美', '人中'] },
        { item: '天使電波', kw: ['天使電波'] },
        { item: '音波', kw: ['音波'] },
        { item: '除毛', kw: ['除毛'] },
        { item: '消脂針/瘦瘦筆', kw: ['消脂', '瘦瘦筆'] },
        { item: 'CMSlim', kw: ['CMSlim'] },
        { item: '微酵術', kw: ['微酵', '再生', '微晶瓷', '喬雅露', '喬雅登', '喬亞登', '玻尿酸'] },
        { item: '逆時針', kw: ['逆時針'] },
        { item: '（不歸品項）', kw: ['回診'] },
      ],
      '原渥': [
        { item: '體雕/不分部位', kw: ['局部課程', '不限部位'] },
        { item: '腹部', kw: ['腹部'] },
        { item: '馬鞍', kw: ['馬鞍'] },
        { item: '手臂', kw: ['手臂'] },
        { item: '小腿', kw: ['小腿'] },
        { item: '小香肩', kw: ['小香肩', '肩頸'] },
        { item: '美胸', kw: ['美胸'] },
        { item: '童顏', kw: ['童顏'] },
        { item: '無針水光', kw: ['無針水光'] },
        { item: '肌肉管理', kw: ['肌肉管理'] },
        { item: '水飛梭', kw: ['水飛梭'] },
        { item: '液態皮秒', kw: ['液態皮秒', '液態超皮秒'] },
        { item: '杏仁酸', kw: ['杏仁酸'] },
        { item: '爆水奇蹟', kw: ['爆水'] },
        { item: '超肌因水拉提', kw: ['水拉提'] },
        { item: '珍珠光美背', kw: ['美背'] },
        { item: '產品/暖宮/其他', kw: ['面膜', '更新油', '暖宮'] },
      ],
    },
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MR_DEFAULT_CONFIG;
  else root.MR_DEFAULT_CONFIG = MR_DEFAULT_CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
