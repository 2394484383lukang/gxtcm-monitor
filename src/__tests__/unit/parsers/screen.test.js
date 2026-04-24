const { buildRecord } = require('../../../parsers/screen');

describe('buildRecord', () => {
  it('正确构建包含 jpg 和 mp4 的记录', () => {
    const files = [
      { name: 'thumb.jpg', path: '/path/thumb.jpg', size: 50000 },
      { name: 'video.mp4', path: '/path/video.mp4', size: 2000000 },
    ];
    const result = buildRecord('2026-04-24', '20260424090000', files);
    expect(result.date).toBe('2026-04-24');
    expect(result.time).toBe('09:00:00');
    expect(result.jpg).toBe('/path/thumb.jpg');
    expect(result.mp4).toBe('/path/video.mp4');
  });

  it('仅 mp4 时 jpg 为 null', () => {
    const files = [{ name: 'video.mp4', path: '/path/video.mp4', size: 1000 }];
    const result = buildRecord('2026-04-24', '20260423100000', files);
    expect(result.jpg).toBeNull();
    expect(result.mp4).toBe('/path/video.mp4');
  });

  it('无文件时 jpg 和 mp4 都为 null', () => {
    const result = buildRecord('2026-04-24', '20260424120000', []);
    expect(result.jpg).toBeNull();
    expect(result.mp4).toBeNull();
  });
});
