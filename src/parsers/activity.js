const fs = require('fs');
const path = require('path');
const { insertActivities, replaceActivities } = require('../db');
const { ACTINFO_DIR } = require('../config');
const { beginParserRun, markParserSuccess, markParserSkipped, markParserFailure } = require('../runtime-status');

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
  } catch (error) {
    throw new Error(`Failed to parse activity file ${filePath}: ${error.message}`, { cause: error });
  }
}

function parseAll() {
  beginParserRun('activity', { source: ACTINFO_DIR });
  if (!fs.existsSync(ACTINFO_DIR)) {
    markParserSkipped('activity', 'source-missing', { records: 0 });
    return 0;
  }

  try {
    const files = fs.readdirSync(ACTINFO_DIR).filter(f => f.match(/^\d{4}-\d{2}-\d{2}$/));
    const activities = [];
    for (const file of files) {
      activities.push(...parseActivityFile(path.join(ACTINFO_DIR, file)));
    }
    const count = replaceActivities(activities);
    markParserSuccess('activity', { records: count });
    return count;
  } catch (error) {
    markParserFailure('activity', error);
    return 0;
  }
}

function parseFile(filePath) {
  beginParserRun('activity', { source: filePath });
  try {
    const activities = parseActivityFile(filePath);
    const count = insertActivities(activities);
    markParserSuccess('activity', { records: count, source: filePath });
    return count;
  } catch (error) {
    markParserFailure('activity', error, { source: filePath });
    return 0;
  }
}

module.exports = { parseAll, parseFile, parseActivityData, parseActivityFile, ACTINFO_DIR };