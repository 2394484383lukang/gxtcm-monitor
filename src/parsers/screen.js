const fs = require('fs');
const path = require('path');
const { setScanCache } = require('../db');

const BASE_DIR = '/usr/local/.gxtcm/largefile/cacheableData';

function buildRecord(day, session, files) {
  const record = {
    date: day,
    sessionId: session,
    time: session.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$4:$5:$6'),
    jpg: null, mp4: null, jpgSize: 0, mp4Size: 0, path: '',
  };
  for (const f of files) {
    if (f.name.endsWith('.jpg')) { record.jpg = f.path; record.jpgSize = f.size; }
    else if (f.name.endsWith('.mp4')) { record.mp4 = f.path; record.mp4Size = f.size; }
  }
  return record;
}

function scan() {
  if (!fs.existsSync(BASE_DIR)) return [];
  const days = fs.readdirSync(BASE_DIR)
    .filter(d => d.match(/^\d{4}-\d{2}-\d{2}$/))
    .sort().reverse();
  const allRecords = [];
  for (const day of days) {
    const recDir = path.join(BASE_DIR, day, 'screen_record');
    if (!fs.existsSync(recDir)) continue;
    const sessions = fs.readdirSync(recDir).filter(s => {
      try { return fs.statSync(path.join(recDir, s)).isDirectory(); }
      catch { return false; }
    });
    for (const session of sessions) {
      const sessionPath = path.join(recDir, session);
      const files = fs.readdirSync(sessionPath);
      const record = {
        date: day,
        sessionId: session,
        time: session.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$4:$5:$6'),
        jpg: null, mp4: null, jpgSize: 0, mp4Size: 0, path: sessionPath,
      };
      for (const f of files) {
        const fp = path.join(sessionPath, f);
        const stat = fs.statSync(fp);
        if (f.endsWith('.jpg')) { record.jpg = fp; record.jpgSize = stat.size; }
        else if (f.endsWith('.mp4')) { record.mp4 = fp; record.mp4Size = stat.size; }
      }
      if (record.jpg || record.mp4) allRecords.push(record);
    }
  }
  setScanCache('screens', allRecords);
  return allRecords;
}

module.exports = { scan, buildRecord, BASE_DIR };