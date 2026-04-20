# gxtcm File Monitor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Node.js service that monitors `/usr/local/.gxtcm/` for file changes, records them to SQLite, and displays them in a card-based web UI with image preview.

**Architecture:** Single Node.js process runs chokidar file watcher and Express web server. File changes are hashed and stored in SQLite. Frontend is a vanilla JS SPA that fetches events via REST API and renders cards with image thumbnails.

**Tech Stack:** Node.js, Express, chokidar, better-sqlite3, vanilla HTML/CSS/JS

---

### Task 1: Project initialization

**Files:**
- Create: `package.json`

- [ ] **Step 1: Initialize project and install dependencies**

```bash
cd ~/TestCode/gxtcm-monitor
npm init -y
npm install express chokidar better-sqlite3
```

- [ ] **Step 2: Update package.json scripts**

Set the `scripts` section in `package.json` to:

```json
{
  "start": "node src/index.js"
}
```

- [ ] **Step 3: Create directory structure**

```bash
mkdir -p src public data
```

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: initialize project with dependencies"
```

---

### Task 2: SQLite database module

**Files:**
- Create: `src/db.js`

- [ ] **Step 1: Write db.js**

```js
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'monitor.db');

let db;

function init() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      event_type TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER,
      file_ext TEXT,
      is_image INTEGER DEFAULT 0,
      content_hash TEXT
    )
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_events_path ON events(file_path)`);
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call init() first.');
  return db;
}

function insertEvent(event) {
  const stmt = getDb().prepare(`
    INSERT INTO events (timestamp, event_type, file_path, file_size, file_ext, is_image, content_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(
    event.timestamp,
    event.event_type,
    event.file_path,
    event.file_size,
    event.file_ext,
    event.is_image ? 1 : 0,
    event.content_hash
  );
}

function getLastHash(filePath) {
  const row = getDb().prepare(
    'SELECT content_hash FROM events WHERE file_path = ? ORDER BY id DESC LIMIT 1'
  ).get(filePath);
  return row ? row.content_hash : null;
}

function queryEvents({ page = 1, limit = 50, type, search, dateFrom, dateTo } = {}) {
  let sql = 'SELECT * FROM events WHERE 1=1';
  const params = [];

  if (type) {
    sql += ' AND event_type = ?';
    params.push(type);
  }
  if (search) {
    sql += ' AND file_path LIKE ?';
    params.push(`%${search}%`);
  }
  if (dateFrom) {
    sql += ' AND timestamp >= ?';
    params.push(dateFrom);
  }
  if (dateTo) {
    sql += ' AND timestamp <= ?';
    params.push(dateTo);
  }

  const countSql = sql.replace('SELECT *', 'SELECT COUNT(*) as total');
  const total = getDb().prepare(countSql).get(...params).total;

  sql += ' ORDER BY id DESC LIMIT ? OFFSET ?';
  params.push(limit, (page - 1) * limit);

  const rows = getDb().prepare(sql).all(...params);
  return { rows, total, page, limit, totalPages: Math.ceil(total / limit) };
}

function getEventById(id) {
  return getDb().prepare('SELECT * FROM events WHERE id = ?').get(id);
}

function getStats() {
  const total = getDb().prepare('SELECT COUNT(*) as count FROM events').get().count;
  const byType = getDb().prepare(
    'SELECT event_type, COUNT(*) as count FROM events GROUP BY event_type ORDER BY count DESC'
  ).all();
  const byDate = getDb().prepare(
    `SELECT DATE(timestamp) as date, COUNT(*) as count FROM events
     GROUP BY DATE(timestamp) ORDER BY date DESC LIMIT 30`
  ).all();
  return { total, byType, byDate };
}

module.exports = { init, getDb, insertEvent, getLastHash, queryEvents, getEventById, getStats };
```

- [ ] **Step 2: Verify module loads without error**

```bash
cd ~/TestCode/gxtcm-monitor && node -e "const db = require('./src/db'); db.init(); console.log('OK'); process.exit(0)"
```

Expected: `OK`

- [ ] **Step 3: Commit**

```bash
git add src/db.js
git commit -m "feat: add SQLite database module"
```

---

### Task 3: File watcher module

**Files:**
- Create: `src/watcher.js`

- [ ] **Step 1: Write watcher.js**

```js
const chokidar = require('chokidar');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { insertEvent, getLastHash } = require('./db');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.icns']);

const WATCH_PATH = process.env.WATCH_PATH || '/usr/local/.gxtcm';

function getFileHash(filePath) {
  try {
    const data = fs.readFileSync(filePath);
    return crypto.createHash('md5').update(data).digest('hex');
  } catch {
    return null;
  }
}

function getFileSize(filePath) {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return null;
  }
}

function handleEvent(eventType, filePath) {
  const relPath = path.relative(WATCH_PATH, filePath);
  const ext = path.extname(filePath).toLowerCase();
  const isImage = IMAGE_EXTS.has(ext) ? 1 : 0;

  if (eventType === 'unlink' || eventType === 'unlinkDir') {
    insertEvent({
      timestamp: new Date().toISOString(),
      event_type: eventType,
      file_path: relPath,
      file_size: null,
      file_ext: ext || null,
      is_image: isImage,
      content_hash: null,
    });
    return;
  }

  const hash = getFileHash(filePath);
  const lastHash = getLastHash(relPath);

  if (hash && hash === lastHash) return;

  insertEvent({
    timestamp: new Date().toISOString(),
    event_type: eventType,
    file_path: relPath,
    file_size: getFileSize(filePath),
    file_ext: ext || null,
    is_image: isImage,
    content_hash: hash,
  });
}

function startWatcher() {
  const watcher = chokidar.watch(WATCH_PATH, {
    ignoreInitial: true,
    persistent: true,
    depth: 10,
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100,
    },
  });

  watcher
    .on('add', (path) => handleEvent('add', path))
    .on('change', (path) => handleEvent('change', path))
    .on('unlink', (path) => handleEvent('unlink', path))
    .on('addDir', (path) => handleEvent('addDir', path))
    .on('unlinkDir', (path) => handleEvent('unlinkDir', path))
    .on('error', (error) => console.error('Watcher error:', error))
    .on('ready', () => console.log(`Watching: ${WATCH_PATH}`));

  return watcher;
}

module.exports = { startWatcher, WATCH_PATH };
```

- [ ] **Step 2: Verify watcher module loads**

```bash
cd ~/TestCode/gxtcm-monitor && node -e "const w = require('./src/watcher'); console.log('OK, watch path:', w.WATCH_PATH)"
```

Expected: `OK, watch path: /usr/local/.gxtcm`

- [ ] **Step 3: Commit**

```bash
git add src/watcher.js
git commit -m "feat: add file watcher module with hash dedup"
```

---

### Task 4: Express server module

**Files:**
- Create: `src/server.js`

- [ ] **Step 1: Write server.js**

```js
const express = require('express');
const path = require('path');
const fs = require('fs');
const { queryEvents, getEventById, getStats } = require('./db');
const { WATCH_PATH } = require('./watcher');

function createServer() {
  const app = express();

  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/events', (req, res) => {
    const { page, limit, type, search, dateFrom, dateTo } = req.query;
    try {
      const result = queryEvents({
        page: parseInt(page) || 1,
        limit: parseInt(limit) || 50,
        type,
        search,
        dateFrom,
        dateTo,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/image/:id', (req, res) => {
    try {
      const event = getEventById(req.params.id);
      if (!event || !event.is_image) {
        return res.status(404).send('Not found');
      }
      const fullPath = path.join(WATCH_PATH, event.file_path);
      if (!fs.existsSync(fullPath)) {
        return res.status(404).send('File deleted');
      }
      const ext = (event.file_ext || '.png').toLowerCase();
      const mimeMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.icns': 'image/icns',
      };
      res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
      fs.createReadStream(fullPath).pipe(res);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/stats', (req, res) => {
    try {
      res.json(getStats());
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return app;
}

module.exports = { createServer };
```

- [ ] **Step 2: Verify server module loads**

```bash
cd ~/TestCode/gxtcm-monitor && node -e "const { createServer } = require('./src/server'); const app = createServer(); console.log('OK, routes:', app._router.stack.filter(r => r.route).map(r => r.route.path).join(', '))"
```

Expected: `OK, routes: /api/events, /api/image/:id, /api/stats`

- [ ] **Step 3: Commit**

```bash
git add src/server.js
git commit -m "feat: add Express server with API routes"
```

---

### Task 5: Application entry point

**Files:**
- Create: `src/index.js`

- [ ] **Step 1: Write index.js**

```js
const { init } = require('./db');
const { startWatcher } = require('./watcher');
const { createServer } = require('./server');

const PORT = process.env.PORT || 3000;

function main() {
  init();
  startWatcher();
  const app = createServer();
  app.listen(PORT, () => {
    console.log(`gxtcm monitor running at http://localhost:${PORT}`);
  });
}

main();
```

- [ ] **Step 2: Quick smoke test — start and stop**

```bash
cd ~/TestCode/gxtcm-monitor && timeout 3 node src/index.js || true
```

Expected: prints `Watching: /usr/local/.gxtcm` and `gxtcm monitor running at http://localhost:3000`, then exits after 3 seconds.

- [ ] **Step 3: Commit**

```bash
git add src/index.js
git commit -m "feat: add application entry point"
```

---

### Task 6: Frontend HTML

**Files:**
- Create: `public/index.html`

- [ ] **Step 1: Write index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>gxtcm 文件监控</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header>
    <h1>gxtcm File Monitor</h1>
    <div class="filters">
      <input type="text" id="search" placeholder="搜索文件名...">
      <input type="date" id="dateFrom">
      <span class="filter-sep">~</span>
      <input type="date" id="dateTo">
      <div class="type-filters">
        <button class="type-btn active" data-type="">全部</button>
        <button class="type-btn" data-type="add">新建</button>
        <button class="type-btn" data-type="change">修改</button>
        <button class="type-btn" data-type="unlink">删除</button>
      </div>
    </div>
  </header>
  <main>
    <div id="stats" class="stats-bar"></div>
    <div id="cards" class="card-grid"></div>
    <div id="loading" class="loading" style="display:none">加载中...</div>
    <div id="load-more" class="load-more" style="display:none">
      <button id="load-more-btn">加载更多</button>
    </div>
  </main>
  <div id="lightbox" class="lightbox" style="display:none">
    <div class="lightbox-backdrop"></div>
    <div class="lightbox-content">
      <img id="lightbox-img" src="" alt="">
      <div id="lightbox-info" class="lightbox-info"></div>
    </div>
  </div>
  <script src="/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Commit**

```bash
git add public/index.html
git commit -m "feat: add frontend HTML structure"
```

---

### Task 7: Frontend CSS

**Files:**
- Create: `public/style.css`

- [ ] **Step 1: Write style.css**

```css
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: #1a1a2e;
  color: #e0e0e0;
  min-height: 100vh;
}

header {
  background: #16213e;
  padding: 16px 24px;
  border-bottom: 1px solid #0f3460;
  position: sticky;
  top: 0;
  z-index: 10;
}

header h1 {
  font-size: 18px;
  color: #e94560;
  margin-bottom: 12px;
}

.filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.filters input[type="text"] {
  background: #1a1a2e;
  border: 1px solid #0f3460;
  color: #e0e0e0;
  padding: 6px 12px;
  border-radius: 6px;
  width: 200px;
  font-size: 13px;
}

.filters input[type="date"] {
  background: #1a1a2e;
  border: 1px solid #0f3460;
  color: #e0e0e0;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 13px;
}

.filter-sep { color: #555; }

.type-filters { display: flex; gap: 4px; }

.type-btn {
  background: #1a1a2e;
  border: 1px solid #0f3460;
  color: #888;
  padding: 4px 12px;
  border-radius: 14px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.2s;
}

.type-btn:hover { border-color: #e94560; color: #e0e0e0; }

.type-btn.active {
  background: #e94560;
  border-color: #e94560;
  color: #fff;
}

.stats-bar {
  display: flex;
  gap: 16px;
  padding: 12px 24px;
  font-size: 13px;
  color: #888;
  border-bottom: 1px solid #0f3460;
}

.stats-bar .stat-item span { color: #e94560; font-weight: bold; }

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
  padding: 20px 24px;
}

.card {
  background: #16213e;
  border-radius: 10px;
  padding: 14px;
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s;
  border: 1px solid #0f3460;
}

.card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(233, 69, 96, 0.15);
  border-color: #e94560;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.card-event-icon {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: bold;
  flex-shrink: 0;
}

.card-event-icon.add { background: #1b5e2022; color: #4caf50; }
.card-event-icon.change { background: #1565c022; color: #2196f3; }
.card-event-icon.unlink { background: #b71c1c22; color: #f44336; }
.card-event-icon.addDir { background: #4a148c22; color: #9c27b0; }
.card-event-icon.unlinkDir { background: #e6510022; color: #ff9800; }

.card-path {
  font-family: 'SF Mono', 'Menlo', monospace;
  font-size: 12px;
  color: #e0e0e0;
  word-break: break-all;
  line-height: 1.4;
}

.card-meta {
  display: flex;
  justify-content: space-between;
  margin-top: 10px;
  font-size: 11px;
  color: #666;
}

.card-thumbnail {
  margin-top: 10px;
  border-radius: 6px;
  overflow: hidden;
  background: #0f3460;
  max-height: 160px;
}

.card-thumbnail img {
  width: 100%;
  max-height: 160px;
  object-fit: cover;
  display: block;
}

.loading {
  text-align: center;
  padding: 40px;
  color: #555;
}

.load-more {
  text-align: center;
  padding: 20px;
}

.load-more button {
  background: #0f3460;
  border: 1px solid #1a1a2e;
  color: #e0e0e0;
  padding: 8px 24px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
}

.load-more button:hover { background: #e94560; }

/* Lightbox */
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
}

.lightbox-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
}

.lightbox-content {
  position: relative;
  max-width: 90vw;
  max-height: 90vh;
  text-align: center;
}

.lightbox-content img {
  max-width: 90vw;
  max-height: 80vh;
  border-radius: 8px;
}

.lightbox-info {
  color: #aaa;
  font-size: 13px;
  margin-top: 12px;
}

/* Detail panel */
.detail-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
}

.detail-overlay .lightbox-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
}

.detail-panel {
  position: relative;
  background: #16213e;
  border-radius: 12px;
  padding: 24px;
  min-width: 400px;
  max-width: 600px;
  border: 1px solid #0f3460;
}

.detail-panel h3 {
  color: #e94560;
  margin-bottom: 16px;
  font-size: 16px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #0f3460;
  font-size: 13px;
}

.detail-row .label { color: #888; }
.detail-row .value { color: #e0e0e0; font-family: 'SF Mono', monospace; }

.empty-state {
  text-align: center;
  padding: 60px 24px;
  color: #555;
}

.empty-state p { font-size: 15px; }
```

- [ ] **Step 2: Commit**

```bash
git add public/style.css
git commit -m "feat: add dark theme CSS styles"
```

---

### Task 8: Frontend JavaScript

**Files:**
- Create: `public/app.js`

- [ ] **Step 1: Write app.js**

```js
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
```

- [ ] **Step 2: Commit**

```bash
git add public/app.js
git commit -m "feat: add frontend JavaScript with filtering and lightbox"
```

---

### Task 9: Integration test and .gitignore

**Files:**
- Create: `.gitignore`

- [ ] **Step 1: Create .gitignore**

```
node_modules/
data/
.superpowers/
```

- [ ] **Step 2: Start the full application**

```bash
cd ~/TestCode/gxtcm-monitor && node src/index.js
```

Expected: `Watching: /usr/local/.gxtcm` and `gxtcm monitor running at http://localhost:3000`. Open http://localhost:3000 in browser and verify:
- Header with search and filters renders
- Cards appear when files change in `/usr/local/.gxtcm/`
- Image thumbnails show in cards
- Clicking image cards opens lightbox
- Clicking non-image cards shows detail panel
- Filters and search work

- [ ] **Step 3: Stop the server (Ctrl+C) and commit**

```bash
git add .gitignore
git commit -m "chore: add .gitignore"
```
