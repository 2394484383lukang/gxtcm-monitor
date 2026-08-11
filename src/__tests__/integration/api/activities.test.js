const request = require('supertest');
const { createTestDb, seedActivities } = require('../../helpers/setupDb');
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

  it('限制单次返回的活动数量', async () => {
    const res = await request(app).get('/api/activities?date=2026-04-24&limit=2');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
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

describe('GET /api/activities/heatmap', () => {
  it('单次聚合返回每日活动次数与状态时长', async () => {
    const res = await request(app).get('/api/activities/heatmap?days=30');
    expect(res.status).toBe(200);
    const day = res.body.find(item => item.date === '2026-04-24');
    expect(day).toEqual(expect.objectContaining({
      date: '2026-04-24', count: 5,
      active: expect.any(Number), afk: expect.any(Number), lock: expect.any(Number),
    }));
  });
});

describe('GET /api/activities/hourly', () => {
  it('始终返回 24 个小时桶', async () => {
    const res = await request(app).get('/api/activities/hourly?date=2026-04-24');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(24);
    expect(res.body[0]).toEqual(expect.objectContaining({ hour: 0, count: expect.any(Number) }));
  });
});
