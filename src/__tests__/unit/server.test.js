const path = require('path');
const { setStaticCacheHeaders } = require('../../server');

describe('static asset cache headers', () => {
  it('disables caching for the HTML entry point', () => {
    const res = { setHeader: jest.fn() };

    setStaticCacheHeaders(res, path.join('public', 'index.html'));

    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });

  it('caches fingerprinted build assets immutably', () => {
    const res = { setHeader: jest.fn() };

    setStaticCacheHeaders(res, path.join('public', 'assets', 'index-abc123.js'));

    expect(res.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'public, max-age=31536000, immutable'
    );
  });
});
