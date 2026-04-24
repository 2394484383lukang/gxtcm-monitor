# 后端自动化测试 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为 gxtcm-monitor 后端添加全面的自动化测试覆盖（约 73 个用例）

**Architecture:** 分层测试 — 单元测试覆盖解析器，集成测试覆盖数据库 CRUD 和 API 路由。使用 Jest + supertest + 内存 SQLite。通过修改 `db.init()` 接受可选数据库实例实现依赖注入，无需改动 server.js。

**Tech Stack:** Jest, supertest, better-sqlite3 (:memory:)

---

## File Structure

| Action | File | Purpose |
|--------|------|---------|
| Modify | `src/db.js` | `init()` 接受可选 `database` 参数，支持内存 DB 注入 |
| Create | `src/__tests__/helpers/setupDb.js` | 创建内存 DB + 种子数据辅助函数 |
| Create | `src/__tests__/helpers/fixtures/activities.json` | 活动测试数据 |
| Create | `src/__tests__/helpers/fixtures/events.json` | 事件测试数据 |
| Create | `src/__tests__/helpers/fixtures/scanCache.json` | 扫描缓存测试数据 |
| Modify | `src/parsers/activity.js` | 提取 `parseActivityData` 纯函数 |
| Modify | `src/parsers/software.js` | 提取 `categorizeApps` 纯函数 |
| Modify | `src/parsers/network.js` | 提取 `extractDevices` 纯函数 |
| Modify | `src/parsers/screen.js` | 提取 `buildRecord` 纯函数 |
| Create | `src/__tests__/unit/parsers/activity.test.js` | 活动解析器单元测试 |
| Create | `src/__tests__/unit/parsers/software.test.js` | 软件解析器单元测试 |
| Create | `src/__tests__/unit/parsers/network.test.js` | 网络解析器单元测试 |
| Create | `src/__tests__/unit/parsers/screen.test.js` | 屏幕解析器单元测试 |
| Create | `src/__tests__/integration/db.test.js` | 数据库 CRUD 集成测试 |
| Create | `src/__tests__/integration/api/overview.test.js` | Overview API 测试 |
| Create | `src/__tests__/integration/api/activities.test.js` | Activities API 测试 |
| Create | `src/__tests__/integration/api/screens.test.js` | Screens API 测试 |
| Create | `src/__tests__/integration/api/events.test.js` | Events API 测试 |
| Create | `src/__tests__/integration/api/assets.test.js` | Assets API 测试 |
| Modify | `package.json` | 添加 jest、supertest 依赖和测试脚本 |
| Create | `jest.config.js` | Jest 配置 |

---

### Task 1: 安装依赖 + 配置 Jest

**Files:**
- Modify: `package.json`
- Create: `jest.config.js`

- [ ] **Step 1: 安装 jest 和 supertest**

Run:
```bash
cd /Users/0du/TestCode/gxtcm-monitor && npm install --save-dev jest supertest
```

- [ ] **Step 2: 更新 package.json scripts**

将 `package.json` 的 `scripts` 替换为：

```json
"scripts": {
  "start": "node src/index.js",
  "test": "jest --verbose",
  "test:unit": "jest src/__tests__/unit --verbose",
  "test:integration": "jest src/__tests__/integration --verbose",
  "test:watch": "jest --watch --verbose",
  "test:coverage": "jest --coverage --verbose"
}
```

- [ ] **Step 3: 创建 jest.config.js**

创建 `jest.config.js`：

```js
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/__tests__/**',
    '!src/index.js',
    '!src/watcher.js',
  ],
};
```

- [ ] **Step 4: 验证 Jest 版本**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest --version`
Expected: 输出 Jest 版本号

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json jest.config.js
git commit -m "chore: add jest and supertest dev dependencies"
```

---

### Task 2: 改造 db.js — init() 接受可选数据库参数

**Files:**
- Modify: `src/db.js`

**关键设计：** `db.js` 内部所有函数通过 `getDb()` 获取模块级 `db` 变量。修改 `init()` 接受可选的 `database` 参数，测试时传入内存 DB，所有现有函数自动使用它。无需改动 server.js。

- [ ] **Step 1: 修改 init 函数**

将 `src/db.js` 中的 `init` 函数替换为：

```js
function init(database) {
  if (database) {
    db = database;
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
    return db;
  }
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
  return db;
}
```

`module.exports` 不变。

- [ ] **Step 2: 验证现有功能未受影响**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && node -e "const { init } = require('./src/db'); const db = init(); console.log('OK, tables:', db.prepare(\"SELECT name FROM sqlite_master WHERE type='table'\").all().map(r=>r.name).join(', ')); db.close();"`
Expected: `OK, tables: events, activities, scan_cache`

- [ ] **Step 3: 验证内存 DB 注入**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && node -e "const Database = require('better-sqlite3'); const { init, queryActivities } = require('./src/db'); const memDb = new Database(':memory:'); init(memDb); console.log('Memory DB OK, getDb works:', typeof queryActivities); memDb.close();"`
Expected: `Memory DB OK, getDb works: function`

- [ ] **Step 4: Commit**

```bash
git add src/db.js
git commit -m "refactor: db.init() accepts optional database instance for testability"
```

---

### Task 3: 创建测试辅助工具和 fixtures

**Files:**
- Create: `src/__tests__/helpers/setupDb.js`
- Create: `src/__tests__/helpers/fixtures/activities.json`
- Create: `src/__tests__/helpers/fixtures/events.json`
- Create: `src/__tests__/helpers/fixtures/scanCache.json`

- [ ] **Step 1: 创建目录结构**

Run: `mkdir -p /Users/0du/TestCode/gxtcm-monitor/src/__tests__/{helpers/fixtures,unit/parsers,integration/api}`

- [ ] **Step 2: 创建 setupDb.js**

创建 `src/__tests__/helpers/setupDb.js`：

```js
const Database = require('better-sqlite3');
const { init } = require('../../db');

function createTestDb() {
  const db = new Database(':memory:');
  init(db);
  return db;
}

function seedActivities(db, activities) {
  const stmt = db.prepare(
    'INSERT OR IGNORE INTO activities (date, time, app, title, duration, state) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const act of activities) {
    stmt.run(act.date, act.time, act.app, act.title, act.duration, act.state);
  }
}

function seedEvents(db, events) {
  const stmt = db.prepare(
    'INSERT INTO events (timestamp, event_type, file_path, file_size, file_ext, is_image, content_hash) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const evt of events) {
    stmt.run(evt.timestamp, evt.event_type, evt.file_path, evt.file_size, evt.file_ext, evt.is_image ? 1 : 0, evt.content_hash);
  }
}

function seedScanCache(db, items) {
  const stmt = db.prepare(
    'INSERT OR REPLACE INTO scan_cache (key, data, updated_at) VALUES (?, ?, ?)'
  );
  const now = new Date().toISOString();
  for (const { key, data } of items) {
    stmt.run(key, JSON.stringify(data), now);
  }
}

module.exports = { createTestDb, seedActivities, seedEvents, seedScanCache };
```

- [ ] **Step 3: 创建 activities.json fixture**

创建 `src/__tests__/helpers/fixtures/activities.json`：

```json
[
  { "date": "2026-04-24", "time": "09:00", "app": "code", "title": "Visual Studio Code", "duration": 3600, "state": 0 },
  { "date": "2026-04-24", "time": "10:00", "app": "chrome", "title": "Chrome - GitHub", "duration": 1800, "state": 1 },
  { "date": "2026-04-24", "time": "11:00", "app": "terminal", "title": "Terminal - ssh dev", "duration": 600, "state": 0 },
  { "date": "2026-04-24", "time": "12:00", "app": "finder", "title": "Finder", "duration": 300, "state": 2 },
  { "date": "2026-04-24", "time": "13:00", "app": "lockscreen", "title": "Locked", "duration": 900, "state": 3 },
  { "date": "2026-04-23", "time": "09:00", "app": "code", "title": "Visual Studio Code", "duration": 7200, "state": 0 },
  { "date": "2026-04-23", "time": "11:00", "app": "chrome", "title": "Chrome - remote desktop", "duration": 1200, "state": 1 },
  { "date": "2026-04-23", "time": "12:00", "app": "memory tool", "title": "内存用量高 alert", "duration": 500, "state": 0 }
]
```

- [ ] **Step 4: 创建 events.json fixture**

创建 `src/__tests__/helpers/fixtures/events.json`：

```json
[
  { "timestamp": "2026-04-24T09:00:00Z", "event_type": "add", "file_path": "logs/app.log", "file_size": 1024, "file_ext": ".log", "is_image": false, "content_hash": "abc123" },
  { "timestamp": "2026-04-24T10:00:00Z", "event_type": "change", "file_path": "images/screen.png", "file_size": 2048, "file_ext": ".png", "is_image": true, "content_hash": "def456" },
  { "timestamp": "2026-04-24T11:00:00Z", "event_type": "unlink", "file_path": "temp/cache.tmp", "file_size": null, "file_ext": ".tmp", "is_image": false, "content_hash": null },
  { "timestamp": "2026-04-23T09:00:00Z", "event_type": "add", "file_path": "data/config.json", "file_size": 512, "file_ext": ".json", "is_image": false, "content_hash": "ghi789" }
]
```

- [ ] **Step 5: 创建 scanCache.json fixture**

创建 `src/__tests__/helpers/fixtures/scanCache.json`：

```json
[
  {
    "key": "software",
    "data": [
      { "name": "Visual Studio Code", "bundleId": "com.microsoft.VSCode", "version": "1.90.0", "instPath": "/Applications/VSCode.app", "iconFile": "vscode.png", "isSystem": false, "unique": "vscode" },
      { "name": "Terminal", "bundleId": "com.apple.Terminal", "version": "1.0", "instPath": "/System/Applications/Utilities/Terminal.app", "iconFile": "terminal.png", "isSystem": true, "unique": "terminal" }
    ]
  },
  {
    "key": "peers",
    "data": [
      { "id": "device1", "ip": "192.168.1.100", "mac": "AA:BB:CC:DD:EE:FF" },
      { "id": "device2", "ip": "192.168.1.101", "mac": "11:22:33:44:55:66" }
    ]
  },
  {
    "key": "security",
    "data": {
      "weakPasswords": "No weak passwords found",
      "antiRansomware": "Enabled",
      "appUrlClasses": null,
      "customAppstore": null,
      "licLimit": "100",
      "whitePaths": ["/Users", "/tmp"]
    }
  },
  {
    "key": "screens",
    "data": [
      { "date": "2026-04-24", "sessionId": "20260424090000", "time": "09:00:00", "jpg": "/usr/local/.gxtcm/largefile/1.jpg", "mp4": "/usr/local/.gxtcm/largefile/1.mp4", "jpgSize": 50000, "mp4Size": 2000000, "path": "/usr/local/.gxtcm/largefile/cacheableData/2026-04-24/screen_record/20260424090000" },
      { "date": "2026-04-23", "sessionId": "20260423100000", "time": "10:00:00", "jpg": null, "mp4": "/usr/local/.gxtcm/largefile/2.mp4", "jpgSize": 0, "mp4Size": 1500000, "path": "/usr/local/.gxtcm/largefile/cacheableData/2026-04-23/screen_record/20260423100000" }
    ]
  }
]
```

- [ ] **Step 6: Commit**

```bash
git add src/__tests__/
git commit -m "test: add test helpers, fixtures, and directory structure"
```

---

### Task 4: 数据库集成测试

**Files:**
- Create: `src/__tests__/integration/db.test.js`

- [ ] **Step 1: 编写 db.test.js**

创建 `src/__tests__/integration/db.test.js`：

```js
const { createTestDb, seedActivities, seedEvents, seedScanCache } = require('../helpers/setupDb');
const activitiesFixture = require('../helpers/fixtures/activities.json');
const eventsFixture = require('../helpers/fixtures/events.json');
const scanCacheFixture = require('../helpers/fixtures/scanCache.json');

let db;

beforeAll(() => {
  db = createTestDb();
});

afterAll(() => {
  db.close();
});

afterEach(() => {
  db.prepare('DELETE FROM activities').run();
  db.prepare('DELETE FROM events').run();
  db.prepare('DELETE FROM scan_cache').run();
});

// --- events ---
describe('events 表', () => {
  it('插入并按 ID 查询事件', () => {
    seedEvents(db, [eventsFixture[0]]);
    const row = db.prepare('SELECT * FROM events WHERE id = 1').get();
    expect(row).toBeDefined();
    expect(row.file_path).toBe('logs/app.log');
    expect(row.event_type).toBe('add');
  });

  it('按类型筛选事件', () => {
    seedEvents(db, eventsFixture);
    const rows = db.prepare('SELECT * FROM events WHERE event_type = ?').all('add');
    expect(rows).toHaveLength(2);
  });

  it('统计事件总数', () => {
    seedEvents(db, eventsFixture);
    const count = db.prepare('SELECT COUNT(*) as total FROM events').get().total;
    expect(count).toBe(4);
  });

  it('按时间范围查询', () => {
    seedEvents(db, eventsFixture);
    const rows = db.prepare(
      "SELECT * FROM events WHERE timestamp >= ? AND timestamp <= ?"
    ).all('2026-04-24T00:00:00Z', '2026-04-24T23:59:59Z');
    expect(rows).toHaveLength(3);
  });

  it('content_hash 为 null 时正确存储', () => {
    seedEvents(db, [eventsFixture[2]]);
    const row = db.prepare('SELECT * FROM events WHERE file_path = ?').get('temp/cache.tmp');
    expect(row.content_hash).toBeNull();
  });
});

// --- activities ---
describe('activities 表', () => {
  it('插入并按日期查询活动', () => {
    seedActivities(db, activitiesFixture);
    const rows = db.prepare('SELECT * FROM activities WHERE date = ?').all('2026-04-24');
    expect(rows).toHaveLength(5);
  });

  it('按 app 查询活动', () => {
    seedActivities(db, activitiesFixture);
    const rows = db.prepare('SELECT * FROM activities WHERE app = ?').all('code');
    expect(rows).toHaveLength(2);
  });

  it('INSERT OR IGNORE 去重', () => {
    seedActivities(db, [activitiesFixture[0]]);
    const stmt = db.prepare(
      'INSERT OR IGNORE INTO activities (date, time, app, title, duration, state) VALUES (?, ?, ?, ?, ?, ?)'
    );
    stmt.run(activitiesFixture[0].date, activitiesFixture[0].time, activitiesFixture[0].app, activitiesFixture[0].title, activitiesFixture[0].duration, activitiesFixture[0].state);
    const count = db.prepare('SELECT COUNT(*) as c FROM activities').get().c;
    expect(count).toBe(1);
  });

  it('获取所有不重复日期', () => {
    seedActivities(db, activitiesFixture);
    const dates = db.prepare('SELECT DISTINCT date FROM activities ORDER BY date DESC').all().map(r => r.date);
    expect(dates).toEqual(['2026-04-24', '2026-04-23']);
  });

  it('获取指定日期的不重复 app', () => {
    seedActivities(db, activitiesFixture);
    const apps = db.prepare('SELECT DISTINCT app FROM activities WHERE date = ? ORDER BY app').all('2026-04-24').map(r => r.app);
    expect(apps).toEqual(['chrome', 'code', 'finder', 'lockscreen', 'terminal']);
  });

  it('state 值正确存储', () => {
    seedActivities(db, activitiesFixture);
    const row = db.prepare('SELECT * FROM activities WHERE app = ?').get('finder');
    expect(row.state).toBe(2);
  });
});

// --- scan_cache ---
describe('scan_cache 表', () => {
  it('插入并按 key 查询缓存', () => {
    seedScanCache(db, [scanCacheFixture[0]]);
    const row = db.prepare('SELECT * FROM scan_cache WHERE key = ?').get('software');
    expect(row).toBeDefined();
    const data = JSON.parse(row.data);
    expect(data).toHaveLength(2);
    expect(data[0].name).toBe('Visual Studio Code');
  });

  it('INSERT OR REPLACE 覆盖旧数据', () => {
    seedScanCache(db, [{ key: 'test', data: { v: 1 } }]);
    seedScanCache(db, [{ key: 'test', data: { v: 2 } }]);
    const row = db.prepare('SELECT * FROM scan_cache WHERE key = ?').get('test');
    expect(JSON.parse(row.data).v).toBe(2);
  });

  it('查询不存在的 key 返回 undefined', () => {
    const row = db.prepare('SELECT * FROM scan_cache WHERE key = ?').get('nonexistent');
    expect(row).toBeUndefined();
  });

  it('缓存 JSON 字符串正确解析', () => {
    seedScanCache(db, scanCacheFixture);
    const row = db.prepare('SELECT * FROM scan_cache WHERE key = ?').get('peers');
    const data = JSON.parse(row.data);
    expect(data).toHaveLength(2);
    expect(data[0].ip).toBe('192.168.1.100');
  });
});
```

- [ ] **Step 2: 运行测试验证通过**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/integration/db.test.js --verbose`
Expected: 所有测试 PASS

- [ ] **Step 3: Commit**

```bash
git add src/__tests__/integration/db.test.js
git commit -m "test: add database integration tests"
```

---

### Task 5: 解析器单元测试 — activity

**Files:**
- Modify: `src/parsers/activity.js`
- Create: `src/__tests__/unit/parsers/activity.test.js`

- [ ] **Step 1: 提取 parseActivityData 纯函数**

在 `src/parsers/activity.js` 中添加：

```js
function parseActivityData(data) {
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
}
```

修改 `parseActivityFile` 调用它：

```js
function parseActivityFile(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    return parseActivityData(data);
  } catch { return []; }
}
```

导出更新为：

```js
module.exports = { parseAll, parseFile, parseActivityData, ACTINFO_DIR };
```

- [ ] **Step 2: 编写 activity.test.js**

创建 `src/__tests__/unit/parsers/activity.test.js`：

```js
const { parseActivityData } = require('../../../parsers/activity');

describe('parseActivityData', () => {
  it('正确解析标准活动数据', () => {
    const data = {
      basic: { date: '2026-04-24' },
      dataRows: {
        '程序': {
          '09:00': { a: 'Code', c: 'Visual Studio Code', d: 3600, s: 0 },
          '10:00': { a: 'Chrome', c: 'GitHub', d: 1800, s: 1 },
        }
      }
    };
    const result = parseActivityData(data);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      date: '2026-04-24', time: '09:00',
      app: 'code', title: 'Visual Studio Code',
      duration: 3600, state: 0,
    });
    expect(result[1]).toEqual({
      date: '2026-04-24', time: '10:00',
      app: 'chrome', title: 'GitHub',
      duration: 1800, state: 1,
    });
  });

  it('app 名转小写', () => {
    const data = {
      basic: { date: '2026-04-24' },
      dataRows: { '程序': { '09:00': { a: 'MyApp', c: 'Title', d: 100, s: 0 } } }
    };
    const result = parseActivityData(data);
    expect(result[0].app).toBe('myapp');
  });

  it('缺少字段使用默认值', () => {
    const data = {
      basic: { date: '2026-04-24' },
      dataRows: { '程序': { '09:00': {} } }
    };
    const result = parseActivityData(data);
    expect(result[0]).toEqual({
      date: '2026-04-24', time: '09:00',
      app: '', title: '', duration: 0, state: 0,
    });
  });

  it('缺少 dataRows 返回空数组', () => {
    const data = { basic: { date: '2026-04-24' } };
    const result = parseActivityData(data);
    expect(result).toEqual([]);
  });

  it('缺少 程序 键返回空数组', () => {
    const data = { basic: { date: '2026-04-24' }, dataRows: {} };
    const result = parseActivityData(data);
    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 3: 运行测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/unit/parsers/activity.test.js --verbose`
Expected: 5 个测试全部 PASS

- [ ] **Step 4: Commit**

```bash
git add src/parsers/activity.js src/__tests__/unit/parsers/activity.test.js
git commit -m "test: add activity parser unit tests and extract parseActivityData"
```

---

### Task 6: 解析器单元测试 — software

**Files:**
- Modify: `src/parsers/software.js`
- Create: `src/__tests__/unit/parsers/software.test.js`

- [ ] **Step 1: 提取 categorizeApps 纯函数**

在 `src/parsers/software.js` 中添加：

```js
function categorizeApps(apps) {
  return apps.map(app => ({
    name: app.name, bundleId: app.bundleId, version: app.version,
    instPath: app.instPath, iconFile: app.iconFile,
    isSystem: app.instPath && app.instPath.startsWith('/System'),
    unique: app.unique,
  }));
}
```

修改 `parse` 使用它：

```js
function parse() {
  if (!fs.existsSync(SOFTWARE_FILE)) return null;
  try {
    const apps = JSON.parse(fs.readFileSync(SOFTWARE_FILE, 'utf-8'));
    const categorized = categorizeApps(apps);
    setScanCache('software', categorized);
    return categorized;
  } catch { return null; }
}

module.exports = { parse, categorizeApps, SOFTWARE_FILE };
```

- [ ] **Step 2: 编写 software.test.js**

创建 `src/__tests__/unit/parsers/software.test.js`：

```js
const { categorizeApps } = require('../../../parsers/software');

describe('categorizeApps', () => {
  it('正确分类应用数据', () => {
    const apps = [
      { name: 'VSCode', bundleId: 'com.ms.vscode', version: '1.90', instPath: '/Applications/VSCode.app', iconFile: 'vscode.png', unique: 'vscode' },
      { name: 'Terminal', bundleId: 'com.apple.Terminal', version: '1.0', instPath: '/System/Applications/Terminal.app', iconFile: 'term.png', unique: 'term' },
    ];
    const result = categorizeApps(apps);
    expect(result).toHaveLength(2);
    expect(result[0].isSystem).toBe(false);
    expect(result[1].isSystem).toBe(true);
  });

  it('缺少 instPath 时 isSystem 为 false', () => {
    const apps = [{ name: 'App', bundleId: 'x', version: '1', instPath: null, iconFile: '', unique: 'a' }];
    const result = categorizeApps(apps);
    expect(result[0].isSystem).toBe(false);
  });

  it('空数组返回空数组', () => {
    expect(categorizeApps([])).toEqual([]);
  });
});
```

- [ ] **Step 3: 运行测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/unit/parsers/software.test.js --verbose`
Expected: 3 个测试全部 PASS

- [ ] **Step 4: Commit**

```bash
git add src/parsers/software.js src/__tests__/unit/parsers/software.test.js
git commit -m "test: add software parser unit tests and extract categorizeApps"
```

---

### Task 7: 解析器单元测试 — network

**Files:**
- Modify: `src/parsers/network.js`
- Create: `src/__tests__/unit/parsers/network.test.js`

- [ ] **Step 1: 提取 extractDevices 纯函数**

在 `src/parsers/network.js` 中添加：

```js
function extractDevices(peers) {
  return Object.entries(peers).map(([id, info]) => ({
    id, ip: info.ip, mac: info.mac,
  }));
}
```

修改 `parse`：

```js
function parse() {
  if (!fs.existsSync(PEERS_FILE)) return null;
  try {
    const peers = JSON.parse(fs.readFileSync(PEERS_FILE, 'utf-8'));
    const devices = extractDevices(peers);
    setScanCache('peers', devices);
    return devices;
  } catch { return null; }
}

module.exports = { parse, extractDevices, PEERS_FILE };
```

- [ ] **Step 2: 编写 network.test.js**

创建 `src/__tests__/unit/parsers/network.test.js`：

```js
const { extractDevices } = require('../../../parsers/network');

describe('extractDevices', () => {
  it('正确提取设备列表', () => {
    const peers = {
      dev1: { ip: '192.168.1.100', mac: 'AA:BB:CC:DD:EE:FF' },
      dev2: { ip: '192.168.1.101', mac: '11:22:33:44:55:66' },
    };
    const result = extractDevices(peers);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'dev1', ip: '192.168.1.100', mac: 'AA:BB:CC:DD:EE:FF' });
  });

  it('空对象返回空数组', () => {
    expect(extractDevices({})).toEqual([]);
  });
});
```

- [ ] **Step 3: 运行测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/unit/parsers/network.test.js --verbose`
Expected: 2 个测试全部 PASS

- [ ] **Step 4: Commit**

```bash
git add src/parsers/network.js src/__tests__/unit/parsers/network.test.js
git commit -m "test: add network parser unit tests and extract extractDevices"
```

---

### Task 8: 解析器单元测试 — screen

**Files:**
- Modify: `src/parsers/screen.js`
- Create: `src/__tests__/unit/parsers/screen.test.js`

- [ ] **Step 1: 提取 buildRecord 纯函数**

在 `src/parsers/screen.js` 中添加：

```js
function buildRecord(day, session, files) {
  const record = {
    date: day,
    sessionId: session,
    time: session.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$4:$5:$6'),
    jpg: null, mp4: null, jpgSize: 0, mp4Size: 0, path: '',
  };
  for (const f of files) {
    if (f.name.endsWith('.jpg')) { record.jpg = f.path; record.jpgSize = f.size; }
    else if (f.name.endsWith('.mp4')) { record.mp4 = f.path; record.mp4Size = f.size; }
  }
  return record;
}
```

导出更新为：

```js
module.exports = { scan, buildRecord, BASE_DIR };
```

- [ ] **Step 2: 编写 screen.test.js**

创建 `src/__tests__/unit/parsers/screen.test.js`：

```js
const { buildRecord } = require('../../../parsers/screen');

describe('buildRecord', () => {
  it('正确构建包含 jpg 和 mp4 的记录', () => {
    const files = [
      { name: 'thumb.jpg', path: '/path/thumb.jpg', size: 50000 },
      { name: 'video.mp4', path: '/path/video.mp4', size: 2000000 },
    ];
    const result = buildRecord('2026-04-24', '20260424090000', files);
    expect(result.date).toBe('2026-04-24');
    expect(result.time).toBe('09:00:00');
    expect(result.jpg).toBe('/path/thumb.jpg');
    expect(result.mp4).toBe('/path/video.mp4');
    expect(result.jpgSize).toBe(50000);
    expect(result.mp4Size).toBe(2000000);
  });

  it('仅 mp4 时 jpg 为 null', () => {
    const files = [{ name: 'video.mp4', path: '/path/video.mp4', size: 1000 }];
    const result = buildRecord('2026-04-24', '20260423100000', files);
    expect(result.jpg).toBeNull();
    expect(result.mp4).toBe('/path/video.mp4');
    expect(result.time).toBe('10:00:00');
  });

  it('无文件时 jpg 和 mp4 都为 null', () => {
    const result = buildRecord('2026-04-24', '20260424120000', []);
    expect(result.jpg).toBeNull();
    expect(result.mp4).toBeNull();
  });
});
```

- [ ] **Step 3: 运行测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/unit/parsers/screen.test.js --verbose`
Expected: 3 个测试全部 PASS

- [ ] **Step 4: Commit**

```bash
git add src/parsers/screen.js src/__tests__/unit/parsers/screen.test.js
git commit -m "test: add screen parser unit tests and extract buildRecord"
```

---

### Task 9: API 集成测试 — Activities

**Files:**
- Create: `src/__tests__/integration/api/activities.test.js`

**关键：** 测试中调用 `init(memoryDb)` 设置模块级 db 变量，然后 `createServer()` 正常使用，所有 db.js 函数自动使用内存 DB。

- [ ] **Step 1: 编写 activities.test.js**

创建 `src/__tests__/integration/api/activities.test.js`：

```js
const request = require('supertest');
const { createTestDb, seedActivities } = require('../../helpers/setupDb');
const { init } = require('../../../db');
const { createServer } = require('../../../server');
const activitiesFixture = require('../../helpers/fixtures/activities.json');

let app, db;

beforeAll(() => {
  db = createTestDb();
  seedActivities(db, activitiesFixture);
  app = createServer();
});

afterAll(() => {
  db.close();
});

describe('GET /api/activities', () => {
  it('返回指定日期的活动列表', async () => {
    const res = await request(app).get('/api/activities?date=2026-04-24');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(5);
    expect(res.body[0]).toHaveProperty('app');
    expect(res.body[0]).toHaveProperty('duration');
  });

  it('返回指定 app 的活动', async () => {
    const res = await request(app).get('/api/activities?app=code');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
    res.body.forEach(act => expect(act.app).toBe('code'));
  });

  it('无匹配数据返回空数组', async () => {
    const res = await request(app).get('/api/activities?date=2099-01-01');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/activities/dates', () => {
  it('返回所有不重复日期', async () => {
    const res = await request(app).get('/api/activities/dates');
    expect(res.status).toBe(200);
    expect(res.body).toContain('2026-04-24');
    expect(res.body).toContain('2026-04-23');
  });
});

describe('GET /api/activities/apps', () => {
  it('返回指定日期的 app 列表', async () => {
    const res = await request(app).get('/api/activities/apps?date=2026-04-24');
    expect(res.status).toBe(200);
    expect(res.body).toContain('code');
    expect(res.body).toContain('chrome');
  });

  it('不传日期返回所有 app', async () => {
    const res = await request(app).get('/api/activities/apps');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(4);
  });
});

describe('GET /api/activities/stats', () => {
  it('返回正确的活动统计', async () => {
    const res = await request(app).get('/api/activities/stats?date=2026-04-24');
    expect(res.status).toBe(200);
    expect(res.body.totalCount).toBe(5);
    expect(res.body.activeTime).toBeGreaterThan(0);
    expect(res.body.afkTime).toBeGreaterThan(0);
    expect(res.body.lockTime).toBeGreaterThan(0);
    expect(res.body.appTimes).toHaveProperty('code');
  });

  it('无数据日期统计全为 0', async () => {
    const res = await request(app).get('/api/activities/stats?date=2099-01-01');
    expect(res.status).toBe(200);
    expect(res.body.totalCount).toBe(0);
    expect(res.body.activeTime).toBe(0);
  });
});
```

- [ ] **Step 2: 运行测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/integration/api/activities.test.js --verbose`
Expected: 所有测试 PASS

- [ ] **Step 3: Commit**

```bash
git add src/__tests__/integration/api/activities.test.js
git commit -m "test: add activities API integration tests"
```

---

### Task 10: API 集成测试 — Events

**Files:**
- Create: `src/__tests__/integration/api/events.test.js`

- [ ] **Step 1: 编写 events.test.js**

创建 `src/__tests__/integration/api/events.test.js`：

```js
const request = require('supertest');
const { createTestDb, seedEvents } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const eventsFixture = require('../../helpers/fixtures/events.json');

let app, db;

beforeAll(() => {
  db = createTestDb();
  seedEvents(db, eventsFixture);
  app = createServer();
});

afterAll(() => {
  db.close();
});

describe('GET /api/events', () => {
  it('返回分页事件列表', async () => {
    const res = await request(app).get('/api/events?page=1&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(4);
    expect(res.body.total).toBe(4);
    expect(res.body.page).toBe(1);
    expect(res.body.totalPages).toBe(1);
  });

  it('按类型筛选', async () => {
    const res = await request(app).get('/api/events?type=add');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(2);
    res.body.rows.forEach(r => expect(r.event_type).toBe('add'));
  });

  it('按搜索关键词筛选', async () => {
    const res = await request(app).get('/api/events?search=screen');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(1);
    expect(res.body.rows[0].file_path).toContain('screen');
  });

  it('按时间范围筛选', async () => {
    const res = await request(app).get('/api/events?dateFrom=2026-04-24T00:00:00Z&dateTo=2026-04-24T23:59:59Z');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(3);
  });

  it('分页参数生效', async () => {
    const res = await request(app).get('/api/events?page=1&limit=2');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(2);
    expect(res.body.totalPages).toBe(2);
  });
});

describe('GET /api/stats', () => {
  it('返回事件统计', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.byType).toHaveLength(3);
    expect(res.body.byDate).toBeDefined();
  });
});
```

- [ ] **Step 2: 运行测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/integration/api/events.test.js --verbose`
Expected: 所有测试 PASS

- [ ] **Step 3: Commit**

```bash
git add src/__tests__/integration/api/events.test.js
git commit -m "test: add events API integration tests"
```

---

### Task 11: API 集成测试 — Screens + Assets + Overview

**Files:**
- Create: `src/__tests__/integration/api/screens.test.js`
- Create: `src/__tests__/integration/api/assets.test.js`
- Create: `src/__tests__/integration/api/overview.test.js`

- [ ] **Step 1: 编写 screens.test.js**

创建 `src/__tests__/integration/api/screens.test.js`：

```js
const request = require('supertest');
const { createTestDb, seedScanCache } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const scanCacheFixture = require('../../helpers/fixtures/scanCache.json');

let app, db;

beforeAll(() => {
  db = createTestDb();
  seedScanCache(db, scanCacheFixture);
  app = createServer();
});

afterAll(() => { db.close(); });

describe('GET /api/screens', () => {
  it('返回所有屏幕录制', async () => {
    const res = await request(app).get('/api/screens');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  it('按日期筛选', async () => {
    const res = await request(app).get('/api/screens?date=2026-04-24');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].date).toBe('2026-04-24');
  });

  it('无数据日期返回空数组', async () => {
    const res = await request(app).get('/api/screens?date=2099-01-01');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /api/screens/dates', () => {
  it('返回按日期分组的录制数量', async () => {
    const res = await request(app).get('/api/screens/dates');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toHaveProperty('date');
    expect(res.body[0]).toHaveProperty('count');
  });
});

describe('GET /api/screen-file', () => {
  it('拒绝非白名单路径', async () => {
    const res = await request(app).get('/api/screen-file?path=/etc/passwd');
    expect(res.status).toBe(403);
  });

  it('缺少 path 参数返回 403', async () => {
    const res = await request(app).get('/api/screen-file');
    expect(res.status).toBe(403);
  });
});
```

- [ ] **Step 2: 编写 assets.test.js**

创建 `src/__tests__/integration/api/assets.test.js`：

```js
const request = require('supertest');
const { createTestDb, seedScanCache } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const scanCacheFixture = require('../../helpers/fixtures/scanCache.json');

let app, db;

beforeAll(() => {
  db = createTestDb();
  seedScanCache(db, scanCacheFixture);
  app = createServer();
});

afterAll(() => { db.close(); });

describe('GET /api/software', () => {
  it('返回已安装软件列表', async () => {
    const res = await request(app).get('/api/software');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toHaveProperty('name');
    expect(res.body[0]).toHaveProperty('isSystem');
  });
});

describe('GET /api/peers', () => {
  it('返回网络设备列表', async () => {
    const res = await request(app).get('/api/peers');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toHaveProperty('ip');
    expect(res.body[0]).toHaveProperty('mac');
  });
});

describe('GET /api/security', () => {
  it('返回安全扫描结果', async () => {
    const res = await request(app).get('/api/security');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('weakPasswords');
    expect(res.body).toHaveProperty('antiRansomware');
  });
});

describe('GET /api/resource', () => {
  it('返回资源数据', async () => {
    const res = await request(app).get('/api/resource');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('processes');
    expect(res.body).toHaveProperty('totalCpu');
    expect(res.body).toHaveProperty('connections');
  });
});
```

- [ ] **Step 3: 编写 overview.test.js**

创建 `src/__tests__/integration/api/overview.test.js`：

```js
const request = require('supertest');
const { createTestDb, seedActivities, seedScanCache } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const activitiesFixture = require('../../helpers/fixtures/activities.json');
const scanCacheFixture = require('../../helpers/fixtures/scanCache.json');

let app, db;

beforeAll(() => {
  db = createTestDb();
  seedActivities(db, activitiesFixture);
  seedScanCache(db, scanCacheFixture);
  app = createServer();
});

afterAll(() => { db.close(); });

describe('GET /api/overview', () => {
  it('返回概览数据结构', async () => {
    const res = await request(app).get('/api/overview');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('todayActivityCount');
    expect(res.body).toHaveProperty('activeTime');
    expect(res.body).toHaveProperty('afkTime');
    expect(res.body).toHaveProperty('lockTime');
    expect(res.body).toHaveProperty('screenCount');
    expect(res.body).toHaveProperty('deviceCount');
    expect(res.body).toHaveProperty('appCount');
    expect(res.body).toHaveProperty('topApps');
    expect(res.body).toHaveProperty('alerts');
    expect(res.body).toHaveProperty('lastUpdate');
  });

  it('deviceCount 等于 peers 数量', async () => {
    const res = await request(app).get('/api/overview');
    expect(res.status).toBe(200);
    expect(res.body.deviceCount).toBe(2);
  });

  it('appCount 等于 software 数量', async () => {
    const res = await request(app).get('/api/overview');
    expect(res.status).toBe(200);
    expect(res.body.appCount).toBe(2);
  });

  it('alerts 包含 SSH 相关警告', async () => {
    const res = await request(app).get('/api/overview');
    expect(res.status).toBe(200);
    const sshAlert = res.body.alerts.find(a => a.text.includes('SSH'));
    expect(sshAlert).toBeDefined();
    expect(sshAlert.type).toBe('warning');
  });

  it('topApps 按使用时长排序', async () => {
    const res = await request(app).get('/api/overview');
    expect(res.status).toBe(200);
    expect(res.body.topApps.length).toBeLessThanOrEqual(5);
    for (let i = 1; i < res.body.topApps.length; i++) {
      expect(res.body.topApps[i - 1].duration).toBeGreaterThanOrEqual(res.body.topApps[i].duration);
    }
  });
});
```

- [ ] **Step 4: 运行所有三个测试文件**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npx jest src/__tests__/integration/api/screens.test.js src/__tests__/integration/api/assets.test.js src/__tests__/integration/api/overview.test.js --verbose`
Expected: 所有测试 PASS

- [ ] **Step 5: Commit**

```bash
git add src/__tests__/integration/api/screens.test.js src/__tests__/integration/api/assets.test.js src/__tests__/integration/api/overview.test.js
git commit -m "test: add screens, assets, and overview API integration tests"
```

---

### Task 12: 全量测试验证

- [ ] **Step 1: 运行全部测试**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npm test`
Expected: 所有测试通过，0 failures

- [ ] **Step 2: 查看覆盖率**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && npm run test:coverage`
Expected: 报告输出，db.js 和 server.js 覆盖率 > 70%

- [ ] **Step 3: 验证生产启动未受影响**

Run: `cd /Users/0du/TestCode/gxtcm-monitor && timeout 3 node src/index.js || true`
Expected: 输出 `gxtcm monitor running at http://localhost:4100`，3 秒后自动退出

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "test: complete backend automated testing infrastructure"
```
