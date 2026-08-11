const Database = require('better-sqlite3');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { init, getDatabaseHealth, insertEvent } = require('../../db');
const { maintainDatabase } = require('../../db-maintenance');

let tempDir;
let db;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gxtcm-db-maintenance-'));
  db = new Database(path.join(tempDir, 'monitor.db'));
  init(db);
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('database maintenance', () => {
  it('返回数据库统计并执行 checkpoint 与 optimize', () => {
    insertEvent({
      timestamp: '2026-08-11T08:00:00Z',
      event_type: 'add',
      file_path: 'test.log',
      file_size: 12,
      file_ext: '.log',
      is_image: false,
      content_hash: 'hash',
    });

    const before = getDatabaseHealth();
    const report = maintainDatabase();

    expect(before.storage).toBe('file');
    expect(before.counts.events).toBe(1);
    expect(report.before.counts.events).toBe(1);
    expect(report.actions.map(action => action.name)).toEqual([
      'wal_checkpoint_truncate', 'optimize', 'vacuum',
    ]);
    expect(report.actions[0].result).toBeDefined();
    expect(report.actions[1].result).toBeDefined();
    expect(report.actions[2]).toEqual({
      name: 'vacuum', skipped: true, reason: 'not-requested',
    });
    expect(report.after.counts.events).toBe(1);
  });

  it('只有显式请求时才执行 VACUUM', () => {
    const report = maintainDatabase({ vacuum: true });
    expect(report.actions).toContainEqual({ name: 'vacuum', executed: true });
    expect(report.after.ok).toBe(true);
  });

  it('非 WAL 数据库会跳过 WAL checkpoint', () => {
    db.close();
    db = new Database(':memory:');
    init(db);

    const report = maintainDatabase();
    expect(report.before.journalMode).toBe('memory');
    expect(report.actions[0]).toEqual({
      name: 'wal_checkpoint_truncate',
      skipped: true,
      reason: 'journal-mode-memory',
    });
  });
});
