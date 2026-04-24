const chokidar = require('chokidar');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { insertEvent, getLastHash } = require('./db');
const parsers = require('./parsers');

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

function handleDataChange(filePath) {
  if (filePath.includes('tcmuih/actinfo')) {
    console.log('Activity file changed, re-parsing...');
    parsers.activity.parseFile(filePath);
  } else if (filePath.includes('cache/software_info.json')) {
    parsers.software.parse();
  } else if (filePath.includes('kvstore/peer_infos')) {
    parsers.network.parse();
  } else if (filePath.startsWith('/usr/local/.gxtcm/kvstore/')) {
    parsers.security.parse();
  } else if (filePath.includes('largefile/cacheableData')) {
    parsers.screen.scan();
  }
}

function startWatcher() {
  // Only watch key subdirectories — .gxtcm has thousands of icon/projone files
  const watchPaths = [
    `${WATCH_PATH}/tcmuih/actinfo`,
    `${WATCH_PATH}/cache`,
    `${WATCH_PATH}/kvstore`,
    `${WATCH_PATH}/largefile/cacheableData`,
  ];

  const watcher = chokidar.watch(watchPaths, {
    ignoreInitial: true,
    persistent: true,
    depth: 10,
    ignored: [
      '**/app_icons/**',
      '**/projone/**',
      '**/screen_history/**',
    ],
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100,
    },
  });

  watcher
    .on('add', (p) => { handleEvent('add', p); handleDataChange(p); })
    .on('change', (p) => { handleEvent('change', p); handleDataChange(p); })
    .on('unlink', (p) => handleEvent('unlink', p))
    .on('addDir', (p) => handleEvent('addDir', p))
    .on('unlinkDir', (p) => handleEvent('unlinkDir', p))
    .on('error', (error) => console.error('Watcher error:', error))
    .on('ready', () => console.log(`Watching: ${WATCH_PATH}`));

  return watcher;
}

module.exports = { startWatcher, WATCH_PATH };