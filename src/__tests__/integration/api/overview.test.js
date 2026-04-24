const request = require('supertest');
const { createTestDb, seedActivities, seedScanCache } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const activitiesFixture = require('../../helpers/fixtures/activities.json');
const scanCacheFixture = require('../../helpers/fixtures/scanCache.json');

let app, db;

beforeAll(() => {
  jest.useFakeTimers().setSystemTime(new Date('2026-04-24T12:00:00Z'));
  db = createTestDb();
  seedActivities(db, activitiesFixture);
  seedScanCache(db, scanCacheFixture);
  app = createServer();
});

afterAll(() => {
  jest.useRealTimers();
  db.close();
});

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
