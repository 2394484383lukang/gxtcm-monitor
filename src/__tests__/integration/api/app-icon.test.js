const request = require('supertest');
const { createTestDb } = require('../../helpers/setupDb');
const { createServer, buildAppIconMapping } = require('../../../server');

let app, db;

beforeAll(() => {
  db = createTestDb();
  app = createServer();
});

afterAll(() => {
  db.close();
});

describe('buildAppIconMapping', () => {
  it('返回 Promise（异步构建，不阻塞事件循环）', () => {
    expect(buildAppIconMapping()).toBeInstanceOf(Promise);
  });

  it('resolve 为映射对象（不抛错，即使无 software 缓存也会扫描 Utilities）', async () => {
    const mapping = await buildAppIconMapping();
    expect(mapping).toEqual(expect.any(Object));
  });
});

describe('GET /api/app-icon/:appName', () => {
  it('映射未就绪或无匹配时返回 SVG fallback', async () => {
    const res = await request(app).get('/api/app-icon/Code');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/image\/svg\+xml/);
  });
});
