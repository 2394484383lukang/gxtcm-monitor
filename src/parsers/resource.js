const { execSync } = require('child_process');

function collect() {
  const result = { processes: [], totalCpu: 0, totalMem: 0, connections: [] };
  try {
    const psOutput = execSync(
      "ps aux | grep -i gxtcm | grep -v grep | awk '{print $2,$3,$4,$11}'",
      { encoding: 'utf-8', timeout: 5000 }
    );
    for (const line of psOutput.trim().split('\n')) {
      if (!line.trim()) continue;
      const [pid, cpu, mem, ...cmdParts] = line.trim().split(/\s+/);
      const cmd = cmdParts.join(' ');
      const cpuNum = parseFloat(cpu) || 0;
      const memNum = parseFloat(mem) || 0;
      result.processes.push({ pid: parseInt(pid), cpu: cpuNum, mem: memNum, cmd });
      result.totalCpu += cpuNum;
      result.totalMem += memNum;
    }
  } catch { /* no gxtcm processes */ }

  try {
    const pids = result.processes.map(p => p.pid).join(',');
    if (pids) {
      const lsofOutput = execSync(
        `lsof -P -n -p ${pids} 2>/dev/null | grep TCP | awk '{print $9}'`,
        { encoding: 'utf-8', timeout: 5000 }
      );
      result.connections = [...new Set(lsofOutput.trim().split('\n').filter(l => l.trim()))];
    }
  } catch { /* no connections */ }

  return result;
}

module.exports = { collect };