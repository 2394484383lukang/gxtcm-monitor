const fs = require('fs');
const { setScanCache } = require('../db');

const PEERS_FILE = '/usr/local/.gxtcm/kvstore/peer_infos';

function parse() {
  if (!fs.existsSync(PEERS_FILE)) return null;
  try {
    const peers = JSON.parse(fs.readFileSync(PEERS_FILE, 'utf-8'));
    const devices = Object.entries(peers).map(([id, info]) => ({
      id, ip: info.ip, mac: info.mac,
    }));
    setScanCache('peers', devices);
    return devices;
  } catch { return null; }
}

module.exports = { parse, PEERS_FILE };