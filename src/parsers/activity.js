const fs = require('fs');
const path = require('path');
const { insertActivity, clearActivities } = require('../db');

const ACTINFO_DIR = '/usr/local/.gxtcm/tcmuih/actinfo';

function parseActivityData(data) {
  const results = [];
  if (!data.dataRows || !data.dataRows['程序']) return results;
  const programs = data.dataRows['程序'];
  for (const [time, entry] of Object.entries(programs)) {
    results.push({
      date: data.basic.date,
      time,
      app: (entry.a || '').toLowerCase(),
      title: entry.c || '',
      duration: entry.d || 0,
      state: entry.s || 0,
    });
  }
  return results;
}

function parseActivityFile(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    return parseActivityData(data);
  } catch { return []; }
}

function parseAll() {
  if (!fs.existsSync(ACTINFO_DIR)) return 0;
  clearActivities();
  const files = fs.readdirSync(ACTINFO_DIR).filter(f => f.match(/^\d{4}-\d{2}-\d{2}$/));
  let count = 0;
  for (const file of files) {
    const activities = parseActivityFile(path.join(ACTINFO_DIR, file));
    for (const act of activities) { insertActivity(act); count++; }
  }
  return count;
}

function parseFile(filePath) {
  const activities = parseActivityFile(filePath);
  for (const act of activities) insertActivity(act);
  return activities.length;
}

module.exports = { parseAll, parseFile, parseActivityData, ACTINFO_DIR };