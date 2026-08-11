const path = require('path');

const GXTCM_ROOT = path.resolve(
  process.env.GXTCM_ROOT || process.env.WATCH_PATH || '/usr/local/.gxtcm'
);

module.exports = {
  GXTCM_ROOT,
  WATCH_PATH: GXTCM_ROOT,
  ACTINFO_DIR: path.join(GXTCM_ROOT, 'tcmuih', 'actinfo'),
  SOFTWARE_FILE: path.join(GXTCM_ROOT, 'cache', 'software_info.json'),
  PEERS_FILE: path.join(GXTCM_ROOT, 'kvstore', 'peer_infos'),
  KVSTORE_DIR: path.join(GXTCM_ROOT, 'kvstore'),
  WHITE_PATHS_FILE: path.join(GXTCM_ROOT, 'das_extract', 'white_paths.json'),
  SCREEN_BASE_DIR: path.join(GXTCM_ROOT, 'largefile', 'cacheableData'),
  LARGEFILE_ROOT: path.join(GXTCM_ROOT, 'largefile'),
};
