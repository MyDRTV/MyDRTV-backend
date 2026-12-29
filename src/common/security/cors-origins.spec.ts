import { parseCorsOrigins } from './cors-origins';

describe('parseCorsOrigins', () => {
  it('disables cross-origin access when no origins are configured', () => {
    expect(parseCorsOrigins()).toBe(false);
    expect(parseCorsOrigins(' , ')).toBe(false);
  });

  it('returns a comma-separated exact origin allowlist', () => {
    expect(
      parseCorsOrigins(' http://46.62.252.6, https://admin.example.test '),
    ).toEqual(['http://46.62.252.6', 'https://admin.example.test']);
  });

  it('rejects wildcard and path-based entries', () => {
    expect(() => parseCorsOrigins('*')).toThrow(/exact HTTP\(S\) origins/);
    expect(() => parseCorsOrigins('http://46.62.252.6/api')).toThrow(
      /without paths/,
    );
  });
});
