/**
 * HeJu - 共享日历模块
 * 功能：月视图日历、日程 CRUD、重复日程（年/月）、提醒横幅、父母生日预警
 */
var Calendar = (function () {

  // 日程类型预置配置
  var EVENT_TYPES = [
    { id: 'birthday',    name: '生日',   icon: '🎂', repeat: 'yearly' },
    { id: 'anniversary', name: '纪念日', icon: '💑', repeat: 'yearly' },
    { id: 'bill',        name: '缴费',   icon: '💵', repeat: 'monthly' },
    { id: 'family',      name: '家庭',   icon: '👨‍👩‍👧', repeat: 'none' },
    { id: 'medical',     name: '医疗',   icon: '🏥', repeat: 'none' },
    { id: 'travel',      name: '旅行',   icon: '✈️', repeat: 'none' },
    { id: 'other',       name: '其他',   icon: '📌', repeat: 'none' }
  ];

  // 提醒选项
  var REMIND_OPTIONS = [
    { id: 'none',   name: '不提醒' },
    { id: 'same',   name: '当日提醒' },
    { id: '1day',   name: '提前 1 天' },
    { id: '3day',   name: '提前 3 天' },
    { id: '1week',  name: '提前 1 周' }
  ];

  // 关联人选项
  var PERSON_OPTIONS = [
    { id: 'user1',       name: '我' },
    { id: 'user2',       name: 'TA' },
    { id: 'both',        name: '共同' },
    { id: 'user1_parents', name: '我父母' },
    { id: 'user2_parents', name: 'TA父母' }
  ];

  // 当前显示的月份
  var viewYear, viewMonth;

  // 当前编辑的事件 ID
  var editingEventId = null;

  /**
   * 初始化日历模块
   */
  function init() {
    var now = new Date();
    viewYear = now.getFullYear();
    viewMonth = now.getMonth(); // 0-indexed

    renderCalendarPage();
    bindEvents();
  }

  /**
   * 渲染日历页面骨架
   */
  function renderCalendarPage() {
    var section = document.getElementById('calendar-section');
    section.innerHTML = '' +
      '<div class="section-header">' +
        '<div class="section-title">共享日历</div>' +
      '</div>' +
      // 月份切换
      '<div class="month-filter">' +
        '<button class="month-filter-btn" id="cal-month-prev">◀</button>' +
        '<span class="month-filter-label" id="cal-month-label"></span>' +
        '<button class="month-filter-btn" id="cal-month-next">▶</button>' +
      '</div>' +
      // 日历网格容器
      '<div id="cal-grid-container"></div>' +
      // 近期日程列表
      '<div id="cal-upcoming"></div>';

    updateMonthLabel();
    renderCalendarGrid();
    renderUpcoming();
  }

  /**
   * 绑定事件
   */
  function bindEvents() {
    document.getElementById('cal-month-prev').addEventListener('click', function () {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      updateMonthLabel();
      renderCalendarGrid();
    });

    document.getElementById('cal-month-next').addEventListener('click', function () {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      updateMonthLabel();
      renderCalendarGrid();
    });
  }

  /**
   * 更新月份标签
   */
  function updateMonthLabel() {
    var el = document.getElementById('cal-month-label');
    if (el) el.textContent = viewYear + '年' + padZero(viewMonth + 1) + '月';
  }

  // ========== 日历网格 ==========

  /**
   * 渲染月视图日历网格
   */
  function renderCalendarGrid() {
    var container = document.getElementById('cal-grid-container');
    if (!container) return;

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    // 本月第一天
    var firstDay = new Date(viewYear, viewMonth, 1);
    var startWeekday = firstDay.getDay(); // 0=日 ~ 6=六

    // 本月天数
    var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    // 获取本月所有日程（含重复展开）
    var monthEvents = getEventsForMonth(viewYear, viewMonth);

    // 按日分组：{ '2026-05-13': [event, event, ...] }
    var eventsByDate = {};
    for (var i = 0; i < monthEvents.length; i++) {
      var dateStr = monthEvents[i]._displayDate;
      if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
      eventsByDate[dateStr].push(monthEvents[i]);
    }

    var html = '<div class="cal-grid card">';

    // 星期表头
    var weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    html += '<div class="cal-weekdays">';
    for (var w = 0; w < 7; w++) {
      var weekendClass = (w === 0 || w === 6) ? ' cal-weekend' : '';
      html += '<div class="cal-weekday' + weekendClass + '">' + weekdays[w] + '</div>';
    }
    html += '</div>';

    // 日期格子
    html += '<div class="cal-days">';

    // 前面的空格
    for (var s = 0; s < startWeekday; s++) {
      html += '<div class="cal-day cal-day-empty"></div>';
    }

    // 每天
    for (var d = 1; d <= daysInMonth; d++) {
      var dateKey = viewYear + '-' + padZero(viewMonth + 1) + '-' + padZero(d);
      var cellDate = new Date(viewYear, viewMonth, d);
      cellDate.setHours(0, 0, 0, 0);

      var isToday = cellDate.getTime() === today.getTime();
      var dayEvents = eventsByDate[dateKey] || [];
      var hasEvents = dayEvents.length > 0;

      var classes = 'cal-day';
      if (isToday) classes += ' cal-day-today';

      html += '<div class="' + classes + '" data-date="' + dateKey + '">';
      html += '<span class="cal-day-number">' + d + '</span>';

      // 事件圆点（最多显示 3 个）
      if (hasEvents) {
        html += '<div class="cal-day-dots">';
        var dotCount = Math.min(dayEvents.length, 3);
        for (var di = 0; di < dotCount; di++) {
          var typeInfo = getTypeById(dayEvents[di].type);
          html += '<span class="cal-day-dot" style="background:' + getTypeColor(typeInfo.id) + '"></span>';
        }
        html += '</div>';
      }

      html += '</div>';
    }

    html += '</div></div>';
    container.innerHTML = html;

    // 绑定日期点击
    var dayCells = container.querySelectorAll('.cal-day:not(.cal-day-empty)');
    for (var c = 0; c < dayCells.length; c++) {
      dayCells[c].addEventListener('click', function () {
        var date = this.getAttribute('data-date');
        showDayDetail(date);
      });
    }
  }

  /**
   * 点击日期 → 显示当日日程 + 添加按钮
   */
  function showDayDetail(dateStr) {
    var monthEvents = getEventsForMonth(viewYear, viewMonth);
    var dayEvents = [];
    for (var i = 0; i < monthEvents.length; i++) {
      if (monthEvents[i]._displayDate === dateStr) {
        dayEvents.push(monthEvents[i]);
      }
    }

    var parts = dateStr.split('-');
    var displayDate = parseInt(parts[1]) + '月' + parseInt(parts[2]) + '日';

    var html = '' +
      '<div class="modal-overlay show" id="cal-day-modal">' +
        '<div class="modal">' +
          '<div class="modal-header">' +
            '<span class="modal-title">' + displayDate + ' 日程</span>' +
            '<button class="modal-close" id="cal-day-close">✕</button>' +
          '</div>';

    if (dayEvents.length === 0) {
      html += '<div class="empty-state" style="padding:20px 0"><div class="empty-state-text">这天还没有日程</div></div>';
    } else {
      html += '<div class="cal-event-list">';
      for (var j = 0; j < dayEvents.length; j++) {
        var ev = dayEvents[j];
        var typeInfo = getTypeById(ev.type);
        var personLabel = getPersonLabel(ev.person);
        html += '' +
          '<div class="cal-event-item" data-id="' + ev.id + '">' +
            '<div class="cal-event-icon" style="background:' + getTypeColor(ev.type) + '20; color:' + getTypeColor(ev.type) + '">' + typeInfo.icon + '</div>' +
            '<div class="cal-event-info">' +
              '<div class="cal-event-title">' + escapeHtml(ev.title) + '</div>' +
              '<div class="cal-event-meta">' +
                (ev.time ? '<span>' + ev.time + '</span>' : '') +
                '<span class="record-payer-tag">' + personLabel + '</span>' +
                (ev._isRepeat ? '<span class="cal-repeat-tag">重复</span>' : '') +
              '</div>' +
            '</div>' +
            '<button class="cal-event-delete-btn" data-id="' + ev.id + '" title="删除">✕</button>' +
          '</div>';
      }
      html += '</div>';
    }

    html += '' +
          '<button class="btn btn-primary btn-block" id="cal-add-from-day" style="margin-top:12px">+ 添加日程</button>' +
        '</div>' +
      '</div>';

    // 移除已有 modal
    var existing = document.getElementById('cal-day-modal');
    if (existing) existing.remove();

    document.body.insertAdjacentHTML('beforeend', html);

    // 关闭
    document.getElementById('cal-day-close').addEventListener('click', function () {
      document.getElementById('cal-day-modal').remove();
    });
    document.getElementById('cal-day-modal').addEventListener('click', function (e) {
      if (e.target === this) this.remove();
    });

    // 添加日程
    document.getElementById('cal-add-from-day').addEventListener('click', function () {
      document.getElementById('cal-day-modal').remove();
      editingEventId = null;
      openEventModal(dateStr);
    });

    // 点击编辑
    var items = document.querySelectorAll('#cal-day-modal .cal-event-item');
    for (var k = 0; k < items.length; k++) {
      items[k].addEventListener('click', function (e) {
        // 如果点的是删除按钮不触发编辑
        if (e.target.closest('.cal-event-delete-btn')) return;
        var id = parseInt(this.getAttribute('data-id'));
        var events = HeJuStorage.getEvents();
        var ev = null;
        for (var x = 0; x < events.length; x++) {
          if (events[x].id === id) { ev = events[x]; break; }
        }
        if (ev) {
          document.getElementById('cal-day-modal').remove();
          editingEventId = id;
          openEventModal(null, ev);
        }
      });
    }

    // 删除按钮
    var delBtns = document.querySelectorAll('#cal-day-modal .cal-event-delete-btn');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function (e) {
        e.stopPropagation();
        var id = parseInt(this.getAttribute('data-id'));
        if (confirm('确定删除这条日程？')) {
          deleteEvent(id);
          document.getElementById('cal-day-modal').remove();
          renderCalendarGrid();
          renderUpcoming();
        }
      });
    }
  }

  // ========== 日程 CRUD ==========

  /**
   * 打开日程录入/编辑 Modal
   * @param {string|null} dateStr - 预填日期（新增时使用）
   * @param {Object|null} event - 编辑时传入已有事件
   */
  function openEventModal(dateStr, event) {
    var users = HeJuStorage.getUsers();
    var user1Name = users ? users.user1 : '我';
    var user2Name = users ? users.user2 : 'TA';

    var isEdit = !!event;
    var title = isEdit ? '编辑日程' : '添加日程';

    var evTitle = isEdit ? event.title : '';
    var evType = isEdit ? event.type : 'other';
    var evDate = isEdit ? event.date : (dateStr || formatDate(new Date()));
    var evTime = isEdit ? (event.time || '') : '';
    var evRemind = isEdit ? (event.remind || 'none') : 'same';
    var evPerson = isEdit ? (event.person || 'both') : 'both';
    var evNote = isEdit ? (event.note || '') : '';
    var evRepeat = isEdit ? (event.repeat || 'none') : 'none';

    // 类型 options
    var typeOptions = '';
    for (var i = 0; i < EVENT_TYPES.length; i++) {
      var t = EVENT_TYPES[i];
      var sel = t.id === evType ? ' selected' : '';
      typeOptions += '<option value="' + t.id + '"' + sel + '>' + t.icon + ' ' + t.name + '</option>';
    }

    // 提醒 options
    var remindOptions = '';
    for (var r = 0; r < REMIND_OPTIONS.length; r++) {
      var rm = REMIND_OPTIONS[r];
      var sel2 = rm.id === evRemind ? ' selected' : '';
      remindOptions += '<option value="' + rm.id + '"' + sel2 + '>' + rm.name + '</option>';
    }

    // 关联人按钮 — 动态替换名称
    var personLabels = [user1Name, user2Name, '共同', user1Name + '父母', user2Name + '父母'];
    var personIds = ['user1', 'user2', 'both', 'user1_parents', 'user2_parents'];

    var personHtml = '<div class="cal-person-group" id="cal-modal-person">';
    for (var p = 0; p < personIds.length; p++) {
      var activeClass = personIds[p] === evPerson ? ' active' : '';
      personHtml += '<button type="button" class="cal-person-btn' + activeClass + '" data-value="' + personIds[p] + '">' + personLabels[p] + '</button>';
    }
    personHtml += '</div>';

    // 重复选项
    var repeatOptions = '' +
      '<option value="none"' + (evRepeat === 'none' ? ' selected' : '') + '>不重复</option>' +
      '<option value="yearly"' + (evRepeat === 'yearly' ? ' selected' : '') + '>每年重复</option>' +
      '<option value="monthly"' + (evRepeat === 'monthly' ? ' selected' : '') + '>每月重复</option>';

    var modalHTML = '' +
      '<div class="modal-overlay show" id="cal-event-modal">' +
        '<div class="modal">' +
          '<div class="modal-header">' +
            '<span class="modal-title">' + title + '</span>' +
            '<button class="modal-close" id="cal-modal-close">✕</button>' +
          '</div>' +
          // 标题
          '<div class="form-group">' +
            '<label class="form-label">标题</label>' +
            '<input type="text" class="form-input" id="cal-modal-title" placeholder="例如：妈妈生日" value="' + escapeHtml(evTitle) + '" maxlength="30">' +
          '</div>' +
          // 类型
          '<div class="form-group">' +
            '<label class="form-label">类型</label>' +
            '<select class="form-select" id="cal-modal-type">' + typeOptions + '</select>' +
          '</div>' +
          // 日期
          '<div class="form-group">' +
            '<label class="form-label">日期</label>' +
            '<input type="date" class="form-input" id="cal-modal-date" value="' + evDate + '">' +
          '</div>' +
          // 时间（可选）
          '<div class="form-group">' +
            '<label class="form-label">时间（可选）</label>' +
            '<input type="time" class="form-input" id="cal-modal-time" value="' + evTime + '">' +
          '</div>' +
          // 重复
          '<div class="form-group">' +
            '<label class="form-label">重复</label>' +
            '<select class="form-select" id="cal-modal-repeat">' + repeatOptions + '</select>' +
          '</div>' +
          // 提醒
          '<div class="form-group">' +
            '<label class="form-label">提醒</label>' +
            '<select class="form-select" id="cal-modal-remind">' + remindOptions + '</select>' +
          '</div>' +
          // 关联人
          '<div class="form-group">' +
            '<label class="form-label">关联人</label>' +
            personHtml +
          '</div>' +
          // 备注
          '<div class="form-group">' +
            '<label class="form-label">备注（可选）</label>' +
            '<input type="text" class="form-input" id="cal-modal-note" placeholder="补充说明..." value="' + escapeHtml(evNote) + '">' +
          '</div>' +
          // 保存
          '<button class="btn btn-primary btn-block" id="cal-modal-save">保存</button>' +
        '</div>' +
      '</div>';

    var existing = document.getElementById('cal-event-modal');
    if (existing) existing.remove();

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    // 类型变化 → 自动设置重复
    var typeSelect = document.getElementById('cal-modal-type');
    var repeatSelect = document.getElementById('cal-modal-repeat');
    typeSelect.addEventListener('change', function () {
      var typeInfo = getTypeById(this.value);
      if (typeInfo.repeat === 'yearly') {
        repeatSelect.value = 'yearly';
      } else if (typeInfo.repeat === 'monthly') {
        repeatSelect.value = 'monthly';
      }
    });

    // 关联人切换
    document.getElementById('cal-modal-person').addEventListener('click', function (e) {
      var btn = e.target.closest('.cal-person-btn');
      if (!btn) return;
      var btns = this.querySelectorAll('.cal-person-btn');
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
      btn.classList.add('active');
    });

    // 关闭
    document.getElementById('cal-modal-close').addEventListener('click', closeEventModal);
    document.getElementById('cal-event-modal').addEventListener('click', function (e) {
      if (e.target === this) closeEventModal();
    });

    // 保存
    document.getElementById('cal-modal-save').addEventListener('click', saveEvent);

    // 自动聚焦标题
    setTimeout(function () {
      document.getElementById('cal-modal-title').focus();
    }, 100);
  }

  function closeEventModal() {
    var modal = document.getElementById('cal-event-modal');
    if (modal) modal.remove();
    editingEventId = null;
  }

  /**
   * 保存日程事件
   */
  function saveEvent() {
    var titleInput = document.getElementById('cal-modal-title');
    var titleVal = titleInput.value.trim();
    if (!titleVal) {
      titleInput.style.borderColor = 'var(--danger)';
      titleInput.focus();
      return;
    }

    var type = document.getElementById('cal-modal-type').value;
    var date = document.getElementById('cal-modal-date').value;
    var time = document.getElementById('cal-modal-time').value || '';
    var repeat = document.getElementById('cal-modal-repeat').value;
    var remind = document.getElementById('cal-modal-remind').value;
    var note = document.getElementById('cal-modal-note').value.trim();

    // 关联人
    var activePerson = document.querySelector('#cal-modal-person .cal-person-btn.active');
    var person = activePerson ? activePerson.getAttribute('data-value') : 'both';

    var events = HeJuStorage.getEvents();

    if (editingEventId !== null) {
      // 编辑已有事件
      for (var i = 0; i < events.length; i++) {
        if (events[i].id === editingEventId) {
          events[i].title = titleVal;
          events[i].type = type;
          events[i].date = date;
          events[i].time = time;
          events[i].repeat = repeat;
          events[i].remind = remind;
          events[i].person = person;
          events[i].note = note;
          break;
        }
      }
    } else {
      // 新增
      events.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        title: titleVal,
        type: type,
        date: date,
        time: time,
        repeat: repeat,
        remind: remind,
        person: person,
        note: note
      });
    }

    HeJuStorage.setEvents(events);
    closeEventModal();
    renderCalendarGrid();
    renderUpcoming();
  }

  /**
   * 删除日程事件
   */
  function deleteEvent(id) {
    var events = HeJuStorage.getEvents();
    events = events.filter(function (e) { return e.id !== id; });
    HeJuStorage.setEvents(events);
  }

  // ========== 重复日程展开 ==========

  /**
   * 获取某月所有事件（含重复展开）
   * 返回的每个事件附带 _displayDate 和 _isRepeat
   */
  function getEventsForMonth(year, month) {
    var events = HeJuStorage.getEvents();
    var result = [];
    var daysInMonth = new Date(year, month + 1, 0).getDate();

    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var evDate = parseDate(ev.date);
      if (!evDate) continue;

      var repeat = ev.repeat || 'none';

      if (repeat === 'none') {
        // 非重复：只在原始月份显示
        if (evDate.getFullYear() === year && evDate.getMonth() === month) {
          var copy = cloneEvent(ev);
          copy._displayDate = ev.date;
          copy._isRepeat = false;
          result.push(copy);
        }
      } else if (repeat === 'yearly') {
        // 每年重复：月和日匹配
        if (evDate.getMonth() === month) {
          var day = evDate.getDate();
          if (day <= daysInMonth) {
            var copy2 = cloneEvent(ev);
            copy2._displayDate = year + '-' + padZero(month + 1) + '-' + padZero(day);
            copy2._isRepeat = (evDate.getFullYear() !== year);
            result.push(copy2);
          }
        }
      } else if (repeat === 'monthly') {
        // 每月重复：日匹配，且在原始日期之后
        var day2 = evDate.getDate();
        var displayDay = Math.min(day2, daysInMonth); // 处理 31 号在小月的情况
        var displayDate = new Date(year, month, displayDay);
        // 只展示原始日期当月及之后
        if (displayDate >= new Date(evDate.getFullYear(), evDate.getMonth(), 1)) {
          var copy3 = cloneEvent(ev);
          copy3._displayDate = year + '-' + padZero(month + 1) + '-' + padZero(displayDay);
          copy3._isRepeat = !(evDate.getFullYear() === year && evDate.getMonth() === month);
          result.push(copy3);
        }
      }
    }

    return result;
  }

  /**
   * 获取从 startDate 开始 N 天内的所有事件（含重复展开）
   */
  function getEventsForDays(startDate, numDays) {
    var result = [];
    for (var d = 0; d < numDays; d++) {
      var date = new Date(startDate);
      date.setDate(date.getDate() + d);
      var y = date.getFullYear();
      var m = date.getMonth();
      var dateStr = y + '-' + padZero(m + 1) + '-' + padZero(date.getDate());

      // 从该月事件中筛选
      var monthEvents = getEventsForMonth(y, m);
      for (var i = 0; i < monthEvents.length; i++) {
        if (monthEvents[i]._displayDate === dateStr) {
          result.push(monthEvents[i]);
        }
      }
    }
    return result;
  }

  // ========== 未来 7 天日程 ==========

  /**
   * 渲染日历下方未来 7 天日程列表
   */
  function renderUpcoming() {
    var container = document.getElementById('cal-upcoming');
    if (!container) return;

    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var upcoming = getEventsForDays(today, 7);

    if (upcoming.length === 0) {
      container.innerHTML = '' +
        '<div class="card" style="margin-top:16px">' +
          '<div class="card-title">未来 7 天</div>' +
          '<div class="empty-state" style="padding:16px 0">' +
            '<div class="empty-state-text">暂无日程安排</div>' +
          '</div>' +
        '</div>';
      return;
    }

    // 按日期分组
    var grouped = {};
    for (var i = 0; i < upcoming.length; i++) {
      var d = upcoming[i]._displayDate;
      if (!grouped[d]) grouped[d] = [];
      grouped[d].push(upcoming[i]);
    }

    var html = '<div class="card" style="margin-top:16px"><div class="card-title">未来 7 天</div>';

    var dates = Object.keys(grouped).sort();
    for (var j = 0; j < dates.length; j++) {
      var dateStr = dates[j];
      var evs = grouped[dateStr];

      // 格式化日期显示
      var dp = dateStr.split('-');
      var dayDate = new Date(parseInt(dp[0]), parseInt(dp[1]) - 1, parseInt(dp[2]));
      var isToday = dayDate.getTime() === today.getTime();
      var dayLabel = isToday ? '今天' : getWeekdayName(dayDate.getDay());
      var dateLabel = parseInt(dp[1]) + '/' + parseInt(dp[2]) + ' ' + dayLabel;

      html += '<div class="cal-upcoming-date">' + dateLabel + '</div>';

      for (var k = 0; k < evs.length; k++) {
        var ev = evs[k];
        var typeInfo = getTypeById(ev.type);
        html += '' +
          '<div class="cal-upcoming-item">' +
            '<span class="cal-upcoming-icon" style="color:' + getTypeColor(ev.type) + '">' + typeInfo.icon + '</span>' +
            '<span class="cal-upcoming-title">' + escapeHtml(ev.title) + '</span>' +
            (ev.time ? '<span class="cal-upcoming-time">' + ev.time + '</span>' : '') +
          '</div>';
      }
    }

    html += '</div>';
    container.innerHTML = html;
  }

  // ========== 提醒系统（全局） ==========

  /**
   * 检查并生成所有需要显示的提醒（供 app.js 调用）
   * 返回提醒数组 [{ id, text, type, isBirthday }]
   */
  function checkAlerts() {
    var events = HeJuStorage.getEvents();
    var dismissed = HeJuStorage.getDismissedAlerts();
    var users = HeJuStorage.getUsers();
    var user1Name = users ? users.user1 : '我';
    var user2Name = users ? users.user2 : 'TA';
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var alerts = [];

    // 1. 检查普通日程提醒
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      if (!ev.remind || ev.remind === 'none') continue;

      // 计算所有可能的提醒目标日期（包括重复展开）
      var targetDates = getUpcomingOccurrences(ev, today, 8); // 检查未来 8 天

      for (var t = 0; t < targetDates.length; t++) {
        var targetDate = targetDates[t];
        var diffDays = Math.round((targetDate - today) / (1000 * 60 * 60 * 24));

        var shouldAlert = false;
        if (ev.remind === 'same' && diffDays === 0) shouldAlert = true;
        if (ev.remind === '1day' && diffDays === 1) shouldAlert = true;
        if (ev.remind === '3day' && diffDays === 3) shouldAlert = true;
        if (ev.remind === '1week' && diffDays === 7) shouldAlert = true;

        if (shouldAlert) {
          var alertKey = ev.id + '_' + formatDate(targetDate);
          if (!dismissed[alertKey]) {
            var typeInfo = getTypeById(ev.type);
            var daysText = diffDays === 0 ? '今天' : (diffDays + ' 天后');
            alerts.push({
              id: alertKey,
              text: typeInfo.icon + ' ' + daysText + '：' + ev.title,
              type: 'normal',
              isParentBirthday: false
            });
          }
        }
      }
    }

    // 2. 父母生日预警（强制，7 天和 1 天）
    for (var j = 0; j < events.length; j++) {
      var ev2 = events[j];
      if (ev2.type !== 'birthday') continue;
      if (ev2.person !== 'user1_parents' && ev2.person !== 'user2_parents') continue;

      var occurrences = getUpcomingOccurrences(ev2, today, 8);
      for (var o = 0; o < occurrences.length; o++) {
        var oDate = occurrences[o];
        var oDiff = Math.round((oDate - today) / (1000 * 60 * 60 * 24));

        if (oDiff === 7 || oDiff === 1 || oDiff === 0 || oDiff === 2 || oDiff === 3 || oDiff === 4 || oDiff === 5 || oDiff === 6) {
          var alertKey2 = 'parent_bday_' + ev2.id + '_' + formatDate(oDate) + '_' + oDiff;
          if (!dismissed[alertKey2]) {
            // 确定是谁的父母
            var whoseParent = ev2.person === 'user1_parents' ? user1Name : user2Name;
            var parentText;
            if (oDiff === 0) {
              parentText = '🎂 今天是' + whoseParent + '父母的生日（' + ev2.title + '），别忘了送上祝福！';
            } else {
              parentText = '💐 还有 ' + oDiff + ' 天就是' + whoseParent + '父母的生日（' + ev2.title + '），要不要一起准备点什么？';
            }

            alerts.push({
              id: alertKey2,
              text: parentText,
              type: 'parent_birthday',
              isParentBirthday: true
            });
          }
        }
      }
    }

    return alerts;
  }

  /**
   * 获取事件从 fromDate 开始未来 N 天内的所有出现日期
   */
  function getUpcomingOccurrences(ev, fromDate, numDays) {
    var results = [];
    var evDate = parseDate(ev.date);
    if (!evDate) return results;

    var repeat = ev.repeat || 'none';

    for (var d = 0; d < numDays; d++) {
      var checkDate = new Date(fromDate);
      checkDate.setDate(checkDate.getDate() + d);
      checkDate.setHours(0, 0, 0, 0);

      var matches = false;

      if (repeat === 'none') {
        matches = (evDate.getTime() === checkDate.getTime());
      } else if (repeat === 'yearly') {
        matches = (evDate.getMonth() === checkDate.getMonth() && evDate.getDate() === checkDate.getDate());
      } else if (repeat === 'monthly') {
        var targetDay = evDate.getDate();
        var daysInCheck = new Date(checkDate.getFullYear(), checkDate.getMonth() + 1, 0).getDate();
        var actualDay = Math.min(targetDay, daysInCheck);
        matches = (checkDate.getDate() === actualDay) && (checkDate >= evDate);
      }

      if (matches) {
        results.push(new Date(checkDate));
      }
    }

    return results;
  }

  // ========== 工具函数 ==========

  function getTypeById(id) {
    for (var i = 0; i < EVENT_TYPES.length; i++) {
      if (EVENT_TYPES[i].id === id) return EVENT_TYPES[i];
    }
    return EVENT_TYPES[EVENT_TYPES.length - 1];
  }

  function getTypeColor(typeId) {
    var colors = {
      birthday: '#FF9800',
      anniversary: '#E91E63',
      bill: '#4CAF50',
      family: '#9C27B0',
      medical: '#F44336',
      travel: '#2196F3',
      other: '#607D8B'
    };
    return colors[typeId] || '#607D8B';
  }

  function getPersonLabel(personId) {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var map = {
      'user1': u1,
      'user2': u2,
      'both': '共同',
      'user1_parents': u1 + '父母',
      'user2_parents': u2 + '父母'
    };
    return map[personId] || '共同';
  }

  function getWeekdayName(day) {
    return ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day];
  }

  function padZero(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function formatDate(d) {
    return d.getFullYear() + '-' + padZero(d.getMonth() + 1) + '-' + padZero(d.getDate());
  }

  function parseDate(str) {
    if (!str) return null;
    var parts = str.split('-');
    if (parts.length !== 3) return null;
    var d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function cloneEvent(ev) {
    var copy = {};
    for (var key in ev) {
      if (ev.hasOwnProperty(key)) copy[key] = ev[key];
    }
    return copy;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // 公开接口
  return {
    init: init,
    checkAlerts: checkAlerts
  };
})();
