const chokidar = require('chokidar');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { insertEvent, getLastHash } = require('./db');

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.icns']);

const WATCH_PATH = process.env.WATCH_PATH || '/usr/local/.gxtcm';

function getFileHash(filePath) {
  try {
    const data = fs.readFileSync(filePath);
    return crypto.createHash('md5').update(data).digest('hex');
  } catch {
    return null;
  }
}

function getFileSize(filePath) {
  try {
    return fs.statSync(filePath).size;
  } catch {
    return null;
  }
}

function handleEvent(eventType, filePath) {
  const relPath = path.relative(WATCH_PATH, filePath);
  const ext = path.extname(filePath).toLowerCase();
  const isImage = IMAGE_EXTS.has(ext) ? 1 : 0;

  if (eventType === 'unlink' || eventType === 'unlinkDir') {
    insertEvent({
      timestamp: new Date().toISOString(),
      event_type: eventType,
      file_path: relPath,
      file_size: null,
      file_ext: ext || null,
      is_image: isImage,
      content_hash: null,
    });
    return;
  }

  const hash = getFileHash(filePath);
  const lastHash = getLastHash(relPath);

  if (hash && hash === lastHash) return;

  insertEvent({
    timestamp: new Date().toISOString(),
    event_type: eventType,
    file_path: relPath,
    file_size: getFileSize(filePath),
    file_ext: ext || null,
    is_image: isImage,
    content_hash: hash,
  });
}

function startWatcher() {
  const watcher = chokidar.watch(WATCH_PATH, {
    ignoreInitial: true,
    persistent: true,
    depth: 10,
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100,
    },
  });

  watcher
    .on('add', (path) => handleEvent('add', path))
    .on('change', (path) => handleEvent('change', path))
    .on('unlink', (path) => handleEvent('unlink', path))
    .on('addDir', (path) => handleEvent('addDir', path))
    .on('unlinkDir', (path) => handleEvent('unlinkDir', path))
    .on('error', (error) => console.error('Watcher error:', error))
    .on('ready', () => console.log(`Watching: ${WATCH_PATH}`));

  return watcher;
}

module.exports = { startWatcher, WATCH_PATH };