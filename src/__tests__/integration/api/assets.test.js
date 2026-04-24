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

describe('GET /api/software', () => {
  it('返回已安装软件列表', async () => {
    const res = await request(app).get('/api/software');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toHaveProperty('name');
    expect(res.body[0]).toHaveProperty('isSystem');
  });
});

describe('GET /api/peers', () => {
  it('返回网络设备列表', async () => {
    const res = await request(app).get('/api/peers');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toHaveProperty('ip');
    expect(res.body[0]).toHaveProperty('mac');
  });
});

describe('GET /api/security', () => {
  it('返回安全扫描结果', async () => {
    const res = await request(app).get('/api/security');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('weakPasswords');
    expect(res.body).toHaveProperty('antiRansomware');
  });
});

describe('GET /api/resource', () => {
  it('返回资源数据', async () => {
    const res = await request(app).get('/api/resource');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('processes');
    expect(res.body).toHaveProperty('totalCpu');
    expect(res.body).toHaveProperty('connections');
  });
});
