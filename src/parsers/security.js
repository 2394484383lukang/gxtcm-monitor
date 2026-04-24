const fs = require('fs');
const { setScanCache } = require('../db');

const BASE = '/usr/local/.gxtcm/kvstore';

function readJsonFile(relPath) {
  const full = `${BASE}/${relPath}`;
  if (!fs.existsSync(full)) return null;
  try { return JSON.parse(fs.readFileSync(full, 'utf-8')); }
  catch { return null; }
}

function readTextFile(relPath) {
  const full = `${BASE}/${relPath}`;
  if (!fs.existsSync(full)) return null;
  try { return fs.readFileSync(full, 'utf-8'); }
  catch { return null; }
}

function parse() {
  const result = {
    weakPasswords: readTextFile('weak_passwords'),
    antiRansomware: readTextFile('anti_ransomware'),
    appUrlClasses: readJsonFile('app_url_classes'),
    customAppstore: readJsonFile('custom_appstore'),
    licLimit: readTextFile('lic_limit_alloc'),
    whitePaths: (() => {
      const f = '/usr/local/.gxtcm/das_extract/white_paths.json';
      if (!fs.existsSync(f)) return null;
      try { return JSON.parse(fs.readFileSync(f, 'utf-8')); }
      catch { return null; }
    })(),
  };
  setScanCache('security', result);
  return result;
}

module.exports = { parse };