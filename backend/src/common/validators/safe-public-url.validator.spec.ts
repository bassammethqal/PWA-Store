import { isPrivateOrReservedIp, isValidSafePublicHttpsUrl } from './safe-public-url.validator';

describe('SafePublicUrlValidator', () => {
  it('accepts valid public HTTPS URLs', () => {
    expect(isValidSafePublicHttpsUrl('https://app.pwastore.com/manifest.json')).toBe(true);
    expect(isValidSafePublicHttpsUrl('https://example.org:443/start')).toBe(true);
  });

  it('rejects HTTP, credentials, non-443 ports, and localhost/private hosts', () => {
    expect(isValidSafePublicHttpsUrl('http://example.com')).toBe(false);
    expect(isValidSafePublicHttpsUrl('https://user:pass@example.com')).toBe(false);
    expect(isValidSafePublicHttpsUrl('https://example.com:8443/app')).toBe(false);
    expect(isValidSafePublicHttpsUrl('https://localhost/app')).toBe(false);
    expect(isValidSafePublicHttpsUrl('https://127.0.0.1/app')).toBe(false);
    expect(isValidSafePublicHttpsUrl('https://internal.local/app')).toBe(false);
    expect(isValidSafePublicHttpsUrl('https://0x7f.0.0.1/app')).toBe(false);
  });

  it('identifies private and reserved IPs accurately', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
  });
});
