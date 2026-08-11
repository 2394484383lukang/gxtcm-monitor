const crypto = require('crypto');

function requestLogger(options = {}) {
  const enabled = options.enabled ?? process.env.NODE_ENV !== 'test';
  return (req, res, next) => {
    const requestId = crypto.randomUUID();
    const started = process.hrtime.bigint();
    res.setHeader('X-Request-Id', requestId);
    res.on('finish', () => {
      if (!enabled) return;
      const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
      const entry = {
        requestId, method: req.method, path: req.path,
        status: res.statusCode, durationMs: Math.round(durationMs * 100) / 100,
      };
      const writer = res.statusCode >= 500 ? console.error : console.info;
      writer(`[http] ${JSON.stringify(entry)}`);
    });
    next();
  };
}

module.exports = { requestLogger };
