const express = require('express');
const path = require('path');
const fs = require('fs');
const { queryEvents, getEventById, getStats } = require('../db');
const { WATCH_PATH } = require('../config');
const { SafeFileError, resolveSafeExistingFile, boundedInteger } = require('../file-utils');

function createEventsRouter() {
  const router = express.Router();
  router.get('/events', (req, res) => {
    try { return res.json(queryEvents({ page: boundedInteger(req.query.page, { defaultValue: 1, min: 1, max: 1000000 }), limit: boundedInteger(req.query.limit, { defaultValue: 50, min: 1, max: 200 }), type: req.query.type, search: req.query.search, dateFrom: req.query.dateFrom, dateTo: req.query.dateTo })); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/image/:id', (req, res) => {
    try {
      const event = getEventById(req.params.id);
      if (!event?.is_image) return res.status(404).send('Not found');
      const { path: filePath } = resolveSafeExistingFile(WATCH_PATH, path.resolve(WATCH_PATH, event.file_path));
      const mimeMap = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.bmp': 'image/bmp', '.icns': 'image/icns' };
      const mime = mimeMap[path.extname(filePath).toLowerCase()];
      if (!mime) return res.status(415).send('Unsupported file type');
      res.setHeader('Content-Type', mime); res.setHeader('Cache-Control', 'private, max-age=3600');
      return fs.createReadStream(filePath).pipe(res);
    } catch (error) {
      if (error instanceof SafeFileError) return res.status(error.code === 'FORBIDDEN' ? 403 : 404).send(error.code === 'FORBIDDEN' ? 'Forbidden' : 'File deleted');
      return res.status(500).json({ error: error.message });
    }
  });
  router.get('/stats', (req, res) => {
    try { return res.json(getStats()); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  return router;
}
module.exports = { createEventsRouter };
