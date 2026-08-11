const fs = require('fs');
const path = require('path');

class SafeFileError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'SafeFileError';
    this.code = code;
  }
}

function isPathInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== '' && relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function resolveSafeExistingFile(root, candidate) {
  if (typeof candidate !== 'string' || candidate.length === 0 || candidate.includes('\0')) {
    throw new SafeFileError('Forbidden path', 'FORBIDDEN');
  }

  const resolvedRoot = path.resolve(root);
  const resolvedCandidate = path.resolve(candidate);

  if (!isPathInside(resolvedRoot, resolvedCandidate)) {
    throw new SafeFileError('Forbidden path', 'FORBIDDEN');
  }
  if (!fs.existsSync(resolvedCandidate)) {
    throw new SafeFileError('File not found', 'NOT_FOUND');
  }

  let realRoot;
  let realCandidate;
  try {
    realRoot = fs.realpathSync(resolvedRoot);
    realCandidate = fs.realpathSync(resolvedCandidate);
  } catch {
    throw new SafeFileError('File not found', 'NOT_FOUND');
  }

  if (!isPathInside(realRoot, realCandidate)) {
    throw new SafeFileError('Forbidden path', 'FORBIDDEN');
  }

  const stat = fs.statSync(realCandidate);
  if (!stat.isFile()) {
    throw new SafeFileError('File not found', 'NOT_FOUND');
  }

  return { path: realCandidate, stat };
}

function parseByteRange(rangeHeader, totalSize) {
  if (!rangeHeader) return null;
  if (!Number.isSafeInteger(totalSize) || totalSize < 0) return null;

  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match || (!match[1] && !match[2]) || totalSize === 0) {
    throw new SafeFileError('Invalid range', 'INVALID_RANGE');
  }

  let start;
  let end;

  if (!match[1]) {
    const suffixLength = Number.parseInt(match[2], 10);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      throw new SafeFileError('Invalid range', 'INVALID_RANGE');
    }
    start = Math.max(totalSize - suffixLength, 0);
    end = totalSize - 1;
  } else {
    start = Number.parseInt(match[1], 10);
    end = match[2] ? Number.parseInt(match[2], 10) : totalSize - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= totalSize) {
      throw new SafeFileError('Invalid range', 'INVALID_RANGE');
    }
    end = Math.min(end, totalSize - 1);
  }

  return { start, end };
}

function boundedInteger(value, { defaultValue, min = 1, max }) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(parsed)) return defaultValue;
  return Math.min(max, Math.max(min, parsed));
}

module.exports = {
  SafeFileError,
  isPathInside,
  resolveSafeExistingFile,
  parseByteRange,
  boundedInteger,
};
