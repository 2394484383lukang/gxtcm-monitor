window.tab_overview = {
  async render(container) {
    container.innerHTML = '<div class="loading">加载中...</div>';
    const data = await utils.fetchJSON('/api/overview');

    container.innerHTML = `
      <div class="overview-page">
        <div class="status-bar">
          <span class="status-dot"></span>
          <span class="status-text">监控中</span>
          <span class="status-update">更新于 ${data.lastUpdate}</span>
        </div>
        <div class="stat-cards">
          <div class="stat-card border-red">
            <div class="stat-label">今日活动</div>
            <div class="stat-value">${data.todayActivityCount}</div>
            <div class="stat-desc">次窗口切换</div>
          </div>
          <div class="stat-card border-green">
            <div class="stat-label">活跃时长</div>
            <div class="stat-value">${utils.formatDuration(data.activeTime)}</div>
            <div class="stat-desc">今日总活跃</div>
          </div>
          <div class="stat-card border-blue">
            <div class="stat-label">屏幕截取</div>
            <div class="stat-value">${data.screenCount}</div>
            <div class="stat-desc">截屏 + 录像</div>
          </div>
          <div class="stat-card border-orange">
            <div class="stat-label">发现设备</div>
            <div class="stat-value">${data.deviceCount}</div>
            <div class="stat-desc">局域网设备</div>
          </div>
        </div>
        <div class="overview-bottom">
          <div class="overview-apps">
            <div class="section-title">今日应用使用</div>
            ${data.topApps.map(a => {
              const color = utils.APP_COLORS[a.app] || '#888';
              const maxDur = data.topApps[0]?.duration || 1;
              const pct = Math.round((a.duration / maxDur) * 100);
              return `<div class="app-bar-row">
                <div class="app-bar-label"><span style="color:${color}">${utils.escapeHtml(a.app)}</span><span class="app-bar-dur">${utils.formatDuration(a.duration)}</span></div>
                <div class="app-bar-track"><div class="app-bar-fill" style="width:${pct}%;background:${color}"></div></div>
              </div>`;
            }).join('')}
          </div>
          <div class="overview-alerts">
            <div class="section-title">近期发现</div>
            ${data.alerts.map(a => `<div class="alert-row">
              <span class="alert-dot" style="background:${a.icon === 'red' ? '#e94560' : a.icon === 'blue' ? '#2196f3' : a.icon === 'orange' ? '#ff9800' : '#4caf50'}"></span>
              <span class="alert-text">${utils.escapeHtml(a.text)}</span>
              <span class="alert-time">${a.time}</span>
            </div>`).join('')}
          </div>
        </div>
      </div>`;
  }
};
