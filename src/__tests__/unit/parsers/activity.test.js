const { parseActivityData } = require('../../../parsers/activity');

describe('parseActivityData', () => {
  it('正确解析标准活动数据', () => {
    const data = {
      basic: { date: '2026-04-24' },
      dataRows: {
        '程序': {
          '09:00': { a: 'Code', c: 'Visual Studio Code', d: 3600, s: 0 },
          '10:00': { a: 'Chrome', c: 'GitHub', d: 1800, s: 1 },
        }
      }
    };
    const result = parseActivityData(data);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      date: '2026-04-24', time: '09:00',
      app: 'code', title: 'Visual Studio Code',
      duration: 3600, state: 0,
    });
  });

  it('app 名转小写', () => {
    const data = {
      basic: { date: '2026-04-24' },
      dataRows: { '程序': { '09:00': { a: 'MyApp', c: 'Title', d: 100, s: 0 } } }
    };
    expect(parseActivityData(data)[0].app).toBe('myapp');
  });

  it('缺少字段使用默认值', () => {
    const data = {
      basic: { date: '2026-04-24' },
      dataRows: { '程序': { '09:00': {} } }
    };
    expect(parseActivityData(data)[0]).toEqual({
      date: '2026-04-24', time: '09:00',
      app: '', title: '', duration: 0, state: 0,
    });
  });

  it('缺少 dataRows 返回空数组', () => {
    expect(parseActivityData({ basic: { date: '2026-04-24' } })).toEqual([]);
  });

  it('缺少 程序 键返回空数组', () => {
    expect(parseActivityData({ basic: { date: '2026-04-24' }, dataRows: {} })).toEqual([]);
  });
});
