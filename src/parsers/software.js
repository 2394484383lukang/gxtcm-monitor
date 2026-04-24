const fs = require('fs');
const { setScanCache } = require('../db');

const SOFTWARE_FILE = '/usr/local/.gxtcm/cache/software_info.json';

function categorizeApps(apps) {
  return apps.map(app => ({
    name: app.name, bundleId: app.bundleId, version: app.version,
    instPath: app.instPath, iconFile: app.iconFile,
    isSystem: app.instPath && app.instPath.startsWith('/System') ? true : false,
    unique: app.unique,
  }));
}

function parse() {
  if (!fs.existsSync(SOFTWARE_FILE)) return null;
  try {
    const apps = JSON.parse(fs.readFileSync(SOFTWARE_FILE, 'utf-8'));
    const categorized = categorizeApps(apps);
    setScanCache('software', categorized);
    return categorized;
  } catch { return null; }
}

module.exports = { parse, categorizeApps, SOFTWARE_FILE };