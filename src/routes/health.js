const express = require('express');
const { buildHealthReport } = require('../health');

function createHealthRouter() {
  const router = express.Router();
  router.get('/health', (req, res) => {
    try {
      const report = buildHealthReport();
      res.setHeader('Cache-Control', 'no-store');
      return res.status(report.status === 'error' ? 503 : 200).json(report);
    } catch (error) {
      return res.status(503).json({ status: 'error', checkedAt: new Date().toISOString(), error: error.message });
    }
  });
  return router;
}
module.exports = { createHealthRouter };
