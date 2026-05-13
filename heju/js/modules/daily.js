/**
 * HeJu - 每日一题模块
 * 功能：日期 hash 选题、双人答题、答前遮挡、揭晓、存回忆、历史记录
 */
var Daily = (function () {

  // 当前子 Tab: 'today' | 'history'
  var currentTab = 'today';

  /**
   * 初始化
   */
  function init() {
    renderPage();
    bindTabEvents();
  }

  /**
   * 渲染页面骨架
   */
  function renderPage() {
    var section = document.getElementById('daily-section');
    section.innerHTML = '' +
      '<div class="section-header">' +
        '<div class="section-title">每日一题</div>' +
        '<div class="section-subtitle">每天一个小问题，更懂彼此</div>' +
      '</div>' +
      // 子 Tab
      '<div class="tab-bar" id="daily-tabs">' +
        '<div class="tab-item active" data-tab="today">今日话题</div>' +
        '<div class="tab-item" data-tab="history">我们的回忆</div>' +
      '</div>' +
      // 内容区
      '<div id="daily-content"></div>';

    renderTabContent();
  }

  /**
   * 绑定 Tab 切换
   */
  function bindTabEvents() {
    document.getElementById('daily-tabs').addEventListener('click', function (e) {
      var tab = e.target.closest('.tab-item');
      if (!tab) return;
      currentTab = tab.getAttribute('data-tab');
      var items = this.querySelectorAll('.tab-item');
      for (var i = 0; i < items.length; i++) {
        items[i].classList.toggle('active', items[i] === tab);
      }
      renderTabContent();
    });
  }

  /**
   * 根据当前 Tab 渲染
   */
  function renderTabContent() {
    var container = document.getElementById('daily-content');
    if (!container) return;

    if (currentTab === 'today') {
      renderToday(container);
    } else {
      renderHistory(container);
    }
  }

  // ========== 选题逻辑 ==========

  /**
   * 用日期 hash 从题库选题（全国同一天同一题）
   * @param {string} dateStr - 'YYYY-MM-DD'
   * @returns {Object} 题目对象 { id, theme, question }
   */
  function getQuestionForDate(dateStr) {
    // 简单 hash：把日期字符串转成数字
    var hash = 0;
    for (var i = 0; i < dateStr.length; i++) {
      hash = ((hash << 5) - hash) + dateStr.charCodeAt(i);
      hash = hash & hash; // 转 32 位整数
    }
    var index = Math.abs(hash) % DAILY_QUESTIONS.length;
    return DAILY_QUESTIONS[index];
  }

  /**
   * 获取今天的日期字符串
   */
  function getTodayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + padZero(d.getMonth() + 1) + '-' + padZero(d.getDate());
  }

  // ========== 今日话题 ==========

  function renderToday(container) {
    var users = HeJuStorage.getUsers();
    var user1Name = users ? users.user1 : '我';
    var user2Name = users ? users.user2 : 'TA';

    var todayStr = getTodayStr();
    var question = getQuestionForDate(todayStr);
    var answers = HeJuStorage.getDailyAnswers();
    var todayAnswer = answers[todayStr] || null;

    var user1Answered = !!(todayAnswer && todayAnswer.user1);
    var user2Answered = !!(todayAnswer && todayAnswer.user2);
    var bothAnswered = user1Answered && user2Answered;
    var isSaved = todayAnswer && todayAnswer.saved;

    // 主题标签颜色
    var themeColors = {
      '童年': '#FF9800',
      '价值观': '#4A6FA5',
      '关系': '#E91E63',
      '未来规划': '#2196F3',
      '父母/原生家庭': '#795548'
    };
    var themeColor = themeColors[question.theme] || '#607D8B';

    var html = '';

    // 题目卡片
    html += '' +
      '<div class="daily-question-card">' +
        '<div class="daily-theme-tag" style="background:' + themeColor + '">' + question.theme + '</div>' +
        '<div class="daily-question-text">' + escapeHtml(question.question) + '</div>' +
        '<div class="daily-date">' + formatDisplayDate(todayStr) + ' · 第 ' + question.id + ' 题</div>' +
      '</div>';

    // 答题区
    html += '<div class="daily-answers-area">';

    // ---- 用户1（我）的答题 ----
    html += '<div class="daily-answer-block">';
    html += '<div class="daily-answer-name">' + escapeHtml(user1Name) + ' 的回答</div>';

    if (user1Answered && bothAnswered) {
      // 双方都答了，展示答案
      html += '<div class="daily-answer-revealed">' + escapeHtml(todayAnswer.user1) + '</div>';
    } else if (user1Answered) {
      // 我答了，对方没答，显示"已回答"
      html += '<div class="daily-answer-done">已回答，等 ' + escapeHtml(user2Name) + ' 答完揭晓 ✓</div>';
    } else {
      // 还没答
      html += '' +
        '<textarea class="daily-answer-input" id="daily-input-user1" placeholder="写下你的回答..." rows="3"></textarea>' +
        '<button class="btn btn-primary btn-block btn-sm" id="daily-submit-user1" style="margin-top:8px">提交我的回答</button>';
    }
    html += '</div>';

    // ---- 用户2（TA）的答题 ----
    html += '<div class="daily-answer-block">';
    html += '<div class="daily-answer-name">' + escapeHtml(user2Name) + ' 的回答</div>';

    if (user2Answered && bothAnswered) {
      // 双方都答了，展示答案
      html += '<div class="daily-answer-revealed">' + escapeHtml(todayAnswer.user2) + '</div>';
    } else if (user2Answered) {
      // TA 答了，我没答
      html += '<div class="daily-answer-done">已回答，等 ' + escapeHtml(user1Name) + ' 答完揭晓 ✓</div>';
    } else {
      // 还没答 — 两种情况：我答了（对方的输入框给 TA 用）/ 我也没答（灰色占位）
      if (user1Answered) {
        // 我已答，这里展示给 TA 输入
        html += '' +
          '<textarea class="daily-answer-input" id="daily-input-user2" placeholder="把手机递给 ' + escapeHtml(user2Name) + '，写下回答..." rows="3"></textarea>' +
          '<button class="btn btn-primary btn-block btn-sm" id="daily-submit-user2" style="margin-top:8px">提交 ' + escapeHtml(user2Name) + ' 的回答</button>';
      } else {
        // 双方都没答
        html += '<div class="daily-answer-waiting">' + escapeHtml(user2Name) + ' 还没回答～</div>';
      }
    }
    html += '</div>';

    html += '</div>'; // .daily-answers-area

    // 双方都答完 → 存回忆按钮
    if (bothAnswered) {
      html += '<div class="daily-reveal-section">';
      if (isSaved) {
        html += '<div class="daily-saved-tag">♥ 已存入回忆</div>';
      } else {
        html += '<button class="btn btn-outline daily-save-btn" id="daily-save-btn">♥ 这条要存进回忆</button>';
      }
      html += '</div>';
    }

    container.innerHTML = html;

    // 绑定提交事件
    bindTodayEvents(todayStr, question);
  }

  /**
   * 绑定今日话题的交互事件
   */
  function bindTodayEvents(todayStr, question) {
    // 用户1 提交
    var btn1 = document.getElementById('daily-submit-user1');
    if (btn1) {
      btn1.addEventListener('click', function () {
        var input = document.getElementById('daily-input-user1');
        var text = input.value.trim();
        if (!text) {
          input.style.borderColor = 'var(--danger)';
          input.focus();
          return;
        }
        submitAnswer(todayStr, question, 'user1', text);
      });
    }

    // 用户2 提交
    var btn2 = document.getElementById('daily-submit-user2');
    if (btn2) {
      btn2.addEventListener('click', function () {
        var input = document.getElementById('daily-input-user2');
        var text = input.value.trim();
        if (!text) {
          input.style.borderColor = 'var(--danger)';
          input.focus();
          return;
        }
        submitAnswer(todayStr, question, 'user2', text);
      });
    }

    // 存回忆按钮
    var saveBtn = document.getElementById('daily-save-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        var answers = HeJuStorage.getDailyAnswers();
        if (answers[todayStr]) {
          answers[todayStr].saved = true;
          HeJuStorage.setDailyAnswers(answers);
          renderTabContent();
        }
      });
    }
  }

  /**
   * 提交回答
   */
  function submitAnswer(todayStr, question, user, text) {
    var answers = HeJuStorage.getDailyAnswers();
    if (!answers[todayStr]) {
      answers[todayStr] = {
        questionId: question.id,
        user1: '',
        user2: '',
        saved: false
      };
    }
    answers[todayStr][user] = text;
    HeJuStorage.setDailyAnswers(answers);
    renderTabContent();
  }

  // ========== 历史回忆 ==========

  function renderHistory(container) {
    var users = HeJuStorage.getUsers();
    var user1Name = users ? users.user1 : '我';
    var user2Name = users ? users.user2 : 'TA';

    var answers = HeJuStorage.getDailyAnswers();

    // 筛选出双方都答过的，按日期倒序
    var entries = [];
    for (var dateStr in answers) {
      if (!answers.hasOwnProperty(dateStr)) continue;
      var a = answers[dateStr];
      if (a.user1 && a.user2) {
        entries.push({
          date: dateStr,
          questionId: a.questionId,
          user1: a.user1,
          user2: a.user2,
          saved: a.saved
        });
      }
    }

    entries.sort(function (a, b) {
      return b.date > a.date ? 1 : (b.date < a.date ? -1 : 0);
    });

    if (entries.length === 0) {
      container.innerHTML = '' +
        '<div class="empty-state">' +
          '<div class="empty-state-icon">💬</div>' +
          '<div class="empty-state-text">还没有回忆<br>每天答完题后就会出现在这里</div>' +
        '</div>';
      return;
    }

    // 统计
    var savedCount = 0;
    for (var s = 0; s < entries.length; s++) {
      if (entries[s].saved) savedCount++;
    }

    var html = '' +
      '<div class="daily-history-stats">' +
        '<span>共 ' + entries.length + ' 次对话</span>' +
        (savedCount > 0 ? '<span> · ♥ ' + savedCount + ' 条回忆</span>' : '') +
      '</div>';

    // 过滤 tab: 全部 / 仅回忆
    html += '' +
      '<div class="daily-history-filter" id="daily-history-filter">' +
        '<button class="daily-filter-btn active" data-filter="all">全部</button>' +
        '<button class="daily-filter-btn" data-filter="saved">♥ 仅回忆</button>' +
      '</div>';

    html += '<div id="daily-history-list">';
    html += renderHistoryList(entries, user1Name, user2Name, 'all');
    html += '</div>';

    container.innerHTML = html;

    // 过滤切换
    document.getElementById('daily-history-filter').addEventListener('click', function (e) {
      var btn = e.target.closest('.daily-filter-btn');
      if (!btn) return;
      var filter = btn.getAttribute('data-filter');
      var btns = this.querySelectorAll('.daily-filter-btn');
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
      btn.classList.add('active');

      var listContainer = document.getElementById('daily-history-list');
      listContainer.innerHTML = renderHistoryList(entries, user1Name, user2Name, filter);

      // 重新绑定存回忆按钮
      bindHistorySaveButtons();
    });

    // 绑定存回忆按钮
    bindHistorySaveButtons();
  }

  /**
   * 渲染历史列表 HTML
   */
  function renderHistoryList(entries, user1Name, user2Name, filter) {
    var themeColors = {
      '童年': '#FF9800',
      '价值观': '#4A6FA5',
      '关系': '#E91E63',
      '未来规划': '#2196F3',
      '父母/原生家庭': '#795548'
    };

    var html = '';
    var count = 0;

    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (filter === 'saved' && !entry.saved) continue;

      count++;
      var question = getQuestionById(entry.questionId);
      var theme = question ? question.theme : '其他';
      var questionText = question ? question.question : '（已删除的题目）';
      var themeColor = themeColors[theme] || '#607D8B';

      html += '' +
        '<div class="daily-history-item card">' +
          '<div class="daily-history-header">' +
            '<span class="daily-theme-tag-sm" style="background:' + themeColor + '">' + theme + '</span>' +
            '<span class="daily-history-date">' + formatDisplayDate(entry.date) + '</span>' +
            (entry.saved ? '<span class="daily-history-heart">♥</span>' : '') +
          '</div>' +
          '<div class="daily-history-question">' + escapeHtml(questionText) + '</div>' +
          '<div class="daily-history-answers">' +
            '<div class="daily-history-answer">' +
              '<div class="daily-history-answer-name">' + escapeHtml(user1Name) + '</div>' +
              '<div class="daily-history-answer-text">' + escapeHtml(entry.user1) + '</div>' +
            '</div>' +
            '<div class="daily-history-answer">' +
              '<div class="daily-history-answer-name">' + escapeHtml(user2Name) + '</div>' +
              '<div class="daily-history-answer-text">' + escapeHtml(entry.user2) + '</div>' +
            '</div>' +
          '</div>' +
          (!entry.saved ?
            '<button class="daily-history-save-btn" data-date="' + entry.date + '">♥ 存进回忆</button>' : '') +
        '</div>';
    }

    if (count === 0) {
      html = '<div class="empty-state" style="padding:20px 0"><div class="empty-state-text">暂无回忆记录</div></div>';
    }

    return html;
  }

  /**
   * 绑定历史记录中的"存进回忆"按钮
   */
  function bindHistorySaveButtons() {
    var btns = document.querySelectorAll('.daily-history-save-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        var dateStr = this.getAttribute('data-date');
        var answers = HeJuStorage.getDailyAnswers();
        if (answers[dateStr]) {
          answers[dateStr].saved = true;
          HeJuStorage.setDailyAnswers(answers);
          // 刷新
          this.outerHTML = '<span class="daily-history-heart" style="font-size:14px">♥ 已存入回忆</span>';
        }
      });
    }
  }

  // ========== 工具函数 ==========

  /**
   * 根据 ID 获取题目
   */
  function getQuestionById(id) {
    for (var i = 0; i < DAILY_QUESTIONS.length; i++) {
      if (DAILY_QUESTIONS[i].id === id) return DAILY_QUESTIONS[i];
    }
    return null;
  }

  /**
   * 格式化日期显示 '2026-05-13' → '5月13日'
   */
  function formatDisplayDate(dateStr) {
    var parts = dateStr.split('-');
    return parseInt(parts[1]) + '月' + parseInt(parts[2]) + '日';
  }

  function padZero(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  return {
    init: init
  };
})();
