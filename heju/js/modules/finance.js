/**
 * HeJu - 共同记账模块 v2
 * 完整重写：主页总览 + 条形图 + 流水列表 + 录入页（自定义键盘）+ 撤销系统
 */
var Finance = (function () {

  // ========== 分类配置 ==========
  var EXPENSE_CATS = [
    { id: 'food',      name: '餐饮',     icon: '🍱', color: '#FF9800' },
    { id: 'transport',  name: '交通',     icon: '🚇', color: '#2196F3' },
    { id: 'rent',       name: '房租房贷', icon: '🏠', color: '#9C27B0' },
    { id: 'utility',    name: '水电网',   icon: '💡', color: '#00BCD4' },
    { id: 'grocery',    name: '超市日用', icon: '🛒', color: '#8BC34A' },
    { id: 'medical',    name: '医疗',     icon: '🏥', color: '#F44336' },
    { id: 'fun',        name: '娱乐',     icon: '🎮', color: '#E91E63' },
    { id: 'social',     name: '人情往来', icon: '🎁', color: '#FF5722' },
    { id: 'parents',    name: '父母赡养', icon: '👴', color: '#795548' },
    { id: 'pet',        name: '宠物',     icon: '🐾', color: '#607D8B' },
    { id: 'child',      name: '孩子',     icon: '👶', color: '#FF8A65' },
    { id: 'personal',   name: '个护',     icon: '💄', color: '#AB47BC' },
    { id: 'clothing',   name: '服饰',     icon: '👕', color: '#5C6BC0' },
    { id: 'health',     name: '保健',     icon: '💊', color: '#EF5350' },
    { id: 'education',  name: '学习',     icon: '📚', color: '#42A5F5' },
    { id: 'travel',     name: '旅行',     icon: '✈️', color: '#26A69A' },
    { id: 'other_exp',  name: '其他',     icon: '📦', color: '#9E9E9E' }
  ];

  var INCOME_CATS = [
    { id: 'salary',     name: '工资',     icon: '💰', color: '#4CAF50' },
    { id: 'bonus',      name: '奖金',     icon: '🎉', color: '#8BC34A' },
    { id: 'invest',     name: '理财收益', icon: '💹', color: '#00ACC1' },
    { id: 'redpacket',  name: '红包',     icon: '🧧', color: '#FF7043' },
    { id: 'refund',     name: '退款',     icon: '🔄', color: '#78909C' },
    { id: 'other_inc',  name: '其他',     icon: '📦', color: '#9E9E9E' }
  ];

  var ACCOUNTS = [
    { id: 'wechat',     name: '微信',   icon: '💬' },
    { id: 'alipay',     name: '支付宝', icon: '🔵' },
    { id: 'creditcard', name: '信用卡', icon: '💳' },
    { id: 'debitcard',  name: '借记卡', icon: '🏦' },
    { id: 'cash',       name: '现金',   icon: '💵' },
    { id: 'other',      name: '其他',   icon: '📋' }
  ];

  var SPLIT_MODES = [
    { id: 'AA',           name: 'AA 平分' },
    { id: 'me_only',      name: '我承担' },
    { id: 'partner_only', name: 'TA 承担' },
    { id: 'custom',       name: '自定义比例' }
  ];

  // 状态
  var viewYearMonth; // 'YYYY-MM'
  var currentView = 'home'; // 'home' | 'input' | 'settle' | 'review' | 'trend'
  var categoryFilter = null;
  var editingTxId = null;

  // 撤销系统
  var undoStack = []; // [{ type, data, timer }]

  // 录入页状态
  var inputState = {};

  /**
   * 初始化
   */
  function init() {
    var now = new Date();
    viewYearMonth = now.getFullYear() + '-' + padZero(now.getMonth() + 1);
    categoryFilter = null;
    showHome();
  }

  // ==========================================
  //  主页（Home）
  // ==========================================

  function showHome() {
    currentView = 'home';
    var section = document.getElementById('finance-section');

    var txs = HeJuStorage.listTransactions({ yearMonth: viewYearMonth });
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';

    // 计算汇总
    var totalExp = 0, totalInc = 0;
    var catMap = {};
    for (var i = 0; i < txs.length; i++) {
      var t = txs[i];
      if (t.type === 'expense') {
        totalExp += t.amount;
        if (!catMap[t.category]) catMap[t.category] = 0;
        catMap[t.category] += t.amount;
      } else {
        totalInc += t.amount;
      }
    }
    var balance = totalInc - totalExp;

    // 上月数据（用于对比）
    var prevYM = getPrevMonth(viewYearMonth);
    var prevTxs = HeJuStorage.listTransactions({ yearMonth: prevYM });
    var prevExp = 0;
    for (var p = 0; p < prevTxs.length; p++) {
      if (prevTxs[p].type === 'expense') prevExp += prevTxs[p].amount;
    }
    var diffExp = totalExp - prevExp;

    // 预算
    var budgets = HeJuStorage.getBudgets();
    var budget = budgets[viewYearMonth] || null;

    // 结算状态
    var settlement = HeJuStorage.getSettlementForMonth(viewYearMonth);

    var html = '';

    // 撤销横幅容器
    html += '<div id="fin-undo-container"></div>';

    // 预算 80% 友好提示
    if (budget && budget.total > 0 && !settlement) {
      var usedPct = totalExp / budget.total;
      if (usedPct >= 0.8 && usedPct < 1.0) {
        var dismissed = HeJuStorage.getDismissedAlerts();
        var budgetKey = 'budget_80_' + viewYearMonth;
        if (!dismissed[budgetKey]) {
          var daysLeft = getRemainingDays(viewYearMonth);
          var remaining = budget.total - totalExp;
          html += '<div class="fin-budget-hint" id="fin-budget-hint">' +
            '<span>🌱 本月已用 ' + Math.round(usedPct * 100) + '%，还剩 ' + daysLeft + ' 天 ' +
            fmtMoney(Math.max(0, remaining)) + ' 元，继续保持～</span>' +
            '<button class="fin-budget-hint-close" id="fin-budget-hint-close">✕</button></div>';
        }
      }
    }

    // 月份切换 + 标题
    html += '' +
      '<div class="fin-month-bar">' +
        '<button class="month-filter-btn" id="fin-prev-m">◀</button>' +
        '<span class="fin-month-label">' + formatYM(viewYearMonth) + '</span>' +
        '<button class="month-filter-btn" id="fin-next-m">▶</button>' +
      '</div>' +
      '<div class="fin-sub-nav">' +
        '<button class="fin-sub-nav-btn" id="fin-go-review">📊 月度复盘</button>' +
        '<button class="fin-sub-nav-btn" id="fin-go-trend">📈 趋势</button>' +
      '</div>';

    // 总览卡片
    html += '' +
      '<div class="fin-overview card">' +
        '<div class="fin-overview-top">' +
          '<div class="fin-overview-row">' +
            '<div class="fin-overview-item">' +
              '<div class="fin-overview-label">支出</div>' +
              '<div class="fin-overview-value expense">¥' + fmtMoney(totalExp) + '</div>' +
            '</div>' +
            '<div class="fin-overview-item">' +
              '<div class="fin-overview-label">收入</div>' +
              '<div class="fin-overview-value income">¥' + fmtMoney(totalInc) + '</div>' +
            '</div>' +
            '<div class="fin-overview-item">' +
              '<div class="fin-overview-label">结余</div>' +
              '<div class="fin-overview-value ' + (balance >= 0 ? 'income' : 'expense') + '">' +
                (balance >= 0 ? '+' : '-') + '¥' + fmtMoney(Math.abs(balance)) +
              '</div>' +
            '</div>' +
          '</div>' +
          '<button class="fin-settle-entry" id="fin-settle-btn">' +
            (settlement ? '✅ 已结算' : '本月结算') +
          '</button>' +
        '</div>';

    // 上月对比
    if (prevExp > 0 || totalExp > 0) {
      var cmpText, cmpClass;
      if (diffExp > 0) {
        cmpText = '比上月多花 ¥' + fmtMoney(diffExp);
        cmpClass = 'expense';
      } else if (diffExp < 0) {
        cmpText = '比上月少花 ¥' + fmtMoney(Math.abs(diffExp));
        cmpClass = 'income';
      } else {
        cmpText = '与上月持平';
        cmpClass = '';
      }
      html += '<div class="fin-overview-cmp ' + cmpClass + '">' + cmpText + '</div>';
    }

    // 预算进度条
    if (budget && budget.total > 0) {
      var budgetPct = Math.min(totalExp / budget.total * 100, 100);
      var budgetRemain = budget.total - totalExp;
      var daysRem = getRemainingDays(viewYearMonth);
      var barColor = budgetPct < 70 ? 'var(--income-color)' : (budgetPct < 90 ? '#FFA726' : 'var(--expense-color)');
      html += '<div class="fin-budget-bar">' +
        '<div class="fin-budget-bar-header">' +
          '<span>预算 ¥' + fmtMoney(budget.total) + '</span>' +
          '<span>剩 ¥' + fmtMoney(Math.max(0, budgetRemain)) + ' · ' + daysRem + '天</span>' +
        '</div>' +
        '<div class="fin-budget-track">' +
          '<div class="fin-budget-fill" style="width:' + budgetPct + '%;background:' + barColor + '"></div>' +
        '</div>' +
      '</div>';
    } else {
      html += '<div class="fin-budget-set"><button class="fin-budget-set-btn" id="fin-set-budget">设置本月预算</button></div>';
    }

    html += '</div>'; // .fin-overview.card

    // 分类条形图
    if (totalExp > 0) {
      html += renderCategoryBar(catMap, totalExp, budget);
    }

    // 流水列表
    var filtered = categoryFilter
      ? txs.filter(function (t) { return t.type === 'expense' && t.category === categoryFilter; })
      : txs;

    if (categoryFilter) {
      var catInfo = getCat(categoryFilter, 'expense');
      html += '<div class="fin-filter-tag">' + catInfo.icon + ' ' + catInfo.name +
        ' <button id="fin-clear-filter">✕ 清除筛选</button></div>';
    }

    html += renderTransactionList(filtered, u1, u2);

    // FAB
    html += '<button class="fab" id="finance-fab">+</button>';

    section.innerHTML = html;
    bindHomeEvents();
  }

  /**
   * 渲染分类横向堆叠条（含预算对比）
   */
  function renderCategoryBar(catMap, totalExp, budget) {
    // 排序取前 6 + 合并其他
    var entries = [];
    for (var k in catMap) {
      if (catMap.hasOwnProperty(k)) entries.push({ id: k, amount: catMap[k] });
    }
    entries.sort(function (a, b) { return b.amount - a.amount; });

    var top6 = entries.slice(0, 6);
    var restAmount = 0;
    for (var r = 6; r < entries.length; r++) restAmount += entries[r].amount;
    if (restAmount > 0) top6.push({ id: '_rest', amount: restAmount });

    var catBudgets = (budget && budget.byCategory) ? budget.byCategory : {};

    var html = '<div class="card fin-cat-bar-card"><div class="card-title">支出分类</div>';

    // 堆叠条
    html += '<div class="fin-stack-bar">';
    for (var s = 0; s < top6.length; s++) {
      var e = top6[s];
      var pct = (e.amount / totalExp * 100);
      var color = e.id === '_rest' ? '#BDBDBD' : getCat(e.id, 'expense').color;
      html += '<div class="fin-stack-seg" style="width:' + pct + '%;background:' + color + '" data-cat="' + e.id + '"></div>';
    }
    html += '</div>';

    // 图例（含预算对比）
    html += '<div class="fin-cat-legend">';
    for (var l = 0; l < top6.length; l++) {
      var le = top6[l];
      var lCat = le.id === '_rest' ? { icon: '…', name: '其他' } : getCat(le.id, 'expense');
      var lPct = (le.amount / totalExp * 100).toFixed(0);

      // 分类预算对比
      var catBudgetStr = '';
      if (le.id !== '_rest' && catBudgets[lCat.name]) {
        var cb = catBudgets[lCat.name];
        var over = le.amount > cb;
        catBudgetStr = ' <span class="fin-cat-budget' + (over ? ' over' : '') + '">' +
          fmtMoney(le.amount) + '/' + fmtMoney(cb) + '</span>';
      }

      html += '<span class="fin-cat-legend-item" data-cat="' + le.id + '">' +
        '<span class="fin-cat-dot" style="background:' + (le.id === '_rest' ? '#BDBDBD' : getCat(le.id, 'expense').color) + '"></span>' +
        lCat.name + ' ' + lPct + '%' + catBudgetStr + '</span>';
    }
    html += '</div></div>';

    return html;
  }

  /**
   * 渲染流水列表（按日分组）
   */
  function renderTransactionList(txs, u1, u2) {
    if (txs.length === 0) {
      return '<div class="empty-state"><div class="empty-state-icon">📝</div>' +
        '<div class="empty-state-text">还没有记账，点右下角 + 开始</div></div>';
    }

    var today = new Date();
    var todayStr = fmtDate(today);
    var yestStr = fmtDate(new Date(today.getTime() - 86400000));

    // 按日分组
    var groups = {};
    var groupOrder = [];
    for (var i = 0; i < txs.length; i++) {
      var d = txs[i].date;
      if (!groups[d]) { groups[d] = []; groupOrder.push(d); }
      groups[d].push(txs[i]);
    }

    var html = '<div class="fin-tx-list">';
    for (var g = 0; g < groupOrder.length; g++) {
      var date = groupOrder[g];
      var label = date === todayStr ? '今天' : (date === yestStr ? '昨天' : date.substring(5));
      // 该日支出合计
      var dayExp = 0;
      for (var de = 0; de < groups[date].length; de++) {
        if (groups[date][de].type === 'expense') dayExp += groups[date][de].amount;
      }

      html += '<div class="fin-tx-group">';
      html += '<div class="fin-tx-group-header"><span>' + label + '</span>' +
        (dayExp > 0 ? '<span class="fin-tx-group-sum">支出 ¥' + fmtMoney(dayExp) + '</span>' : '') +
        '</div>';

      for (var j = 0; j < groups[date].length; j++) {
        var tx = groups[date][j];
        var cat = getCat(tx.category, tx.type);
        var payerDot = tx.payer === 'me' ? u1.charAt(0) : (tx.payer === 'partner' ? u2.charAt(0) : '共');
        var amtSign = tx.type === 'income' ? '+' : '-';
        var amtClass = tx.type === 'income' ? 'income' : 'expense';
        var displayNote = tx.note || cat.name;

        html += '' +
          '<div class="record-item-wrapper" data-id="' + tx.id + '">' +
            '<div class="record-item-delete" data-id="' + tx.id + '">删除</div>' +
            '<div class="record-item" data-id="' + tx.id + '">' +
              '<div class="record-icon" style="background:' + cat.color + '18;color:' + cat.color + '">' + cat.icon + '</div>' +
              '<div class="record-info">' +
                '<div class="record-category">' + esc(displayNote) + '</div>' +
                '<div class="record-meta">' +
                  '<span class="record-payer-tag">' + esc(payerDot) + '</span>' +
                  (tx.note ? '<span>' + cat.name + '</span>' : '') +
                  (tx.account ? '<span>' + getAccountName(tx.account) + '</span>' : '') +
                '</div>' +
              '</div>' +
              '<div class="record-amount ' + amtClass + '">' + amtSign + '¥' + fmtMoney(tx.amount) + '</div>' +
            '</div>' +
          '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  /**
   * 绑定主页事件
   */
  function bindHomeEvents() {
    // 月份切换
    var prevBtn = document.getElementById('fin-prev-m');
    var nextBtn = document.getElementById('fin-next-m');
    if (prevBtn) prevBtn.addEventListener('click', function () {
      viewYearMonth = getPrevMonth(viewYearMonth);
      categoryFilter = null;
      showHome();
    });
    if (nextBtn) nextBtn.addEventListener('click', function () {
      viewYearMonth = getNextMonth(viewYearMonth);
      categoryFilter = null;
      showHome();
    });

    // FAB
    var fab = document.getElementById('finance-fab');
    if (fab) fab.addEventListener('click', function () {
      editingTxId = null;
      showInput(null);
    });

    // 条形图色块 / 图例点击筛选
    var segs = document.querySelectorAll('.fin-stack-seg, .fin-cat-legend-item');
    for (var s = 0; s < segs.length; s++) {
      segs[s].addEventListener('click', function () {
        var cat = this.getAttribute('data-cat');
        if (cat && cat !== '_rest') {
          categoryFilter = cat;
          showHome();
        }
      });
    }

    // 清除筛选
    var clearBtn = document.getElementById('fin-clear-filter');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      categoryFilter = null;
      showHome();
    });

    // 流水列表事件（点击编辑 + 左滑删除）
    bindSwipeDelete();

    // 结算入口
    var settleBtn = document.getElementById('fin-settle-btn');
    if (settleBtn) settleBtn.addEventListener('click', function () {
      showSettlement();
    });

    // 设置预算
    var setBudgetBtn = document.getElementById('fin-set-budget');
    if (setBudgetBtn) setBudgetBtn.addEventListener('click', function () {
      showBudgetModal();
    });

    // 预算 80% 提示关闭
    var hintClose = document.getElementById('fin-budget-hint-close');
    if (hintClose) hintClose.addEventListener('click', function () {
      var dismissed = HeJuStorage.getDismissedAlerts();
      dismissed['budget_80_' + viewYearMonth] = true;
      HeJuStorage.setDismissedAlerts(dismissed);
      var hint = document.getElementById('fin-budget-hint');
      if (hint) hint.remove();
    });

    // 复盘 / 趋势入口
    var reviewBtn = document.getElementById('fin-go-review');
    if (reviewBtn) reviewBtn.addEventListener('click', function () { showReview(); });
    var trendBtn = document.getElementById('fin-go-trend');
    if (trendBtn) trendBtn.addEventListener('click', function () { showTrend(); });
  }

  /**
   * 绑定左滑删除 + 点击编辑
   */
  function bindSwipeDelete() {
    var wrappers = document.querySelectorAll('#finance-section .record-item-wrapper');
    for (var i = 0; i < wrappers.length; i++) {
      (function (wrapper) {
        var item = wrapper.querySelector('.record-item');
        var delBtn = wrapper.querySelector('.record-item-delete');
        var startX = 0, curX = 0, swiping = false, open = false;
        var th = 80;

        item.addEventListener('click', function () {
          if (swiping || Math.abs(curX) > 5) return;
          var id = this.getAttribute('data-id');
          editingTxId = id;
          var txs = HeJuStorage.listTransactions();
          var tx = null;
          for (var j = 0; j < txs.length; j++) {
            if (txs[j].id === id) { tx = txs[j]; break; }
          }
          if (tx) showInput(tx);
        });

        delBtn.addEventListener('click', function () {
          var id = this.getAttribute('data-id');
          performDelete(id);
        });

        // Touch
        item.addEventListener('touchstart', function (e) {
          startX = e.touches[0].clientX; curX = 0; swiping = false;
          item.style.transition = 'none';
        }, { passive: true });
        item.addEventListener('touchmove', function (e) {
          var d = e.touches[0].clientX - startX;
          if (open) d -= th;
          if (d > 0) d = 0; if (d < -th) d = -th;
          curX = d;
          if (Math.abs(d) > 5) swiping = true;
          item.style.transform = 'translateX(' + d + 'px)';
        }, { passive: true });
        item.addEventListener('touchend', function () {
          item.style.transition = 'transform 0.15s';
          if (curX < -th / 2) { item.style.transform = 'translateX(-' + th + 'px)'; open = true; }
          else { item.style.transform = 'translateX(0)'; open = false; }
          setTimeout(function () { swiping = false; curX = 0; }, 50);
        });

        // Mouse
        item.addEventListener('mousedown', function (e) {
          startX = e.clientX; curX = 0; swiping = false;
          item.style.transition = 'none';
          var onM = function (ev) {
            var d = ev.clientX - startX;
            if (open) d -= th; if (d > 0) d = 0; if (d < -th) d = -th;
            curX = d; if (Math.abs(d) > 5) swiping = true;
            item.style.transform = 'translateX(' + d + 'px)';
          };
          var onU = function () {
            document.removeEventListener('mousemove', onM);
            document.removeEventListener('mouseup', onU);
            item.style.transition = 'transform 0.15s';
            if (curX < -th / 2) { item.style.transform = 'translateX(-' + th + 'px)'; open = true; }
            else { item.style.transform = 'translateX(0)'; open = false; }
            setTimeout(function () { swiping = false; curX = 0; }, 50);
          };
          document.addEventListener('mousemove', onM);
          document.addEventListener('mouseup', onU);
        });
      })(wrappers[i]);
    }
  }

  // ==========================================
  //  撤销系统
  // ==========================================

  function performDelete(id) {
    var res = HeJuStorage.deleteTransaction(id);
    if (!res.ok) return;
    var tx = res.deletedTx;
    var cat = getCat(tx.category, tx.type);
    // 先刷新主页，再显示撤销横幅（避免 DOM 被替换）
    showHome();
    showUndo('已删除 ' + cat.icon + ' ' + cat.name + ' ¥' + fmtMoney(tx.amount), function () {
      HeJuStorage.restoreTransaction(id);
      showHome();
    });
  }

  function showUndo(text, onUndo) {
    var container = document.getElementById('fin-undo-container');
    if (!container) return;

    var bar = document.createElement('div');
    bar.className = 'fin-undo-bar';
    bar.innerHTML = '<span>' + text + '</span><button class="fin-undo-btn">撤销</button>';
    container.appendChild(bar);

    var timer = setTimeout(function () { if (bar.parentNode) bar.remove(); }, 3000);

    bar.querySelector('.fin-undo-btn').addEventListener('click', function () {
      clearTimeout(timer);
      bar.remove();
      if (onUndo) onUndo();
    });
  }

  // ==========================================
  //  录入页
  // ==========================================

  function showInput(existingTx) {
    currentView = 'input';
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';

    var isEdit = !!existingTx;

    // 初始化状态
    inputState = {
      type: isEdit ? existingTx.type : 'expense',
      amount: isEdit ? existingTx.amount.toFixed(2) : '',
      category: isEdit ? existingTx.category : '',
      payer: isEdit ? existingTx.payer : 'me',
      splitMode: isEdit ? (existingTx.splitMode || 'AA') : 'AA',
      customSplit: isEdit ? existingTx.customSplit : null,
      account: isEdit ? (existingTx.account || 'wechat') : 'wechat',
      date: isEdit ? existingTx.date : fmtDate(new Date()),
      note: isEdit ? (existingTx.note || '') : '',
      tags: isEdit ? (existingTx.tags || []) : []
    };

    renderInputPage(u1, u2, isEdit);
  }

  function renderInputPage(u1, u2, isEdit) {
    var section = document.getElementById('finance-section');
    var st = inputState;
    var isExpense = st.type === 'expense';
    var cats = isExpense ? EXPENSE_CATS : INCOME_CATS;

    // 最常用 8 个分类（按使用频率）+ 更多
    var freqCats = getFrequentCategories(st.type, 8);
    if (freqCats.length < 8) {
      for (var fc = 0; fc < cats.length && freqCats.length < 8; fc++) {
        var exists = false;
        for (var ff = 0; ff < freqCats.length; ff++) {
          if (freqCats[ff].id === cats[fc].id) { exists = true; break; }
        }
        if (!exists) freqCats.push(cats[fc]);
      }
    }

    var html = '';

    // 顶部栏
    html += '<div class="fin-input-header">' +
      '<button class="fin-input-back" id="fin-input-back">← 返回</button>' +
      '<span class="fin-input-title">' + (isEdit ? '编辑' : '记一笔') + '</span>' +
      (isEdit ? '<button class="fin-input-del" id="fin-input-del">删除</button>' : '<span></span>') +
    '</div>';

    // 类型切换
    html += '<div class="fin-type-tabs">' +
      '<div class="fin-type-tab' + (st.type === 'expense' ? ' active expense' : '') + '" data-type="expense">支出</div>' +
      '<div class="fin-type-tab' + (st.type === 'income' ? ' active income' : '') + '" data-type="income">收入</div>' +
    '</div>';

    // 金额显示
    html += '<div class="fin-amount-display">' +
      '<span class="fin-amount-yen">¥</span>' +
      '<span class="fin-amount-num" id="fin-amount-num">' + (st.amount || '0.00') + '</span>' +
    '</div>';

    // 账户选择（上方，付款场景优先）
    html += '<div class="fin-section-label">付款方式</div>';
    html += '<div class="fin-account-row" id="fin-account-row">';
    for (var a = 0; a < ACCOUNTS.length; a++) {
      var acc = ACCOUNTS[a];
      html += '<span class="fin-account-item' + (acc.id === st.account ? ' active' : '') + '" data-acc="' + acc.id + '">' +
        '<span class="fin-account-icon">' + acc.icon + '</span>' +
        '<span class="fin-account-name">' + acc.name + '</span>' +
      '</span>';
    }
    html += '</div>';

    // 分类选择
    html += '<div class="fin-section-label">分类</div>';
    html += '<div class="fin-cat-grid" id="fin-cat-grid">';
    for (var c = 0; c < freqCats.length; c++) {
      var cat = freqCats[c];
      var sel = cat.id === st.category ? ' selected' : '';
      html += '<div class="fin-cat-item' + sel + '" data-cat="' + cat.id + '">' +
        '<span class="fin-cat-icon">' + cat.icon + '</span>' +
        '<span class="fin-cat-name">' + cat.name + '</span>' +
      '</div>';
    }
    html += '<div class="fin-cat-item fin-cat-more" id="fin-cat-more">' +
      '<span class="fin-cat-icon">•••</span>' +
      '<span class="fin-cat-name">更多</span>' +
    '</div>';
    html += '</div>';

    // 付款人（左）+ 分摊方式（右）并排
    html += '<div class="fin-payer-split-row">' +
      '<div class="fin-payer-side">' +
        '<div class="fin-section-label">谁付的</div>' +
        '<div class="fin-payer-group" id="fin-payer-group">' +
          '<button class="fin-payer-btn' + (st.payer === 'me' ? ' active' : '') + '" data-p="me">' + esc(u1) + '</button>' +
          '<button class="fin-payer-btn' + (st.payer === 'partner' ? ' active' : '') + '" data-p="partner">' + esc(u2) + '</button>' +
          '<button class="fin-payer-btn' + (st.payer === 'joint' ? ' active' : '') + '" data-p="joint">共同</button>' +
        '</div>' +
      '</div>' +
      '<div class="fin-split-side">' +
        '<div class="fin-section-label">怎么分</div>' +
        '<button class="fin-split-btn" id="fin-split-btn">' + getSplitLabel(st.splitMode) + ' ▾</button>' +
      '</div>' +
    '</div>';

    // 日期 + 备注
    html += '<div class="fin-extra-row">' +
      '<input type="date" class="form-input fin-date-input" id="fin-date" value="' + st.date + '">' +
      '<input type="text" class="form-input fin-note-input" id="fin-note" placeholder="备注..." value="' + esc(st.note) + '">' +
    '</div>';

    // 保存按钮
    html += '<div class="fin-save-row">' +
      '<button class="btn btn-outline btn-sm" id="fin-save-again">保存并再记一笔</button>' +
      '<button class="btn btn-primary" id="fin-save" style="flex:1;margin-left:8px">保存</button>' +
    '</div>';

    // 数字键盘
    html += renderNumpad();

    section.innerHTML = html;
    bindInputEvents(u1, u2, isEdit);
  }

  /**
   * 渲染自定义数字键盘
   */
  function renderNumpad() {
    var keys = [
      ['1','2','3'],
      ['4','5','6'],
      ['7','8','9'],
      ['.','0','⌫']
    ];
    var html = '<div class="fin-numpad" id="fin-numpad">';
    for (var r = 0; r < keys.length; r++) {
      for (var c = 0; c < keys[r].length; c++) {
        var k = keys[r][c];
        var cls = 'fin-numpad-key';
        if (k === '⌫') cls += ' fin-numpad-del';
        html += '<button class="' + cls + '" data-key="' + k + '">' + k + '</button>';
      }
    }
    html += '</div>';
    return html;
  }

  /**
   * 绑定录入页事件
   */
  function bindInputEvents(u1, u2, isEdit) {
    // 返回
    document.getElementById('fin-input-back').addEventListener('click', function () {
      showHome();
    });

    // 删除（编辑模式）
    var delBtn = document.getElementById('fin-input-del');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        if (editingTxId) {
          performDelete(editingTxId);
          editingTxId = null;
        }
      });
    }

    // 类型切换
    var typeTabs = document.querySelectorAll('.fin-type-tab');
    for (var tt = 0; tt < typeTabs.length; tt++) {
      typeTabs[tt].addEventListener('click', function () {
        inputState.type = this.getAttribute('data-type');
        inputState.category = '';
        renderInputPage(u1, u2, isEdit);
      });
    }

    // 分类选择
    document.getElementById('fin-cat-grid').addEventListener('click', function (e) {
      var item = e.target.closest('.fin-cat-item:not(.fin-cat-more)');
      if (item) {
        var catId = item.getAttribute('data-cat');
        inputState.category = catId;
        // 高亮
        var all = this.querySelectorAll('.fin-cat-item');
        for (var i = 0; i < all.length; i++) all[i].classList.remove('selected');
        item.classList.add('selected');
      }
    });

    // 更多分类
    document.getElementById('fin-cat-more').addEventListener('click', function () {
      showAllCategories(u1, u2, isEdit);
    });

    // 付款人
    document.getElementById('fin-payer-group').addEventListener('click', function (e) {
      var btn = e.target.closest('.fin-payer-btn');
      if (!btn) return;
      var btns = this.querySelectorAll('.fin-payer-btn');
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
      btn.classList.add('active');
      inputState.payer = btn.getAttribute('data-p');
    });

    // 分摊方式
    document.getElementById('fin-split-btn').addEventListener('click', function () {
      showSplitPicker(this);
    });

    // 账户
    document.getElementById('fin-account-row').addEventListener('click', function (e) {
      var item = e.target.closest('.fin-account-item');
      if (!item) return;
      var all = this.querySelectorAll('.fin-account-item');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
      item.classList.add('active');
      inputState.account = item.getAttribute('data-acc');
    });

    // 数字键盘
    document.getElementById('fin-numpad').addEventListener('click', function (e) {
      var btn = e.target.closest('.fin-numpad-key');
      if (!btn) return;
      handleNumKey(btn.getAttribute('data-key'));
    });

    // 保存
    document.getElementById('fin-save').addEventListener('click', function () {
      saveTransaction(false);
    });
    document.getElementById('fin-save-again').addEventListener('click', function () {
      saveTransaction(true);
    });

    // 日期 / 备注同步
    document.getElementById('fin-date').addEventListener('change', function () {
      inputState.date = this.value;
    });
    document.getElementById('fin-note').addEventListener('input', function () {
      inputState.note = this.value;
    });
  }

  /**
   * 数字键盘输入逻辑
   */
  function handleNumKey(key) {
    var cur = inputState.amount;

    if (key === '⌫') {
      if (cur.length > 0) cur = cur.substring(0, cur.length - 1);
    } else if (key === '.') {
      if (cur.indexOf('.') === -1) {
        cur = (cur || '0') + '.';
      }
    } else {
      // 数字
      // 防止前导零：如 "00" "05" → 替换为 "0" "5"
      if (cur === '' || cur === '0') {
        cur = (key === '0' && cur === '') ? '0' : key;
      } else {
        // 小数点后最多 2 位
        var dotIdx = cur.indexOf('.');
        if (dotIdx !== -1 && cur.length - dotIdx > 2) return;
        // 整数部分最多 7 位
        if (dotIdx === -1 && cur.length >= 7) return;
        cur += key;
      }
    }

    inputState.amount = cur;
    var display = document.getElementById('fin-amount-num');
    if (display) display.textContent = cur || '0.00';
  }

  /**
   * 保存交易
   */
  function saveTransaction(again) {
    var amt = parseFloat(inputState.amount);
    if (!amt || amt <= 0) {
      var disp = document.getElementById('fin-amount-num');
      if (disp) disp.style.color = 'var(--danger)';
      setTimeout(function () { if (disp) disp.style.color = ''; }, 500);
      return;
    }

    // 必须选分类
    if (!inputState.category) {
      // 默认选第一个
      var cats = inputState.type === 'expense' ? EXPENSE_CATS : INCOME_CATS;
      inputState.category = cats[0].id;
    }

    var tx = {
      type: inputState.type,
      amount: Math.round(amt * 100) / 100,
      category: inputState.category,
      payer: inputState.payer,
      splitMode: inputState.splitMode,
      customSplit: inputState.customSplit,
      account: inputState.account,
      date: inputState.date,
      note: inputState.note.trim(),
      tags: inputState.tags
    };

    if (editingTxId) {
      var res = HeJuStorage.updateTransaction(editingTxId, tx);
      if (!res.ok) return;
      editingTxId = null;
      showHome();
    } else {
      var res2 = HeJuStorage.addTransaction(tx);
      if (!res2.ok) return;

      if (again) {
        // 保留分类、付款人、账户、分摊；清金额和备注
        inputState.amount = '';
        inputState.note = '';
        var users = HeJuStorage.getUsers();
        renderInputPage(users ? users.user1 : '我', users ? users.user2 : 'TA', false);
      } else {
        showHome();
      }
    }
  }

  /**
   * 显示所有分类（Modal）
   */
  function showAllCategories(u1, u2, isEdit) {
    var cats = inputState.type === 'expense' ? EXPENSE_CATS : INCOME_CATS;
    var html = '<div class="modal-overlay show" id="fin-cat-modal">' +
      '<div class="modal">' +
      '<div class="modal-header"><span class="modal-title">选择分类</span>' +
      '<button class="modal-close" id="fin-cat-modal-close">✕</button></div>' +
      '<div class="fin-cat-grid-full">';
    for (var i = 0; i < cats.length; i++) {
      var sel = cats[i].id === inputState.category ? ' selected' : '';
      html += '<div class="fin-cat-item' + sel + '" data-cat="' + cats[i].id + '">' +
        '<span class="fin-cat-icon">' + cats[i].icon + '</span>' +
        '<span class="fin-cat-name">' + cats[i].name + '</span></div>';
    }
    html += '</div></div></div>';

    removeEl('fin-cat-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    document.getElementById('fin-cat-modal-close').addEventListener('click', function () { removeEl('fin-cat-modal'); });
    document.getElementById('fin-cat-modal').addEventListener('click', function (e) {
      if (e.target === this) removeEl('fin-cat-modal');
      var item = e.target.closest('.fin-cat-item');
      if (item) {
        inputState.category = item.getAttribute('data-cat');
        removeEl('fin-cat-modal');
        renderInputPage(u1, u2, isEdit);
      }
    });
  }

  /**
   * 显示分摊方式选择器
   */
  function showSplitPicker(anchor) {
    var html = '<div class="modal-overlay show" id="fin-split-modal">' +
      '<div class="modal" style="max-width:320px">' +
      '<div class="modal-header"><span class="modal-title">分摊方式</span>' +
      '<button class="modal-close" id="fin-split-close">✕</button></div>';
    for (var i = 0; i < SPLIT_MODES.length; i++) {
      var m = SPLIT_MODES[i];
      var sel = m.id === inputState.splitMode ? ' active' : '';
      html += '<div class="fin-split-option' + sel + '" data-split="' + m.id + '">' + m.name + '</div>';
    }
    html += '</div></div>';

    removeEl('fin-split-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    document.getElementById('fin-split-close').addEventListener('click', function () { removeEl('fin-split-modal'); });
    document.getElementById('fin-split-modal').addEventListener('click', function (e) {
      if (e.target === this) { removeEl('fin-split-modal'); return; }
      var opt = e.target.closest('.fin-split-option');
      if (opt) {
        inputState.splitMode = opt.getAttribute('data-split');
        if (inputState.splitMode === 'custom') {
          inputState.customSplit = { me: 0.5, partner: 0.5 };
        } else {
          inputState.customSplit = null;
        }
        removeEl('fin-split-modal');
        var btn = document.getElementById('fin-split-btn');
        if (btn) btn.textContent = getSplitLabel(inputState.splitMode) + ' ▾';
      }
    });
  }

  // ==========================================
  //  AA 结算
  // ==========================================

  /**
   * 核心结算计算函数
   * @param {string} yearMonth 'YYYY-MM'
   * @returns {Object} { items[], myShould, partnerShould, myPaid, partnerPaid, jointPaid, owedAmount, owedDirection }
   */
  function calculateSettlement(yearMonth) {
    var txs = HeJuStorage.listTransactions({ yearMonth: yearMonth });
    var expTxs = txs.filter(function (t) { return t.type === 'expense'; });

    var myShould = 0, partnerShould = 0;
    var myPaid = 0, partnerPaid = 0, jointPaid = 0;
    var items = [];

    for (var i = 0; i < expTxs.length; i++) {
      var tx = expTxs[i];
      var split = tx.splitMode || 'AA';
      var amt = tx.amount;
      var mySplit = 0, partnerSplit = 0;

      // 计算每人应分
      if (split === 'AA') {
        mySplit = amt / 2;
        partnerSplit = amt / 2;
      } else if (split === 'me_only') {
        mySplit = amt;
        partnerSplit = 0;
      } else if (split === 'partner_only') {
        mySplit = 0;
        partnerSplit = amt;
      } else if (split === 'custom' && tx.customSplit) {
        mySplit = amt * (tx.customSplit.me || 0.5);
        partnerSplit = amt * (tx.customSplit.partner || 0.5);
      } else {
        mySplit = amt / 2;
        partnerSplit = amt / 2;
      }

      // 精确到分
      mySplit = Math.round(mySplit * 100) / 100;
      partnerSplit = Math.round(partnerSplit * 100) / 100;

      myShould += mySplit;
      partnerShould += partnerSplit;

      // 实付
      if (tx.payer === 'me') {
        myPaid += amt;
      } else if (tx.payer === 'partner') {
        partnerPaid += amt;
      } else {
        jointPaid += amt;
      }

      items.push({
        tx: tx,
        mySplit: mySplit,
        partnerSplit: partnerSplit
      });
    }

    // 应补 = 我实付 - 我应分（正数=TA 欠我）
    var owedAmount = Math.round((myPaid - myShould) * 100) / 100;
    var owedDirection = owedAmount > 0 ? 'partner_owes_me' : (owedAmount < 0 ? 'me_owes_partner' : 'even');

    // Debug 输出
    console.log('[HeJu 结算] ' + yearMonth + ':', {
      '我应分': myShould.toFixed(2),
      'TA应分': partnerShould.toFixed(2),
      '我实付': myPaid.toFixed(2),
      'TA实付': partnerPaid.toFixed(2),
      '共同账户付': jointPaid.toFixed(2),
      '应补': owedAmount.toFixed(2),
      '方向': owedDirection
    });

    return {
      items: items,
      myShould: Math.round(myShould * 100) / 100,
      partnerShould: Math.round(partnerShould * 100) / 100,
      myPaid: Math.round(myPaid * 100) / 100,
      partnerPaid: Math.round(partnerPaid * 100) / 100,
      jointPaid: Math.round(jointPaid * 100) / 100,
      owedAmount: Math.abs(owedAmount),
      owedDirection: owedDirection
    };
  }

  /**
   * 显示结算页
   */
  function showSettlement() {
    currentView = 'settle';
    var section = document.getElementById('finance-section');
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';

    var calc = calculateSettlement(viewYearMonth);
    var settlement = HeJuStorage.getSettlementForMonth(viewYearMonth);

    var html = '';

    // 顶部返回
    html += '<div class="fin-input-header">' +
      '<button class="fin-input-back" id="fin-settle-back">← 返回</button>' +
      '<span class="fin-input-title">' + formatYM(viewYearMonth) + ' 结算</span>' +
      '<span></span></div>';

    // 已结算提示
    if (settlement) {
      var fromName = settlement.fromPerson === 'me' ? u1 : u2;
      var toName = settlement.toPerson === 'me' ? u1 : u2;
      html += '<div class="fin-settled-banner">✅ 已于 ' + settlement.settledAt.substring(0, 10) +
        ' 结算，' + fromName + ' 转账 ¥' + fmtMoney(settlement.amount) + ' 给 ' + toName + '</div>';
    }

    // 结算卡片
    var totalShared = calc.myShould + calc.partnerShould;
    html += '<div class="card fin-settle-card">' +
      '<div class="fin-settle-total">本月共同支出 <strong>¥' + fmtMoney(totalShared) + '</strong></div>' +
      '<div class="fin-settle-grid">' +
        '<div class="fin-settle-col">' +
          '<div class="fin-settle-col-title">' + esc(u1) + '</div>' +
          '<div class="fin-settle-row"><span class="fin-settle-label">应分</span><span>¥' + fmtMoney(calc.myShould) + '</span></div>' +
          '<div class="fin-settle-row"><span class="fin-settle-label">实付</span><span>¥' + fmtMoney(calc.myPaid) + '</span></div>' +
        '</div>' +
        '<div class="fin-settle-divider"></div>' +
        '<div class="fin-settle-col">' +
          '<div class="fin-settle-col-title">' + esc(u2) + '</div>' +
          '<div class="fin-settle-row"><span class="fin-settle-label">应分</span><span>¥' + fmtMoney(calc.partnerShould) + '</span></div>' +
          '<div class="fin-settle-row"><span class="fin-settle-label">实付</span><span>¥' + fmtMoney(calc.partnerPaid) + '</span></div>' +
        '</div>' +
      '</div>';

    if (calc.jointPaid > 0) {
      html += '<div class="fin-settle-joint">共同账户已付 ¥' + fmtMoney(calc.jointPaid) + '（未纳入 AA）</div>';
    }

    // 应补差额
    var resultClass, resultText;
    if (calc.owedDirection === 'even') {
      resultClass = '';
      resultText = '本月 AA 均衡，太默契了！';
    } else if (calc.owedDirection === 'partner_owes_me') {
      resultClass = 'income';
      resultText = esc(u2) + ' 该给 ' + esc(u1) + ' ¥' + fmtMoney(calc.owedAmount);
    } else {
      resultClass = 'expense';
      resultText = esc(u1) + ' 该给 ' + esc(u2) + ' ¥' + fmtMoney(calc.owedAmount);
    }
    html += '<div class="fin-settle-result ' + resultClass + '">' + resultText + '</div>';
    html += '</div>'; // .fin-settle-card

    // 明细列表
    if (calc.items.length > 0) {
      html += '<div class="card"><div class="card-title">共同支出明细（' + calc.items.length + ' 笔）</div>';
      for (var i = 0; i < calc.items.length; i++) {
        var item = calc.items[i];
        var tx = item.tx;
        var cat = getCat(tx.category, 'expense');
        var payerName = tx.payer === 'me' ? u1 : (tx.payer === 'partner' ? u2 : '共同');
        var splitLabel = getSplitLabel(tx.splitMode || 'AA');
        html += '<div class="fin-settle-item" data-id="' + tx.id + '">' +
          '<div class="fin-settle-item-left">' +
            '<span style="margin-right:6px">' + cat.icon + '</span>' +
            '<span>' + esc(tx.note || cat.name) + '</span>' +
          '</div>' +
          '<div class="fin-settle-item-right">' +
            '<span class="fin-settle-item-amt">¥' + fmtMoney(tx.amount) + '</span>' +
            '<span class="fin-settle-item-detail">' + payerName + '付 · ' + splitLabel + '</span>' +
            '<span class="fin-settle-item-split">' + esc(u1) + ' ' + fmtMoney(item.mySplit) + ' / ' + esc(u2) + ' ' + fmtMoney(item.partnerSplit) + '</span>' +
          '</div>' +
        '</div>';
      }
      html += '</div>';
    }

    // 结算按钮
    if (!settlement && calc.owedDirection !== 'even') {
      html += '<button class="btn btn-primary btn-block" id="fin-do-settle" style="margin-top:16px">标记为已结算</button>';
    }

    section.innerHTML = html;

    // 绑定事件
    document.getElementById('fin-settle-back').addEventListener('click', function () { showHome(); });

    // 结算按钮
    var doSettle = document.getElementById('fin-do-settle');
    if (doSettle) {
      doSettle.addEventListener('click', function () {
        var settlements = HeJuStorage.getSettlements();
        var fromPerson = calc.owedDirection === 'partner_owes_me' ? 'partner' : 'me';
        var toPerson = calc.owedDirection === 'partner_owes_me' ? 'me' : 'partner';
        settlements.push({
          id: Date.now().toString(),
          month: viewYearMonth,
          fromPerson: fromPerson,
          toPerson: toPerson,
          amount: calc.owedAmount,
          settledAt: new Date().toISOString(),
          note: ''
        });
        HeJuStorage.setSettlements(settlements);
        HeJuStorage.markMonthSettled(viewYearMonth);
        showSettlement(); // 刷新
      });
    }

    // 点击明细项修改分账方式（仅未结算时可改）
    if (!settlement) {
      var settleItems = section.querySelectorAll('.fin-settle-item');
      for (var si = 0; si < settleItems.length; si++) {
        settleItems[si].addEventListener('click', function () {
          var txId = this.getAttribute('data-id');
          showSettleItemSplitPicker(txId);
        });
      }
    }
  }

  /**
   * 结算明细中修改单笔分账方式
   */
  function showSettleItemSplitPicker(txId) {
    var txs = HeJuStorage.listTransactions();
    var tx = null;
    for (var i = 0; i < txs.length; i++) {
      if (txs[i].id === txId) { tx = txs[i]; break; }
    }
    if (!tx) return;

    var curSplit = tx.splitMode || 'AA';
    var html = '<div class="modal-overlay show" id="fin-settle-split-modal">' +
      '<div class="modal" style="max-width:320px">' +
      '<div class="modal-header"><span class="modal-title">修改分摊方式</span>' +
      '<button class="modal-close" id="fin-settle-split-close">✕</button></div>';
    for (var j = 0; j < SPLIT_MODES.length; j++) {
      var m = SPLIT_MODES[j];
      var sel = m.id === curSplit ? ' active' : '';
      html += '<div class="fin-split-option' + sel + '" data-split="' + m.id + '">' + m.name + '</div>';
    }
    html += '</div></div>';

    removeEl('fin-settle-split-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    document.getElementById('fin-settle-split-close').addEventListener('click', function () { removeEl('fin-settle-split-modal'); });
    document.getElementById('fin-settle-split-modal').addEventListener('click', function (e) {
      if (e.target === this) { removeEl('fin-settle-split-modal'); return; }
      var opt = e.target.closest('.fin-split-option');
      if (opt) {
        var newSplit = opt.getAttribute('data-split');
        var patch = { splitMode: newSplit };
        if (newSplit === 'custom') {
          patch.customSplit = { me: 0.5, partner: 0.5 };
        } else {
          patch.customSplit = null;
        }
        HeJuStorage.updateTransaction(txId, patch);
        removeEl('fin-settle-split-modal');
        showSettlement(); // 刷新——金额实时重算
      }
    });
  }

  // ==========================================
  //  预算系统
  // ==========================================

  function showBudgetModal() {
    var budgets = HeJuStorage.getBudgets();
    var budget = budgets[viewYearMonth] || { total: 0, byCategory: {} };

    // 继承上月
    if (!budget.total) {
      var prevBudget = budgets[getPrevMonth(viewYearMonth)];
      if (prevBudget && prevBudget.total > 0) budget = JSON.parse(JSON.stringify(prevBudget));
    }

    var html = '<div class="modal-overlay show" id="fin-budget-modal">' +
      '<div class="modal">' +
      '<div class="modal-header"><span class="modal-title">设置 ' + formatYM(viewYearMonth) + ' 预算</span>' +
      '<button class="modal-close" id="fin-budget-close">✕</button></div>' +
      '<div class="form-group">' +
        '<label class="form-label">月总预算（元）</label>' +
        '<input type="number" class="form-input" id="fin-budget-total" value="' + (budget.total || '') + '" placeholder="8000">' +
      '</div>' +
      '<div class="fin-budget-cats-title">分类预算（可选，点击展开）</div>' +
      '<div class="fin-budget-cats" id="fin-budget-cats">';

    for (var i = 0; i < EXPENSE_CATS.length; i++) {
      var c = EXPENSE_CATS[i];
      var val = budget.byCategory[c.name] || '';
      html += '<div class="fin-budget-cat-row">' +
        '<span class="fin-budget-cat-label">' + c.icon + ' ' + c.name + '</span>' +
        '<input type="number" class="form-input fin-budget-cat-input" data-cat="' + c.name + '" value="' + val + '" placeholder="不限">' +
      '</div>';
    }

    html += '</div>' +
      '<button class="btn btn-primary btn-block" id="fin-budget-save" style="margin-top:12px">保存</button>' +
      '</div></div>';

    removeEl('fin-budget-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    document.getElementById('fin-budget-close').addEventListener('click', function () { removeEl('fin-budget-modal'); });
    document.getElementById('fin-budget-modal').addEventListener('click', function (e) {
      if (e.target === this) removeEl('fin-budget-modal');
    });

    document.getElementById('fin-budget-save').addEventListener('click', function () {
      var total = parseFloat(document.getElementById('fin-budget-total').value) || 0;
      var byCategory = {};
      var inputs = document.querySelectorAll('.fin-budget-cat-input');
      for (var j = 0; j < inputs.length; j++) {
        var v = parseFloat(inputs[j].value);
        if (v > 0) byCategory[inputs[j].getAttribute('data-cat')] = v;
      }
      var budgets2 = HeJuStorage.getBudgets();
      budgets2[viewYearMonth] = { total: total, byCategory: byCategory };
      HeJuStorage.setBudgets(budgets2);
      removeEl('fin-budget-modal');
      showHome();
    });
  }

  /**
   * 计算月内剩余天数
   */
  function getRemainingDays(ym) {
    var parts = ym.split('-');
    var y = parseInt(parts[0]), m = parseInt(parts[1]);
    var now = new Date();
    var lastDay = new Date(y, m, 0).getDate();
    // 如果不是当前月份，返回 0
    if (now.getFullYear() !== y || (now.getMonth() + 1) !== m) return 0;
    return Math.max(0, lastDay - now.getDate());
  }

  // ==========================================
  //  月度复盘
  // ==========================================

  /**
   * 获取某月的汇总数据
   */
  function getMonthSummary(ym) {
    var txs = HeJuStorage.listTransactions({ yearMonth: ym });
    var totalExp = 0, totalInc = 0, catMap = {}, maxTx = null, catCount = {};
    var myPaid = 0, partnerPaid = 0;

    for (var i = 0; i < txs.length; i++) {
      var tx = txs[i];
      if (tx.type === 'expense') {
        totalExp += tx.amount;
        var catName = getCat(tx.category, 'expense').name;
        catMap[catName] = (catMap[catName] || 0) + tx.amount;
        catCount[catName] = (catCount[catName] || 0) + 1;
        if (!maxTx || tx.amount > maxTx.amount) maxTx = tx;
        if (tx.payer === 'me') myPaid += tx.amount;
        else if (tx.payer === 'partner') partnerPaid += tx.amount;
        else { myPaid += tx.amount / 2; partnerPaid += tx.amount / 2; }
      } else {
        totalInc += tx.amount;
      }
    }

    var catEntries = [];
    for (var k in catMap) {
      if (catMap.hasOwnProperty(k)) catEntries.push({ name: k, amount: catMap[k], count: catCount[k] || 0 });
    }
    catEntries.sort(function (a, b) { return b.amount - a.amount; });

    var freqEntries = catEntries.slice().sort(function (a, b) { return b.count - a.count; });

    return {
      totalExp: totalExp, totalInc: totalInc,
      balance: totalInc - totalExp,
      savingsRate: totalInc > 0 ? ((totalInc - totalExp) / totalInc * 100) : 0,
      catEntries: catEntries,
      maxTx: maxTx,
      mostFrequent: freqEntries[0] || null,
      myPaid: myPaid, partnerPaid: partnerPaid,
      txCount: txs.length
    };
  }

  function showReview() {
    currentView = 'review';
    var section = document.getElementById('finance-section');
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';

    var cur = getMonthSummary(viewYearMonth);
    var prevYM = getPrevMonth(viewYearMonth);
    var prev = getMonthSummary(prevYM);

    var html = '<div class="fin-input-header">' +
      '<button class="fin-input-back" id="fin-review-back">← 返回</button>' +
      '<span class="fin-input-title">' + formatYM(viewYearMonth) + ' 复盘</span><span></span></div>';

    // 1. 总览
    var sr = cur.savingsRate;
    html += '<div class="card fin-review-card">' +
      '<div class="fin-review-title">📋 本月总览</div>' +
      '<div class="fin-review-grid4">' +
        '<div><div class="fin-review-num expense">¥' + fmtMoney(cur.totalExp) + '</div><div class="fin-review-lbl">支出</div></div>' +
        '<div><div class="fin-review-num income">¥' + fmtMoney(cur.totalInc) + '</div><div class="fin-review-lbl">收入</div></div>' +
        '<div><div class="fin-review-num">' + (cur.balance >= 0 ? '+' : '') + '¥' + fmtMoney(cur.balance) + '</div><div class="fin-review-lbl">结余</div></div>' +
        '<div><div class="fin-review-num">' + (sr > 0 ? sr.toFixed(0) + '%' : '--') + '</div><div class="fin-review-lbl">储蓄率</div></div>' +
      '</div></div>';

    // 2. 支出 TOP3
    if (cur.catEntries.length > 0) {
      html += '<div class="card fin-review-card"><div class="fin-review-title">🏆 支出 TOP3</div>';
      var top3 = cur.catEntries.slice(0, 3);
      for (var t = 0; t < top3.length; t++) {
        var pct = cur.totalExp > 0 ? (top3[t].amount / cur.totalExp * 100).toFixed(0) : 0;
        html += '<div class="fin-review-rank">' +
          '<span class="fin-review-rank-n">' + (t + 1) + '</span>' +
          '<span class="fin-review-rank-name">' + top3[t].name + '</span>' +
          '<span class="fin-review-rank-bar"><span style="width:' + pct + '%"></span></span>' +
          '<span class="fin-review-rank-amt">¥' + fmtMoney(top3[t].amount) + '</span>' +
        '</div>';
      }
      html += '</div>';
    }

    // 3. 同比上月
    if (prev.totalExp > 0 || cur.totalExp > 0) {
      html += '<div class="card fin-review-card"><div class="fin-review-title">📊 与上月对比</div>';
      var prevCatMap = {};
      for (var pe = 0; pe < prev.catEntries.length; pe++) prevCatMap[prev.catEntries[pe].name] = prev.catEntries[pe].amount;
      var diffs = [];
      var allCatNames = {};
      for (var c1 = 0; c1 < cur.catEntries.length; c1++) allCatNames[cur.catEntries[c1].name] = true;
      for (var c2 = 0; c2 < prev.catEntries.length; c2++) allCatNames[prev.catEntries[c2].name] = true;
      for (var cn in allCatNames) {
        if (!allCatNames.hasOwnProperty(cn)) continue;
        var curAmt = 0, prevAmt = prevCatMap[cn] || 0;
        for (var cc = 0; cc < cur.catEntries.length; cc++) {
          if (cur.catEntries[cc].name === cn) { curAmt = cur.catEntries[cc].amount; break; }
        }
        diffs.push({ name: cn, diff: curAmt - prevAmt });
      }
      diffs.sort(function (a, b) { return b.diff - a.diff; });

      if (diffs.length > 0 && diffs[0].diff > 0) {
        html += '<div class="fin-review-cmp-row"><span class="fin-review-cmp-up">↑</span> ' +
          diffs[0].name + ' 比上月多了 ¥' + fmtMoney(diffs[0].diff) + '</div>';
      }
      var last = diffs[diffs.length - 1];
      if (last && last.diff < 0) {
        html += '<div class="fin-review-cmp-row"><span class="fin-review-cmp-down">↓</span> ' +
          last.name + ' 比上月少了 ¥' + fmtMoney(Math.abs(last.diff)) + '</div>';
      }
      var totalDiff = cur.totalExp - prev.totalExp;
      html += '<div class="fin-review-cmp-summary">总支出' +
        (totalDiff > 0 ? '增加了 ¥' + fmtMoney(totalDiff) : (totalDiff < 0 ? '减少了 ¥' + fmtMoney(Math.abs(totalDiff)) : '持平')) +
        '</div></div>';
    }

    // 4. 最大单笔 + 最频繁
    html += '<div class="card fin-review-card"><div class="fin-review-title">🔍 亮点</div>';
    if (cur.maxTx) {
      var maxCat = getCat(cur.maxTx.category, 'expense');
      html += '<div class="fin-review-highlight">最大一笔：' + maxCat.icon + ' ' +
        esc(cur.maxTx.note || maxCat.name) + ' ¥' + fmtMoney(cur.maxTx.amount) + '</div>';
    }
    if (cur.mostFrequent) {
      html += '<div class="fin-review-highlight">最频繁：' + cur.mostFrequent.name + '（' + cur.mostFrequent.count + ' 笔）</div>';
    }
    html += '</div>';

    // 5. 双人贡献
    html += '<div class="card fin-review-card"><div class="fin-review-title">👫 我们的贡献</div>' +
      '<div class="fin-review-duo">' +
        '<div class="fin-review-duo-person"><div class="fin-review-duo-name">' + esc(u1) + '</div><div class="fin-review-duo-amt">¥' + fmtMoney(cur.myPaid) + '</div></div>' +
        '<div class="fin-review-duo-vs">🤝</div>' +
        '<div class="fin-review-duo-person"><div class="fin-review-duo-name">' + esc(u2) + '</div><div class="fin-review-duo-amt">¥' + fmtMoney(cur.partnerPaid) + '</div></div>' +
      '</div></div>';

    // 6. 关怀提示
    var insights = [];
    var m1 = getPrevMonth(viewYearMonth), m2 = getPrevMonth(m1);
    var s1 = getMonthSummary(m1), s2 = getMonthSummary(m2);
    for (var ci = 0; ci < cur.catEntries.length; ci++) {
      var catN = cur.catEntries[ci].name, catAmt = cur.catEntries[ci].amount;
      if (catAmt < 1000) continue;
      var s1Amt = 0, s2Amt = 0;
      for (var si1 = 0; si1 < s1.catEntries.length; si1++) { if (s1.catEntries[si1].name === catN) s1Amt = s1.catEntries[si1].amount; }
      for (var si2 = 0; si2 < s2.catEntries.length; si2++) { if (s2.catEntries[si2].name === catN) s2Amt = s2.catEntries[si2].amount; }
      if (s1Amt >= catAmt * 0.8 && s2Amt >= catAmt * 0.8) {
        insights.push('最近三个月' + catN + '都在 ¥' + fmtMoney(Math.min(catAmt, s1Amt, s2Amt)) + '+，要不要一起看看消费习惯？');
      }
    }
    if (cur.balance > 100) {
      var isHigh = true;
      var hym = viewYearMonth;
      for (var mh = 0; mh < 5; mh++) { hym = getPrevMonth(hym); if (getMonthSummary(hym).balance >= cur.balance) { isHigh = false; break; } }
      if (isHigh) insights.push('这个月存下了 ¥' + fmtMoney(cur.balance) + '，近半年新高 🎉');
    }
    if (insights.length > 0) {
      html += '<div class="card fin-review-card"><div class="fin-review-title">💡 一起看见</div>';
      for (var ins = 0; ins < insights.length; ins++) html += '<div class="fin-review-insight">' + insights[ins] + '</div>';
      html += '</div>';
    }

    section.innerHTML = html;
    document.getElementById('fin-review-back').addEventListener('click', function () { showHome(); });
  }

  // ==========================================
  //  趋势图（纯 SVG）
  // ==========================================

  function showTrend() {
    currentView = 'trend';
    var section = document.getElementById('finance-section');

    var months = [];
    var ym = viewYearMonth;
    for (var i = 0; i < 6; i++) { months.unshift(ym); ym = getPrevMonth(ym); }
    var data = [];
    for (var m = 0; m < months.length; m++) data.push(getMonthSummary(months[m]));

    var html = '<div class="fin-input-header">' +
      '<button class="fin-input-back" id="fin-trend-back">← 返回</button>' +
      '<span class="fin-input-title">趋势分析</span><span></span></div>';

    html += '<div class="card"><div class="card-title">收入 vs 支出（近 6 月）</div>' + renderLineChart(months, data) + '</div>';
    html += '<div class="card"><div class="card-title">每月支出构成</div>' + renderStackedBars(months, data) + '</div>';

    section.innerHTML = html;
    document.getElementById('fin-trend-back').addEventListener('click', function () { showHome(); });
  }

  /**
   * 纯 SVG 双折线图
   */
  function renderLineChart(months, data) {
    var W = 340, H = 160, PL = 45, PR = 10, PT = 10, PB = 28;
    var cw = W - PL - PR, ch = H - PT - PB;
    var maxVal = 1;
    for (var i = 0; i < data.length; i++) {
      if (data[i].totalExp > maxVal) maxVal = data[i].totalExp;
      if (data[i].totalInc > maxVal) maxVal = data[i].totalInc;
    }
    maxVal = Math.ceil(maxVal / 1000) * 1000 || 1000;
    var stepX = data.length > 1 ? cw / (data.length - 1) : cw;
    function px(idx) { return PL + idx * stepX; }
    function py(val) { return PT + ch - (val / maxVal * ch); }

    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="fin-chart-svg">';
    for (var g = 0; g <= 4; g++) {
      var gy = PT + ch * g / 4, gv = maxVal * (4 - g) / 4;
      svg += '<line x1="' + PL + '" y1="' + gy + '" x2="' + (W - PR) + '" y2="' + gy + '" stroke="#eee" stroke-width="1"/>';
      svg += '<text x="' + (PL - 4) + '" y="' + (gy + 4) + '" text-anchor="end" fill="#999" font-size="9">' + (gv >= 1000 ? (gv / 1000).toFixed(0) + 'k' : gv) + '</text>';
    }
    var expPts = '', incPts = '';
    for (var j = 0; j < data.length; j++) {
      expPts += px(j) + ',' + py(data[j].totalExp) + ' ';
      incPts += px(j) + ',' + py(data[j].totalInc) + ' ';
    }
    svg += '<polyline points="' + expPts.trim() + '" fill="none" stroke="var(--expense-color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    svg += '<polyline points="' + incPts.trim() + '" fill="none" stroke="var(--income-color)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    for (var k = 0; k < data.length; k++) {
      var x = px(k);
      svg += '<circle cx="' + x + '" cy="' + py(data[k].totalExp) + '" r="3" fill="var(--expense-color)"/>';
      svg += '<circle cx="' + x + '" cy="' + py(data[k].totalInc) + '" r="3" fill="var(--income-color)"/>';
      svg += '<text x="' + x + '" y="' + (H - 4) + '" text-anchor="middle" fill="#999" font-size="10">' + parseInt(months[k].substring(5)) + '月</text>';
    }
    svg += '</svg>';
    svg += '<div class="fin-chart-legend"><span><span class="fin-cat-dot" style="background:var(--expense-color)"></span> 支出</span>' +
      '<span><span class="fin-cat-dot" style="background:var(--income-color)"></span> 收入</span></div>';
    return svg;
  }

  /**
   * 纯 CSS 分类堆叠柱状图
   */
  function renderStackedBars(months, data) {
    var allCats = {};
    for (var i = 0; i < data.length; i++) {
      for (var j = 0; j < data[i].catEntries.length; j++) {
        var cn = data[i].catEntries[j].name;
        allCats[cn] = (allCats[cn] || 0) + data[i].catEntries[j].amount;
      }
    }
    var sortedCats = [];
    for (var c in allCats) { if (allCats.hasOwnProperty(c)) sortedCats.push({ name: c, total: allCats[c] }); }
    sortedCats.sort(function (a, b) { return b.total - a.total; });
    var topCats = sortedCats.slice(0, 5).map(function (e) { return e.name; });

    function catColor(name) {
      for (var ci = 0; ci < EXPENSE_CATS.length; ci++) { if (EXPENSE_CATS[ci].name === name) return EXPENSE_CATS[ci].color; }
      return '#BDBDBD';
    }

    var maxExp = 1;
    for (var mi = 0; mi < data.length; mi++) { if (data[mi].totalExp > maxExp) maxExp = data[mi].totalExp; }

    var html = '<div class="fin-stacked-bars">';
    for (var bi = 0; bi < months.length; bi++) {
      var d = data[bi];
      var barH = d.totalExp > 0 ? (d.totalExp / maxExp * 100) : 0;
      html += '<div class="fin-stacked-col"><div class="fin-stacked-bar" style="height:' + barH + '%">';
      if (d.totalExp > 0) {
        var rest = d.totalExp;
        for (var tc = 0; tc < topCats.length; tc++) {
          var catAmt = 0;
          for (var ce = 0; ce < d.catEntries.length; ce++) { if (d.catEntries[ce].name === topCats[tc]) { catAmt = d.catEntries[ce].amount; break; } }
          if (catAmt > 0) {
            html += '<div class="fin-stacked-seg" style="height:' + (catAmt / d.totalExp * 100).toFixed(1) + '%;background:' + catColor(topCats[tc]) + '"></div>';
            rest -= catAmt;
          }
        }
        if (rest > 0) html += '<div class="fin-stacked-seg" style="height:' + (rest / d.totalExp * 100).toFixed(1) + '%;background:#BDBDBD"></div>';
      }
      html += '</div><div class="fin-stacked-label">' + parseInt(months[bi].substring(5)) + '月</div></div>';
    }
    html += '</div>';
    html += '<div class="fin-chart-legend" style="margin-top:8px">';
    for (var li = 0; li < topCats.length; li++) html += '<span><span class="fin-cat-dot" style="background:' + catColor(topCats[li]) + '"></span> ' + topCats[li] + '</span>';
    html += '</div>';
    return html;
  }

  // ==========================================
  //  辅助函数
  // ==========================================

  function getCat(id, type) {
    var list = type === 'income' ? INCOME_CATS : EXPENSE_CATS;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    // 回退：搜索所有
    var all = EXPENSE_CATS.concat(INCOME_CATS);
    for (var j = 0; j < all.length; j++) {
      if (all[j].id === id) return all[j];
    }
    return { id: id, name: '其他', icon: '📦', color: '#9E9E9E' };
  }

  function getAccountName(id) {
    for (var i = 0; i < ACCOUNTS.length; i++) {
      if (ACCOUNTS[i].id === id) return ACCOUNTS[i].name;
    }
    return '';
  }

  function getSplitLabel(mode) {
    for (var i = 0; i < SPLIT_MODES.length; i++) {
      if (SPLIT_MODES[i].id === mode) return SPLIT_MODES[i].name;
    }
    return 'AA 平分';
  }

  function getFrequentCategories(type, count) {
    var txs = HeJuStorage.listTransactions();
    var freq = {};
    for (var i = 0; i < txs.length; i++) {
      if (txs[i].type === type) {
        freq[txs[i].category] = (freq[txs[i].category] || 0) + 1;
      }
    }
    var cats = type === 'expense' ? EXPENSE_CATS : INCOME_CATS;
    var sorted = cats.slice().sort(function (a, b) {
      return (freq[b.id] || 0) - (freq[a.id] || 0);
    });
    return sorted.slice(0, count);
  }

  function getRecentNotes(count) {
    var txs = HeJuStorage.listTransactions();
    var seen = {};
    var notes = [];
    for (var i = 0; i < txs.length && notes.length < count; i++) {
      var n = txs[i].note;
      if (n && !seen[n]) { seen[n] = true; notes.push(n); }
    }
    return notes;
  }

  function getPrevMonth(ym) {
    var parts = ym.split('-');
    var y = parseInt(parts[0]), m = parseInt(parts[1]) - 1;
    if (m < 1) { m = 12; y--; }
    return y + '-' + padZero(m);
  }

  function getNextMonth(ym) {
    var parts = ym.split('-');
    var y = parseInt(parts[0]), m = parseInt(parts[1]) + 1;
    if (m > 12) { m = 1; y++; }
    return y + '-' + padZero(m);
  }

  function formatYM(ym) {
    var parts = ym.split('-');
    return parts[0] + '年' + parseInt(parts[1]) + '月';
  }

  function fmtMoney(n) { return Math.abs(n).toFixed(2); }
  function fmtDate(d) { return d.getFullYear() + '-' + padZero(d.getMonth() + 1) + '-' + padZero(d.getDate()); }
  function padZero(n) { return n < 10 ? '0' + n : '' + n; }
  function esc(str) {
    if (!str) return '';
    var d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }
  function removeEl(id) { var el = document.getElementById(id); if (el) el.remove(); }

  return { init: init };
})();
