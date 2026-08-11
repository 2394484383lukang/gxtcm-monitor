const fs = require('fs');
const os = require('os');
const path = require('path');

const testRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gxtcm-activity-'));
process.env.GXTCM_ROOT = testRoot;

const { createTestDb } = require('../helpers/setupDb');
const { insertActivity } = require('../../db');
const activity = require('../../parsers/activity');
const { getParserStatuses, resetRuntimeStatus } = require('../../runtime-status');

let db;

function writeActivityFile(fileName, data) {
  fs.mkdirSync(activity.ACTINFO_DIR, { recursive: true });
  fs.writeFileSync(path.join(activity.ACTINFO_DIR, fileName), JSON.stringify(data));
}

function validActivityData(date, app = 'Code') {
  return {
    basic: { date },
    dataRows: {
      '程序': {
        '09:00': { a: app, c: 'Main window', d: 120, s: 0 },
      },
    },
  };
}

beforeAll(() => {
  db = createTestDb();
});

beforeEach(() => {
  db.prepare('DELETE FROM activities').run();
  fs.rmSync(activity.ACTINFO_DIR, { recursive: true, force: true });
  resetRuntimeStatus();
});

afterAll(() => {
  db.close();
  fs.rmSync(testRoot, { recursive: true, force: true });
  delete process.env.GXTCM_ROOT;
});

describe('activity parser import', () => {
  it('解析全部文件后在事务中替换旧数据', () => {
    insertActivity({
      date: '2026-04-23', time: '08:00', app: 'old', title: 'Old record', duration: 1, state: 0,
    });
    writeActivityFile('2026-04-24', validActivityData('2026-04-24'));
    writeActivityFile('2026-04-23', validActivityData('2026-04-23', 'Terminal'));

    expect(activity.parseAll()).toBe(2);

    const rows = db.prepare('SELECT date, app FROM activities ORDER BY date DESC').all();
    expect(rows).toEqual([
      { date: '2026-04-24', app: 'code' },
      { date: '2026-04-23', app: 'terminal' },
    ]);
    expect(getParserStatuses().activity.status).toBe('success');
  });

  it('任一文件解析失败时保留旧数据，不执行半成品替换', () => {
    insertActivity({
      date: '2026-04-22', time: '08:00', app: 'old', title: 'Old record', duration: 1, state: 0,
    });
    writeActivityFile('2026-04-24', validActivityData('2026-04-24'));
    fs.writeFileSync(path.join(activity.ACTINFO_DIR, '2026-04-23'), '{ invalid json');

    expect(activity.parseAll()).toBe(0);

    const rows = db.prepare('SELECT date, app, title FROM activities').all();
    expect(rows).toEqual([{ date: '2026-04-22', app: 'old', title: 'Old record' }]);
    expect(getParserStatuses().activity.status).toBe('error');
    expect(getParserStatuses().activity.error).toContain('Failed to parse activity file');
  });
});
