const express = require('express');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const {
  queryEvents, getEventById, getStats,
  queryActivities, getActivitiesDates, getActivitiesApps,
  getScanCache,
} = require('./db');
const { WATCH_PATH } = require('./watcher');
const resource = require('./parsers/resource');

const ICON_CACHE_DIR = path.join(__dirname, '..', 'data', 'icons');

// Cache: appName(lowercase) → { instPath, iconFile }
let _appIconCache = null;

function buildAppIconMapping() {
  if (_appIconCache) return _appIconCache;
  const cache = getScanCache('software');
  if (!cache || !cache.data) { _appIconCache = {}; return _appIconCache; }

  const mapping = {};
  // Collect all app paths first
  const allApps = [];
  for (const app of cache.data) {
    const info = { instPath: app.instPath, iconFile: app.iconFile };
    if (app.name) mapping[app.name.toLowerCase()] = info;
    if (app.instPath) {
      const dirName = path.basename(app.instPath, '.app').toLowerCase();
      if (!mapping[dirName]) mapping[dirName] = info;
    }
    if (app.instPath) allApps.push(info);
  }

  // Scan Utilities subfolder
  for (const extra of ['/System/Applications/Utilities', '/Applications/Utilities']) {
    try {
      for (const entry of fs.readdirSync(extra)) {
        if (!entry.endsWith('.app')) continue;
        const appPath = path.join(extra, entry);
        const info = { instPath: appPath, iconFile: null };
        const dirName = path.basename(appPath, '.app').toLowerCase();
        if (!mapping[dirName]) mapping[dirName] = info;
        allApps.push(info);
      }
    } catch { /* ignore */ }
  }

  // Run mdls for all apps to get localized display names
  for (const info of allApps) {
    if (!info.instPath || !fs.existsSync(info.instPath)) continue;
    try {
      const result = execSync(`mdls -name kMDItemDisplayName "${info.instPath}"`, {
        encoding: 'utf-8', timeout: 3000,
      });
      const m = result.match(/kMDItemDisplayName\s*=\s*"(.+?)"/);
      if (m && m[1] && !mapping[m[1].toLowerCase()]) {
        mapping[m[1].toLowerCase()] = info;
      }
    } catch { /* ignore */ }
  }

  _appIconCache = mapping;
  return _appIconCache;
}

function convertIcon(iconPath, cacheFile) {
  if (!fs.existsSync(ICON_CACHE_DIR)) {
    fs.mkdirSync(ICON_CACHE_DIR, { recursive: true });
  }
  execSync(`sips -s format png --resampleWidth 128 "${iconPath}" --out "${cacheFile}" 2>/dev/null`, {
    stdio: 'ignore',
  });
}

function findIconFile(appInfo) {
  // iconFile may be a full absolute path already
  if (appInfo.iconFile && fs.existsSync(appInfo.iconFile)) {
    return appInfo.iconFile;
  }

  // Try treating iconFile as a filename relative to Resources
  const resourcesDir = path.join(appInfo.instPath, 'Contents', 'Resources');
  if (appInfo.iconFile) {
    const basename = path.basename(appInfo.iconFile);
    const fullPath = path.join(resourcesDir, basename);
    if (fs.existsSync(fullPath)) return fullPath;
    for (const ext of ['.icns', '.tiff', '.png']) {
      const p = path.join(resourcesDir, basename + ext);
      if (fs.existsSync(p)) return p;
    }
  }

  if (!fs.existsSync(resourcesDir)) return null;

  // Fallback: look for common icon filenames
  for (const name of ['AppIcon.icns', 'app.icns', 'icon.icns', 'appicon.icns']) {
    const p = path.join(resourcesDir, name);
    if (fs.existsSync(p)) return p;
  }

  // Last resort: find any .icns file in Resources matching the bundle name
  const bundleName = path.basename(appInfo.instPath, '.app');
  try {
    const files = fs.readdirSync(resourcesDir);
    const match = files.find(f => f.toLowerCase() === `${bundleName.toLowerCase()}.icns`);
    if (match) return path.join(resourcesDir, match);
    // Try first .icns file
    const firstIcns = files.find(f => f.endsWith('.icns'));
    if (firstIcns) return path.join(resourcesDir, firstIcns);
  } catch { /* ignore */ }

  return null;
}

function createServer() {
  const app = express();

  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Overview
  app.get('/api/app-icon/:appName', (req, res) => {
    try {
      const appName = decodeURIComponent(req.params.appName).toLowerCase();
      const mapping = buildAppIconMapping();
      const appInfo = mapping[appName];

      if (!appInfo || !appInfo.instPath) {
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" rx="28" fill="#6c5ce7"/><text x="64" y="72" text-anchor="middle" fill="#fff" font-size="48" font-family="system-ui">${(appInfo?.name || appName)[0].toUpperCase()}</text></svg>`);
      }

      // Check PNG cache
      const cacheFile = path.join(ICON_CACHE_DIR, `${appName.replace(/[^a-z0-9\u4e00-\u9fff]/g, '_')}.png`);
      if (fs.existsSync(cacheFile)) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return fs.createReadStream(cacheFile).pipe(res);
      }

      // Find and convert icon
      const iconPath = findIconFile(appInfo);
      if (!iconPath) {
        res.setHeader('Content-Type', 'image/svg+xml');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" rx="28" fill="#6c5ce7"/><text x="64" y="72" text-anchor="middle" fill="#fff" font-size="48" font-family="system-ui">${(appInfo?.name || appName)[0].toUpperCase()}</text></svg>`);
      }

      convertIcon(iconPath, cacheFile);

      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      fs.createReadStream(cacheFile).pipe(res);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/overview', (req, res) => {
    try {
      // Get today's activities
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const activities = queryActivities({ date: today });

      // Calculate active time
      let activeTime = 0;
      let afkTime = 0;
      let lockTime = 0;
      const appTimes = {};

      activities.forEach(act => {
        if (act.duration) {
          if (act.state === 2) afkTime += act.duration;
          else if (act.state === 3) lockTime += act.duration;
          else activeTime += act.duration; // state 0 or 1 = active

          if (appTimes[act.app]) appTimes[act.app] += act.duration;
          else appTimes[act.app] = act.duration;
        }
      });

      // Get screens count
      const screensCache = getScanCache('screens');
      const screens = screensCache ? screensCache.data : [];
      const screenCount = today ? screens.filter(s => s.date === today).length : screens.length;

      // Get devices count
      const peersCache = getScanCache('peers');
      const deviceCount = peersCache ? peersCache.data.length : 0;

      // Get apps count
      const appsCache = getScanCache('software');
      const appCount = appsCache ? appsCache.data.length : 0;

      // Get top apps by duration
      const topApps = Object.entries(appTimes)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .map(([app, duration]) => ({ app, duration: Math.round(duration) }));

      // Generate alerts
      const alerts = [];
      const seenAlerts = new Set();

      // Check SSH/Remote keywords
      activities.forEach(act => {
        const t = (act.title || '').toLowerCase();
        if (t.includes('ssh')) {
          const key = `ssh:${act.time}`;
          if (!seenAlerts.has(key)) {
            seenAlerts.add(key);
            alerts.push({ type: 'warning', text: `SSH 连接: ${act.title}`, time: act.time, icon: 'red' });
          }
        }
        if (t.includes('remote')) {
          const key = `remote:${act.time}`;
          if (!seenAlerts.has(key)) {
            seenAlerts.add(key);
            alerts.push({ type: 'warning', text: `远程访问: ${act.title}`, time: act.time, icon: 'red' });
          }
        }
        if (act.title && (act.title.includes('内存用量高') || t.includes('memory'))) {
          const key = `memory:${act.time}`;
          if (!seenAlerts.has(key)) {
            seenAlerts.add(key);
            alerts.push({ type: 'info', text: `高内存: ${act.title}`, time: act.time, icon: 'blue' });
          }
        }
      });

      // System alerts
      if (deviceCount > 0) {
        alerts.push({ type: 'info', text: `局域网发现 ${deviceCount} 台设备`, time: '', icon: 'orange' });
      }
      if (appCount > 0) {
        alerts.push({ type: 'info', text: `已记录 ${appCount} 个已安装应用`, time: '', icon: 'green' });
      }

      // Derive time range from activities
      let timeRange = null;
      if (activities.length > 0) {
        const times = activities.map(a => a.time).filter(Boolean).sort();
        if (times.length > 0) {
          timeRange = { start: times[0], end: times[times.length - 1] };
        }
      }

      res.json({
        todayActivityCount: activities.length,
        activeTime: Math.round(activeTime),
        afkTime: Math.round(afkTime),
        lockTime: Math.round(lockTime),
        screenCount,
        deviceCount,
        appCount,
        topApps,
        alerts: alerts.slice(0, 10),
        lastUpdate: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
        timeRange,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Activity Log
  app.get('/api/activities', (req, res) => {
    try {
      const { date, app } = req.query;
      const result = queryActivities({ date, app });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/activities/dates', (req, res) => {
    try {
      res.json(getActivitiesDates());
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/activities/apps', (req, res) => {
    try {
      const { date } = req.query;
      res.json(getActivitiesApps(date));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/activities/stats', (req, res) => {
    try {
      const { date } = req.query;
      const activities = queryActivities({ date });

      let activeTime = 0;
      let afkTime = 0;
      let lockTime = 0;
      const appTimes = {};
      const totalCount = activities.length;

      activities.forEach(act => {
        if (act.duration) {
          if (act.state === 2) afkTime += act.duration;
          else if (act.state === 3) lockTime += act.duration;
          else activeTime += act.duration; // state 0 or 1 = active

          if (appTimes[act.app]) appTimes[act.app] += act.duration;
          else appTimes[act.app] = act.duration;
        }
      });

      res.json({
        active: Math.round(activeTime), // seconds
        afk: Math.round(afkTime),
        lock: Math.round(lockTime),
        activeTime: Math.round(activeTime),
        afkTime: Math.round(afkTime),
        lockTime: Math.round(lockTime),
        appTimes: Object.fromEntries(
          Object.entries(appTimes).map(([app, duration]) => [app, Math.round(duration)])
        ),
        totalCount,
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Asset/Security
  app.get('/api/software', (req, res) => {
    try {
      const cache = getScanCache('software');
      res.json(cache ? cache.data : []);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/peers', (req, res) => {
    try {
      const cache = getScanCache('peers');
      res.json(cache ? cache.data : []);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/security', (req, res) => {
    try {
      const cache = getScanCache('security');
      res.json(cache ? cache.data : []);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/resource', (req, res) => {
    try {
      res.json(resource.collect());
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Screens
  app.get('/api/screens', (req, res) => {
    try {
      const { date } = req.query;
      const cache = getScanCache('screens');
      const screens = cache ? cache.data : [];

      if (date) {
        res.json(screens.filter(s => s.date === date));
      } else {
        res.json(screens);
      }
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/screens/dates', (req, res) => {
    try {
      const cache = getScanCache('screens');
      const screens = cache ? cache.data : [];
      const dateCounts = {};

      screens.forEach(s => {
        dateCounts[s.date] = (dateCounts[s.date] || 0) + 1;
      });

      const dates = Object.entries(dateCounts)
        .map(([date, count]) => ({ date, count }))
        .sort((a, b) => b.date.localeCompare(a.date));

      res.json(dates);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/screen-file', (req, res) => {
    try {
      const { path: filePath } = req.query;
      if (!filePath || !filePath.startsWith('/usr/local/.gxtcm/largefile/')) {
        return res.status(403).send('Forbidden');
      }

      if (!fs.existsSync(filePath)) {
        return res.status(404).send('File not found');
      }

      const ext = path.extname(filePath).toLowerCase();
      const stat = fs.statSync(filePath);
      const mimeMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.mp4': 'video/mp4',
        '.mov': 'video/quicktime',
      };

      res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      const range = req.headers.range;
      if (range) {
        const total = stat.size;
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
        if (start >= total || end >= total) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`);
          return res.end();
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', end - start + 1);
        const stream = fs.createReadStream(filePath, { start, end });
        stream.on('error', () => { if (!res.headersSent) res.status(500).end(); });
        stream.pipe(res);
        req.on('close', () => stream.destroy());
      } else {
        res.setHeader('Content-Length', stat.size);
        const stream = fs.createReadStream(filePath);
        stream.on('error', () => { if (!res.headersSent) res.status(500).end(); });
        stream.pipe(res);
        req.on('close', () => stream.destroy());
      }
    } catch (err) {
      if (!res.headersSent) res.status(500).json({ error: err.message });
    }
  });

  // Existing endpoints
  app.get('/api/events', (req, res) => {
    const { page, limit, type, search, dateFrom, dateTo } = req.query;
    try {
      const result = queryEvents({
        page: parseInt(page) || 1,
        limit: parseInt(limit) || 50,
        type,
        search,
        dateFrom,
        dateTo,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/image/:id', (req, res) => {
    try {
      const event = getEventById(req.params.id);
      if (!event || !event.is_image) {
        return res.status(404).send('Not found');
      }
      const fullPath = path.resolve(WATCH_PATH, event.file_path);
      if (!fullPath.startsWith(WATCH_PATH)) {
        return res.status(403).send('Forbidden');
      }
      if (!fs.existsSync(fullPath)) {
        return res.status(404).send('File deleted');
      }
      const ext = (event.file_ext || '.png').toLowerCase();
      const mimeMap = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.gif': 'image/gif',
        '.bmp': 'image/bmp',
        '.icns': 'image/icns',
      };
      res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
      fs.createReadStream(fullPath).pipe(res);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/stats', (req, res) => {
    try {
      res.json(getStats());
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return app;
}

module.exports = { createServer };