const request = require('supertest');
const { createTestDb, seedEvents } = require('../../helpers/setupDb');
const { createServer } = require('../../../server');
const eventsFixture = require('../../helpers/fixtures/events.json');

let app, db;

beforeAll(() => {
  db = createTestDb();
  seedEvents(db, eventsFixture);
  app = createServer();
});

afterAll(() => {
  db.close();
});

describe('GET /api/events', () => {
  it('返回分页事件列表', async () => {
    const res = await request(app).get('/api/events?page=1&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(4);
    expect(res.body.total).toBe(4);
    expect(res.body.page).toBe(1);
    expect(res.body.totalPages).toBe(1);
  });

  it('按类型筛选', async () => {
    const res = await request(app).get('/api/events?type=add');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(2);
    res.body.rows.forEach(r => expect(r.event_type).toBe('add'));
  });

  it('按搜索关键词筛选', async () => {
    const res = await request(app).get('/api/events?search=screen');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(1);
    expect(res.body.rows[0].file_path).toContain('screen');
  });

  it('按时间范围筛选', async () => {
    const res = await request(app).get('/api/events?dateFrom=2026-04-24T00:00:00Z&dateTo=2026-04-24T23:59:59Z');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(3);
  });

  it('分页参数生效', async () => {
    const res = await request(app).get('/api/events?page=1&limit=2');
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(2);
    expect(res.body.totalPages).toBe(2);
  });

  it('分页参数会被限制在安全范围内', async () => {
    const tooSmall = await request(app).get('/api/events?page=-10&limit=-1');
    expect(tooSmall.status).toBe(200);
    expect(tooSmall.body.page).toBe(1);
    expect(tooSmall.body.limit).toBe(1);
    expect(tooSmall.body.rows).toHaveLength(1);

    const tooLarge = await request(app).get('/api/events?limit=999999');
    expect(tooLarge.status).toBe(200);
    expect(tooLarge.body.limit).toBe(200);
  });
});

describe('GET /api/stats', () => {
  it('返回事件统计', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.byType).toHaveLength(3);
    expect(res.body.byDate).toBeDefined();
  });
});
