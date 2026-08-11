const request = require('supertest');
const { createTestDb, seedActivities, seedEvents, seedScanCache } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const activitiesFixture = require('../../helpers/fixtures/activities.json');
const eventsFixture = require('../../helpers/fixtures/events.json');
const scanCacheFixture = require('../../helpers/fixtures/scanCache.json');

let app;
let db;

beforeAll(() => {
  db = createTestDb();
  seedActivities(db, activitiesFixture);
  seedEvents(db, eventsFixture);
  seedScanCache(db, scanCacheFixture);
  app = createServer();
});

afterAll(() => { db.close(); });

describe('GET /api/health', () => {
  it('返回服务、数据库、watcher、数据源和缓存状态', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(['ok', 'degraded']).toContain(res.body.status);
    expect(res.body.checkedAt).toEqual(expect.any(String));
    expect(res.body.service.uptimeSeconds).toEqual(expect.any(Number));
    expect(res.body.service.nodeVersion).toMatch(/^v\d+/);

    expect(res.body.database.ok).toBe(true);
    expect(res.body.database.storage).toBe('memory');
    expect(res.body.database.counts).toEqual({ events: 4, activities: 8, cacheEntries: 4, changes: 0 });
    expect(res.body.database.pageCount).toBeGreaterThan(0);
    expect(res.body.database.freeRatio).toEqual(expect.any(Number));

    expect(res.body.watcher.status).toBe('stopped');
    expect(res.body.sources).toEqual(expect.objectContaining({
      root: expect.objectContaining({ type: 'directory', exists: expect.any(Boolean) }),
      activities: expect.objectContaining({ type: 'directory' }),
      software: expect.objectContaining({ type: 'file' }),
      peers: expect.objectContaining({ type: 'file' }),
      security: expect.objectContaining({ type: 'directory' }),
      whitePaths: expect.objectContaining({ type: 'file' }),
      screens: expect.objectContaining({ type: 'directory' }),
    }));

    expect(res.body.caches.software).toEqual(expect.objectContaining({
      available: true,
      itemCount: 2,
      updatedAt: expect.any(String),
    }));
    expect(res.body.caches.security.itemCount).toBe(6);
    expect(res.body.parsers.software).toEqual(expect.objectContaining({
      status: 'ready',
      reason: 'restored-from-cache',
      records: 2,
    }));
  });
});
