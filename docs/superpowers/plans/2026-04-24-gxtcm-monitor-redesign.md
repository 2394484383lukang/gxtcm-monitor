# GXTCM Monitor Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking tracking. **Use Sonnet model (`claude-sonnet-4-6`) for all code implementation.**

**Goal:** Transform gxtcm-monitor from a simple file-change watcher into a comprehensive read-only monitoring dashboard that surfaces all structured data from `/usr/local/.gxtcm`.

**Architecture:** Express backend with parser modules that read `.gxtcm` data files into SQLite cache. Vanilla JS frontend with 4-tab SPA layout (概览/活动日志/资产安全/屏幕文件). Each tab has its own JS module. Parsers are read-only — never write to `.gxtcm`.

**Tech Stack:** Express 5, better-sqlite3, chokidar 4, vanilla JS (no framework), dark CSS theme.

**Spec:** `docs/superpowers/specs/2026-04-24-gxtcm-monitor-redesign.md`

---

## File Structure

### Created files:
- `src/parsers/activity.js` — Parse `tcmuih/actinfo/*` JSON
- `src/parsers/software.js` — Parse `cache/software_info.json`
- `src/parsers/network.js` — Parse `kvstore/peer_infos`
- `src/parsers/security.js` — Parse kvstore security files
- `src/parsers/screen.js` — Scan `largefile/cacheableData/*/screen_record/`
- `src/parsers/resource.js` — Collect GXTCM process stats via `ps`
- `src/parsers/index.js` — Orchestrator: run all parsers on startup
- `public/tabs/overview.js` — Overview tab rendering
- `public/tabs/activity.js` — Activity log tab rendering
- `public/tabs/asset.js` — Asset/security tab rendering
- `public/tabs/screen.js` — Screen & files tab rendering

### Modified files:
- `src/db.js` — Add new tables (activities, scan_cache)
- `src/watcher.js` — Extend to watch key files and trigger re-parse
- `src/server.js` — Rewrite with all new API routes
- `src/index.js` — Add parser initialization on startup
- `public/index.html` — Rewrite as SPA shell with tabs
- `public/style.css` — Rewrite with full dark theme
- `public/app.js` — Rewrite as tab router

---

## Task 1: Extend Database Schema

**Files:**
- Modify: `src/db.js`

- [ ] **Step 1: Add `activities` and `scan_cache` table creation to `db.js`**

Add these table creations inside the existing `init()` function, after the existing `events` table creation:

```js
db.exec(`
  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    app TEXT,
    title TEXT,
    duration INTEGER,
    state INTEGER,
    parsed_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_activities_app ON activities(app)`);

db.exec(`
  CREATE TABLE IF NOT EXISTS scan_cache (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);
```

Add these new exported functions after the existing ones:

```js
function insertActivity(act) {
  const stmt = getDb().prepare(`
    INSERT OR IGNORE INTO activities (date, time, app, title, duration, state)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(act.date, act.time, act.app, act.title, act.duration, act.state);
}

function queryActivities({ date, app, limit = 200 } = {}) {
  let sql = 'SELECT * FROM activities WHERE 1=1';
  const params = [];
  if (date) { sql += ' AND date = ?'; params.push(date); }
  if (app) { sql += ' AND app = ?'; params.push(app); }
  sql += ' ORDER BY date DESC, time ASC LIMIT ?';
  params.push(limit);
  return getDb().prepare(sql).all(...params);
}

function getActivitiesDates() {
  return getDb().prepare(
    'SELECT DISTINCT date FROM activities ORDER BY date DESC'
  ).all().map(r => r.date);
}

function getActivitiesApps(date) {
  const sql = date
    ? 'SELECT DISTINCT app FROM activities WHERE date = ? ORDER BY app'
    : 'SELECT DISTINCT app FROM activities ORDER BY app';
  const params = date ? [date] : [];
  return getDb().prepare(sql).all(...params).map(r => r.app);
}

function setScanCache(key, data) {
  const json = typeof data === 'string' ? data : JSON.stringify(data);
  getDb().prepare(
    'INSERT OR REPLACE INTO scan_cache (key, data, updated_at) VALUES (?, ?, datetime("now"))'
  ).run(key, json);
}

function getScanCache(key) {
  const row = getDb().prepare('SELECT data, updated_at FROM scan_cache WHERE key = ?').get(key);
  if (!row) return null;
  try { return { data: JSON.parse(row.data), updated_at: row.updated_at }; }
  catch { return { data: row.data, updated_at: row.updated_at }; }
}

function clearActivities() {
  getDb().prepare('DELETE FROM activities').run();
}
```

Update the `module.exports` at the bottom:

```js
module.exports = {
  init, getDb, insertEvent, getLastHash, queryEvents, getEventById, getStats,
  insertActivity, queryActivities, getActivitiesDates, getActivitiesApps,
  setScanCache, getScanCache, clearActivities
};
```

- [ ] **Step 2: Start the server and verify tables are created**

Run: `node src/index.js &` then `sqlite3 data/monitor.db ".tables"`

Expected: Should see `events`, `activities`, and `scan_cache` tables. Kill the server after.

- [ ] **Step 3: Commit**

```bash
git add src/db.js
git commit -m "feat: extend db schema with activities and scan_cache tables"
```

---

## Task 2: Activity Parser

**Files:**
- Create: `src/parsers/activity.js`

- [ ] **Step 1: Create the activity parser**

```js
const fs = require('fs');
const path = require('path');
const { insertActivity, clearActivities, getActivitiesDates } = require('../db');

const ACTINFO_DIR = '/usr/local/.gxtcm/tcmuih/actinfo';

function parseActivityFile(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    const results = [];

    if (!data.dataRows || !data.dataRows['程序']) return results;

    const programs = data.dataRows['程序'];
    for (const [time, entry] of Object.entries(programs)) {
      results.push({
        date: data.basic.date,
        time,
        app: (entry.a || '').toLowerCase(),
        title: entry.c || '',
        duration: entry.d || 0,
        state: entry.s || 0,
      });
    }
    return results;
  } catch {
    return [];
  }
}

function parseAll() {
  if (!fs.existsSync(ACTINFO_DIR)) return 0;

  const files = fs.readdirSync(ACTINFO_DIR).filter(f => f.match(/^\d{4}-\d{2}-\d{2}$/));
  let count = 0;

  for (const file of files) {
    const fullPath = path.join(ACTINFO_DIR, file);
    const activities = parseActivityFile(fullPath);
    for (const act of activities) {
      insertActivity(act);
      count++;
    }
  }

  return count;
}

function parseFile(filePath) {
  const activities = parseActivityFile(filePath);
  for (const act of activities) {
    insertActivity(act);
  }
  return activities.length;
}

module.exports = { parseAll, parseFile, ACTINFO_DIR };
```

- [ ] **Step 2: Test the parser manually**

Run: `node -e "require('./src/db').init(); const p = require('./src/parsers/activity'); console.log('Parsed:', p.parseAll());"`

Expected: A number like `76` (the count of activity records parsed from today's file).

- [ ] **Step 3: Commit**

```bash
mkdir -p src/parsers
git add src/parsers/activity.js
git commit -m "feat: add activity parser for tcmuih/actinfo"
```

---

## Task 3: Software Parser

**Files:**
- Create: `src/parsers/software.js`

- [ ] **Step 1: Create the software parser**

```js
const fs = require('fs');
const { setScanCache } = require('../db');

const SOFTWARE_FILE = '/usr/local/.gxtcm/cache/software_info.json';

function parse() {
  if (!fs.existsSync(SOFTWARE_FILE)) return null;

  try {
    const raw = fs.readFileSync(SOFTWARE_FILE, 'utf-8');
    const apps = JSON.parse(raw);

    const categorized = apps.map(app => ({
      name: app.name,
      bundleId: app.bundleId,
      version: app.version,
      instPath: app.instPath,
      iconFile: app.iconFile,
      isSystem: app.instPath && app.instPath.startsWith('/System'),
      unique: app.unique,
    }));

    setScanCache('software', categorized);
    return categorized;
  } catch {
    return null;
  }
}

module.exports = { parse, SOFTWARE_FILE };
```

- [ ] **Step 2: Test the parser manually**

Run: `node -e "require('./src/db').init(); const p = require('./src/parsers/software'); const r = p.parse(); console.log('Apps:', r ? r.length : 0, 'System:', r ? r.filter(a=>a.isSystem).length : 0);"`

Expected: `Apps: 67 System: ~37`

- [ ] **Step 3: Commit**

```bash
git add src/parsers/software.js
git commit -m "feat: add software inventory parser"
```

---

## Task 4: Network Parser

**Files:**
- Create: `src/parsers/network.js`

- [ ] **Step 1: Create the network parser**

```js
const fs = require('fs');
const { setScanCache } = require('../db');

const PEERS_FILE = '/usr/local/.gxtcm/kvstore/peer_infos';

function parse() {
  if (!fs.existsSync(PEERS_FILE)) return null;

  try {
    const raw = fs.readFileSync(PEERS_FILE, 'utf-8');
    const peers = JSON.parse(raw);

    const devices = Object.entries(peers).map(([id, info]) => ({
      id,
      ip: info.ip,
      mac: info.mac,
    }));

    setScanCache('peers', devices);
    return devices;
  } catch {
    return null;
  }
}

module.exports = { parse, PEERS_FILE };
```

- [ ] **Step 2: Test the parser**

Run: `node -e "require('./src/db').init(); const p = require('./src/parsers/network'); const r = p.parse(); console.log('Devices:', r ? r.length : 0);"`

Expected: `Devices: 12`

- [ ] **Step 3: Commit**

```bash
git add src/parsers/network.js
git commit -m "feat: add network peers parser"
```

---

## Task 5: Security Parser

**Files:**
- Create: `src/parsers/security.js`

- [ ] **Step 1: Create the security parser**

```js
const fs = require('fs');
const { setScanCache } = require('../db');

const BASE = '/usr/local/.gxtcm/kvstore';

function readJsonFile(relPath) {
  const full = `${BASE}/${relPath}`;
  if (!fs.existsSync(full)) return null;
  try { return JSON.parse(fs.readFileSync(full, 'utf-8')); }
  catch { return null; }
}

function readTextFile(relPath) {
  const full = `${BASE}/${relPath}`;
  if (!fs.existsSync(full)) return null;
  try { return fs.readFileSync(full, 'utf-8'); }
  catch { return null; }
}

function parse() {
  const result = {
    weakPasswords: readTextFile('weak_passwords'),
    antiRansomware: readTextFile('anti_ransomware'),
    appUrlClasses: readJsonFile('app_url_classes'),
    customAppstore: readJsonFile('custom_appstore'),
    licLimit: readTextFile('lic_limit_alloc'),
    whitePaths: (() => {
      const f = '/usr/local/.gxtcm/das_extract/white_paths.json';
      if (!fs.existsSync(f)) return null;
      try { return JSON.parse(fs.readFileSync(f, 'utf-8')); }
      catch { return null; }
    })(),
  };

  setScanCache('security', result);
  return result;
}

module.exports = { parse };
```

- [ ] **Step 2: Test the parser**

Run: `node -e "require('./src/db').init(); const p = require('./src/parsers/security'); const r = p.parse(); console.log('weakPw:', !!r.weakPasswords, 'whitePaths:', r.whitePaths ? r.whitePaths.length : 0);"`

Expected: `weakPw: true whitePaths: 12`

- [ ] **Step 3: Commit**

```bash
git add src/parsers/security.js
git commit -m "feat: add security policies parser"
```

---

## Task 6: Screen Parser

**Files:**
- Create: `src/parsers/screen.js`

- [ ] **Step 1: Create the screen recordings scanner**

```js
const fs = require('fs');
const path = require('path');
const { setScanCache } = require('../db');

const BASE_DIR = '/usr/local/.gxtcm/largefile/cacheableData';

function scan() {
  if (!fs.existsSync(BASE_DIR)) return [];

  const days = fs.readdirSync(BASE_DIR)
    .filter(d => d.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort()
    .reverse();

  const allRecords = [];

  for (const day of days) {
    const recDir = path.join(BASE_DIR, day, 'screen_record');
    if (!fs.existsSync(recDir)) continue;

    const sessions = fs.readdirSync(recDir).filter(s => {
      try { return fs.statSync(path.join(recDir, s)).isDirectory(); }
      catch { return false; }
    });

    for (const session of sessions) {
      const sessionPath = path.join(recDir, session);
      const files = fs.readdirSync(sessionPath);
      const record = {
        date: day,
        sessionId: session,
        time: session.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$4:$5:$6'),
        jpg: null,
        mp4: null,
        jpgSize: 0,
        mp4Size: 0,
        path: sessionPath,
      };

      for (const f of files) {
        const fp = path.join(sessionPath, f);
        const stat = fs.statSync(fp);
        if (f.endsWith('.jpg')) {
          record.jpg = fp;
          record.jpgSize = stat.size;
        } else if (f.endsWith('.mp4')) {
          record.mp4 = fp;
          record.mp4Size = stat.size;
        }
      }

      if (record.jpg || record.mp4) allRecords.push(record);
    }
  }

  setScanCache('screens', allRecords);
  return allRecords;
}

module.exports = { scan, BASE_DIR };
```

- [ ] **Step 2: Test the scanner**

Run: `node -e "require('./src/db').init(); const p = require('./src/parsers/screen'); const r = p.scan(); console.log('Records:', r.length); if(r[0]) console.log('Sample:', r[0].date, r[0].time, 'jpg:', r[0].jpgSize, 'mp4:', r[0].mp4Size);"`

Expected: `Records: 7+` with size info for each.

- [ ] **Step 3: Commit**

```bash
git add src/parsers/screen.js
git commit -m "feat: add screen recordings scanner"
```

---

## Task 7: Resource Collector

**Files:**
- Create: `src/parsers/resource.js`

- [ ] **Step 1: Create the resource collector**

```js
const { execSync } = require('child_process');

function collect() {
  const result = { processes: [], totalCpu: 0, totalMem: 0, connections: [] };

  try {
    const psOutput = execSync(
      "ps aux | grep -i gxtcm | grep -v grep | awk '{print $2,$3,$4,$11}'",
      { encoding: 'utf-8', timeout: 5000 }
    );

    for (const line of psOutput.trim().split('\n')) {
      if (!line.trim()) continue;
      const [pid, cpu, mem, ...cmdParts] = line.trim().split(/\s+/);
      const cmd = cmdParts.join(' ');
      const cpuNum = parseFloat(cpu) || 0;
      const memNum = parseFloat(mem) || 0;
      result.processes.push({ pid: parseInt(pid), cpu: cpuNum, mem: memNum, cmd });
      result.totalCpu += cpuNum;
      result.totalMem += memNum;
    }
  } catch { /* no gxtcm processes */ }

  try {
    const pids = result.processes.map(p => p.pid).join(',');
    if (pids) {
      const lsofOutput = execSync(
        `lsof -P -n -p ${pids} 2>/dev/null | grep TCP | awk '{print $9}'`,
        { encoding: 'utf-8', timeout: 5000 }
      );
      result.connections = [...new Set(lsofOutput.trim().split('\n').filter(l => l.trim()))];
    }
  } catch { /* no connections */ }

  return result;
}

module.exports = { collect };
```

- [ ] **Step 2: Test the collector**

Run: `node -e "const r = require('./src/parsers/resource'); const d = r.collect(); console.log('Processes:', d.processes.length, 'CPU:', d.totalCpu.toFixed(1) + '%', 'Mem:', d.totalMem.toFixed(1) + '%', 'Connections:', d.connections.length);"`

Expected: Shows GXTCM process info if running, otherwise `Processes: 0`.

- [ ] **Step 3: Commit**

```bash
git add src/parsers/resource.js
git commit -m "feat: add GXTCM process resource collector"
```

---

## Task 8: Parser Orchestrator

**Files:**
- Create: `src/parsers/index.js`
- Modify: `src/index.js`
- Modify: `src/watcher.js`

- [ ] **Step 1: Create the parser orchestrator**

```js
const activity = require('./activity');
const software = require('./software');
const network = require('./network');
const security = require('./security');
const screen = require('./screen');
const resource = require('./resource');

function runAll() {
  console.log('Running parsers...');
  const actCount = activity.parseAll();
  console.log(`  Activity: ${actCount} records`);

  const apps = software.parse();
  console.log(`  Software: ${apps ? apps.length : 0} apps`);

  const peers = network.parse();
  console.log(`  Network: ${peers ? peers.length : 0} devices`);

  const sec = security.parse();
  console.log(`  Security: ${sec ? 'loaded' : 'none'}`);

  const screens = screen.scan();
  console.log(`  Screens: ${screens.length} recordings`);

  console.log('Parsers complete.');
}

module.exports = { runAll, activity, software, network, security, screen, resource };
```

- [ ] **Step 2: Update `src/index.js` to call parsers on startup**

Replace the entire content:

```js
const { init } = require('./db');
const { startWatcher } = require('./watcher');
const { createServer } = require('./server');
const parsers = require('./parsers');

const PORT = process.env.PORT || 4100;

function main() {
  init();
  parsers.runAll();
  startWatcher();
  const app = createServer();
  app.listen(PORT, () => {
    console.log(`gxtcm monitor running at http://localhost:${PORT}`);
  });
}

main();
```

- [ ] **Step 3: Extend `src/watcher.js` to trigger re-parse on key file changes**

Add these imports at the top of `watcher.js`:

```js
const parsers = require('./parsers');
```

Add a new function before `startWatcher`:

```js
function handleDataChange(filePath) {
  if (filePath.includes('tcmuih/actinfo')) {
    console.log('Activity file changed, re-parsing...');
    parsers.activity.parseFile(filePath);
  } else if (filePath.includes('cache/software_info.json')) {
    parsers.software.parse();
  } else if (filePath.includes('kvstore/peer_infos')) {
    parsers.network.parse();
  } else if (filePath.startsWith('/usr/local/.gxtcm/kvstore/')) {
    parsers.security.parse();
  } else if (filePath.includes('largefile/cacheableData')) {
    parsers.screen.scan();
  }
}
```

In `startWatcher`, add a `.on('change')` and `.on('add')` handler that calls `handleDataChange` after the existing `handleEvent` call. Modify the existing handlers:

```js
watcher
  .on('add', (p) => { handleEvent('add', p); handleDataChange(p); })
  .on('change', (p) => { handleEvent('change', p); handleDataChange(p); })
  .on('unlink', (p) => handleEvent('unlink', p))
  .on('addDir', (p) => handleEvent('addDir', p))
  .on('unlinkDir', (p) => handleEvent('unlinkDir', p))
  .on('error', (error) => console.error('Watcher error:', error))
  .on('ready', () => console.log(`Watching: ${WATCH_PATH}`));
```

- [ ] **Step 4: Test full startup**

Run: `node src/index.js`

Expected: Server starts, all parsers run and log their counts, "Watching: /usr/local/.gxtcm" appears.

- [ ] **Step 5: Commit**

```bash
git add src/parsers/index.js src/index.js src/watcher.js
git commit -m "feat: add parser orchestrator and integrate with startup/watcher"
```

---

## Task 9: API Routes

**Files:**
- Rewrite: `src/server.js`

- [ ] **Step 1: Rewrite `src/server.js` with all API endpoints**

```js
const express = require('express');
const path = require('path');
const fs = require('fs');
const {
  queryEvents, getEventById, getStats,
  queryActivities, getActivitiesDates, getActivitiesApps,
  getScanCache,
} = require('./db');
const { WATCH_PATH } = require('./watcher');
const resource = require('./parsers/resource');

function createServer() {
  const app = express();
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // --- Overview ---
  app.get('/api/overview', (req, res) => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const activities = queryActivities({ date: today, limit: 9999 });
      const software = getScanCache('software');
      const peers = getScanCache('peers');
      const screens = getScanCache('screens');
      const todayScreens = (screens?.data || []).filter(s => s.date === today);

      // App usage aggregation
      const appTimes = {};
      for (const a of activities) {
        if (a.app) appTimes[a.app] = (appTimes[a.app] || 0) + a.duration;
      }
      const topApps = Object.entries(appTimes)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([app, duration]) => ({ app, duration }));

      // Alerts
      const alerts = [];
      for (const a of activities) {
        const t = (a.title || '').toLowerCase();
        if (t.includes('ssh') || t.includes('remote')) {
          alerts.push({ type: 'warning', text: `SSH/远程连接: ${a.title}`, time: a.time, icon: 'red' });
        }
        if (t.includes('内存用量高') || t.includes('memory')) {
          alerts.push({ type: 'info', text: `高内存: ${a.title}`, time: a.time, icon: 'blue' });
        }
      }
      if (peers?.data?.length) {
        alerts.push({ type: 'info', text: `局域网发现 ${peers.data.length} 台设备`, time: '', icon: 'orange' });
      }
      if (software?.data?.length) {
        alerts.push({ type: 'info', text: `已记录 ${software.data.length} 个已安装应用`, time: '', icon: 'green' });
      }

      // Activity stats
      let activeTime = 0;
      for (const a of activities) { if (a.state === 1) activeTime += a.duration; }

      res.json({
        todayActivityCount: activities.length,
        activeTime,
        screenCount: todayScreens.length,
        deviceCount: peers?.data?.length || 0,
        appCount: software?.data?.length || 0,
        topApps,
        alerts: alerts.slice(0, 10),
        lastUpdate: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Activity Log ---
  app.get('/api/activities', (req, res) => {
    try {
      const { date, app } = req.query;
      res.json(queryActivities({ date, app }));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/activities/dates', (req, res) => {
    try { res.json(getActivitiesDates()); }
    catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/activities/apps', (req, res) => {
    try { res.json(getActivitiesApps(req.query.date)); }
    catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/activities/stats', (req, res) => {
    try {
      const acts = queryActivities({ date: req.query.date, limit: 9999 });
      let active = 0, afk = 0, lock = 0;
      for (const a of acts) {
        if (a.state === 1) active += a.duration;
        else if (a.state === 2) afk += a.duration;
        else if (a.state === 3) lock += a.duration;
      }
      const appTimes = {};
      for (const a of acts) {
        if (a.app) appTimes[a.app] = (appTimes[a.app] || 0) + a.duration;
      }
      res.json({ active, afk, lock, appTimes, total: acts.length });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // --- Asset / Security ---
  app.get('/api/software', (req, res) => {
    try {
      const cached = getScanCache('software');
      res.json(cached?.data || []);
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/peers', (req, res) => {
    try {
      const cached = getScanCache('peers');
      res.json(cached?.data || []);
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/security', (req, res) => {
    try {
      const cached = getScanCache('security');
      res.json(cached?.data || {});
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/resource', (req, res) => {
    try { res.json(resource.collect()); }
    catch (err) { res.status(500).json({ error: err.message }); }
  });

  // --- Screens ---
  app.get('/api/screens', (req, res) => {
    try {
      const cached = getScanCache('screens');
      const all = cached?.data || [];
      if (req.query.date) {
        res.json(all.filter(s => s.date === req.query.date));
      } else {
        res.json(all);
      }
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/screens/dates', (req, res) => {
    try {
      const cached = getScanCache('screens');
      const all = cached?.data || [];
      const dates = [...new Set(all.map(s => s.date))].sort().reverse();
      const counts = {};
      for (const s of all) counts[s.date] = (counts[s.date] || 0) + 1;
      res.json(dates.map(d => ({ date: d, count: counts[d] })));
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/screen-file', (req, res) => {
    try {
      const filePath = req.query.path;
      if (!filePath || !filePath.startsWith('/usr/local/.gxtcm/largefile/')) {
        return res.status(403).send('Forbidden');
      }
      if (!fs.existsSync(filePath)) {
        return res.status(404).send('Not found');
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = ext === '.mp4' ? 'video/mp4' : ext === '.jpg' ? 'image/jpeg' : 'application/octet-stream';
      res.setHeader('Content-Type', mime);
      fs.createReadStream(filePath).pipe(res);
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // --- Existing file change events ---
  app.get('/api/events', (req, res) => {
    const { page, limit, type, search, dateFrom, dateTo } = req.query;
    try {
      res.json(queryEvents({
        page: parseInt(page) || 1, limit: parseInt(limit) || 50,
        type, search, dateFrom, dateTo,
      }));
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/image/:id', (req, res) => {
    try {
      const event = getEventById(req.params.id);
      if (!event || !event.is_image) return res.status(404).send('Not found');
      const fullPath = path.resolve(WATCH_PATH, event.file_path);
      if (!fullPath.startsWith(WATCH_PATH)) return res.status(403).send('Forbidden');
      if (!fs.existsSync(fullPath)) return res.status(404).send('File deleted');
      const ext = (event.file_ext || '.png').toLowerCase();
      const mimeMap = {
        '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.gif': 'image/gif', '.bmp': 'image/bmp', '.icns': 'image/icns',
      };
      res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
      fs.createReadStream(fullPath).pipe(res);
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/stats', (req, res) => {
    try { res.json(getStats()); }
    catch (err) { res.status(500).json({ error: err.message }); }
  });

  return app;
}

module.exports = { createServer };
```

- [ ] **Step 2: Test API endpoints**

Run: `node src/index.js &` then test:

```bash
curl -s http://localhost:4100/api/overview | python3 -m json.tool | head -20
curl -s http://localhost:4100/api/activities/dates
curl -s http://localhost:4100/api/software | python3 -c "import sys,json;print(len(json.load(sys.stdin)),'apps')"
curl -s http://localhost:4100/api/peers | python3 -c "import sys,json;print(len(json.load(sys.stdin)),'devices')"
curl -s http://localhost:4100/api/screens/dates
```

Expected: Each returns valid JSON with data.

- [ ] **Step 3: Commit**

```bash
git add src/server.js
git commit -m "feat: rewrite server with full API routes for all modules"
```

---

## Task 10: Frontend HTML Shell + CSS

**Files:**
- Rewrite: `public/index.html`
- Rewrite: `public/style.css`

- [ ] **Step 1: Rewrite `public/index.html`**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GXTCM Monitor</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header>
    <h1>GXTCM Monitor</h1>
    <nav id="main-tabs">
      <button class="tab-btn active" data-tab="overview">概览</button>
      <button class="tab-btn" data-tab="activity">活动日志</button>
      <button class="tab-btn" data-tab="asset">资产/安全</button>
      <button class="tab-btn" data-tab="screen">屏幕 & 文件</button>
    </nav>
  </header>
  <main id="tab-content"></main>
  <div id="lightbox" class="lightbox" style="display:none">
    <div class="lightbox-backdrop"></div>
    <div class="lightbox-content">
      <img id="lightbox-img" src="" alt="">
      <video id="lightbox-video" src="" controls style="display:none;max-width:90vw;max-height:80vh;border-radius:8px"></video>
      <div id="lightbox-info" class="lightbox-info"></div>
    </div>
  </div>
  <script src="/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Rewrite `public/style.css`**

Write the complete CSS for the dark theme, tabs, sidebar, cards, tables, lightbox. This is a full rewrite — the file should contain all styles for:
- Global reset + body dark background
- Header + tab buttons (with active state red underline)
- Main layout: flex with sidebar
- Sidebar styling (date list, filter list with active/hover states)
- Stat cards (4-grid, colored left border)
- Activity timeline rows (colored bar, hourly sections)
- Software table
- Network device list
- Screen thumbnail grid (4-column)
- Video player list
- Timeline bar
- Lightbox (full-screen overlay)
- File change cards (reuse existing card-grid pattern)
- Detail panel overlay
- Loading and empty states
- Responsive adjustments

Key color tokens: bg `#1a1a2e`, card `#16213e`, border `#0f3460`, accent `#e94560`, text `#e0e0e0`, muted `#888`.

App colors: Chrome `#2196f3`, WeChat `#4caf50`, Terminal `#e94560`, WPS `#ff9800`, Douban `#9c27b0`, Enterprise WeChat `#00bcd4`.

- [ ] **Step 3: Commit**

```bash
git add public/index.html public/style.css
git commit -m "feat: rewrite frontend HTML shell and CSS dark theme"
```

---

## Task 11: Frontend App Router

**Files:**
- Rewrite: `public/app.js`

- [ ] **Step 1: Rewrite `public/app.js` as SPA router**

```js
// Tab modules loaded dynamically
const tabs = {};
let currentTab = null;

function switchTab(tabName) {
  if (currentTab === tabName) return;
  currentTab = tabName;

  // Update tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  // Load tab module if not cached
  if (!tabs[tabName]) {
    const script = document.createElement('script');
    script.src = `/tabs/${tabName}.js`;
    script.onload = () => {
      tabs[tabName] = window[`tab_${tabName}`];
      tabs[tabName].render(document.getElementById('tab-content'));
    };
    document.head.appendChild(script);
  } else {
    tabs[tabName].render(document.getElementById('tab-content'));
  }
}

// Utility functions available to all tabs
window.utils = {
  formatSize(bytes) {
    if (bytes == null) return '-';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  },
  formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  },
  formatDuration(seconds) {
    if (seconds < 60) return seconds + 's';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m + 'min ' + s + 's';
  },
  escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  },
  async fetchJSON(url) {
    const res = await fetch(url);
    return res.json();
  },
  APP_COLORS: {
    'google chrome': '#2196f3',
    '微信': '#4caf50',
    '终端': '#e94560',
    'wps office': '#ff9800',
    '豆包': '#9c27b0',
    '企业微信': '#00bcd4',
    'safari': '#4caf50',
    '访达': '#2196f3',
    '活动监视器': '#ff9800',
    '预览': '#9c27b0',
  },
  SENSITIVE_KEYWORDS: ['ssh', 'password', '密码', 'remote', 'vnc', 'root@', 'sudo'],
};

document.addEventListener('DOMContentLoaded', () => {
  // Tab click handlers
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Lightbox close
  const lb = document.getElementById('lightbox');
  lb.querySelector('.lightbox-backdrop').addEventListener('click', () => {
    lb.style.display = 'none';
    document.getElementById('lightbox-img').style.display = 'none';
    document.getElementById('lightbox-video').style.display = 'none';
    document.getElementById('lightbox-video').pause();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      lb.style.display = 'none';
      document.getElementById('lightbox-video').pause();
    }
  });

  // Start on overview
  switchTab('overview');
});
```

- [ ] **Step 2: Commit**

```bash
git add public/app.js
git commit -m "feat: rewrite app.js as SPA tab router with shared utilities"
```

---

## Task 12: Overview Tab

**Files:**
- Create: `public/tabs/overview.js`

- [ ] **Step 1: Create overview tab**

Implement `window.tab_overview` with a `render(container)` function that:
- Fetches `/api/overview`
- Renders status bar (green dot + last update time)
- Renders 4 stat cards in a grid (activity count, active time, screens, devices) with colored left borders
- Renders 2-column bottom: app usage bar chart (left) and alerts list (right)
- App bars use `utils.APP_COLORS` for color coding
- Alerts show colored dots + text + time

This is a single render call — no sidebar, full-width layout.

- [ ] **Step 2: Test in browser**

Open `http://localhost:4100`, verify overview tab shows stats and alerts.

- [ ] **Step 3: Commit**

```bash
mkdir -p public/tabs
git add public/tabs/overview.js
git commit -m "feat: add overview tab with stats, app chart, and alerts"
```

---

## Task 13: Activity Tab

**Files:**
- Create: `public/tabs/activity.js`

- [ ] **Step 1: Create activity tab**

Implement `window.tab_activity` with a `render(container)` function that:
- Creates a 2-column layout: sidebar (180px) + main content
- Sidebar: date list (from `/api/activities/dates`) + app filter list (from `/api/activities/apps?date=`)
- Main content: renders activities for selected date/app
- Hourly section headers
- Each row: colored vertical bar (from `APP_COLORS`), window title, timestamp + app + duration
- Duration badge for entries > 60s
- Sensitive keyword detection — highlight with red + "敏感" badge
- Stats row at top (active/afk/lock minutes from `/api/activities/stats`)
- Clicking a date or app filter re-renders the main content

- [ ] **Step 2: Test in browser**

Switch to activity tab, verify date sidebar, app filter, and timeline rendering.

- [ ] **Step 3: Commit**

```bash
git add public/tabs/activity.js
git commit -m "feat: add activity log tab with sidebar filters and timeline"
```

---

## Task 14: Asset/Security Tab

**Files:**
- Create: `public/tabs/asset.js`

- [ ] **Step 1: Create asset/security tab**

Implement `window.tab_asset` with a `render(container)` function that:
- Creates 4 sub-tabs: 已安装软件 / 网络发现 / 安全策略 / 网络资源
- **Software sub-tab**: search input + table (icon placeholder, name, version, category badge, path) with pagination
- **Network sub-tab**: 3 stat cards + device list with IP/MAC and green/gray dots
- **Security sub-tab**: sections for weak passwords, whitelist paths, anti-ransomware — read-only formatted display
- **Resource sub-tab**: live process table (PID, CPU%, Mem%, command) + connection list, with auto-refresh every 5s

- [ ] **Step 2: Test in browser**

Switch to asset tab, verify all 4 sub-tabs render correctly.

- [ ] **Step 3: Commit**

```bash
git add public/tabs/asset.js
git commit -m "feat: add asset/security tab with software, network, security, resource sub-tabs"
```

---

## Task 15: Screen & Files Tab

**Files:**
- Create: `public/tabs/screen.js`

- [ ] **Step 1: Create screen & files tab**

Implement `window.tab_screen` with a `render(container)` function that:
- Creates 2 sub-tabs: 截屏录像 / 文件变更
- **Screens sub-tab**: sidebar with date list + main content with timeline bar, screenshot grid (4-col), video list
- Timeline bar: positions screenshots on time axis, click to scroll
- Screenshot thumbnails: click opens lightbox
- Video items: click opens lightbox with `<video>` player
- **Files sub-tab**: reuses the existing card-based file change list from `/api/events`, with date filter

- [ ] **Step 2: Test in browser**

Switch to screen tab, verify screenshots display, lightbox opens for images and videos.

- [ ] **Step 3: Commit**

```bash
git add public/tabs/screen.js
git commit -m "feat: add screen & files tab with timeline, thumbnails, and video playback"
```

---

## Task 16: Integration Test + Final Polish

**Files:**
- All files

- [ ] **Step 1: Full integration test**

Start server: `node src/index.js`

Test all tabs in browser:
1. Overview loads with stats
2. Activity tab shows today's timeline
3. Asset tab shows 67 apps, 12 devices
4. Screen tab shows today's 7 recordings
5. File changes still work

- [ ] **Step 2: Fix any issues found during testing**

Common issues to check:
- Missing CSS for new components
- API error handling
- Lightbox video pause on close
- Tab switching state cleanup

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "feat: complete gxtcm-monitor redesign - dashboard for all monitoring data"
```
