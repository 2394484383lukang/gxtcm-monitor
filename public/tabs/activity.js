window.tab_activity = {
  _date: null,
  _app: null,

  async render(container) {
    const dates = await utils.fetchJSON('/api/activities/dates');
    this._date = dates[0] || null;
    this._app = null;

    container.innerHTML = `
      <div class="with-sidebar">
        <div class="sidebar" id="activity-sidebar">
          <div class="sidebar-section">
            <div class="sidebar-label">日期</div>
            <div id="act-dates"></div>
          </div>
          <div class="sidebar-section">
            <div class="sidebar-label">应用过滤</div>
            <div id="act-apps"></div>
          </div>
        </div>
        <div class="main-content" id="activity-main"></div>
      </div>`;

    this._renderDates(dates);
    await this._loadApps();
    await this._loadData();
  },

  _renderDates(dates) {
    const el = document.getElementById('act-dates');
    el.innerHTML = dates.map(d => {
      const isToday = d === new Date().toISOString().slice(0, 10);
      const active = d === this._date ? ' active' : '';
      return `<div class="sidebar-item${active}" data-date="${d}">${d}${isToday ? ' (今天)' : ''}</div>`;
    }).join('');
    el.querySelectorAll('.sidebar-item').forEach(item => {
      item.addEventListener('click', () => {
        this._date = item.dataset.date;
        this._app = null;
        this._renderDates(dates);
        this._loadApps();
        this._loadData();
      });
    });
  },

  async _loadApps() {
    const apps = await utils.fetchJSON(`/api/activities/apps?date=${this._date || ''}`);
    const el = document.getElementById('act-apps');
    el.innerHTML = `<div class="sidebar-item${!this._app ? ' active' : ''}" data-app="">全部应用</div>` +
      apps.map(a => {
        const color = utils.APP_COLORS[a] || '#888';
        const active = a === this._app ? ' active' : '';
        return `<div class="sidebar-item${active}" data-app="${utils.escapeHtml(a)}"><span class="app-dot" style="background:${color}"></span>${utils.escapeHtml(a)}</div>`;
      }).join('');
    el.querySelectorAll('.sidebar-item').forEach(item => {
      item.addEventListener('click', () => {
        this._app = item.dataset.app || null;
        el.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        this._loadData();
      });
    });
  },

  async _loadData() {
    const main = document.getElementById('activity-main');
    main.innerHTML = '<div class="loading">加载中...</div>';

    const [activities, stats] = await Promise.all([
      utils.fetchJSON(`/api/activities?date=${this._date || ''}&app=${this._app || ''}&limit=9999`),
      utils.fetchJSON(`/api/activities/stats?date=${this._date || ''}`),
    ]);

    // Group by hour
    const hours = {};
    for (const a of activities) {
      const h = a.time.slice(0, 2) + ':00';
      if (!hours[h]) hours[h] = [];
      hours[h].push(a);
    }
    const sortedHours = Object.keys(hours).sort();

    main.innerHTML = `
      <div class="act-header">
        <div class="act-date">${this._date || '全部'}</div>
        <div class="act-stats">
          <span class="act-stat active">活跃 ${utils.formatDuration(stats.active)}</span>
          <span class="act-stat">闲置 ${utils.formatDuration(stats.afk)}</span>
          <span class="act-stat">锁屏 ${utils.formatDuration(stats.lock)}</span>
        </div>
      </div>
      <div class="act-timeline">
        ${sortedHours.map(h => `
          <div class="act-hour-header">${h}</div>
          ${hours[h].map(a => {
            const color = utils.APP_COLORS[a.app] || '#888';
            const isSensitive = utils.SENSITIVE_KEYWORDS.some(k => (a.title || '').toLowerCase().includes(k));
            const sensitiveClass = isSensitive ? ' sensitive' : '';
            const durBadge = a.duration > 60 ? `<span class="dur-badge" style="background:${color}">${utils.formatDuration(a.duration)}</span>` : '';
            const sensitiveBadge = isSensitive ? '<span class="sensitive-badge">敏感</span>' : '';
            return `<div class="act-row${sensitiveClass}">
              <div class="act-bar" style="background:${color}"></div>
              <div class="act-info">
                <div class="act-title">${utils.escapeHtml(a.title)}</div>
                <div class="act-meta">${a.time} · ${utils.escapeHtml(a.app)} · ${a.duration}s</div>
              </div>
              ${durBadge}${sensitiveBadge}
            </div>`;
          }).join('')}
        `).join('')}
      </div>`;
  }
};
