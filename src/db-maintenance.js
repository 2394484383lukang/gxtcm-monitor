const { getDb, getDatabaseHealth } = require('./db');

function runPragma(database, statement) {
  return database.pragma(statement);
}

function maintainDatabase({ vacuum = false } = {}) {
  const database = getDb();
  const before = getDatabaseHealth();
  const actions = [];

  if (String(before.journalMode).toLowerCase() === 'wal') {
    actions.push({
      name: 'wal_checkpoint_truncate',
      result: runPragma(database, 'wal_checkpoint(TRUNCATE)'),
    });
  } else {
    actions.push({
      name: 'wal_checkpoint_truncate',
      skipped: true,
      reason: `journal-mode-${before.journalMode}`,
    });
  }

  actions.push({
    name: 'optimize',
    result: runPragma(database, 'optimize'),
  });

  if (vacuum) {
    database.exec('VACUUM');
    actions.push({ name: 'vacuum', executed: true });
  } else {
    actions.push({
      name: 'vacuum',
      skipped: true,
      reason: 'not-requested',
    });
  }

  return {
    before,
    actions,
    after: getDatabaseHealth(),
  };
}

module.exports = { maintainDatabase, runPragma };
