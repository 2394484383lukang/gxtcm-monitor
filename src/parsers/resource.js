const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const DEFAULT_CACHE_MS = 4000;

let cachedResult = null;
let cachedAt = 0;
let inFlight = null;

function parseProcesses(output) {
  const processes = [];
  for (const line of output.split('\n')) {
    const match = /^\s*(\d+)\s+([\d.]+)\s+([\d.]+)\s+(.+)$/.exec(line);
    if (!match) continue;
    const cmd = match[4];
    if (!cmd.toLowerCase().includes('gxtcm')) continue;

    processes.push({
      pid: Number.parseInt(match[1], 10),
      cpu: Number.parseFloat(match[2]) || 0,
      mem: Number.parseFloat(match[3]) || 0,
      cmd,
    });
  }
  return processes;
}

function parseConnections(output) {
  const connections = [];
  const seen = new Set();
  for (const line of output.split('\n').slice(1)) {
    const columns = line.trim().split(/\s+/);
    const endpoint = columns[8];
    if (!endpoint || seen.has(endpoint)) continue;
    seen.add(endpoint);
    connections.push(endpoint);
  }
  return connections;
}

async function collectFresh() {
  const result = { processes: [], totalCpu: 0, totalMem: 0, connections: [] };

  try {
    const { stdout } = await execFileAsync(
      'ps', ['-axo', 'pid=,%cpu=,%mem=,command='],
      { encoding: 'utf-8', timeout: 5000, maxBuffer: 2 * 1024 * 1024 }
    );
    result.processes = parseProcesses(stdout);
    for (const processInfo of result.processes) {
      result.totalCpu += processInfo.cpu;
      result.totalMem += processInfo.mem;
    }
  } catch { /* no process data */ }

  const pids = result.processes.map(processInfo => processInfo.pid).join(',');
  if (pids) {
    try {
      const { stdout } = await execFileAsync(
        'lsof', ['-a', '-P', '-n', '-p', pids, '-iTCP'],
        { encoding: 'utf-8', timeout: 5000, maxBuffer: 2 * 1024 * 1024 }
      );
      result.connections = parseConnections(stdout);
    } catch { /* no connections */ }
  }

  return { ...result, collectedAt: new Date().toISOString() };
}

async function collect({ maxAgeMs = DEFAULT_CACHE_MS, force = false } = {}) {
  const now = Date.now();
  if (!force && cachedResult && now - cachedAt < maxAgeMs) return cachedResult;
  if (inFlight) return inFlight;

  inFlight = collectFresh()
    .then((result) => {
      cachedResult = result;
      cachedAt = Date.now();
      return result;
    })
    .finally(() => { inFlight = null; });

  return inFlight;
}

function resetCache() {
  cachedResult = null;
  cachedAt = 0;
  inFlight = null;
}

module.exports = { collect, collectFresh, parseProcesses, parseConnections, resetCache };
