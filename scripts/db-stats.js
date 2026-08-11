const { init, getDb, getDatabaseHealth } = require('../src/db');

function main() {
  init();
  const database = getDb();
  try {
    const report = {
      command: 'db:stats',
      databasePath: database.pragma('database_list').find(row => row.name === 'main')?.file || ':memory:',
      ...getDatabaseHealth(),
    };
    console.log(JSON.stringify(report, null, 2));
  } finally {
    database.close();
  }
}

try {
  main();
} catch (error) {
  console.error(`db:stats failed: ${error.message}`);
  process.exitCode = 1;
}
