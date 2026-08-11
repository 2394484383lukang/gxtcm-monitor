const express = require('express');
const path = require('path');
const fs = require('fs');
const { getScanCache } = require('../db');
const { LARGEFILE_ROOT } = require('../config');
const { SafeFileError, resolveSafeExistingFile, parseByteRange } = require('../file-utils');

function createScreensRouter() {
  const router = express.Router();
  router.get('/screens', (req, res) => {
    try { const screens = getScanCache('screens')?.data || []; return res.json(req.query.date ? screens.filter(screen => screen.date === req.query.date) : screens); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/screens/dates', (req, res) => {
    try {
      const counts = {};
      for (const screen of getScanCache('screens')?.data || []) counts[screen.date] = (counts[screen.date] || 0) + 1;
      return res.json(Object.entries(counts).map(([date, count]) => ({ date, count })).sort((a, b) => b.date.localeCompare(a.date)));
    } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/screen-file', (req, res) => {
    try {
      const { path: filePath, stat } = resolveSafeExistingFile(LARGEFILE_ROOT, req.query.path);
      const mimeMap = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.mp4': 'video/mp4', '.mov': 'video/quicktime' };
      const mime = mimeMap[path.extname(filePath).toLowerCase()];
      if (!mime) return res.status(415).send('Unsupported file type');
      res.setHeader('Content-Type', mime); res.setHeader('Accept-Ranges', 'bytes'); res.setHeader('Cache-Control', 'private, max-age=3600');
      let range;
      try { range = parseByteRange(req.headers.range, stat.size); }
      catch (error) { if (error instanceof SafeFileError && error.code === 'INVALID_RANGE') { res.status(416).setHeader('Content-Range', `bytes */${stat.size}`); return res.end(); } throw error; }
      if (range) { res.status(206); res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${stat.size}`); res.setHeader('Content-Length', range.end - range.start + 1); }
      else res.setHeader('Content-Length', stat.size);
      const stream = fs.createReadStream(filePath, range || undefined);
      stream.on('error', () => { if (!res.headersSent) res.status(500).end(); else res.destroy(); });
      req.on('close', () => stream.destroy());
      return stream.pipe(res);
    } catch (error) {
      if (res.headersSent) return undefined;
      if (error instanceof SafeFileError) return res.status(error.code === 'FORBIDDEN' ? 403 : 404).send(error.code === 'FORBIDDEN' ? 'Forbidden' : 'File not found');
      return res.status(500).json({ error: error.message });
    }
  });
  return router;
}
module.exports = { createScreensRouter };
