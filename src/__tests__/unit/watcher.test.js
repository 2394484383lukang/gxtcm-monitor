const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { getFileHash } = require('../../watcher');

describe('watcher 流式文件哈希', () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gxtcm-watcher-'));
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('异步读取文件并返回 MD5', async () => {
    const filePath = path.join(tempDir, 'sample.bin');
    const content = Buffer.concat([Buffer.alloc(128 * 1024, 0x61), Buffer.from('gxtcm')]);
    fs.writeFileSync(filePath, content);

    await expect(getFileHash(filePath)).resolves.toBe(
      crypto.createHash('md5').update(content).digest('hex')
    );
  });

  it('文件读取失败时返回 null', async () => {
    await expect(getFileHash(path.join(tempDir, 'missing'))).resolves.toBeNull();
  });
});
