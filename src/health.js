const fs = require('fs');
const path = require('path');
const { getDatabaseHealth, getScanCache } = require('./db');
const { getWatcherStatus } = require('./watcher');
const { getParserStatuses } = require('./runtime-status');
const {
  GXTCM_ROOT,
  ACTINFO_DIR,
  SOFTWARE_FILE,
  PEERS_FILE,
  KVSTORE_DIR,
  WHITE_PATHS_FILE,
  SCREEN_BASE_DIR,
} = require('./config');

const SOURCE_DEFINITIONS = {
  root: { target: GXTCM_ROOT, type: 'directory' },
  activities: { target: ACTINFO_DIR, type: 'directory' },
  software: { target: SOFTWARE_FILE, type: 'file' },
  peers: { target: PEERS_FILE, type: 'file' },
  security: { target: KVSTORE_DIR, type: 'directory' },
  whitePaths: { target: WHITE_PATHS_FILE, type: 'file' },
  screens: { target: SCREEN_BASE_DIR, type: 'directory' },
};

const CACHE_KEYS = ['software', 'peers', 'security', 'screens'];

function getRelativeSourcePath(target) {
  const relative = path.relative(GXTCM_ROOT, target);
  return relative || '.';
}

function inspectSource({ target, type }) {
  const result = {
    type,
    relativePath: getRelativeSourcePath(target),
    exists: false,
    readable: false,
    modifiedAt: null,
    sizeBytes: null,
  };

  try {
    const stat = fs.statSync(target);
    result.exists = type === 'directory' ? stat.isDirectory() : stat.isFile();
    result.modifiedAt = stat.mtime.toISOString();
    result.sizeBytes = stat.isFile() ? stat.size : null;
    if (result.exists) {
      fs.accessSync(target, fs.constants.R_OK);
      result.readable = true;
    }
  } catch {
    // Missing or unreadable sources are represented in the response, not raised.
  }

  return result;
}

function getItemCount(data) {
  if (Array.isArray(data)) return data.length;
  if (data && typeof data === 'object') return Object.keys(data).length;
  return data == null ? 0 : 1;
}

function inspectCaches() {
  return Object.fromEntries(CACHE_KEYS.map((key) => {
    const cache = getScanCache(key);
    return [key, {
      available: Boolean(cache),
      updatedAt: cache?.updated_at || null,
      itemCount: cache ? getItemCount(cache.data) : 0,
    }];
  }));
}

function mergeParserAndCacheStatus(runtimeStatuses, caches) {
  const result = { ...runtimeStatuses };
  for (const [name, cache] of Object.entries(caches)) {
    if (result[name] || !cache.available) continue;
    result[name] = {
      name,
      status: 'ready',
      startedAt: null,
      finishedAt: cache.updatedAt,
      lastSuccessAt: cache.updatedAt,
      durationMs: null,
      records: cache.itemCount,
      reason: 'restored-from-cache',
      error: null,
    };
  }
  return result;
}

function buildHealthReport() {
  let database;
  try {
    database = getDatabaseHealth();
  } catch (error) {
    database = { ok: false, error: error.message };
  }

  const watcher = getWatcherStatus();
  const sources = Object.fromEntries(
    Object.entries(SOURCE_DEFINITIONS).map(([name, definition]) => [name, inspectSource(definition)])
  );

  let caches = {};
  try {
    caches = inspectCaches();
  } catch (error) {
    caches = { error: error.message };
  }

  const parsers = mergeParserAndCacheStatus(getParserStatuses(), caches.error ? {} : caches);
  const status = !database.ok
    ? 'error'
    : (watcher.status === 'error' || !sources.root.exists ? 'degraded' : 'ok');

  return {
    status,
    checkedAt: new Date().toISOString(),
    service: {
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
    },
    database,
    watcher,
    sources,
    caches,
    parsers,
  };
}

module.exports = {
  buildHealthReport,
  inspectSource,
  getItemCount,
};
