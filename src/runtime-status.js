const parserStatuses = new Map();

function nowIso() {
  return new Date().toISOString();
}

function beginParserRun(name, details = {}) {
  const startedAt = nowIso();
  parserStatuses.set(name, {
    name,
    status: 'running',
    startedAt,
    finishedAt: null,
    lastSuccessAt: parserStatuses.get(name)?.lastSuccessAt || null,
    durationMs: null,
    records: null,
    reason: null,
    error: null,
    ...details,
  });
  return startedAt;
}

function finishParserRun(name, status, details = {}) {
  const previous = parserStatuses.get(name) || { name, startedAt: null, lastSuccessAt: null };
  const finishedAt = nowIso();
  const startedMs = previous.startedAt ? Date.parse(previous.startedAt) : NaN;
  const finishedMs = Date.parse(finishedAt);
  const succeeded = status === 'success';

  parserStatuses.set(name, {
    ...previous,
    status,
    finishedAt,
    lastSuccessAt: succeeded ? finishedAt : previous.lastSuccessAt,
    durationMs: Number.isFinite(startedMs) ? Math.max(0, finishedMs - startedMs) : null,
    records: details.records ?? previous.records ?? null,
    reason: details.reason || null,
    error: details.error || null,
    ...details,
  });
}

function markParserSuccess(name, details) {
  finishParserRun(name, 'success', details);
}

function markParserSkipped(name, reason, details = {}) {
  finishParserRun(name, 'skipped', { ...details, reason });
}

function markParserFailure(name, error, details = {}) {
  finishParserRun(name, 'error', {
    ...details,
    error: error instanceof Error ? error.message : String(error),
  });
}

function getParserStatuses() {
  return Object.fromEntries(
    [...parserStatuses.entries()].map(([name, status]) => [name, { ...status }])
  );
}

function resetRuntimeStatus() {
  parserStatuses.clear();
}

module.exports = {
  beginParserRun,
  markParserSuccess,
  markParserSkipped,
  markParserFailure,
  getParserStatuses,
  resetRuntimeStatus,
};
