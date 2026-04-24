window.tab_asset = {
  _subtab: 'software',

  async render(container) {
    container.innerHTML = `
      <div class="asset-page">
        <div class="sub-tabs">
          <button class="sub-tab active" data-sub="software">已安装软件</button>
          <button class="sub-tab" data-sub="network">网络发现</button>
          <button class="sub-tab" data-sub="security">安全策略</button>
          <button class="sub-tab" data-sub="resource">网络资源</button>
        </div>
        <div id="asset-content"></div>
      </div>`;

    container.querySelectorAll('.sub-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._subtab = btn.dataset.sub;
        this._loadSubtab();
      });
    });

    await this._loadSubtab();
  },

  async _loadSubtab() {
    const el = document.getElementById('asset-content');
    if (this._subtab === 'software') await this._renderSoftware(el);
    else if (this._subtab === 'network') await this._renderNetwork(el);
    else if (this._subtab === 'security') await this._renderSecurity(el);
    else if (this._subtab === 'resource') await this._renderResource(el);
  },

  async _renderSoftware(el) {
    const apps = await utils.fetchJSON('/api/software');
    const userApps = apps.filter(a => !a.isSystem);
    const categories = [...new Set(userApps.map(a => {
      if (/chrome|safari|firefox|browser/i.test(a.name)) return '浏览器';
      if (/code|intellij|terminal|xcode|docker/i.test(a.name)) return '开发工具';
      if (/wechat|微信|dingtalk|lark|企业微信|telegram/i.test(a.name)) return '通讯';
      if (/wps|office|笔记|有道/i.test(a.name)) return '办公';
      if (/music|音乐|netease/i.test(a.name)) return '娱乐';
      if (/clash|vpn|proxy|旋风/i.test(a.name)) return '网络工具';
      return '其他';
    }))];

    el.innerHTML = `
      <div class="software-header">
        <input type="text" class="search-input" id="sw-search" placeholder="搜索应用名...">
        <select class="filter-select" id="sw-cat"><option value="">全部分类</option>${categories.map(c => `<option value="${c}">${c}</option>`).join('')}</select>
      </div>
      <div class="sw-count">${userApps.length} 个应用</div>
      <table class="app-table">
        <thead><tr><th></th><th>应用名</th><th>版本</th><th>分类</th><th>路径</th></tr></thead>
        <tbody id="sw-body"></tbody>
      </table>`;

    const renderList = () => {
      const search = document.getElementById('sw-search').value.toLowerCase();
      const cat = document.getElementById('sw-cat').value;
      const filtered = userApps.filter(a => {
        if (search && !a.name.toLowerCase().includes(search) && !(a.bundleId || '').toLowerCase().includes(search)) return false;
        if (cat) {
          const aCat = /chrome|safari|firefox|browser/i.test(a.name) ? '浏览器'
            : /code|intellij|terminal|xcode|docker/i.test(a.name) ? '开发工具'
            : /wechat|微信|dingtalk|lark|企业微信|telegram/i.test(a.name) ? '通讯'
            : /wps|office|笔记|有道/i.test(a.name) ? '办公'
            : /music|音乐|netease/i.test(a.name) ? '娱乐'
            : /clash|vpn|proxy|旋风/i.test(a.name) ? '网络工具' : '其他';
          if (aCat !== cat) return false;
        }
        return true;
      });
      const catOf = a => /chrome|safari|firefox|browser/i.test(a.name) ? '浏览器'
        : /code|intellij|terminal|xcode|docker/i.test(a.name) ? '开发工具'
        : /wechat|微信|dingtalk|lark|企业微信|telegram/i.test(a.name) ? '通讯'
        : /wps|office|笔记|有道/i.test(a.name) ? '办公'
        : /music|音乐|netease/i.test(a.name) ? '娱乐'
        : /clash|vpn|proxy|旋风/i.test(a.name) ? '网络工具' : '其他';
      const catColors = {'浏览器':'#2196f3','开发工具':'#9c27b0','通讯':'#4caf50','办公':'#ff9800','娱乐':'#e91e63','网络工具':'#00bcd4','其他':'#888'};
      document.getElementById('sw-body').innerHTML = filtered.map(a => {
        const c = catOf(a);
        return `<tr>
          <td><div class="app-icon-placeholder"></div></td>
          <td class="app-name">${utils.escapeHtml(a.name)}</td>
          <td class="app-ver">${a.version || '-'}</td>
          <td><span class="cat-badge" style="color:${catColors[c]};background:${catColors[c]}22">${c}</span></td>
          <td class="app-path">${utils.escapeHtml(a.instPath || '')}</td>
        </tr>`;
      }).join('');
    };
    renderList();
    document.getElementById('sw-search').addEventListener('input', renderList);
    document.getElementById('sw-cat').addEventListener('change', renderList);
  },

  async _renderNetwork(el) {
    const peers = await utils.fetchJSON('/api/peers');
    const segment = peers[0] ? peers[0].ip.replace(/\.\d+$/, '.x') : '-';
    el.innerHTML = `
      <div class="net-stats">
        <div class="stat-card border-orange"><div class="stat-label">发现设备</div><div class="stat-value">${peers.length}</div></div>
        <div class="stat-card border-blue"><div class="stat-label">扫描网段</div><div class="stat-value" style="font-size:16px">${segment}</div></div>
      </div>
      <div class="section-title">设备列表</div>
      <div class="device-list">
        ${peers.map(p => `<div class="device-chip">
          <span class="device-dot"></span>
          <span class="device-ip">${p.ip}</span>
          <span class="device-mac">${p.mac}</span>
        </div>`).join('')}
      </div>`;
  },

  async _renderSecurity(el) {
    const sec = await utils.fetchJSON('/api/security');
    el.innerHTML = `
      <div class="sec-section">
        <div class="section-title">弱密码规则</div>
        <div class="sec-content"><pre>${sec.weakPasswords ? utils.escapeHtml(sec.weakPasswords).substring(0, 500) + '...' : '无数据'}</pre></div>
      </div>
      <div class="sec-section">
        <div class="section-title">白名单路径</div>
        <div class="sec-content">${sec.whitePaths ? sec.whitePaths.map(p => `<code>${utils.escapeHtml(p)}</code>`).join(' ') : '无数据'}</div>
      </div>
      <div class="sec-section">
        <div class="section-title">应用/URL 分类</div>
        <div class="sec-content"><pre>${sec.appUrlClasses ? utils.escapeHtml(JSON.stringify(sec.appUrlClasses, null, 2)).substring(0, 500) : '无数据'}</pre></div>
      </div>
      <div class="sec-section">
        <div class="section-title">防勒索配置</div>
        <div class="sec-content">${sec.antiRansomware ? '<code style="color:#4caf50">已启用</code>' : '无数据'}</div>
      </div>`;
  },

  async _renderResource(el) {
    const load = async () => {
      const data = await utils.fetchJSON('/api/resource');
      el.innerHTML = `
        <div class="res-stats">
          <div class="stat-card border-red"><div class="stat-label">CPU</div><div class="stat-value">${data.totalCpu.toFixed(1)}%</div></div>
          <div class="stat-card border-green"><div class="stat-label">内存</div><div class="stat-value">${data.totalMem.toFixed(1)}%</div></div>
          <div class="stat-card border-blue"><div class="stat-label">网络连接</div><div class="stat-value">${data.connections.length}</div></div>
        </div>
        <div class="section-title">进程列表</div>
        <table class="app-table">
          <thead><tr><th>PID</th><th>CPU%</th><th>MEM%</th><th>命令</th></tr></thead>
          <tbody>${data.processes.map(p => `<tr>
            <td>${p.pid}</td><td>${p.cpu.toFixed(1)}</td><td>${p.mem.toFixed(1)}</td>
            <td class="app-path">${utils.escapeHtml(p.cmd)}</td>
          </tr>`).join('')}</tbody>
        </table>
        ${data.connections.length ? `<div class="section-title" style="margin-top:16px">网络连接</div>
        <div class="device-list">${data.connections.map(c => `<div class="device-chip"><span class="device-dot online"></span><code>${utils.escapeHtml(c)}</code></div>`).join('')}</div>` : ''}`;
    };
    await load();
    // Auto-refresh every 5s
    if (this._resInterval) clearInterval(this._resInterval);
    if (this._subtab === 'resource') {
      this._resInterval = setInterval(() => { if (this._subtab === 'resource') load(); }, 5000);
    }
  }
};
