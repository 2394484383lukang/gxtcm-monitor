window.tab_screen = {
  _subtab: 'recordings',
  _date: null,

  async render(container) {
    container.innerHTML = `
      <div class="screen-page">
        <div class="sub-tabs">
          <button class="sub-tab active" data-sub="recordings">截屏录像</button>
          <button class="sub-tab" data-sub="files">文件变更</button>
        </div>
        <div id="screen-content"></div>
      </div>`;

    container.querySelectorAll('.sub-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.sub-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this._subtab = btn.dataset.sub;
        this._loadSubtab();
      });
    });

    const dates = await utils.fetchJSON('/api/screens/dates');
    this._date = dates[0]?.date || null;
    await this._loadSubtab();
  },

  async _loadSubtab() {
    const el = document.getElementById('screen-content');
    if (this._subtab === 'recordings') await this._renderRecordings(el);
    else await this._renderFiles(el);
  },

  async _renderRecordings(el) {
    const dates = await utils.fetchJSON('/api/screens/dates');
    const records = this._date ? await utils.fetchJSON(`/api/screens?date=${this._date}`) : [];

    el.innerHTML = `
      <div class="with-sidebar">
        <div class="sidebar">
          <div class="sidebar-section">
            <div class="sidebar-label">日期</div>
            ${dates.map(d => `<div class="sidebar-item${d.date === this._date ? ' active' : ''}" data-date="${d.date}">${d.date} (${d.count})</div>`).join('')}
          </div>
        </div>
        <div class="main-content">
          ${records.length === 0 ? '<div class="empty-state"><p>当天无屏幕录制</p></div>' : `
            <div class="section-title">截屏快照</div>
            <div class="screen-grid">
              ${records.filter(r => r.jpg).map(r => `
                <div class="screen-thumb" data-jpg="${utils.escapeHtml(r.jpg)}">
                  <img src="/api/screen-file?path=${encodeURIComponent(r.jpg)}" alt="${r.time}" loading="lazy">
                  <div class="screen-time">${r.time}</div>
                </div>
              `).join('')}
            </div>
            <div class="section-title" style="margin-top:16px">录像片段</div>
            <div class="video-list">
              ${records.filter(r => r.mp4).map(r => `
                <div class="video-item" data-mp4="${utils.escapeHtml(r.mp4)}">
                  <div class="video-play-btn">▶</div>
                  <div class="video-info">
                    <div>${r.time}</div>
                    <div>${utils.formatSize(r.mp4Size)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </div>`;

    // Sidebar click handlers
    el.querySelectorAll('.sidebar-item').forEach(item => {
      item.addEventListener('click', () => {
        this._date = item.dataset.date;
        this._renderRecordings(el);
      });
    });

    // Thumbnail click -> lightbox image
    el.querySelectorAll('.screen-thumb').forEach(thumb => {
      thumb.addEventListener('click', () => {
        const lb = document.getElementById('lightbox');
        const img = document.getElementById('lightbox-img');
        const vid = document.getElementById('lightbox-video');
        img.src = `/api/screen-file?path=${encodeURIComponent(thumb.dataset.jpg)}`;
        img.style.display = 'block';
        vid.style.display = 'none';
        document.getElementById('lightbox-info').textContent = thumb.querySelector('.screen-time').textContent;
        lb.style.display = 'flex';
      });
    });

    // Video click -> lightbox video
    el.querySelectorAll('.video-item').forEach(item => {
      item.addEventListener('click', () => {
        const lb = document.getElementById('lightbox');
        const img = document.getElementById('lightbox-img');
        const vid = document.getElementById('lightbox-video');
        vid.src = `/api/screen-file?path=${encodeURIComponent(item.dataset.mp4)}`;
        vid.style.display = 'block';
        img.style.display = 'none';
        document.getElementById('lightbox-info').textContent = '';
        lb.style.display = 'flex';
        vid.play();
      });
    });
  },

  async _renderFiles(el) {
    const state = { page: 1, limit: 50, type: '', search: '' };
    const load = async () => {
      const params = new URLSearchParams({ page: state.page, limit: state.limit });
      if (state.type) params.set('type', state.type);
      if (state.search) params.set('search', state.search);
      const data = await utils.fetchJSON('/api/events?' + params);

      const EVENT_ICONS = { add: '+', change: '~', unlink: '-', addDir: '+/', unlinkDir: '-/' };
      const EVENT_LABELS = { add: '新建', change: '修改', unlink: '删除', addDir: '新建目录', unlinkDir: '删除目录' };

      el.innerHTML = `
        <div class="files-page">
          <div class="files-toolbar">
            <input type="text" class="search-input" id="file-search" placeholder="搜索文件名..." value="${state.search}">
            <div class="type-filters">
              <button class="type-btn${!state.type ? ' active' : ''}" data-type="">全部</button>
              <button class="type-btn${state.type === 'add' ? ' active' : ''}" data-type="add">新建</button>
              <button class="type-btn${state.type === 'change' ? ' active' : ''}" data-type="change">修改</button>
              <button class="type-btn${state.type === 'unlink' ? ' active' : ''}" data-type="unlink">删除</button>
            </div>
          </div>
          <div class="card-grid">
            ${data.rows.map(ev => {
              let thumb = ev.is_image ? `<div class="card-thumbnail"><img src="/api/image/${ev.id}" alt="" loading="lazy"></div>` : '';
              return `<div class="card" data-id="${ev.id}">
                <div class="card-header">
                  <div class="card-event-icon ${ev.event_type}">${EVENT_ICONS[ev.event_type] || '?'}</div>
                  <div class="card-path">${utils.escapeHtml(ev.file_path)}</div>
                </div>
                ${thumb}
                <div class="card-meta">
                  <span>${utils.formatTime(ev.timestamp)}</span>
                  <span>${utils.formatSize(ev.file_size)}</span>
                </div>
              </div>`;
            }).join('')}
          </div>
          ${data.page < data.totalPages ? '<div class="load-more"><button id="load-more-btn">加载更多</button></div>' : ''}
        </div>`;

      // Event handlers
      el.querySelector('#file-search')?.addEventListener('input', (e) => {
        state.search = e.target.value.trim();
        state.page = 1;
        load();
      });
      el.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          state.type = btn.dataset.type;
          state.page = 1;
          load();
        });
      });
      el.querySelector('#load-more-btn')?.addEventListener('click', () => {
        state.page++;
        // append mode - just reload for simplicity
        load();
      });
    };
    await load();
  }
};
