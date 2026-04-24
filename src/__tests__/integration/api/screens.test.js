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
