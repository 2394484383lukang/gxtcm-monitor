const fs = require('fs');
const { getScanCache, setScanCacheWithChanges } = require('../db');
const { PEERS_FILE } = require('../config');
const { diffCollections } = require('../change-diff');
const { beginParserRun, markParserSuccess, markParserSkipped, markParserFailure } = require('../runtime-status');

function extractDevices(peers) {
  return Object.entries(peers).map(([id, info]) => ({ id, ip: info.ip, mac: info.mac }));
}

function deviceKey(device) {
  return device.id || device.mac || device.ip || 'unknown';
}

function parse() {
  beginParserRun('network', { source: PEERS_FILE });
  if (!fs.existsSync(PEERS_FILE)) {
    markParserSkipped('network', 'source-missing', { records: 0 });
    return null;
  }
  try {
    const devices = extractDevices(JSON.parse(fs.readFileSync(PEERS_FILE, 'utf-8')));
    const previous = getScanCache('peers');
    const changes = previous ? diffCollections(previous.data, devices, {
      category: 'peer', keyOf: deviceKey, labelOf: device => device.ip || device.mac || deviceKey(device),
      types: { added: 'appeared', removed: 'disappeared', changed: 'changed' },
    }) : [];
    setScanCacheWithChanges('peers', devices, changes);
    markParserSuccess('network', { records: devices.length, changes: changes.length });
    return devices;
  } catch (error) {
    markParserFailure('network', error);
    return null;
  }
}

module.exports = { parse, extractDevices, deviceKey, PEERS_FILE };
