const express = require('express');
const { getScanCache, queryChanges } = require('../db');
const { boundedInteger } = require('../file-utils');
const resource = require('../parsers/resource');

function createAssetsRouter() {
  const router = express.Router();
  for (const [route, key, fallback] of [['software', 'software', []], ['peers', 'peers', []], ['security', 'security', []]]) {
    router.get(`/${route}`, (req, res) => {
      try { return res.json(getScanCache(key)?.data ?? fallback); } catch (error) { return res.status(500).json({ error: error.message }); }
    });
  }
  router.get('/resource', async (req, res) => {
    try { return res.json(await resource.collect()); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/changes', (req, res) => {
    try { return res.json(queryChanges({ page: boundedInteger(req.query.page, { defaultValue: 1, min: 1, max: 1000000 }), limit: boundedInteger(req.query.limit, { defaultValue: 50, min: 1, max: 200 }), category: req.query.category })); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  return router;
}
module.exports = { createAssetsRouter };
