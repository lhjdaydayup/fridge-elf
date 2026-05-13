/**
 * HeJu - LocalStorage 存储封装
 * 所有 key 自动加 'heju_' 前缀，值自动 JSON 序列化/反序列化
 */
var HeJuStorage = (function () {
  var PREFIX = 'heju_';

  /**
   * 通用读取
   * @param {string} key - 存储键名（不含前缀）
   * @returns {*} 解析后的值，不存在则返回 null
   */
  function get(key) {
    try {
      var raw = localStorage.getItem(PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.warn('HeJuStorage.get 解析失败:', key, e);
      return null;
    }
  }

  /**
   * 通用写入
   * @param {string} key - 存储键名（不含前缀）
   * @param {*} value - 要存储的值
   */
  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.error('HeJuStorage.set 写入失败:', key, e);
    }
  }

  /**
   * 删除指定 key
   * @param {string} key - 存储键名（不含前缀）
   */
  function remove(key) {
    localStorage.removeItem(PREFIX + key);
  }

  /**
   * 读取用户信息
   * @returns {{ user1: string, user2: string, startDate: string } | null}
   */
  function getUsers() {
    return get('users');
  }

  /**
   * 写入用户信息
   * @param {{ user1: string, user2: string, startDate: string }} data
   */
  function setUsers(data) {
    set('users', data);
  }

  /**
   * 读取记账记录（旧接口，保持兼容）
   * @returns {Array}
   */
  function getRecords() {
    return get('records') || [];
  }

  /**
   * 写入记账记录（旧接口，保持兼容）
   * @param {Array} records
   */
  function setRecords(records) {
    set('records', records);
  }

  // ========== 新版交易存储（v2）==========

  /**
   * 生成 UUID
   */
  function uuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  /**
   * 安全写入 — try/catch 包裹，失败回滚并返回 false
   */
  function safeSet(key, value, backup) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('HeJuStorage 写入失败，正在回滚:', key, e);
      // 回滚
      if (backup !== undefined) {
        try { localStorage.setItem(PREFIX + key, JSON.stringify(backup)); } catch (e2) { /* 无法恢复 */ }
      }
      return false;
    }
  }

  /**
   * 读取全部交易
   * @returns {Array}
   */
  function getTransactions() {
    return get('transactions') || [];
  }

  /**
   * 写入全部交易
   */
  function setTransactions(txs) {
    set('transactions', txs);
  }

  /**
   * 添加一笔交易
   * @param {Object} tx - 交易对象（不含 id/createdAt/updatedAt）
   * @returns {{ ok: boolean, tx: Object|null }}
   */
  function addTransaction(tx) {
    var backup = getTransactions();
    tx.id = uuid();
    tx.createdAt = Date.now();
    tx.updatedAt = Date.now();
    tx._deleted = false;
    var list = backup.slice();
    list.push(tx);
    var ok = safeSet('transactions', list, backup);
    return { ok: ok, tx: ok ? tx : null };
  }

  /**
   * 更新一笔交易
   * @param {string} id
   * @param {Object} patch - 要更新的字段
   * @returns {{ ok: boolean, oldTx: Object|null }}
   */
  function updateTransaction(id, patch) {
    var list = getTransactions();
    var backup = list.slice();
    var oldTx = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        oldTx = JSON.parse(JSON.stringify(list[i]));
        for (var k in patch) {
          if (patch.hasOwnProperty(k)) list[i][k] = patch[k];
        }
        list[i].updatedAt = Date.now();
        break;
      }
    }
    var ok = safeSet('transactions', list, backup);
    return { ok: ok, oldTx: oldTx };
  }

  /**
   * 软删除一笔交易（标记 _deleted，保留 30 天）
   * @param {string} id
   * @returns {{ ok: boolean, deletedTx: Object|null }}
   */
  function deleteTransaction(id) {
    var list = getTransactions();
    var backup = list.slice();
    var deletedTx = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        deletedTx = JSON.parse(JSON.stringify(list[i]));
        list[i]._deleted = true;
        list[i]._deletedAt = Date.now();
        list[i].updatedAt = Date.now();
        break;
      }
    }
    var ok = safeSet('transactions', list, backup);
    return { ok: ok, deletedTx: ok ? deletedTx : null };
  }

  /**
   * 恢复软删除的交易
   * @param {string} id
   * @returns {boolean}
   */
  function restoreTransaction(id) {
    var list = getTransactions();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i]._deleted = false;
        delete list[i]._deletedAt;
        list[i].updatedAt = Date.now();
        break;
      }
    }
    return safeSet('transactions', list);
  }

  /**
   * 查询交易列表（自动排除软删除 + 清理过期）
   * @param {Object} filters - { yearMonth: 'YYYY-MM', category, payer }
   * @returns {Array}
   */
  function listTransactions(filters) {
    var list = getTransactions();
    var now = Date.now();
    var thirtyDays = 30 * 24 * 60 * 60 * 1000;

    // 清理超过 30 天的软删除
    var cleaned = false;
    list = list.filter(function (tx) {
      if (tx._deleted && tx._deletedAt && (now - tx._deletedAt > thirtyDays)) {
        cleaned = true;
        return false;
      }
      return true;
    });
    if (cleaned) setTransactions(list);

    // 过滤掉软删除
    var result = list.filter(function (tx) { return !tx._deleted; });

    // 按筛选条件过滤
    if (filters) {
      if (filters.yearMonth) {
        result = result.filter(function (tx) {
          return tx.date && tx.date.substring(0, 7) === filters.yearMonth;
        });
      }
      if (filters.category) {
        result = result.filter(function (tx) { return tx.category === filters.category; });
      }
      if (filters.payer) {
        result = result.filter(function (tx) { return tx.payer === filters.payer; });
      }
    }

    // 按日期倒序，同日按创建时间倒序
    result.sort(function (a, b) {
      if (a.date !== b.date) return b.date > a.date ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return result;
  }

  /**
   * 读取记账设置
   */
  function getFinanceSettings() {
    return get('finance_settings') || {
      defaultSplit: 'AA',
      monthStartDay: 1,
      currency: 'CNY'
    };
  }

  /**
   * 写入记账设置
   */
  function setFinanceSettings(settings) {
    set('finance_settings', settings);
  }

  /**
   * 读取预算
   */
  function getBudgets() {
    return get('budgets') || {};
  }

  /**
   * 写入预算
   */
  function setBudgets(budgets) {
    set('budgets', budgets);
  }

  /**
   * 读取结算记录
   * @returns {Array}
   */
  function getSettlements() {
    return get('settlements') || [];
  }

  /**
   * 写入结算记录
   * @param {Array} settlements
   */
  function setSettlements(settlements) {
    set('settlements', settlements);
  }

  /**
   * 标记某月所有流水为已结算
   * @param {string} yearMonth 'YYYY-MM'
   */
  function markMonthSettled(yearMonth) {
    var list = getTransactions();
    var changed = false;
    for (var i = 0; i < list.length; i++) {
      if (!list[i]._deleted && list[i].date && list[i].date.substring(0, 7) === yearMonth) {
        if (!list[i].settled) {
          list[i].settled = true;
          changed = true;
        }
      }
    }
    if (changed) setTransactions(list);
  }

  /**
   * 获取某月的结算记录
   * @param {string} yearMonth
   * @returns {Object|null}
   */
  function getSettlementForMonth(yearMonth) {
    var list = getSettlements();
    for (var i = 0; i < list.length; i++) {
      if (list[i].month === yearMonth) return list[i];
    }
    return null;
  }

  /**
   * 读取日历事件
   * @returns {Array} 事件数组，不存在则返回空数组
   */
  function getEvents() {
    return get('events') || [];
  }

  /**
   * 写入日历事件
   * @param {Array} events - 事件数组
   */
  function setEvents(events) {
    set('events', events);
  }

  /**
   * 读取已关闭的提醒（当天有效）
   * @returns {Object} { 'eventId_date': true }
   */
  function getDismissedAlerts() {
    var data = get('dismissed_alerts');
    if (!data) return {};
    // 清理过期的（不是今天的）
    var today = new Date();
    var todayStr = today.getFullYear() + '-' +
      (today.getMonth() + 1 < 10 ? '0' : '') + (today.getMonth() + 1) + '-' +
      (today.getDate() < 10 ? '0' : '') + today.getDate();
    if (data._date !== todayStr) {
      // 不是今天的数据，清空
      return {};
    }
    return data;
  }

  /**
   * 写入已关闭的提醒
   * @param {Object} dismissed
   */
  function setDismissedAlerts(dismissed) {
    var today = new Date();
    var todayStr = today.getFullYear() + '-' +
      (today.getMonth() + 1 < 10 ? '0' : '') + (today.getMonth() + 1) + '-' +
      (today.getDate() < 10 ? '0' : '') + today.getDate();
    dismissed._date = todayStr;
    set('dismissed_alerts', dismissed);
  }

  /**
   * 读取每日一题回答记录
   * 结构：{ '2026-05-13': { questionId: 1, user1: '...', user2: '...', saved: false }, ... }
   * @returns {Object}
   */
  function getDailyAnswers() {
    return get('daily_answers') || {};
  }

  /**
   * 写入每日一题回答记录
   * @param {Object} answers
   */
  function setDailyAnswers(answers) {
    set('daily_answers', answers);
  }

  /**
   * 读取父母信息卡
   * 结构：{ 'user1_dad': {...}, 'user1_mom': {...}, 'user2_dad': {...}, 'user2_mom': {...} }
   * @returns {Object}
   */
  function getParents() {
    return get('parents') || {};
  }

  /**
   * 写入父母信息卡
   * @param {Object} parents
   */
  function setParents(parents) {
    set('parents', parents);
  }

  /**
   * 读取节日决策记录
   * 结构：[ { year: 2024, holiday: 'spring', choice: 'user1' }, ... ]
   * @returns {Array}
   */
  function getHolidayDecisions() {
    return get('holiday_decisions') || [];
  }

  /**
   * 写入节日决策记录
   * @param {Array} decisions
   */
  function setHolidayDecisions(decisions) {
    set('holiday_decisions', decisions);
  }

  /**
   * 读取就医档案
   * 结构：[ { id, parentKey, date, symptoms, hospital, doctor, conclusion, medication, note }, ... ]
   * @returns {Array}
   */
  function getMedicalRecords() {
    return get('medical_records') || [];
  }

  /**
   * 写入就医档案
   * @param {Array} records
   */
  function setMedicalRecords(records) {
    set('medical_records', records);
  }

  /**
   * 检查是否已完成初始化引导
   * @returns {boolean}
   */
  function isInitialized() {
    var users = getUsers();
    return !!(users && users.user1 && users.user2);
  }

  // 公开接口
  return {
    get: get,
    set: set,
    remove: remove,
    getUsers: getUsers,
    setUsers: setUsers,
    getRecords: getRecords,
    setRecords: setRecords,
    addTransaction: addTransaction,
    updateTransaction: updateTransaction,
    deleteTransaction: deleteTransaction,
    restoreTransaction: restoreTransaction,
    listTransactions: listTransactions,
    getFinanceSettings: getFinanceSettings,
    setFinanceSettings: setFinanceSettings,
    getBudgets: getBudgets,
    setBudgets: setBudgets,
    getSettlements: getSettlements,
    setSettlements: setSettlements,
    markMonthSettled: markMonthSettled,
    getSettlementForMonth: getSettlementForMonth,
    getEvents: getEvents,
    setEvents: setEvents,
    getDismissedAlerts: getDismissedAlerts,
    setDismissedAlerts: setDismissedAlerts,
    getDailyAnswers: getDailyAnswers,
    setDailyAnswers: setDailyAnswers,
    getParents: getParents,
    setParents: setParents,
    getHolidayDecisions: getHolidayDecisions,
    setHolidayDecisions: setHolidayDecisions,
    getMedicalRecords: getMedicalRecords,
    setMedicalRecords: setMedicalRecords,
    isInitialized: isInitialized
  };
})();
