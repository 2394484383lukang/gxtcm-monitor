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
    )
  `);
  database.exec(`CREATE INDEX IF NOT EXISTS idx_events_timestamp ON events(timestamp)`);
  database.exec(`CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type)`);
  database.exec(`CREATE INDEX IF NOT EXISTS idx_events_path ON events(file_path)`);
  database.exec(`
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
  // Deduplicate before creating unique index (in case index was previously missing)
  database.exec(`
    DELETE FROM activities WHERE id NOT IN (
      SELECT MIN(id) FROM activities GROUP BY date, time, app, title
    )
  `);
  database.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_activities_unique ON activities(date, time, app, title)`);
  database.exec(`CREATE INDEX IF NOT EXISTS idx_activities_date ON activities(date)`);
  database.exec(`CREATE INDEX IF NOT EXISTS idx_activities_app ON activities(app)`);
  database.exec(`
    CREATE TABLE IF NOT EXISTS scan_cache (
      key TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

function init(database) {
  if (database) {
    db = database;
    setupSchema(db);
    return db;
  }
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  db = new Database(DB_PATH);
  setupSchema(db);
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

function insertActivity(act) {
  const stmt = getDb().prepare(`
    INSERT OR IGNORE INTO activities (date, time, app, title, duration, state)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  return stmt.run(act.date, act.time, act.app, act.title, act.duration, act.state);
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
  const now = new Date().toISOString();
  getDb().prepare(
    'INSERT OR REPLACE INTO scan_cache (key, data, updated_at) VALUES (?, ?, ?)'
  ).run(key, json, now);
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

function cleanOld() {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const r1 = getDb().prepare('DELETE FROM events WHERE timestamp < ?').run(cutoff);
  const r2 = getDb().prepare('DELETE FROM activities WHERE date < ?').run(cutoff.slice(0, 10));
  console.log(`cleaned old data: ${r1.changes} events, ${r2.changes} activities`);
}

module.exports = {
  init, getDb, insertEvent, getLastHash, queryEvents, getEventById, getStats,
  insertActivity, queryActivities, getActivitiesDates, getActivitiesApps,
  setScanCache, getScanCache, clearActivities, cleanOld
};