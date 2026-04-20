const state = {
  page: 1,
  limit: 50,
  type: '',
  search: '',
  dateFrom: '',
  dateTo: '',
  total: 0,
};

const EVENT_ICONS = {
  add: '+',
  change: '~',
  unlink: '-',
  addDir: '+/',
  unlinkDir: '-/',
};

const EVENT_LABELS = {
  add: '新建',
  change: '修改',
  unlink: '删除',
  addDir: '新建目录',
  unlinkDir: '删除目录',
};

function formatSize(bytes) {
  if (bytes == null) return '-';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function buildQuery() {
  const params = new URLSearchParams();
  params.set('page', state.page);
  params.set('limit', state.limit);
  if (state.type) params.set('type', state.type);
  if (state.search) params.set('search', state.search);
  if (state.dateFrom) params.set('dateFrom', state.dateFrom + 'T00:00:00.000Z');
  if (state.dateTo) params.set('dateTo', state.dateTo + 'T23:59:59.999Z');
  return params.toString();
}

async function loadEvents(append = false) {
  const cardsEl = document.getElementById('cards');
  const loadingEl = document.getElementById('loading');
  const loadMoreEl = document.getElementById('load-more');

  if (!append) {
    cardsEl.innerHTML = '';
    loadingEl.style.display = 'block';
  }

  try {
    const res = await fetch('/api/events?' + buildQuery());
    const data = await res.json();
    loadingEl.style.display = 'none';
    state.total = data.total;

    updateStats();
    renderCards(data.rows, append);

    loadMoreEl.style.display = data.page < data.totalPages ? 'block' : 'none';
  } catch (err) {
    loadingEl.style.display = 'none';
    cardsEl.innerHTML = '<div class="empty-state"><p>加载失败: ' + err.message + '</p></div>';
  }
}

async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    const stats = await res.json();
    updateStatsBar(stats);
  } catch {}
}

function updateStatsBar(stats) {
  const el = document.getElementById('stats');
  const typeHtml = stats.byType.map(t => `<span class="stat-item">${EVENT_LABELS[t.event_type] || t.event_type}: <span>${t.count}</span></span>`).join('');
  el.innerHTML = `<span class="stat-item">总计: <span>${stats.total}</span></span>` + typeHtml;
}

function updateStats() {
  const el = document.getElementById('stats');
  const existing = el.querySelector('.stat-item');
  if (!existing) {
    el.innerHTML = `<span class="stat-item">当前结果: <span>${state.total}</span> 条记录</span>`;
  }
}

function renderCards(events, append) {
  const cardsEl = document.getElementById('cards');
  if (!append && events.length === 0) {
    cardsEl.innerHTML = '<div class="empty-state"><p>暂无变更记录</p></div>';
    return;
  }

  const fragment = document.createDocumentFragment();
  events.forEach(ev => {
    const card = document.createElement('div');
    card.className = 'card';
    card.dataset.id = ev.id;

    let thumbnailHtml = '';
    if (ev.is_image) {
      thumbnailHtml = '<div class="card-thumbnail"><img src="/api/image/' + ev.id + '" alt="" loading="lazy"></div>';
    }

    card.innerHTML =
      '<div class="card-header">' +
        '<div class="card-event-icon ' + ev.event_type + '">' + (EVENT_ICONS[ev.event_type] || '?') + '</div>' +
        '<div class="card-path">' + escapeHtml(ev.file_path) + '</div>' +
      '</div>' +
      thumbnailHtml +
      '<div class="card-meta">' +
        '<span>' + formatTime(ev.timestamp) + '</span>' +
        '<span>' + formatSize(ev.file_size) + '</span>' +
      '</div>';

    card.addEventListener('click', () => onCardClick(ev));
    fragment.appendChild(card);
  });
  cardsEl.appendChild(fragment);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function onCardClick(ev) {
  if (ev.is_image) {
    openLightbox(ev);
  } else {
    openDetail(ev);
  }
}

function openLightbox(ev) {
  const lb = document.getElementById('lightbox');
  const img = document.getElementById('lightbox-img');
  const info = document.getElementById('lightbox-info');
  img.src = '/api/image/' + ev.id;
  info.textContent = ev.file_path + '  |  ' + formatSize(ev.file_size) + '  |  ' + formatTime(ev.timestamp);
  lb.style.display = 'flex';
}

function openDetail(ev) {
  const overlay = document.createElement('div');
  overlay.className = 'detail-overlay';
  overlay.innerHTML =
    '<div class="lightbox-backdrop"></div>' +
    '<div class="detail-panel">' +
      '<h3>' + (EVENT_LABELS[ev.event_type] || ev.event_type) + '</h3>' +
      '<div class="detail-row"><span class="label">路径</span><span class="value">' + escapeHtml(ev.file_path) + '</span></div>' +
      '<div class="detail-row"><span class="label">大小</span><span class="value">' + formatSize(ev.file_size) + '</span></div>' +
      '<div class="detail-row"><span class="label">扩展名</span><span class="value">' + (ev.file_ext || '-') + '</span></div>' +
      '<div class="detail-row"><span class="label">时间</span><span class="value">' + formatTime(ev.timestamp) + '</span></div>' +
      '<div class="detail-row"><span class="label">Hash</span><span class="value">' + (ev.content_hash || '-') + '</span></div>' +
    '</div>';

  overlay.addEventListener('click', (e) => {
    if (e.target.classList.contains('lightbox-backdrop') || e.target === overlay) {
      overlay.remove();
    }
  });
  document.body.appendChild(overlay);
}

// Event bindings
document.addEventListener('DOMContentLoaded', () => {
  // Type filter buttons
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.type = btn.dataset.type;
      state.page = 1;
      loadEvents();
    });
  });

  // Search input (debounced)
  let searchTimer;
  document.getElementById('search').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.search = e.target.value.trim();
      state.page = 1;
      loadEvents();
    }, 400);
  });

  // Date inputs
  document.getElementById('dateFrom').addEventListener('change', (e) => {
    state.dateFrom = e.target.value;
    state.page = 1;
    loadEvents();
  });
  document.getElementById('dateTo').addEventListener('change', (e) => {
    state.dateTo = e.target.value;
    state.page = 1;
    loadEvents();
  });

  // Load more
  document.getElementById('load-more-btn').addEventListener('click', () => {
    state.page++;
    loadEvents(true);
  });

  // Lightbox close
  const lb = document.getElementById('lightbox');
  lb.querySelector('.lightbox-backdrop').addEventListener('click', () => {
    lb.style.display = 'none';
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      lb.style.display = 'none';
      document.querySelector('.detail-overlay')?.remove();
    }
  });

  // Initial load
  loadEvents();
  loadStats();
});
