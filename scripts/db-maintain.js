const { init, getDb } = require('../src/db');
const { maintainDatabase } = require('../src/db-maintenance');

function main() {
  const vacuum = process.argv.slice(2).includes('--vacuum');
  init();
  const database = getDb();
  try {
    const databasePath = database.pragma('database_list').find(row => row.name === 'main')?.file || ':memory:';
    const report = {
      command: 'db:maintain',
      databasePath,
      vacuumRequested: vacuum,
      ...maintainDatabase({ vacuum }),
    };
    console.log(JSON.stringify(report, null, 2));
  } finally {
    database.close();
  }
}

try {
  main();
} catch (error) {
  console.error(`db:maintain failed: ${error.message}`);
  process.exitCode = 1;
}
