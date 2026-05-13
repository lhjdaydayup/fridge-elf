/**
 * HeJu - 父母模式
 * 功能：4 张父母信息卡、节日决策、就医档案、关怀提醒
 */
var Parents = (function () {

  // 父母 key 配置
  var PARENT_KEYS = [
    { key: 'user1_dad', side: 'user1', role: '爸爸', icon: '👨' },
    { key: 'user1_mom', side: 'user1', role: '妈妈', icon: '👩' },
    { key: 'user2_dad', side: 'user2', role: '爸爸', icon: '👨' },
    { key: 'user2_mom', side: 'user2', role: '妈妈', icon: '👩' }
  ];

  // 节日配置
  var HOLIDAYS = [
    { id: 'spring',  name: '春节',  icon: '🧧' },
    { id: 'midautumn', name: '中秋', icon: '🥮' },
    { id: 'qingming', name: '清明', icon: '🌿' }
  ];

  // 当前子 Tab
  var currentTab = 'overview';

  /**
   * 初始化
   */
  function init() {
    renderPage();
  }

  /**
   * 渲染页面骨架
   */
  function renderPage() {
    var section = document.getElementById('parents-section');
    section.innerHTML = '' +
      '<div class="section-header">' +
        '<div class="section-title">父母档案</div>' +
        '<div class="section-subtitle">用心记录，让爱不留遗憾</div>' +
      '</div>' +
      '<div class="tab-bar" id="parents-tabs">' +
        '<div class="tab-item active" data-tab="overview">信息卡</div>' +
        '<div class="tab-item" data-tab="holiday">节日决策</div>' +
        '<div class="tab-item" data-tab="medical">就医档案</div>' +
      '</div>' +
      '<div id="parents-content"></div>';

    renderTabContent();
    bindTabEvents();
  }

  function bindTabEvents() {
    document.getElementById('parents-tabs').addEventListener('click', function (e) {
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

  function renderTabContent() {
    var container = document.getElementById('parents-content');
    if (!container) return;
    switch (currentTab) {
      case 'overview': renderOverview(container); break;
      case 'holiday': renderHoliday(container); break;
      case 'medical': renderMedical(container); break;
    }
  }

  // ==========================================
  //  概览页：4 张父母信息卡
  // ==========================================

  function renderOverview(container) {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var parents = HeJuStorage.getParents();

    var html = '<div class="parent-cards-grid">';

    for (var i = 0; i < PARENT_KEYS.length; i++) {
      var pk = PARENT_KEYS[i];
      var sideName = pk.side === 'user1' ? u1 : u2;
      var data = parents[pk.key] || {};
      var hasData = !!(data.name);
      var age = data.birthday ? calcAge(data.birthday) : null;

      // 关系档案 — 最近互动
      var lastCallDays = data.lastCall ? daysSince(data.lastCall) : null;
      var lastVisitDays = data.lastVisit ? daysSince(data.lastVisit) : null;
      var callWarning = lastCallDays !== null && lastCallDays > 14;

      html += '' +
        '<div class="parent-card card" data-key="' + pk.key + '">' +
          '<div class="parent-card-header">' +
            '<span class="parent-card-icon">' + pk.icon + '</span>' +
            '<div class="parent-card-title">' +
              '<div class="parent-card-name">' + (hasData ? escapeHtml(data.name) : sideName + '的' + pk.role) + '</div>' +
              '<div class="parent-card-role">' + sideName + '的' + pk.role +
                (age !== null ? ' · ' + age + '岁' : '') +
              '</div>' +
            '</div>' +
          '</div>';

      if (hasData) {
        // 摘要信息
        html += '<div class="parent-card-summary">';
        if (data.city) html += '<div class="parent-card-tag">📍 ' + escapeHtml(data.city) + '</div>';
        if (data.medications) html += '<div class="parent-card-tag">💊 用药中</div>';
        if (data.allergies) html += '<div class="parent-card-tag">⚠️ 有过敏</div>';

        // 互动摘要
        if (lastCallDays !== null) {
          html += '<div class="parent-card-tag' + (callWarning ? ' tag-warn' : '') + '">📞 ' +
            (lastCallDays === 0 ? '今天' : lastCallDays + '天前') + '</div>';
        }
        if (lastVisitDays !== null) {
          html += '<div class="parent-card-tag">🏠 ' +
            (lastVisitDays === 0 ? '今天' : lastVisitDays + '天前') + '见面</div>';
        }
        html += '</div>';
      } else {
        html += '<div class="parent-card-empty">点击填写信息</div>';
      }

      html += '</div>';
    }

    html += '</div>';
    container.innerHTML = html;

    // 绑定卡片点击
    var cards = container.querySelectorAll('.parent-card');
    for (var c = 0; c < cards.length; c++) {
      cards[c].addEventListener('click', function () {
        openDetailModal(this.getAttribute('data-key'));
      });
    }
  }

  // ==========================================
  //  详情 Modal —— 完整信息编辑
  // ==========================================

  function openDetailModal(parentKey) {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var pk = getParentConfig(parentKey);
    var sideName = pk.side === 'user1' ? u1 : u2;
    var parents = HeJuStorage.getParents();
    var data = parents[parentKey] || {};

    var title = sideName + '的' + pk.role;

    var html = '' +
      '<div class="modal-overlay show" id="parent-detail-modal">' +
        '<div class="modal" style="max-height:95vh">' +
          '<div class="modal-header">' +
            '<span class="modal-title">' + pk.icon + ' ' + title + '</span>' +
            '<button class="modal-close" id="parent-detail-close">✕</button>' +
          '</div>' +
          '<div class="parent-detail-scroll">' +

            // === 基本信息 ===
            '<div class="parent-detail-section">' +
              '<div class="parent-detail-section-title">基本信息</div>' +
              '<div class="form-group">' +
                '<label class="form-label">姓名</label>' +
                '<input type="text" class="form-input" id="pd-name" value="' + esc(data.name) + '" placeholder="姓名">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">生日</label>' +
                '<input type="date" class="form-input" id="pd-birthday" value="' + (data.birthday || '') + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">所在城市</label>' +
                '<input type="text" class="form-input" id="pd-city" value="' + esc(data.city) + '" placeholder="城市">' +
              '</div>' +
            '</div>' +

            // === 健康 ===
            '<div class="parent-detail-section">' +
              '<div class="parent-detail-section-title">健康档案</div>' +
              '<div class="form-group">' +
                '<label class="form-label">长期用药</label>' +
                '<textarea class="form-input" id="pd-medications" rows="2" placeholder="降压药、降糖药...">' + esc(data.medications) + '</textarea>' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">过敏史</label>' +
                '<input type="text" class="form-input" id="pd-allergies" value="' + esc(data.allergies) + '" placeholder="青霉素、海鲜...">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">病史标签</label>' +
                '<input type="text" class="form-input" id="pd-conditions" value="' + esc(data.conditions) + '" placeholder="高血压、糖尿病...（逗号分隔）">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">最近体检日期</label>' +
                '<input type="date" class="form-input" id="pd-lastCheckup" value="' + (data.lastCheckup || '') + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">常去医院</label>' +
                '<input type="text" class="form-input" id="pd-hospital" value="' + esc(data.hospital) + '" placeholder="XX 人民医院">' +
              '</div>' +
            '</div>' +

            // === 喜好 ===
            '<div class="parent-detail-section">' +
              '<div class="parent-detail-section-title">喜好与忌讳</div>' +
              '<div class="form-group">' +
                '<label class="form-label">爱吃的</label>' +
                '<input type="text" class="form-input" id="pd-likes" value="' + esc(data.likes) + '" placeholder="红烧肉、饺子...">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">不能吃的</label>' +
                '<input type="text" class="form-input" id="pd-dislikes" value="' + esc(data.dislikes) + '" placeholder="辣、海鲜...">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">爱好</label>' +
                '<input type="text" class="form-input" id="pd-hobbies" value="' + esc(data.hobbies) + '" placeholder="广场舞、钓鱼、种花...">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">忌讳话题</label>' +
                '<input type="text" class="form-input" id="pd-taboo" value="' + esc(data.taboo) + '" placeholder="不要提XX...">' +
              '</div>' +
            '</div>' +

            // === 联系 ===
            '<div class="parent-detail-section">' +
              '<div class="parent-detail-section-title">联系方式</div>' +
              '<div class="form-group">' +
                '<label class="form-label">电话</label>' +
                '<input type="tel" class="form-input" id="pd-phone" value="' + esc(data.phone) + '" placeholder="手机号码">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">紧急联系人</label>' +
                '<input type="text" class="form-input" id="pd-emergency" value="' + esc(data.emergency) + '" placeholder="姓名 + 电话">' +
              '</div>' +
            '</div>' +

            // === 关系档案 ===
            '<div class="parent-detail-section">' +
              '<div class="parent-detail-section-title">互动记录</div>' +
              '<div class="form-group">' +
                '<label class="form-label">上次见面</label>' +
                '<input type="date" class="form-input" id="pd-lastVisit" value="' + (data.lastVisit || '') + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">上次通话</label>' +
                '<input type="date" class="form-input" id="pd-lastCall" value="' + (data.lastCall || '') + '">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">上次给红包金额（元）</label>' +
                '<input type="number" class="form-input" id="pd-lastGiftAmount" value="' + (data.lastGiftAmount || '') + '" placeholder="0">' +
              '</div>' +
              '<div class="form-group">' +
                '<label class="form-label">上次给红包时间</label>' +
                '<input type="date" class="form-input" id="pd-lastGiftDate" value="' + (data.lastGiftDate || '') + '">' +
              '</div>' +
            '</div>' +

          '</div>' + // .parent-detail-scroll
          '<button class="btn btn-primary btn-block" id="pd-save" style="margin-top:12px">保存</button>' +
        '</div>' +
      '</div>';

    removeModal('parent-detail-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    // 关闭
    document.getElementById('parent-detail-close').addEventListener('click', function () {
      removeModal('parent-detail-modal');
    });
    document.getElementById('parent-detail-modal').addEventListener('click', function (e) {
      if (e.target === this) removeModal('parent-detail-modal');
    });

    // 保存
    document.getElementById('pd-save').addEventListener('click', function () {
      saveParentDetail(parentKey);
    });
  }

  function saveParentDetail(parentKey) {
    var parents = HeJuStorage.getParents();
    parents[parentKey] = {
      name:           document.getElementById('pd-name').value.trim(),
      birthday:       document.getElementById('pd-birthday').value,
      city:           document.getElementById('pd-city').value.trim(),
      medications:    document.getElementById('pd-medications').value.trim(),
      allergies:      document.getElementById('pd-allergies').value.trim(),
      conditions:     document.getElementById('pd-conditions').value.trim(),
      lastCheckup:    document.getElementById('pd-lastCheckup').value,
      hospital:       document.getElementById('pd-hospital').value.trim(),
      likes:          document.getElementById('pd-likes').value.trim(),
      dislikes:       document.getElementById('pd-dislikes').value.trim(),
      hobbies:        document.getElementById('pd-hobbies').value.trim(),
      taboo:          document.getElementById('pd-taboo').value.trim(),
      phone:          document.getElementById('pd-phone').value.trim(),
      emergency:      document.getElementById('pd-emergency').value.trim(),
      lastVisit:      document.getElementById('pd-lastVisit').value,
      lastCall:       document.getElementById('pd-lastCall').value,
      lastGiftAmount: parseFloat(document.getElementById('pd-lastGiftAmount').value) || 0,
      lastGiftDate:   document.getElementById('pd-lastGiftDate').value
    };
    HeJuStorage.setParents(parents);

    // 如果有生日，自动同步到日历模块
    syncBirthdayToCalendar(parentKey, parents[parentKey]);

    removeModal('parent-detail-modal');
    renderTabContent();
  }

  /**
   * 将父母生日自动同步到日历事件
   */
  function syncBirthdayToCalendar(parentKey, data) {
    if (!data.name || !data.birthday) return;

    var events = HeJuStorage.getEvents();
    var tagId = 'parent_bday_' + parentKey;

    // 删除旧的同步事件
    events = events.filter(function (e) { return e._syncTag !== tagId; });

    // 创建新事件
    var pk = getParentConfig(parentKey);
    var personKey = pk.side === 'user1' ? 'user1_parents' : 'user2_parents';
    events.push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      title: data.name + '生日',
      type: 'birthday',
      date: data.birthday,
      time: '',
      repeat: 'yearly',
      remind: '1week',
      person: personKey,
      note: '来自父母档案自动同步',
      _syncTag: tagId
    });

    HeJuStorage.setEvents(events);
  }

  // ==========================================
  //  节日决策
  // ==========================================

  function renderHoliday(container) {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var decisions = HeJuStorage.getHolidayDecisions();
    var thisYear = new Date().getFullYear();

    var html = '';

    // 添加新记录按钮
    html += '<button class="btn btn-primary btn-sm" id="holiday-add-btn" style="margin-bottom:16px">+ 记录节日去向</button>';

    // 每个节日的统计
    for (var h = 0; h < HOLIDAYS.length; h++) {
      var hol = HOLIDAYS[h];
      html += '<div class="card">';
      html += '<div class="card-title">' + hol.icon + ' ' + hol.name + '</div>';

      // 过去 5 年统计
      var user1Count = 0, user2Count = 0, bothCount = 0;
      var yearRecords = [];

      for (var y = thisYear; y >= thisYear - 4; y--) {
        var found = null;
        for (var d = 0; d < decisions.length; d++) {
          if (decisions[d].year === y && decisions[d].holiday === hol.id) {
            found = decisions[d];
            break;
          }
        }
        if (found) {
          if (found.choice === 'user1') user1Count++;
          else if (found.choice === 'user2') user2Count++;
          else bothCount++;
          yearRecords.push({ year: y, choice: found.choice, note: found.note || '' });
        }
      }

      var total = user1Count + user2Count + bothCount;

      if (total > 0) {
        // 公平性指示器
        var fairnessClass = 'holiday-fair';
        var fairnessText = '轮换均衡';
        if (Math.abs(user1Count - user2Count) >= 2) {
          fairnessClass = 'holiday-unfair';
          fairnessText = user1Count > user2Count ?
            (u1 + '家多 ' + (user1Count - user2Count) + ' 次，考虑下次去' + u2 + '家？') :
            (u2 + '家多 ' + (user2Count - user1Count) + ' 次，考虑下次去' + u1 + '家？');
        } else if (user1Count !== user2Count) {
          fairnessClass = 'holiday-ok';
          fairnessText = '基本均衡';
        }

        html += '<div class="holiday-stats">';
        html += '<span class="holiday-stat">' + u1 + '家 <strong>' + user1Count + '</strong> 次</span>';
        html += '<span class="holiday-stat">' + u2 + '家 <strong>' + user2Count + '</strong> 次</span>';
        if (bothCount > 0) html += '<span class="holiday-stat">各自 <strong>' + bothCount + '</strong> 次</span>';
        html += '</div>';
        html += '<div class="holiday-fairness ' + fairnessClass + '">' + fairnessText + '</div>';

        // 年份明细
        html += '<div class="holiday-years">';
        for (var yr = 0; yr < yearRecords.length; yr++) {
          var rec = yearRecords[yr];
          var choiceLabel = rec.choice === 'user1' ? u1 + '家' : (rec.choice === 'user2' ? u2 + '家' : '各自');
          html += '<div class="holiday-year-row">' +
            '<span class="holiday-year">' + rec.year + '</span>' +
            '<span class="holiday-choice">' + choiceLabel + '</span>' +
            (rec.note ? '<span class="holiday-note">' + escapeHtml(rec.note) + '</span>' : '') +
          '</div>';
        }
        html += '</div>';
      } else {
        html += '<div class="empty-state" style="padding:12px 0"><div class="empty-state-text" style="font-size:13px">暂无记录</div></div>';
      }

      html += '</div>';
    }

    container.innerHTML = html;

    // 添加按钮
    document.getElementById('holiday-add-btn').addEventListener('click', function () {
      openHolidayModal();
    });
  }

  function openHolidayModal() {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var thisYear = new Date().getFullYear();

    // 年份 options
    var yearOpts = '';
    for (var y = thisYear; y >= thisYear - 5; y--) {
      yearOpts += '<option value="' + y + '">' + y + ' 年</option>';
    }

    // 节日 options
    var holOpts = '';
    for (var h = 0; h < HOLIDAYS.length; h++) {
      holOpts += '<option value="' + HOLIDAYS[h].id + '">' + HOLIDAYS[h].icon + ' ' + HOLIDAYS[h].name + '</option>';
    }

    var html = '' +
      '<div class="modal-overlay show" id="holiday-modal">' +
        '<div class="modal">' +
          '<div class="modal-header">' +
            '<span class="modal-title">记录节日去向</span>' +
            '<button class="modal-close" id="holiday-modal-close">✕</button>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">年份</label>' +
            '<select class="form-select" id="hol-year">' + yearOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">节日</label>' +
            '<select class="form-select" id="hol-holiday">' + holOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">去了谁家</label>' +
            '<div class="toggle-group" id="hol-choice">' +
              '<button class="toggle-option active" data-value="user1">' + u1 + '家</button>' +
              '<button class="toggle-option" data-value="user2">' + u2 + '家</button>' +
              '<button class="toggle-option" data-value="both">各自</button>' +
            '</div>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">备注（可选）</label>' +
            '<input type="text" class="form-input" id="hol-note" placeholder="带了什么礼物...">' +
          '</div>' +
          '<button class="btn btn-primary btn-block" id="hol-save">保存</button>' +
        '</div>' +
      '</div>';

    removeModal('holiday-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    // toggle
    document.getElementById('hol-choice').addEventListener('click', function (e) {
      var btn = e.target.closest('.toggle-option');
      if (!btn) return;
      var btns = this.querySelectorAll('.toggle-option');
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
      btn.classList.add('active');
    });

    // 关闭
    document.getElementById('holiday-modal-close').addEventListener('click', function () {
      removeModal('holiday-modal');
    });
    document.getElementById('holiday-modal').addEventListener('click', function (e) {
      if (e.target === this) removeModal('holiday-modal');
    });

    // 保存
    document.getElementById('hol-save').addEventListener('click', function () {
      var year = parseInt(document.getElementById('hol-year').value);
      var holiday = document.getElementById('hol-holiday').value;
      var activeChoice = document.querySelector('#hol-choice .toggle-option.active');
      var choice = activeChoice ? activeChoice.getAttribute('data-value') : 'user1';
      var note = document.getElementById('hol-note').value.trim();

      var decisions = HeJuStorage.getHolidayDecisions();
      // 去重：同一年同一节日只保留一条
      decisions = decisions.filter(function (d) {
        return !(d.year === year && d.holiday === holiday);
      });
      decisions.push({ year: year, holiday: holiday, choice: choice, note: note });
      HeJuStorage.setHolidayDecisions(decisions);

      removeModal('holiday-modal');
      renderTabContent();
    });
  }

  // ==========================================
  //  就医档案
  // ==========================================

  function renderMedical(container) {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var parents = HeJuStorage.getParents();
    var records = HeJuStorage.getMedicalRecords();

    var html = '<button class="btn btn-primary btn-sm" id="med-add-btn" style="margin-bottom:16px">+ 添加就医记录</button>';

    // 按父母分组
    for (var i = 0; i < PARENT_KEYS.length; i++) {
      var pk = PARENT_KEYS[i];
      var sideName = pk.side === 'user1' ? u1 : u2;
      var data = parents[pk.key] || {};
      var personName = data.name || (sideName + '的' + pk.role);

      // 该人的就医记录
      var personRecords = records.filter(function (r) { return r.parentKey === pk.key; });
      personRecords.sort(function (a, b) { return b.date > a.date ? 1 : (b.date < a.date ? -1 : 0); });

      if (personRecords.length === 0) continue;

      html += '<div class="card">';
      html += '<div class="card-title">' + pk.icon + ' ' + escapeHtml(personName) + '（' + personRecords.length + ' 条记录）</div>';

      for (var j = 0; j < personRecords.length; j++) {
        var rec = personRecords[j];
        html += '' +
          '<div class="med-record">' +
            '<div class="med-record-header">' +
              '<span class="med-record-date">' + rec.date + '</span>' +
              '<span class="med-record-hospital">' + escapeHtml(rec.hospital || '') + '</span>' +
              '<button class="med-record-del" data-id="' + rec.id + '">删除</button>' +
            '</div>' +
            (rec.symptoms ? '<div class="med-row"><span class="med-label">症状</span>' + escapeHtml(rec.symptoms) + '</div>' : '') +
            (rec.doctor ? '<div class="med-row"><span class="med-label">医生</span>' + escapeHtml(rec.doctor) + '</div>' : '') +
            (rec.conclusion ? '<div class="med-row"><span class="med-label">诊断</span>' + escapeHtml(rec.conclusion) + '</div>' : '') +
            (rec.medication ? '<div class="med-row"><span class="med-label">用药</span>' + escapeHtml(rec.medication) + '</div>' : '') +
            (rec.note ? '<div class="med-row"><span class="med-label">备注</span>' + escapeHtml(rec.note) + '</div>' : '') +
          '</div>';
      }

      html += '</div>';
    }

    // 如果一条记录都没有
    if (records.length === 0) {
      html += '<div class="empty-state"><div class="empty-state-icon">🏥</div><div class="empty-state-text">暂无就医记录</div></div>';
    }

    container.innerHTML = html;

    // 添加按钮
    document.getElementById('med-add-btn').addEventListener('click', function () {
      openMedicalModal();
    });

    // 删除按钮
    var delBtns = container.querySelectorAll('.med-record-del');
    for (var d = 0; d < delBtns.length; d++) {
      delBtns[d].addEventListener('click', function () {
        if (confirm('确定删除这条就医记录？')) {
          var id = parseInt(this.getAttribute('data-id'));
          var recs = HeJuStorage.getMedicalRecords();
          recs = recs.filter(function (r) { return r.id !== id; });
          HeJuStorage.setMedicalRecords(recs);
          renderTabContent();
        }
      });
    }
  }

  function openMedicalModal() {
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var parents = HeJuStorage.getParents();
    var today = new Date();
    var todayStr = today.getFullYear() + '-' + padZero(today.getMonth() + 1) + '-' + padZero(today.getDate());

    // 父母 options
    var parentOpts = '';
    for (var i = 0; i < PARENT_KEYS.length; i++) {
      var pk = PARENT_KEYS[i];
      var sideName = pk.side === 'user1' ? u1 : u2;
      var data = parents[pk.key] || {};
      var label = data.name || (sideName + '的' + pk.role);
      parentOpts += '<option value="' + pk.key + '">' + pk.icon + ' ' + label + '</option>';
    }

    var html = '' +
      '<div class="modal-overlay show" id="medical-modal">' +
        '<div class="modal">' +
          '<div class="modal-header">' +
            '<span class="modal-title">添加就医记录</span>' +
            '<button class="modal-close" id="med-modal-close">✕</button>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">就诊人</label>' +
            '<select class="form-select" id="med-parent">' + parentOpts + '</select>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">日期</label>' +
            '<input type="date" class="form-input" id="med-date" value="' + todayStr + '">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">症状</label>' +
            '<textarea class="form-input" id="med-symptoms" rows="2" placeholder="头晕、血压偏高..."></textarea>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">医院</label>' +
            '<input type="text" class="form-input" id="med-hospital" placeholder="XX 人民医院">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">医生</label>' +
            '<input type="text" class="form-input" id="med-doctor" placeholder="XX 科 张医生">' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">诊断结论</label>' +
            '<textarea class="form-input" id="med-conclusion" rows="2" placeholder="血压需持续观察..."></textarea>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">用药调整</label>' +
            '<textarea class="form-input" id="med-medication" rows="2" placeholder="新增XX药，每日一次..."></textarea>' +
          '</div>' +
          '<div class="form-group">' +
            '<label class="form-label">备注</label>' +
            '<input type="text" class="form-input" id="med-note" placeholder="下次复诊时间...">' +
          '</div>' +
          '<button class="btn btn-primary btn-block" id="med-save">保存</button>' +
        '</div>' +
      '</div>';

    removeModal('medical-modal');
    document.body.insertAdjacentHTML('beforeend', html);

    // 自动填写常去医院
    document.getElementById('med-parent').addEventListener('change', function () {
      var key = this.value;
      var p = parents[key] || {};
      if (p.hospital) {
        document.getElementById('med-hospital').value = p.hospital;
      }
    });
    // 初始触发
    var initKey = document.getElementById('med-parent').value;
    var initP = parents[initKey] || {};
    if (initP.hospital) document.getElementById('med-hospital').value = initP.hospital;

    // 关闭
    document.getElementById('med-modal-close').addEventListener('click', function () {
      removeModal('medical-modal');
    });
    document.getElementById('medical-modal').addEventListener('click', function (e) {
      if (e.target === this) removeModal('medical-modal');
    });

    // 保存
    document.getElementById('med-save').addEventListener('click', function () {
      var parentKey = document.getElementById('med-parent').value;
      var date = document.getElementById('med-date').value;
      var symptoms = document.getElementById('med-symptoms').value.trim();
      var hospital = document.getElementById('med-hospital').value.trim();
      var doctor = document.getElementById('med-doctor').value.trim();
      var conclusion = document.getElementById('med-conclusion').value.trim();
      var medication = document.getElementById('med-medication').value.trim();
      var note = document.getElementById('med-note').value.trim();

      if (!date) {
        document.getElementById('med-date').style.borderColor = 'var(--danger)';
        return;
      }

      var records = HeJuStorage.getMedicalRecords();
      records.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        parentKey: parentKey,
        date: date,
        symptoms: symptoms,
        hospital: hospital,
        doctor: doctor,
        conclusion: conclusion,
        medication: medication,
        note: note
      });
      HeJuStorage.setMedicalRecords(records);

      removeModal('medical-modal');
      renderTabContent();
    });
  }

  // ==========================================
  //  关怀提醒（供 app.js 调用）
  // ==========================================

  /**
   * 检查 14 天未通话的关怀提醒
   * 返回 [{ id, text, type, isParentBirthday }]
   */
  function checkCareAlerts() {
    var parents = HeJuStorage.getParents();
    var users = HeJuStorage.getUsers();
    var u1 = users ? users.user1 : '我';
    var u2 = users ? users.user2 : 'TA';
    var dismissed = HeJuStorage.getDismissedAlerts();
    var alerts = [];

    for (var i = 0; i < PARENT_KEYS.length; i++) {
      var pk = PARENT_KEYS[i];
      var data = parents[pk.key];
      if (!data || !data.name) continue;

      // 检查上次通话距今天数
      if (data.lastCall) {
        var days = daysSince(data.lastCall);
        if (days > 14) {
          var alertKey = 'care_' + pk.key + '_call';
          if (!dismissed[alertKey]) {
            var sideName = pk.side === 'user1' ? u1 : u2;
            var personName = data.name;
            // 提醒对方的父母 → 提醒对方去联系
            var promptPerson = pk.side === 'user1' ? u1 : u2;
            alerts.push({
              id: alertKey,
              text: '📞 已经 ' + days + ' 天没给' + personName + '打电话了，' + promptPerson + '抽空打个电话吧～',
              type: 'care',
              isParentBirthday: false
            });
          }
        }
      }
    }

    return alerts;
  }

  // ==========================================
  //  工具函数
  // ==========================================

  function getParentConfig(key) {
    for (var i = 0; i < PARENT_KEYS.length; i++) {
      if (PARENT_KEYS[i].key === key) return PARENT_KEYS[i];
    }
    return PARENT_KEYS[0];
  }

  function calcAge(birthday) {
    if (!birthday) return null;
    var bd = new Date(birthday);
    var today = new Date();
    var age = today.getFullYear() - bd.getFullYear();
    var m = today.getMonth() - bd.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
    return age;
  }

  function daysSince(dateStr) {
    if (!dateStr) return null;
    var d = new Date(dateStr);
    d.setHours(0, 0, 0, 0);
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.floor((today - d) / (1000 * 60 * 60 * 24));
  }

  function padZero(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function removeModal(id) {
    var el = document.getElementById(id);
    if (el) el.remove();
  }

  function escapeHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /** 安全取值用于 HTML attribute */
  function esc(val) {
    return escapeHtml(val || '');
  }

  return {
    init: init,
    checkCareAlerts: checkCareAlerts
  };
})();
