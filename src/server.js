const express = require('express');
const path = require('path');
const fs = require('fs');
const { queryEvents, getEventById, getStats } = require('./db');
const { WATCH_PATH } = require('./watcher');

function createServer() {
  const app = express();

  app.use(express.static(path.join(__dirname, '..', 'public')));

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