const express = require('express');
const { queryActivities, getActivitiesDates, getActivitiesApps, getActivityHourly, getActivityHeatmap, summarizeActivities } = require('../db');
const { boundedInteger } = require('../file-utils');

function createActivitiesRouter() {
  const router = express.Router();
  router.get('/activities', (req, res) => {
    try {
      return res.json(queryActivities({ date: req.query.date, app: req.query.app, limit: boundedInteger(req.query.limit, { defaultValue: 9999, min: 1, max: 10000 }) }));
    } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/activities/dates', (req, res) => {
    try { return res.json(getActivitiesDates()); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/activities/apps', (req, res) => {
    try { return res.json(getActivitiesApps(req.query.date)); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/activities/stats', (req, res) => {
    try {
      const summary = summarizeActivities(queryActivities({ date: req.query.date }));
      return res.json({ active: Math.round(summary.active), afk: Math.round(summary.afk), lock: Math.round(summary.lock), activeTime: Math.round(summary.active), afkTime: Math.round(summary.afk), lockTime: Math.round(summary.lock), appTimes: Object.fromEntries(Object.entries(summary.appTimes).map(([app, duration]) => [app, Math.round(duration)])), totalCount: summary.totalCount });
    } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/activities/hourly', (req, res) => {
    try { return res.json(getActivityHourly({ date: req.query.date })); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  router.get('/activities/heatmap', (req, res) => {
    try { return res.json(getActivityHeatmap({ days: boundedInteger(req.query.days, { defaultValue: 90, min: 1, max: 365 }) })); } catch (error) { return res.status(500).json({ error: error.message }); }
  });
  return router;
}
module.exports = { createActivitiesRouter };
