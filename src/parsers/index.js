const activity = require('./activity');
const software = require('./software');
const network = require('./network');
const security = require('./security');
const screen = require('./screen');
const resource = require('./resource');

async function runAll() {
  console.log('Running parsers...');
  const actCount = activity.parseAll();
  console.log(`  Activity: ${actCount} records`);
  const apps = software.parse();
  console.log(`  Software: ${apps ? apps.length : 0} apps`);
  const peers = network.parse();
  console.log(`  Network: ${peers ? peers.length : 0} devices`);
  const sec = security.parse();
  console.log(`  Security: ${sec ? 'loaded' : 'none'}`);
  const screens = await screen.scan();
  console.log(`  Screens: ${screens.length} recordings`);
  console.log('Parsers complete.');
}

module.exports = { runAll, activity, software, network, security, screen, resource };
