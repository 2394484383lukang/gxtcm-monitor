const { extractDevices } = require('../../../parsers/network');

describe('extractDevices', () => {
  it('正确提取设备列表', () => {
    const peers = {
      dev1: { ip: '192.168.1.100', mac: 'AA:BB:CC:DD:EE:FF' },
      dev2: { ip: '192.168.1.101', mac: '11:22:33:44:55:66' },
    };
    const result = extractDevices(peers);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'dev1', ip: '192.168.1.100', mac: 'AA:BB:CC:DD:EE:FF' });
  });

  it('空对象返回空数组', () => {
    expect(extractDevices({})).toEqual([]);
  });
});
