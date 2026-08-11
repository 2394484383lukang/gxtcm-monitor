const fs = require('fs');
const path = require('path');
const { getScanCache, setScanCacheWithChanges } = require('../db');
const { KVSTORE_DIR: BASE, WHITE_PATHS_FILE } = require('../config');
const { diffSecurity } = require('../change-diff');
const { beginParserRun, markParserSuccess, markParserSkipped, markParserFailure } = require('../runtime-status');

function readJsonFile(relPath) {
  const full = path.join(BASE, relPath);
  if (!fs.existsSync(full)) return null;
  try { return JSON.parse(fs.readFileSync(full, 'utf-8')); } catch { return null; }
}

function readTextFile(relPath) {
  const full = path.join(BASE, relPath);
  if (!fs.existsSync(full)) return null;
  try { return fs.readFileSync(full, 'utf-8'); } catch { return null; }
}

function readSecuritySnapshot() {
  return {
    weakPasswords: readTextFile('weak_passwords'),
    antiRansomware: readTextFile('anti_ransomware'),
    appUrlClasses: readJsonFile('app_url_classes'),
    customAppstore: readJsonFile('custom_appstore'),
    licLimit: readTextFile('lic_limit_alloc'),
    whitePaths: (() => {
      if (!fs.existsSync(WHITE_PATHS_FILE)) return null;
      try { return JSON.parse(fs.readFileSync(WHITE_PATHS_FILE, 'utf-8')); } catch { return null; }
    })(),
  };
}

function parse() {
  beginParserRun('security', { source: BASE });
  if (!fs.existsSync(BASE)) {
    markParserSkipped('security', 'source-missing', { records: 0 });
    return null;
  }
  try {
    const result = readSecuritySnapshot();
    const previous = getScanCache('security');
    const changes = previous ? diffSecurity(previous.data, result) : [];
    setScanCacheWithChanges('security', result, changes);
    markParserSuccess('security', { records: 1, changes: changes.length });
    return result;
  } catch (error) {
    markParserFailure('security', error);
    return null;
  }
}

module.exports = { parse, readSecuritySnapshot };
