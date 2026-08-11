const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  SafeFileError,
  isPathInside,
  resolveSafeExistingFile,
  parseByteRange,
  boundedInteger,
} = require('../../file-utils');

describe('安全文件路径', () => {
  let tempDir;
  let root;
  let outsideFile;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gxtcm-file-utils-'));
    root = path.join(tempDir, 'root');
    fs.mkdirSync(path.join(root, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(root, 'nested', 'video.mp4'), 'video');
    outsideFile = path.join(tempDir, 'outside.txt');
    fs.writeFileSync(outsideFile, 'secret');
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('识别根目录内的路径', () => {
    expect(isPathInside(root, path.join(root, 'nested', 'video.mp4'))).toBe(true);
    expect(isPathInside(root, outsideFile)).toBe(false);
  });

  it('返回根目录内真实存在的普通文件', () => {
    const result = resolveSafeExistingFile(root, path.join(root, 'nested', 'video.mp4'));
    expect(result.path).toBe(fs.realpathSync(path.join(root, 'nested', 'video.mp4')));
    expect(result.stat.isFile()).toBe(true);
  });

  it('拒绝通过 .. 跳出根目录', () => {
    expect(() => resolveSafeExistingFile(root, path.join(root, '..', 'outside.txt')))
      .toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
  });

  it('拒绝通过符号链接跳出根目录', () => {
    const link = path.join(root, 'nested', 'escape.txt');
    fs.symlinkSync(outsideFile, link);
    expect(() => resolveSafeExistingFile(root, link))
      .toThrow(expect.objectContaining({ code: 'FORBIDDEN' }));
  });

  it('不存在的文件返回 NOT_FOUND', () => {
    expect(() => resolveSafeExistingFile(root, path.join(root, 'missing.mp4')))
      .toThrow(expect.objectContaining({ code: 'NOT_FOUND' }));
  });
});

describe('HTTP Range 解析', () => {
  it('解析完整范围和开放结束范围', () => {
    expect(parseByteRange('bytes=10-19', 100)).toEqual({ start: 10, end: 19 });
    expect(parseByteRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 });
  });

  it('解析后缀范围并将过大的结束位置收缩到文件末尾', () => {
    expect(parseByteRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 });
    expect(parseByteRange('bytes=90-200', 100)).toEqual({ start: 90, end: 99 });
  });

  it('拒绝非法和多段范围', () => {
    for (const value of ['bytes=', 'bytes=20-10', 'bytes=100-101', 'bytes=0-1,3-4']) {
      expect(() => parseByteRange(value, 100)).toThrow(SafeFileError);
    }
  });
});

describe('boundedInteger', () => {
  it('应用默认值和上下界', () => {
    const options = { defaultValue: 50, min: 1, max: 200 };
    expect(boundedInteger(undefined, options)).toBe(50);
    expect(boundedInteger('-1', options)).toBe(1);
    expect(boundedInteger('9999', options)).toBe(200);
    expect(boundedInteger('25', options)).toBe(25);
  });
});
