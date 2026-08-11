const { init, cleanOld } = require('./db');
const { startWatcher } = require('./watcher');
const { createServer } = require('./server');
const parsers = require('./parsers');

const PORT = process.env.PORT || 4100;
const HOST = process.env.HOST || '127.0.0.1';

function main() {
  init();
  cleanOld();
  parsers.runAll().catch(error => console.error('Parser startup failed:', error));
  startWatcher();
  const app = createServer();
  app.listen(PORT, HOST, () => {
    console.log(`gxtcm monitor running at http://${HOST}:${PORT}`);
  });
  setInterval(cleanOld, 24 * 60 * 60 * 1000);
}

main();