const { init } = require('./db');
const { startWatcher } = require('./watcher');
const { createServer } = require('./server');

const PORT = process.env.PORT || 3000;

function main() {
  init();
  startWatcher();
  const app = createServer();
  app.listen(PORT, () => {
    console.log(`gxtcm monitor running at http://localhost:${PORT}`);
  });
}

main();