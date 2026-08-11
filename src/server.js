const express = require('express');
const path = require('path');
const { buildAppIconMapping, handleAppIcon } = require('./app-icon-cache');
const { requestLogger } = require('./middleware/request-logger');
const { createHealthRouter } = require('./routes/health');
const { createOverviewRouter } = require('./routes/overview');
const { createActivitiesRouter } = require('./routes/activities');
const { createAssetsRouter } = require('./routes/assets');
const { createScreensRouter } = require('./routes/screens');
const { createEventsRouter } = require('./routes/events');

function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLogger());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));
  if (process.env.NODE_ENV !== 'test') buildAppIconMapping().catch(() => {});
  app.get('/api/app-icon/:appName', handleAppIcon);
  app.use('/api', createHealthRouter());
  app.use('/api', createOverviewRouter());
  app.use('/api', createActivitiesRouter());
  app.use('/api', createAssetsRouter());
  app.use('/api', createScreensRouter());
  app.use('/api', createEventsRouter());
  return app;
}

module.exports = { createServer, buildAppIconMapping };
