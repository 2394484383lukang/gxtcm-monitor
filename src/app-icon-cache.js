const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { getScanCache } = require('./db');

const ICON_CACHE_DIR = path.join(__dirname, '..', 'data', 'icons');
let appIconCache = null;
let appIconBuilding = null;

function invalidateAppIconMapping() {
  appIconCache = null;
}

function readDisplayName(info, mapping) {
  return new Promise(resolve => {
    if (!info.instPath || !fs.existsSync(info.instPath)) return resolve();
    execFile('mdls', ['-name', 'kMDItemDisplayName', info.instPath], { timeout: 3000 }, (error, stdout = '') => {
      if (!error) {
        const match = stdout.match(/kMDItemDisplayName\s*=\s*"(.+?)"/);
        if (match?.[1] && !mapping[match[1].toLowerCase()]) mapping[match[1].toLowerCase()] = info;
      }
      resolve();
    });
  });
}

function buildAppIconMapping() {
  if (appIconCache) return Promise.resolve(appIconCache);
  if (appIconBuilding) return appIconBuilding;
  appIconBuilding = (async () => {
    const cache = getScanCache('software');
    const mapping = {};
    const allApps = [];
    for (const app of cache?.data || []) {
      const info = { instPath: app.instPath, iconFile: app.iconFile };
      if (app.name) mapping[app.name.toLowerCase()] = info;
      if (app.instPath) {
        const name = path.basename(app.instPath, '.app').toLowerCase();
        if (!mapping[name]) mapping[name] = info;
        allApps.push(info);
      }
    }
    for (const extra of ['/System/Applications/Utilities', '/Applications/Utilities']) {
      try {
        for (const entry of fs.readdirSync(extra)) {
          if (!entry.endsWith('.app')) continue;
          const appPath = path.join(extra, entry);
          const info = { instPath: appPath, iconFile: null };
          const name = path.basename(appPath, '.app').toLowerCase();
          if (!mapping[name]) mapping[name] = info;
          allApps.push(info);
        }
      } catch { /* platform/source unavailable */ }
    }
    await Promise.all(allApps.map(info => readDisplayName(info, mapping)));
    appIconCache = mapping;
    return mapping;
  })().catch(error => {
    console.error('buildAppIconMapping failed:', error.message);
    return {};
  }).finally(() => { appIconBuilding = null; });
  return appIconBuilding;
}

function convertIcon(iconPath, cacheFile) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(ICON_CACHE_DIR)) fs.mkdirSync(ICON_CACHE_DIR, { recursive: true });
    execFile('sips', ['-s', 'format', 'png', '--resampleWidth', '128', iconPath, '--out', cacheFile], { timeout: 10000 }, error => {
      if (error) reject(error); else resolve();
    });
  });
}

function sendFallback(res, appName) {
  const initial = (appName || '?')[0].toUpperCase().replace(/[<&>]/g, '');
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" rx="28" fill="#6c5ce7"/><text x="64" y="72" text-anchor="middle" fill="#fff" font-size="48" font-family="system-ui">${initial}</text></svg>`);
}

function findIconFile(appInfo) {
  if (appInfo.iconFile && fs.existsSync(appInfo.iconFile)) return appInfo.iconFile;
  const resourcesDir = path.join(appInfo.instPath, 'Contents', 'Resources');
  if (appInfo.iconFile) {
    const basename = path.basename(appInfo.iconFile);
    for (const candidate of [basename, `${basename}.icns`, `${basename}.tiff`, `${basename}.png`]) {
      const fullPath = path.join(resourcesDir, candidate);
      if (fs.existsSync(fullPath)) return fullPath;
    }
  }
  if (!fs.existsSync(resourcesDir)) return null;
  for (const name of ['AppIcon.icns', 'app.icns', 'icon.icns', 'appicon.icns']) {
    const candidate = path.join(resourcesDir, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  try {
    const files = fs.readdirSync(resourcesDir);
    const bundleName = path.basename(appInfo.instPath, '.app').toLowerCase();
    const match = files.find(file => file.toLowerCase() === `${bundleName}.icns`) || files.find(file => file.endsWith('.icns'));
    return match ? path.join(resourcesDir, match) : null;
  } catch { return null; }
}

function handleAppIcon(req, res) {
  try {
    const appName = decodeURIComponent(req.params.appName).toLowerCase();
    const appInfo = appIconCache?.[appName];
    if (!appIconCache || !appInfo?.instPath) return sendFallback(res, appName);
    const safeName = appName.replace(/[^a-z0-9\u4e00-\u9fff]/g, '_');
    const cacheFile = path.join(ICON_CACHE_DIR, `${safeName}.png`);
    if (fs.existsSync(cacheFile)) {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return fs.createReadStream(cacheFile).pipe(res);
    }
    const iconPath = findIconFile(appInfo);
    if (!iconPath) return sendFallback(res, appName);
    return convertIcon(iconPath, cacheFile).then(() => {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      fs.createReadStream(cacheFile).pipe(res);
    }).catch(() => sendFallback(res, appName));
  } catch (error) {
    if (!res.headersSent) res.status(500).json({ error: error.message });
  }
}

module.exports = {
  buildAppIconMapping,
  invalidateAppIconMapping,
  handleAppIcon,
  findIconFile,
};
