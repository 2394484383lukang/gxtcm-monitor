const { categorizeApps } = require('../../../parsers/software');

describe('categorizeApps', () => {
  it('正确分类应用数据', () => {
    const apps = [
      { name: 'VSCode', bundleId: 'com.ms.vscode', version: '1.90', instPath: '/Applications/VSCode.app', iconFile: 'vscode.png', unique: 'vscode' },
      { name: 'Terminal', bundleId: 'com.apple.Terminal', version: '1.0', instPath: '/System/Applications/Terminal.app', iconFile: 'term.png', unique: 'term' },
    ];
    const result = categorizeApps(apps);
    expect(result).toHaveLength(2);
    expect(result[0].isSystem).toBe(false);
    expect(result[1].isSystem).toBe(true);
  });

  it('缺少 instPath 时 isSystem 为 false', () => {
    const apps = [{ name: 'App', bundleId: 'x', version: '1', instPath: null, iconFile: '', unique: 'a' }];
    expect(categorizeApps(apps)[0].isSystem).toBe(false);
  });

  it('空数组返回空数组', () => {
    expect(categorizeApps([])).toEqual([]);
  });
});
