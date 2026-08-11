const { createTestDb, seedActivities, seedEvents, seedScanCache } = require('../helpers/setupDb');
const { insertActivity, replaceActivities, cleanOld, localDateString, summarizeActivities } = require('../../db');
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

  it('重复插入会被唯一约束忽略', () => {
    seedActivities(db, [activitiesFixture[0]]);
    seedActivities(db, [activitiesFixture[0]]);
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

  it('insertActivity 更新已存在记录的 duration 和 state（UPSERT）', () => {
    const key = ['2026-04-24', '11:00', 'code', 'main.js'];
    insertActivity({ date: key[0], time: key[1], app: key[2], title: key[3], duration: 100, state: 0 });
    insertActivity({ date: key[0], time: key[1], app: key[2], title: key[3], duration: 200, state: 1 });
    const row = db.prepare('SELECT duration, state FROM activities WHERE date=? AND time=? AND app=? AND title=?').get(...key);
    expect(row.duration).toBe(200);
    expect(row.state).toBe(1);
  });

  it('replaceActivities 在批量写入失败时回滚整个事务', () => {
    insertActivity({
      date: '2026-04-24', time: '08:00', app: 'old', title: 'Existing', duration: 1, state: 0,
    });

    expect(() => replaceActivities([
      { date: '2026-04-24', time: '09:00', app: 'new', title: 'Valid', duration: 2, state: 0 },
      { date: null, time: '10:00', app: 'broken', title: 'Invalid', duration: 3, state: 0 },
    ])).toThrow();

    const rows = db.prepare('SELECT app, title FROM activities').all();
    expect(rows).toEqual([{ app: 'old', title: 'Existing' }]);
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

// --- localDateString ---
describe('localDateString', () => {
  it('返回本地 YYYY-MM-DD', () => {
    expect(localDateString(new Date(2026, 3, 24, 12, 0, 0))).toBe('2026-04-24');
  });

  it('月和日补零', () => {
    expect(localDateString(new Date(2026, 0, 5, 23, 59, 0))).toBe('2026-01-05');
  });
});

// --- cleanOld ---
describe('cleanOld', () => {
  const origTZ = process.env.TZ;
  afterEach(() => {
    jest.useRealTimers();
    process.env.TZ = origTZ;
  });

  it('按本地日期清理 7 天前的活动（非 UTC 边界）', () => {
    process.env.TZ = 'Asia/Shanghai';
    // 本地 04-24 03:00 == UTC 04-23 19:00；7 天前本地日期 = 04-17，UTC 日期 = 04-16
    jest.useFakeTimers().setSystemTime(new Date('2026-04-24T03:00:00+08:00'));
    insertActivity({ date: '2026-04-16', time: '09:00', app: 'x', title: 'stale', duration: 1, state: 0 });
    cleanOld();
    const n = db.prepare('SELECT COUNT(*) AS c FROM activities WHERE title = ?').get('stale').c;
    expect(n).toBe(0);
  });

  it('保留近 7 天的活动', () => {
    process.env.TZ = 'Asia/Shanghai';
    jest.useFakeTimers().setSystemTime(new Date('2026-04-24T03:00:00+08:00'));
    insertActivity({ date: '2026-04-23', time: '09:00', app: 'x', title: 'fresh', duration: 1, state: 0 });
    cleanOld();
    const n = db.prepare('SELECT COUNT(*) AS c FROM activities WHERE title = ?').get('fresh').c;
    expect(n).toBe(1);
  });
});

// --- summarizeActivities ---
describe('summarizeActivities', () => {
  it('按 state 分类汇总时长并累计 appTimes', () => {
    const s = summarizeActivities([
      { app: 'code', duration: 100, state: 0 },
      { app: 'code', duration: 50, state: 1 },
      { app: 'idle', duration: 30, state: 2 },
      { app: 'lock', duration: 20, state: 3 },
      { app: 'code', duration: 0, state: 0 },
    ]);
    expect(s.active).toBe(150);
    expect(s.afk).toBe(30);
    expect(s.lock).toBe(20);
    expect(s.appTimes.code).toBe(150);
    expect(s.appTimes.idle).toBe(30);
    expect(s.totalCount).toBe(5);
  });

  it('空数组返回零值', () => {
    expect(summarizeActivities([])).toEqual({ active: 0, afk: 0, lock: 0, appTimes: {}, totalCount: 0 });
  });
});
