/**
 * HeJu - 测试数据生成器
 * 生成 50 条夫妻双方的流水记录，覆盖多种分类/付款人/分摊方式
 * 在浏览器控制台运行，或通过 index.html 加载后自动执行一次
 */
(function () {
  // 如果已有数据则不重复生成
  var existing = HeJuStorage.listTransactions();
  if (existing.length > 5) {
    console.log('[测试数据] 已有 ' + existing.length + ' 条流水，跳过生成');
    return;
  }

  // 确保有用户
  if (!HeJuStorage.isInitialized()) {
    HeJuStorage.setUsers({ user1: '小明', user2: '小红', startDate: '2023-06-15' });
  }

  var now = new Date();
  var thisMonth = now.getFullYear() + '-' + pad(now.getMonth() + 1);
  var lastMonth = prevM(thisMonth);
  var twoMonthsAgo = prevM(lastMonth);

  // 50 条测试数据
  var testData = [
    // === 本月（约 25 条）===
    { type: 'income',  amount: 15000, category: 'salary',    payer: 'me',      split: 'AA',           account: 'debitcard', date: d(thisMonth, 5),  note: '5月工资' },
    { type: 'income',  amount: 12000, category: 'salary',    payer: 'partner', split: 'AA',           account: 'debitcard', date: d(thisMonth, 5),  note: '5月工资' },
    { type: 'expense', amount: 4500,  category: 'rent',      payer: 'joint',   split: 'AA',           account: 'debitcard', date: d(thisMonth, 1),  note: '5月房租' },
    { type: 'expense', amount: 200,   category: 'utility',   payer: 'me',      split: 'AA',           account: 'wechat',   date: d(thisMonth, 3),  note: '水电费' },
    { type: 'expense', amount: 180,   category: 'utility',   payer: 'me',      split: 'AA',           account: 'alipay',   date: d(thisMonth, 3),  note: '网费+燃气' },
    { type: 'expense', amount: 35,    category: 'food',      payer: 'me',      split: 'AA',           account: 'wechat',   date: d(thisMonth, 6),  note: '公司楼下午饭' },
    { type: 'expense', amount: 42,    category: 'food',      payer: 'me',      split: 'AA',           account: 'wechat',   date: d(thisMonth, 7),  note: '烧烤外卖' },
    { type: 'expense', amount: 28,    category: 'food',      payer: 'partner', split: 'AA',           account: 'alipay',   date: d(thisMonth, 7),  note: '奶茶+面包' },
    { type: 'expense', amount: 156,   category: 'grocery',   payer: 'partner', split: 'AA',           account: 'wechat',   date: d(thisMonth, 8),  note: '盒马买菜' },
    { type: 'expense', amount: 89,    category: 'grocery',   payer: 'me',      split: 'AA',           account: 'wechat',   date: d(thisMonth, 10), note: '超市日用品' },
    { type: 'expense', amount: 15,    category: 'transport', payer: 'me',      split: 'me_only',      account: 'wechat',   date: d(thisMonth, 6),  note: '地铁通勤' },
    { type: 'expense', amount: 12,    category: 'transport', payer: 'partner', split: 'partner_only', account: 'wechat',   date: d(thisMonth, 6),  note: '公交' },
    { type: 'expense', amount: 320,   category: 'fun',       payer: 'me',      split: 'AA',           account: 'alipay',   date: d(thisMonth, 9),  note: '周末看电影+晚饭' },
    { type: 'expense', amount: 68,    category: 'food',      payer: 'partner', split: 'AA',           account: 'wechat',   date: d(thisMonth, 9),  note: '火锅' },
    { type: 'expense', amount: 500,   category: 'parents',   payer: 'me',      split: 'me_only',      account: 'wechat',   date: d(thisMonth, 10), note: '给爸妈转生活费' },
    { type: 'expense', amount: 500,   category: 'parents',   payer: 'partner', split: 'partner_only', account: 'wechat',   date: d(thisMonth, 10), note: '给爸妈买水果' },
    { type: 'expense', amount: 399,   category: 'clothing',  payer: 'partner', split: 'partner_only', account: 'alipay',   date: d(thisMonth, 11), note: '连衣裙' },
    { type: 'expense', amount: 259,   category: 'personal',  payer: 'partner', split: 'partner_only', account: 'alipay',   date: d(thisMonth, 11), note: '护肤品' },
    { type: 'expense', amount: 1200,  category: 'medical',   payer: 'me',      split: 'AA',           account: 'creditcard', date: d(thisMonth, 12), note: '体检套餐 x2' },
    { type: 'expense', amount: 45,    category: 'food',      payer: 'me',      split: 'AA',           account: 'wechat',   date: d(thisMonth, 13), note: '麦当劳' },
    { type: 'expense', amount: 30,    category: 'food',      payer: 'partner', split: 'AA',           account: 'wechat',   date: d(thisMonth, 13), note: '咖啡' },
    { type: 'expense', amount: 199,   category: 'pet',       payer: 'me',      split: 'AA',           account: 'alipay',   date: d(thisMonth, 8),  note: '猫粮' },
    { type: 'expense', amount: 88,    category: 'education', payer: 'me',      split: 'me_only',      account: 'alipay',   date: d(thisMonth, 5),  note: '得到听书会员' },
    { type: 'income',  amount: 200,   category: 'redpacket', payer: 'partner', split: 'AA',           account: 'wechat',   date: d(thisMonth, 12), note: '同事结婚回礼' },
    { type: 'expense', amount: 600,   category: 'social',    payer: 'me',      split: 'AA',           account: 'wechat',   date: d(thisMonth, 12), note: '同事结婚份子钱' },

    // === 上月（约 15 条）===
    { type: 'income',  amount: 15000, category: 'salary',    payer: 'me',      split: 'AA',           account: 'debitcard', date: d(lastMonth, 5),  note: '4月工资' },
    { type: 'income',  amount: 12000, category: 'salary',    payer: 'partner', split: 'AA',           account: 'debitcard', date: d(lastMonth, 5),  note: '4月工资' },
    { type: 'expense', amount: 4500,  category: 'rent',      payer: 'joint',   split: 'AA',           account: 'debitcard', date: d(lastMonth, 1),  note: '4月房租' },
    { type: 'expense', amount: 380,   category: 'utility',   payer: 'me',      split: 'AA',           account: 'wechat',   date: d(lastMonth, 3),  note: '水电燃气网' },
    { type: 'expense', amount: 2100,  category: 'food',      payer: 'me',      split: 'AA',           account: 'wechat',   date: d(lastMonth, 15), note: '餐饮合计' },
    { type: 'expense', amount: 800,   category: 'food',      payer: 'partner', split: 'AA',           account: 'wechat',   date: d(lastMonth, 20), note: '餐饮合计' },
    { type: 'expense', amount: 450,   category: 'grocery',   payer: 'partner', split: 'AA',           account: 'wechat',   date: d(lastMonth, 10), note: '超市采购' },
    { type: 'expense', amount: 1500,  category: 'travel',    payer: 'me',      split: 'AA',           account: 'creditcard', date: d(lastMonth, 18), note: '周末周边游' },
    { type: 'expense', amount: 300,   category: 'fun',       payer: 'partner', split: 'AA',           account: 'alipay',   date: d(lastMonth, 22), note: '密室逃脱' },
    { type: 'expense', amount: 500,   category: 'parents',   payer: 'me',      split: 'me_only',      account: 'wechat',   date: d(lastMonth, 10), note: '爸妈生活费' },
    { type: 'expense', amount: 168,   category: 'health',    payer: 'partner', split: 'partner_only', account: 'alipay',   date: d(lastMonth, 25), note: '维生素' },
    { type: 'expense', amount: 59,    category: 'transport', payer: 'me',      split: 'me_only',      account: 'wechat',   date: d(lastMonth, 28), note: '打车' },
    { type: 'income',  amount: 500,   category: 'invest',    payer: 'me',      split: 'AA',           account: 'debitcard', date: d(lastMonth, 28), note: '基金收益' },

    // === 两个月前（约 10 条）===
    { type: 'income',  amount: 15000, category: 'salary',    payer: 'me',      split: 'AA',           account: 'debitcard', date: d(twoMonthsAgo, 5),  note: '3月工资' },
    { type: 'income',  amount: 12000, category: 'salary',    payer: 'partner', split: 'AA',           account: 'debitcard', date: d(twoMonthsAgo, 5),  note: '3月工资' },
    { type: 'expense', amount: 4500,  category: 'rent',      payer: 'joint',   split: 'AA',           account: 'debitcard', date: d(twoMonthsAgo, 1),  note: '3月房租' },
    { type: 'expense', amount: 350,   category: 'utility',   payer: 'me',      split: 'AA',           account: 'wechat',   date: d(twoMonthsAgo, 3),  note: '水电燃气网' },
    { type: 'expense', amount: 2800,  category: 'food',      payer: 'me',      split: 'AA',           account: 'wechat',   date: d(twoMonthsAgo, 15), note: '餐饮合计' },
    { type: 'expense', amount: 900,   category: 'food',      payer: 'partner', split: 'AA',           account: 'alipay',   date: d(twoMonthsAgo, 20), note: '餐饮合计' },
    { type: 'expense', amount: 2000,  category: 'social',    payer: 'me',      split: 'AA',           account: 'wechat',   date: d(twoMonthsAgo, 14), note: '朋友婚礼红包' },
    { type: 'expense', amount: 600,   category: 'grocery',   payer: 'partner', split: 'AA',           account: 'wechat',   date: d(twoMonthsAgo, 10), note: '超市大采购' },
    { type: 'expense', amount: 500,   category: 'parents',   payer: 'partner', split: 'partner_only', account: 'wechat',   date: d(twoMonthsAgo, 12), note: '给婆婆买衣服' },
    { type: 'expense', amount: 199,   category: 'pet',       payer: 'me',      split: 'AA',           account: 'alipay',   date: d(twoMonthsAgo, 8),  note: '猫砂猫罐头' },
  ];

  // 写入
  for (var i = 0; i < testData.length; i++) {
    var td = testData[i];
    HeJuStorage.addTransaction({
      type: td.type,
      amount: td.amount,
      category: td.category,
      payer: td.payer,
      splitMode: td.split,
      customSplit: null,
      account: td.account,
      date: td.date,
      note: td.note,
      tags: []
    });
  }

  // 设置预算
  var budgets = HeJuStorage.getBudgets();
  budgets[thisMonth] = {
    total: 12000,
    byCategory: { '餐饮': 2500, '交通': 300, '房租房贷': 4500, '水电网': 400, '超市日用': 500, '娱乐': 500 }
  };
  budgets[lastMonth] = {
    total: 12000,
    byCategory: { '餐饮': 2500, '交通': 300, '房租房贷': 4500, '水电网': 400, '超市日用': 500, '娱乐': 500 }
  };
  HeJuStorage.setBudgets(budgets);

  console.log('[测试数据] 已生成 ' + testData.length + ' 条流水 + 预算数据');

  // 刷新记账页
  if (typeof Finance !== 'undefined') Finance.init();

  // === 工具函数 ===
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function d(ym, day) { return ym + '-' + pad(day); }
  function prevM(ym) {
    var p = ym.split('-');
    var y = parseInt(p[0]), m = parseInt(p[1]) - 1;
    if (m < 1) { m = 12; y--; }
    return y + '-' + pad(m);
  }
})();
