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