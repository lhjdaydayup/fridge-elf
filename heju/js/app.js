/**
 * HeJu - 主入口
 * 负责：引导流程、路由切换、设置页、模块初始化
 */
(function () {
  // 当前激活的 Tab
  var activeTab = 'finance';

  /**
   * DOM 加载完成后初始化
   */
  document.addEventListener('DOMContentLoaded', function () {
    // 检查是否需要引导
    if (!HeJuStorage.isInitialized()) {
      showOnboarding();
    } else {
      startApp();
    }
  });

  /**
   * 显示引导弹窗
   */
  function showOnboarding() {
    var modal = document.getElementById('onboarding-modal');
    modal.classList.add('show');

    var form = document.getElementById('onboarding-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var user1 = document.getElementById('onboarding-user1').value.trim() || '我';
      var user2 = document.getElementById('onboarding-user2').value.trim() || 'TA';
      var startDate = document.getElementById('onboarding-date').value;

      if (!startDate) {
        // 如果没选日期，默认今天
        var d = new Date();
        startDate = d.getFullYear() + '-' + padZero(d.getMonth() + 1) + '-' + padZero(d.getDate());
      }

      HeJuStorage.setUsers({
        user1: user1,
        user2: user2,
        startDate: startDate
      });

      modal.classList.remove('show');
      startApp();
    });
  }

  /**
   * 启动应用
   */
  function startApp() {
    // 初始化各模块
    Finance.init();
    Calendar.init();
    Daily.init();
    Parents.init();

    // 渲染设置页
    renderSettings();

    // 绑定导航事件
    bindNavigation();

    // 默认显示记账页
    switchTab('finance');

    // 检查并显示提醒横幅
    renderAlertBanners();
  }

  /**
   * 绑定导航事件（桌面侧边栏 + 移动端底部 Tab）
   */
  function bindNavigation() {
    // 桌面端侧边栏
    var sidebarItems = document.querySelectorAll('.sidebar-nav-item');
    for (var i = 0; i < sidebarItems.length; i++) {
      sidebarItems[i].addEventListener('click', function () {
        var tab = this.getAttribute('data-tab');
        switchTab(tab);
      });
    }

    // 移动端底部 Tab
    var mobileItems = document.querySelectorAll('.mobile-tab-item');
    for (var j = 0; j < mobileItems.length; j++) {
      mobileItems[j].addEventListener('click', function () {
        var tab = this.getAttribute('data-tab');
        switchTab(tab);
      });
    }
  }

  /**
   * 切换 Tab
   */
  function switchTab(tab) {
    activeTab = tab;

    // 切换内容区
    var sections = document.querySelectorAll('.content-section');
    for (var i = 0; i < sections.length; i++) {
      sections[i].classList.toggle('active', sections[i].id === tab + '-section');
    }

    // 同步桌面侧边栏高亮
    var sidebarItems = document.querySelectorAll('.sidebar-nav-item');
    for (var j = 0; j < sidebarItems.length; j++) {
      sidebarItems[j].classList.toggle('active', sidebarItems[j].getAttribute('data-tab') === tab);
    }

    // 同步移动端 Tab 高亮
    var mobileItems = document.querySelectorAll('.mobile-tab-item');
    for (var k = 0; k < mobileItems.length; k++) {
      mobileItems[k].classList.toggle('active', mobileItems[k].getAttribute('data-tab') === tab);
    }

    // 显示/隐藏 FAB（记账模块自己管理 FAB）
    var fab = document.getElementById('finance-fab');
    if (fab) {
      fab.style.display = tab === 'finance' ? 'flex' : 'none';
    }
  }

  /**
   * 渲染设置页
   */
  function renderSettings() {
    var section = document.getElementById('settings-section');
    var users = HeJuStorage.getUsers();
    if (!users) return;

    // 计算在一起天数
    var start = new Date(users.startDate);
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    start.setHours(0, 0, 0, 0);
    var days = Math.floor((today - start) / (1000 * 60 * 60 * 24));
    if (days < 0) days = 0;

    section.innerHTML = '' +
      '<div class="section-header">' +
        '<div class="section-title">设置</div>' +
      '</div>' +
      '<div class="settings-section">' +
        // 在一起天数
        '<div class="together-days">' +
          '<div class="days-label">我们已经在一起</div>' +
          '<div class="days-number">' + days + '</div>' +
          '<div class="days-label">天</div>' +
        '</div>' +
        // 个人信息
        '<div class="card">' +
          '<div class="card-title">个人信息</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">我的昵称</span>' +
            '<span class="settings-value"><input type="text" id="settings-user1" value="' + escapeHtml(users.user1) + '"></span>' +
          '</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">TA 的昵称</span>' +
            '<span class="settings-value"><input type="text" id="settings-user2" value="' + escapeHtml(users.user2) + '"></span>' +
          '</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">在一起的日子</span>' +
            '<span class="settings-value"><input type="date" id="settings-date" value="' + users.startDate + '"></span>' +
          '</div>' +
          '<div style="padding-top:12px">' +
            '<button class="btn btn-primary btn-block" id="settings-save-btn">保存修改</button>' +
          '</div>' +
        '</div>' +
        // 数据管理
        '<div class="card">' +
          '<div class="card-title">数据管理</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">导出 CSV（流水）</span>' +
            '<button class="btn btn-sm btn-outline" id="settings-export-csv">导出</button>' +
          '</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">导出 JSON（完整备份）</span>' +
            '<button class="btn btn-sm btn-outline" id="settings-export-json">备份</button>' +
          '</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">导入 JSON 恢复</span>' +
            '<button class="btn btn-sm btn-outline" id="settings-import-json">导入</button>' +
            '<input type="file" id="settings-import-file" accept=".json" style="display:none">' +
          '</div>' +
          '<div class="settings-item">' +
            '<span class="settings-label">清除所有数据</span>' +
            '<button class="btn btn-sm btn-outline" id="settings-clear-btn" style="color:var(--danger); border-color:var(--danger)">清除</button>' +
          '</div>' +
        '</div>' +
        // 版本信息
        '<div style="text-align:center; padding:20px; color:var(--text-hint); font-size:12px;">' +
          '合居 HeJu v0.1.0<br>数据存储在本地浏览器中' +
        '</div>' +
      '</div>';

    // 保存按钮
    document.getElementById('settings-save-btn').addEventListener('click', function () {
      var newUser1 = document.getElementById('settings-user1').value.trim() || '我';
      var newUser2 = document.getElementById('settings-user2').value.trim() || 'TA';
      var newDate = document.getElementById('settings-date').value;

      HeJuStorage.setUsers({
        user1: newUser1,
        user2: newUser2,
        startDate: newDate
      });

      // 刷新所有模块（因为昵称可能变了）
      Finance.init();
      Calendar.init();
      Daily.init();
      Parents.init();
      renderSettings();
      renderAlertBanners();

      // 简单提示
      this.textContent = '已保存 ✓';
      var btn = this;
      setTimeout(function () { btn.textContent = '保存修改'; }, 1500);
    });

    // 清除数据
    document.getElementById('settings-clear-btn').addEventListener('click', function () {
      if (confirm('确定要清除所有数据吗？此操作不可恢复。')) {
        localStorage.clear();
        location.reload();
      }
    });

    // 导出 CSV
    document.getElementById('settings-export-csv').addEventListener('click', function () {
      var txs = HeJuStorage.listTransactions();
      var users = HeJuStorage.getUsers();
      var u1 = users ? users.user1 : '我';
      var u2 = users ? users.user2 : 'TA';
      // UTF-8 BOM
      var bom = '﻿';
      var header = '日期,类型,金额,分类,付款人,分摊方式,账户,备注\n';
      var rows = '';
      for (var i = 0; i < txs.length; i++) {
        var t = txs[i];
        var payer = t.payer === 'me' ? u1 : (t.payer === 'partner' ? u2 : '共同');
        rows += t.date + ',' + (t.type === 'expense' ? '支出' : '收入') + ',' +
          t.amount.toFixed(2) + ',' + (t.category || '') + ',' +
          payer + ',' + (t.splitMode || 'AA') + ',' + (t.account || '') + ',' +
          '"' + (t.note || '').replace(/"/g, '""') + '"\n';
      }
      var blob = new Blob([bom + header + rows], { type: 'text/csv;charset=utf-8' });
      downloadBlob(blob, 'heju-export-' + todayStr() + '.csv');
    });

    // 导出 JSON
    document.getElementById('settings-export-json').addEventListener('click', function () {
      var allData = {};
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key.indexOf('heju_') === 0) {
          try { allData[key] = JSON.parse(localStorage.getItem(key)); }
          catch (e) { allData[key] = localStorage.getItem(key); }
        }
      }
      var json = JSON.stringify(allData, null, 2);
      var blob = new Blob([json], { type: 'application/json' });
      downloadBlob(blob, 'heju-backup-' + todayStr() + '.json');
    });

    // 导入 JSON
    document.getElementById('settings-import-json').addEventListener('click', function () {
      document.getElementById('settings-import-file').click();
    });
    document.getElementById('settings-import-file').addEventListener('change', function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        try {
          var data = JSON.parse(ev.target.result);
          if (confirm('导入将覆盖现有数据，确定继续？')) {
            for (var key in data) {
              if (data.hasOwnProperty(key) && key.indexOf('heju_') === 0) {
                localStorage.setItem(key, JSON.stringify(data[key]));
              }
            }
            location.reload();
          }
        } catch (err) {
          alert('文件格式错误，请选择有效的 JSON 备份文件');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + padZero(d.getMonth() + 1) + '-' + padZero(d.getDate());
  }

  // ========== 提醒横幅系统 ==========

  /**
   * 渲染提醒横幅
   * 普通提醒只在日历 Tab 顶部显示，父母生日在所有 Tab 顶部显示
   */
  function renderAlertBanners() {
    // 清除旧横幅
    var existing = document.getElementById('alert-banner-container');
    if (existing) existing.remove();
    document.body.classList.remove('has-alerts');

    // 从 Calendar 模块获取提醒列表
    var alerts = Calendar.checkAlerts();

    // 从 Parents 模块获取关怀提醒
    var careAlerts = Parents.checkCareAlerts();
    for (var c = 0; c < careAlerts.length; c++) {
      alerts.push(careAlerts[c]);
    }

    if (alerts.length === 0) return;

    var container = document.createElement('div');
    container.className = 'alert-banner-container';
    container.id = 'alert-banner-container';

    for (var i = 0; i < alerts.length; i++) {
      var alert = alerts[i];
      var bannerClass = 'alert-banner';
      if (alert.isParentBirthday) {
        bannerClass += ' alert-banner-parent';
      } else if (alert.type === 'care') {
        bannerClass += ' alert-banner-care';
      } else {
        bannerClass += ' alert-banner-normal';
      }

      var banner = document.createElement('div');
      banner.className = bannerClass;
      banner.setAttribute('data-alert-id', alert.id);
      banner.setAttribute('data-is-parent', alert.isParentBirthday ? 'true' : 'false');
      banner.innerHTML = '' +
        '<span class="alert-banner-text">' + alert.text + '</span>' +
        '<button class="alert-banner-close" data-alert-id="' + alert.id + '">✕</button>';

      container.appendChild(banner);
    }

    document.body.insertBefore(container, document.body.firstChild);
    document.body.classList.add('has-alerts');

    // 绑定关闭按钮
    var closeBtns = container.querySelectorAll('.alert-banner-close');
    for (var j = 0; j < closeBtns.length; j++) {
      closeBtns[j].addEventListener('click', function (e) {
        e.stopPropagation();
        var alertId = this.getAttribute('data-alert-id');
        // 标记为已关闭
        var dismissed = HeJuStorage.getDismissedAlerts();
        dismissed[alertId] = true;
        HeJuStorage.setDismissedAlerts(dismissed);

        // 移除该横幅
        var banner = this.parentElement;
        banner.remove();

        // 如果没有横幅了，移除容器
        var remaining = container.querySelectorAll('.alert-banner');
        if (remaining.length === 0) {
          container.remove();
          document.body.classList.remove('has-alerts');
        }
      });
    }
  }

  // ========== 工具函数 ==========

  function padZero(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
})();
