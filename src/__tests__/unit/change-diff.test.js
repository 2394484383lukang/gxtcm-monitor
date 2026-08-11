const { equal, diffCollections, diffSecurity } = require('../../change-diff');

describe('change diff', () => {
  it('对象键顺序不同仍视为相同', () => {
    expect(equal({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
  });

  it('识别新增、移除和更新', () => {
    const changes = diffCollections(
      [{ id: 'a', version: '1' }, { id: 'b', version: '1' }],
      [{ id: 'a', version: '2' }, { id: 'c', version: '1' }],
      { category: 'software', keyOf: item => item.id, labelOf: item => item.id, types: { added: 'installed', removed: 'removed', changed: 'updated' } }
    );
    expect(changes.map(change => change.changeType).sort()).toEqual(['installed', 'removed', 'updated']);
  });

  it('安全配置按字段记录变化', () => {
    const changes = diffSecurity({ weakPasswords: 'off', licLimit: '1' }, { weakPasswords: 'on', licLimit: '1' });
    expect(changes).toHaveLength(1);
    expect(changes[0]).toEqual(expect.objectContaining({ category: 'security', itemKey: 'weakPasswords', changeType: 'changed' }));
  });
});
