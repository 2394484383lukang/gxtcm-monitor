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