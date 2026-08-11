const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'monitor.db');

let db;

function setupSchema(database) {
  database.pragma('journal_mode = WAL');
  database.exec(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      event_type TEXT NOT NULL,
      file_path TEXT NOT NULL,
      file_size INTEGER,
      file_ext TEXT,
      is_image INTEGER DEFAULT 0,
      content_hash TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp);
    CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type);
    CREATE INDEX IF NOT EXISTS idx_events_path ON events(file_path);

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      app TEXT,
      title TEXT,
      duration INTEGER,
      state INTEGER,
      parsed_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS scan_cache (
      key TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS change_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL,
      category TEXT NOT NULL,
      change_type TEXT NOT NULL,
      item_key TEXT,
      summary TEXT NOT NULL,
      before_data TEXT,
      after_data TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_change_history_timestamp ON change_history(timestamp);
    CREATE INDEX IF NOT EXISTS idx_change_history_category ON change_history(category);
  `);

  database.exec(`
    DELETE FROM activities WHERE id NOT IN (
      SELECT MIN(id) FROM activities GROUP BY date, time, app, title
    )
  `);
  database.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_unique ON activities(date, time, app, title)');
  database.exec('CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date)');
  database.exec('CREATE INDEX IF NOT EXISTS idx_activities_app ON activities(app)');
}

function init(database) {
  if (database) {
    db = database;
    setupSchema(db);
    return db;
  }
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  db = new Database(DB_PATH);
  setupSchema(db);
  return db;
}

function getDb() {
  if (!db) throw new Error('Database not initialized. Call init() first.');
  return db;
}

function insertEvent(event) {
  return getDb().prepare(`
    INSERT INTO events (timestamp, event_type, file_path, file_size, file_ext, is_image, content_hash)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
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
  if (type) { sql += ' AND event_type = ?'; params.push(type); }
  if (search) { sql += ' AND file_path LIKE ?'; params.push(`%${search}%`); }
  if (dateFrom) { sql += ' AND timestamp >= ?'; params.push(dateFrom); }
  if (dateTo) { sql += ' AND timestamp <= ?'; params.push(dateTo); }

  const total = getDb().prepare(sql.replace('SELECT *', 'SELECT COUNT(*) as total')).get(...params).total;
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
  const byDate = getDb().prepare(`
    SELECT DATE(timestamp) as date, COUNT(*) as count FROM events
    GROUP BY DATE(timestamp) ORDER BY date DESC LIMIT 30
  `).all();
  return { total, byType, byDate };
}

const ACTIVITY_INSERT_SQL = `
  INSERT INTO activities (date, time, app, title, duration, state)
  VALUES (?, ?, ?, ?, ?, ?)
  ON CONFLICT(date, time, app, title) DO UPDATE SET
    duration = excluded.duration,
    state = excluded.state,
    parsed_at = CURRENT_TIMESTAMP
`;

function insertActivity(act) {
  return getDb().prepare(ACTIVITY_INSERT_SQL)
    .run(act.date, act.time, act.app, act.title, act.duration, act.state);
}

function insertActivities(activities) {
  const database = getDb();
  const stmt = database.prepare(ACTIVITY_INSERT_SQL);
  return database.transaction((rows) => {
    for (const act of rows) stmt.run(act.date, act.time, act.app, act.title, act.duration, act.state);
    return rows.length;
  })(activities);
}

function replaceActivities(activities) {
  const database = getDb();
  const stmt = database.prepare(ACTIVITY_INSERT_SQL);
  return database.transaction((rows) => {
    database.prepare('DELETE FROM activities').run();
    for (const act of rows) stmt.run(act.date, act.time, act.app, act.title, act.duration, act.state);
    return rows.length;
  })(activities);
}

function queryActivities({ date, app, limit = 9999 } = {}) {
  let sql = 'SELECT * FROM activities WHERE 1=1';
  const params = [];
  if (date) { sql += ' AND date = ?'; params.push(date); }
  if (app) { sql += ' AND app = ?'; params.push(app); }
  sql += ' ORDER BY date DESC, time ASC LIMIT ?';
  params.push(limit);
  return getDb().prepare(sql).all(...params);
}

function getActivitiesDates() {
  return getDb().prepare('SELECT DISTINCT date FROM activities ORDER BY date DESC')
    .all().map(row => row.date);
}

function getActivitiesApps(date) {
  const sql = date
    ? 'SELECT DISTINCT app FROM activities WHERE date = ? ORDER BY app'
    : 'SELECT DISTINCT app FROM activities ORDER BY app';
  return getDb().prepare(sql).all(...(date ? [date] : [])).map(row => row.app);
}

function getActivityHourly({ date } = {}) {
  const target = date || localDateString(new Date());
  const rows = getDb().prepare(`
    SELECT CAST(substr(time, 1, 2) AS INTEGER) AS hour, COUNT(*) AS count
    FROM activities WHERE date = ? GROUP BY CAST(substr(time, 1, 2) AS INTEGER)
  `).all(target);
  const counts = Object.fromEntries(rows.map(row => [row.hour, row.count]));
  return Array.from({ length: 24 }, (_, hour) => ({ hour, count: counts[hour] || 0 }));
}

function getActivityHeatmap({ days = 90 } = {}) {
  return getDb().prepare(`
    SELECT
      date,
      COUNT(*) AS count,
      ROUND(SUM(CASE WHEN state = 2 THEN 0 WHEN state = 3 THEN 0 ELSE COALESCE(duration, 0) END)) AS active,
      ROUND(SUM(CASE WHEN state = 2 THEN COALESCE(duration, 0) ELSE 0 END)) AS afk,
      ROUND(SUM(CASE WHEN state = 3 THEN COALESCE(duration, 0) ELSE 0 END)) AS lock
    FROM activities
    GROUP BY date
    ORDER BY date DESC
    LIMIT ?
  `).all(days);
}

function serialize(value) {
  return value == null ? null : JSON.stringify(value);
}

function setScanCache(key, data) {
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO scan_cache (key, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
  `).run(key, serialize(data), now);
}

function setScanCacheWithChanges(key, data, changes = []) {
  const database = getDb();
  const cacheStmt = database.prepare(`
    INSERT INTO scan_cache (key, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
  `);
  const changeStmt = database.prepare(`
    INSERT INTO change_history
      (timestamp, category, change_type, item_key, summary, before_data, after_data)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  return database.transaction(() => {
    const now = new Date().toISOString();
    for (const change of changes) {
      changeStmt.run(
        change.timestamp || now,
        change.category,
        change.changeType,
        change.itemKey || null,
        change.summary,
        serialize(change.before),
        serialize(change.after)
      );
    }
    cacheStmt.run(key, serialize(data), now);
    return changes.length;
  })();
}

function getScanCache(key) {
  const row = getDb().prepare('SELECT data, updated_at FROM scan_cache WHERE key = ?').get(key);
  if (!row) return null;
  try { return { data: JSON.parse(row.data), updated_at: row.updated_at }; }
  catch { return { data: row.data, updated_at: row.updated_at }; }
}

function queryChanges({ page = 1, limit = 50, category } = {}) {
  let where = '';
  const params = [];
  if (category) { where = ' WHERE category = ?'; params.push(category); }
  const total = getDb().prepare(`SELECT COUNT(*) AS total FROM change_history${where}`).get(...params).total;
  const rows = getDb().prepare(`
    SELECT id, timestamp, category, change_type, item_key, summary, before_data, after_data
    FROM change_history${where}
    ORDER BY id DESC LIMIT ? OFFSET ?
  `).all(...params, limit, (page - 1) * limit).map(row => ({
    ...row,
    before: row.before_data ? JSON.parse(row.before_data) : null,
    after: row.after_data ? JSON.parse(row.after_data) : null,
    before_data: undefined,
    after_data: undefined,
  }));
  return { rows, total, page, limit, totalPages: Math.ceil(total / limit) };
}

function clearActivities() {
  getDb().prepare('DELETE FROM activities').run();
}

function localDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function cleanOld() {
  const cutoffDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const r1 = getDb().prepare('DELETE FROM events WHERE timestamp < ?').run(cutoffDate.toISOString());
  const r2 = getDb().prepare('DELETE FROM activities WHERE date < ?').run(localDateString(cutoffDate));
  console.log(`cleaned old data: ${r1.changes} events, ${r2.changes} activities`);
}

function getDatabaseHealth() {
  const database = getDb();
  const databaseRow = database.pragma('database_list').find(row => row.name === 'main');
  const filePath = databaseRow?.file || '';
  const pageCount = database.pragma('page_count', { simple: true });
  const freePages = database.pragma('freelist_count', { simple: true });
  const pageSize = database.pragma('page_size', { simple: true });
  const journalMode = database.pragma('journal_mode', { simple: true });
  const events = database.prepare('SELECT COUNT(*) AS count FROM events').get().count;
  const activities = database.prepare('SELECT COUNT(*) AS count FROM activities').get().count;
  const cacheEntries = database.prepare('SELECT COUNT(*) AS count FROM scan_cache').get().count;
  const changes = database.prepare('SELECT COUNT(*) AS count FROM change_history').get().count;

  let databaseBytes = pageCount * pageSize;
  let walBytes = 0;
  if (filePath) {
    try { databaseBytes = fs.statSync(filePath).size; } catch { /* use page estimate */ }
    try { walBytes = fs.statSync(`${filePath}-wal`).size; } catch { /* no WAL file */ }
  }

  return {
    ok: database.open,
    storage: filePath ? 'file' : 'memory',
    journalMode,
    counts: { events, activities, cacheEntries, changes },
    pageSize,
    pageCount,
    usedPages: pageCount - freePages,
    freePages,
    freeRatio: pageCount ? Number((freePages / pageCount).toFixed(4)) : 0,
    databaseBytes,
    walBytes,
  };
}

function summarizeActivities(activities) {
  let active = 0;
  let afk = 0;
  let lock = 0;
  const appTimes = {};
  for (const act of activities) {
    if (!act.duration) continue;
    if (act.state === 2) afk += act.duration;
    else if (act.state === 3) lock += act.duration;
    else active += act.duration;
    appTimes[act.app] = (appTimes[act.app] || 0) + act.duration;
  }
  return { active, afk, lock, appTimes, totalCount: activities.length };
}

module.exports = {
  init, getDb, insertEvent, getLastHash, queryEvents, getEventById, getStats,
  insertActivity, insertActivities, replaceActivities, queryActivities, getActivitiesDates,
  getActivitiesApps, getActivityHourly, getActivityHeatmap, setScanCache, setScanCacheWithChanges, getScanCache,
  queryChanges, clearActivities, cleanOld, localDateString, summarizeActivities, getDatabaseHealth,
};
