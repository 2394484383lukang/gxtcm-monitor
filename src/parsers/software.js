const fs = require('fs');
const { getScanCache, setScanCacheWithChanges } = require('../db');
const { SOFTWARE_FILE } = require('../config');
const { diffCollections } = require('../change-diff');
const { invalidateAppIconMapping } = require('../app-icon-cache');
const { beginParserRun, markParserSuccess, markParserSkipped, markParserFailure } = require('../runtime-status');

function categorizeApps(apps) {
  return apps.map(app => ({
    name: app.name, bundleId: app.bundleId, version: app.version,
    instPath: app.instPath, iconFile: app.iconFile,
    isSystem: Boolean(app.instPath && app.instPath.startsWith('/System')),
    unique: app.unique,
  }));
}

function appKey(app) {
  return app.bundleId || app.unique || app.instPath || app.name || 'unknown';
}

function parse() {
  beginParserRun('software', { source: SOFTWARE_FILE });
  if (!fs.existsSync(SOFTWARE_FILE)) {
    markParserSkipped('software', 'source-missing', { records: 0 });
    return null;
  }
  try {
    const categorized = categorizeApps(JSON.parse(fs.readFileSync(SOFTWARE_FILE, 'utf-8')));
    const previous = getScanCache('software');
    const changes = previous ? diffCollections(previous.data, categorized, {
      category: 'software', keyOf: appKey, labelOf: app => app.name || appKey(app),
      types: { added: 'installed', removed: 'removed', changed: 'updated' },
    }) : [];
    setScanCacheWithChanges('software', categorized, changes);
    invalidateAppIconMapping();
    markParserSuccess('software', { records: categorized.length, changes: changes.length });
    return categorized;
  } catch (error) {
    markParserFailure('software', error);
    return null;
  }
}

module.exports = { parse, categorizeApps, appKey, SOFTWARE_FILE };
