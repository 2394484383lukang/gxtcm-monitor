const { parseProcesses, parseConnections } = require('../../../parsers/resource');

describe('resource parser', () => {
  it('只保留 gxtcm 相关进程并汇总所需字段', () => {
    const result = parseProcesses(`
      101  2.5  1.2 /usr/local/bin/gxtcm-agent --run
      202  0.1  0.3 node server.js
      303  4.0  2.1 /Applications/GXTCM.app/Contents/MacOS/GXTCM
    `);
    expect(result).toEqual([
      { pid: 101, cpu: 2.5, mem: 1.2, cmd: '/usr/local/bin/gxtcm-agent --run' },
      { pid: 303, cpu: 4, mem: 2.1, cmd: '/Applications/GXTCM.app/Contents/MacOS/GXTCM' },
    ]);
  });

  it('提取并去重 TCP endpoint', () => {
    const result = parseConnections(`COMMAND PID USER FD TYPE DEVICE SIZE/OFF NODE NAME
app 101 user 10u IPv4 0x0 0t0 TCP 127.0.0.1:5000->10.0.0.1:443 (ESTABLISHED)
app 101 user 11u IPv4 0x0 0t0 TCP 127.0.0.1:5000->10.0.0.1:443 (ESTABLISHED)
app 101 user 12u IPv4 0x0 0t0 TCP *:4100 (LISTEN)
`);
    expect(result).toEqual([
      '127.0.0.1:5000->10.0.0.1:443',
      '*:4100',
    ]);
  });
});
