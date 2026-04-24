const { init, cleanOld } = require('./db');
const { startWatcher } = require('./watcher');
const { createServer } = require('./server');
const parsers = require('./parsers');

const PORT = process.env.PORT || 4100;

function main() {
  init();
  cleanOld();
  parsers.runAll();
  startWatcher();
  const app = createServer();
  app.listen(PORT, () => {
    console.log(`gxtcm monitor running at http://localhost:${PORT}`);
  });
  setInterval(cleanOld, 24 * 60 * 60 * 1000);
}

main();