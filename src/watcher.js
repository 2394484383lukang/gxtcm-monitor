const chokidar = require('chokidar');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { insertEvent, getLastHash } = require('./db');
const parsers = require('./parsers');
const { WATCH_PATH, KVSTORE_DIR } = require('./config');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.icns']);
const SCREEN_SCAN_DELAY = 750;

const watcherStatus = {
  status: 'stopped', startedAt: null, readyAt: null, stoppedAt: null,
  lastEventAt: null, lastEventType: null, lastEventPath: null,
  lastErrorAt: null, lastError: null,
};

let screenScanTimer = null;
let screenScanPromise = null;
let screenScanQueued = false;

function getWatcherStatus() { return { ...watcherStatus }; }

function updateLastEvent(eventType, filePath) {
  watcherStatus.lastEventAt = new Date().toISOString();
  watcherStatus.lastEventType = eventType;
  watcherStatus.lastEventPath = path.relative(WATCH_PATH, filePath);
}

function getFileHash(filePath) {
  return new Promise(resolve => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);
    stream.on('data', chunk => hash.update(chunk));
    stream.on('error', () => resolve(null));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

async function getFileSize(filePath) {
  try { return (await fs.promises.stat(filePath)).size; } catch { return null; }
}

async function handleEvent(eventType, filePath) {
  updateLastEvent(eventType, filePath);
  const relPath = path.relative(WATCH_PATH, filePath);
  const ext = path.extname(filePath).toLowerCase();
  const isImage = IMAGE_EXTS.has(ext) ? 1 : 0;
  if (eventType === 'addDir' || eventType === 'unlinkDir' || eventType === 'unlink') {
    insertEvent({
      timestamp: new Date().toISOString(), event_type: eventType, file_path: relPath,
      file_size: null, file_ext: ext || null, is_image: isImage, content_hash: null,
    });
    return;
  }

  const hash = await getFileHash(filePath);
  const lastHash = getLastHash(relPath);
  if (hash && hash === lastHash) return;
  insertEvent({
    timestamp: new Date().toISOString(), event_type: eventType, file_path: relPath,
    file_size: await getFileSize(filePath), file_ext: ext || null, is_image: isImage, content_hash: hash,
  });
}

function queueScreenScan() {
  screenScanQueued = true;
  clearTimeout(screenScanTimer);
  screenScanTimer = setTimeout(async () => {
    if (screenScanPromise) return;
    screenScanQueued = false;
    screenScanPromise = parsers.screen.scan()
      .catch(error => recordWatcherError(error))
      .finally(() => {
        screenScanPromise = null;
        if (screenScanQueued) queueScreenScan();
      });
  }, SCREEN_SCAN_DELAY);
}

function recordWatcherError(error) {
  watcherStatus.status = 'error';
  watcherStatus.lastErrorAt = new Date().toISOString();
  watcherStatus.lastError = error instanceof Error ? error.message : String(error);
  console.error('Watcher handler error:', error);
}

function handleDataChange(filePath) {
  const normalized = path.normalize(filePath);
  try {
    if (normalized.includes(`${path.sep}tcmuih${path.sep}actinfo${path.sep}`)) {
      console.log('Activity file changed, re-parsing...');
      parsers.activity.parseFile(filePath);
    } else if (normalized.endsWith(`${path.sep}cache${path.sep}software_info.json`)) {
      parsers.software.parse();
    } else if (normalized.endsWith(`${path.sep}kvstore${path.sep}peer_infos`)) {
      parsers.network.parse();
    } else if (normalized.startsWith(`${KVSTORE_DIR}${path.sep}`)) {
      parsers.security.parse();
    } else if (normalized.includes(`${path.sep}largefile${path.sep}cacheableData${path.sep}`)) {
      queueScreenScan();
    }
  } catch (error) {
    recordWatcherError(error);
  }
}

function processEvent(eventType, filePath, withDataChange = true) {
  Promise.resolve(handleEvent(eventType, filePath))
    .catch(recordWatcherError)
    .finally(() => { if (withDataChange) handleDataChange(filePath); });
}

function startWatcher() {
  watcherStatus.status = 'starting';
  watcherStatus.startedAt = new Date().toISOString();
  watcherStatus.readyAt = null;
  watcherStatus.stoppedAt = null;
  watcherStatus.lastErrorAt = null;
  watcherStatus.lastError = null;

  const watchPaths = [
    path.join(WATCH_PATH, 'tcmuih', 'actinfo'), path.join(WATCH_PATH, 'cache'),
    path.join(WATCH_PATH, 'kvstore'), path.join(WATCH_PATH, 'largefile', 'cacheableData'),
  ];
  const watcher = chokidar.watch(watchPaths, {
    ignoreInitial: true, persistent: true, depth: 10,
    ignored: ['**/app_icons/**', '**/projone/**', '**/screen_history/**'],
    awaitWriteFinish: { stabilityThreshold: 500, pollInterval: 100 },
  });

  watcher
    .on('add', p => processEvent('add', p))
    .on('change', p => processEvent('change', p))
    .on('unlink', p => processEvent('unlink', p, false))
    .on('addDir', p => processEvent('addDir', p, false))
    .on('unlinkDir', p => processEvent('unlinkDir', p, false))
    .on('error', recordWatcherError)
    .on('ready', () => {
      watcherStatus.status = 'running';
      watcherStatus.readyAt = new Date().toISOString();
      console.log(`Watching: ${WATCH_PATH}`);
    });

  const closeWatcher = watcher.close.bind(watcher);
  watcher.close = async (...args) => {
    clearTimeout(screenScanTimer);
    screenScanQueued = false;
    try { return await closeWatcher(...args); }
    finally {
      watcherStatus.status = 'stopped';
      watcherStatus.stoppedAt = new Date().toISOString();
    }
  };
  return watcher;
}

module.exports = { startWatcher, getWatcherStatus, getFileHash, handleEvent, WATCH_PATH };
