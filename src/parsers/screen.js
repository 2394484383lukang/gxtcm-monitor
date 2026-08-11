const fs = require('fs');
const path = require('path');
const { setScanCache } = require('../db');
const { SCREEN_BASE_DIR: BASE_DIR } = require('../config');
const { beginParserRun, markParserSuccess, markParserSkipped, markParserFailure } = require('../runtime-status');

function buildRecord(day, session, files, sessionPath = '') {
  const record = {
    date: day,
    sessionId: session,
    time: session.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$4:$5:$6'),
    jpg: null, mp4: null, jpgSize: 0, mp4Size: 0, path: sessionPath,
  };
  for (const file of files) {
    if (file.name.endsWith('.jpg')) { record.jpg = file.path; record.jpgSize = file.size; }
    else if (file.name.endsWith('.mp4')) { record.mp4 = file.path; record.mp4Size = file.size; }
  }
  return record;
}

async function listSession(day, recDir, session) {
  const sessionPath = path.join(recDir, session);
  let stat;
  try { stat = await fs.promises.stat(sessionPath); } catch { return null; }
  if (!stat.isDirectory()) return null;
  const names = await fs.promises.readdir(sessionPath);
  const files = (await Promise.all(names.map(async name => {
    const filePath = path.join(sessionPath, name);
    try {
      const fileStat = await fs.promises.stat(filePath);
      return fileStat.isFile() ? { name, path: filePath, size: fileStat.size } : null;
    } catch { return null; }
  }))).filter(Boolean);
  const record = buildRecord(day, session, files, sessionPath);
  return record.jpg || record.mp4 ? record : null;
}

async function scan() {
  beginParserRun('screen', { source: BASE_DIR });
  try {
    await fs.promises.access(BASE_DIR, fs.constants.R_OK);
  } catch {
    markParserSkipped('screen', 'source-missing', { records: 0 });
    return [];
  }
  try {
    const days = (await fs.promises.readdir(BASE_DIR))
      .filter(day => /^\d{4}-\d{2}-\d{2}$/.test(day)).sort().reverse();
    const allRecords = [];
    for (const day of days) {
      const recDir = path.join(BASE_DIR, day, 'screen_record');
      let sessions;
      try { sessions = await fs.promises.readdir(recDir); } catch { continue; }
      const records = await Promise.all(sessions.map(session => listSession(day, recDir, session)));
      allRecords.push(...records.filter(Boolean));
    }
    allRecords.sort((a, b) => b.sessionId.localeCompare(a.sessionId));
    setScanCache('screens', allRecords);
    markParserSuccess('screen', { records: allRecords.length });
    return allRecords;
  } catch (error) {
    markParserFailure('screen', error);
    return [];
  }
}

module.exports = { scan, buildRecord, listSession, BASE_DIR };
